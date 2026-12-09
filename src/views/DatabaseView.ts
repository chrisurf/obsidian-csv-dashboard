/**
 * The view of a CSV database. Owns the parsed `Database`, the current mode
 * (card, table or form), the shown record, drafts, search and related
 * databases, and hands rendering to the three renderers.
 *
 * Saving goes through Obsidian's `TextFileView`: `requestSave()` writes
 * `getViewData()` — the CSV with its schema line — a moment later.
 */

import {
  Menu,
  Notice,
  Scope,
  setIcon,
  TextFileView,
  TFile,
  ViewStateResult,
  WorkspaceLeaf,
} from "obsidian";
import { Database } from "../data/database";
import { isCsv } from "../data/store";
import { folderOf } from "../schema/relations";
import { createRecordInModal } from "../ui/NewRecordModal";
import type CsvDashboardPlugin from "../plugin";
import { FormatContext } from "../schema/format";
import { ViewMode } from "../schema/types";
import { validateValue } from "../schema/validate";
import { VIEW_TYPE_DATABASE } from "../settings/settings";
import { confirm } from "../ui/ConfirmModal";
import { renderNavigator } from "../ui/RecordNavigator";
import { SearchBar } from "../ui/SearchBar";
import { renderCard, renderEmpty } from "./CardRenderer";
import { Backlink, RelatedDatabase, resolveLookup, ViewContext } from "./context";
import { FormRenderer } from "./FormRenderer";
import { TableRenderer } from "./TableRenderer";

interface DatabaseViewState {
  mode?: ViewMode;
  record?: string;
  newRecord?: boolean;
  prefill?: Record<string, string>;
}

const MODES: { mode: ViewMode; icon: string; label: string }[] = [
  { mode: "card", icon: "id-card", label: "Card" },
  { mode: "table", icon: "table", label: "Table" },
  { mode: "form", icon: "pencil", label: "Form" },
];

export class DatabaseView extends TextFileView {
  db: Database | null = null;
  mode: ViewMode;
  /** Index of the shown record in card/form. */
  row = 0;
  /** Unsaved values of the shown record (new record or manual saving). */
  private draft: string[] | null = null;
  private draftIsNew = false;
  private errors: Record<string, string> = {};
  private layoutMode = false;
  private sort: { key: string; dir: "asc" | "desc" } | null = null;

  private searchOpen = false;
  private search: SearchBar | null = null;
  private matches: number[] | null = null;
  private onlyMatches = false;
  private focusRow: number | null = null;

  private related = new Map<string, RelatedDatabase>();
  private pending: DatabaseViewState | null = null;
  private form: FormRenderer | null = null;
  private table: TableRenderer | null = null;
  private unsubscribe: (() => void) | null = null;

  private toolbarEl!: HTMLElement;
  private searchEl!: HTMLElement;
  private bodyEl!: HTMLElement;
  private footerEl!: HTMLElement;

  constructor(
    leaf: WorkspaceLeaf,
    private plugin: CsvDashboardPlugin,
  ) {
    super(leaf);
    this.mode = plugin.settings.defaultView;
    this.scope = new Scope(this.app.scope);
    this.scope.register(["Mod"], "f", () => {
      this.openSearch();
      return false;
    });
  }

  getViewType(): string {
    return VIEW_TYPE_DATABASE;
  }

  getDisplayText(): string {
    return this.file?.basename ?? "Database";
  }

  getIcon(): string {
    return this.db?.schema.icon ?? "table-2";
  }

  canAcceptExtension(extension: string): boolean {
    return extension.toLowerCase() === "csv";
  }

  async onOpen(): Promise<void> {
    this.contentEl.addClass("csvd-view");
    this.toolbarEl = this.contentEl.createDiv({ cls: "csvd-toolbar" });
    this.searchEl = this.contentEl.createDiv({ cls: "csvd-search-slot" });
    this.bodyEl = this.contentEl.createDiv({ cls: "csvd-body" });
    this.footerEl = this.contentEl.createDiv({ cls: "csvd-footer" });
    this.unsubscribe = this.plugin.store.onChange((path) => {
      void this.onStoreChange(path);
    });
    this.contentEl.addEventListener("keydown", (e) => this.onKey(e));
    await super.onOpen();
  }

  async onClose(): Promise<void> {
    this.unsubscribe?.();
    this.form?.destroy();
    this.table?.destroy();
    await super.onClose();
  }

  // --- Data in and out -----------------------------------------------------------

  getViewData(): string {
    if (!this.db) return this.data;
    const withSchema = this.db.schemaStored || this.plugin.settings.storeSchemaOnSave;
    const text = this.db.serialize(withSchema);
    if (withSchema) this.db.schemaStored = true;
    return text;
  }

  setViewData(data: string, clear: boolean): void {
    this.data = data;
    const keepId = this.db && !clear ? this.db.idOf(this.row) : null;
    this.db = Database.parse(data, { currency: this.plugin.settings.currency });
    if (clear) {
      // Another file in this tab: forget everything about the previous one.
      this.draft = null;
      this.draftIsNew = false;
      this.matches = null;
      this.focusRow = null;
      this.errors = {};
      this.layoutMode = false;
      this.sort = null;
      this.row = 0;
    } else if (keepId) {
      const r = this.db.rowById(keepId);
      if (r >= 0) this.row = r;
    }
    this.clampRow();
    this.applyPending();
    this.render();
    void this.loadRelated(false);
    if (!this.db.schemaStored) void this.detectWithSiblings(data);
  }

  clear(): void {
    this.db = null;
    this.related.clear();
  }

  /** Detection once more, now knowing the other files (relations). */
  private async detectWithSiblings(data: string): Promise<void> {
    if (!this.file) return;
    const opts = await this.plugin.store.detectOptions(this.file);
    if (!opts.siblings?.length || !this.db || this.db.schemaStored || data !== this.data) return;
    const next = Database.parse(data, opts);
    if (JSON.stringify(next.schema) !== JSON.stringify(this.db.schema)) {
      this.db = next;
      this.render();
      void this.loadRelated(false);
    }
  }

  /** Replaces the database (e.g. after “Configure fields”) and saves it. */
  replaceDatabase(db: Database): void {
    this.db = db;
    this.clampRow();
    this.changed();
    this.render();
    void this.loadRelated(false);
  }

  /** Something changed: save soon and tell dashboards and related views. */
  private changed(): void {
    this.requestSave();
    if (this.file) {
      const path = this.file.path;
      window.setTimeout(() => this.plugin.store.emit(path), 50);
    }
  }

  // --- Related databases ------------------------------------------------------------

  /** Another database changed: reload related ones when it is (or became) one. */
  private async onStoreChange(path: string): Promise<void> {
    const file = this.file;
    if (!file || path === file.path) return;
    const sameFolder = folderOf(path) === folderOf(file.path);
    if (sameFolder || this.related.has(path) || (await this.plugin.store.linksTo(path, file)))
      void this.loadRelated(true);
  }

  /**
   * Loads the databases this one is linked with: the others in its folder,
   * the targets of its relations (any folder) and databases in other folders
   * whose relations target it. Keyed by vault path.
   */
  private async loadRelated(rerender: boolean): Promise<void> {
    const file = this.file;
    if (!file) return;
    const store = this.plugin.store;
    const files = new Map<string, TFile>();
    for (const f of store.siblingFiles(file)) files.set(f.path, f);
    if (this.db) for (const f of store.relationFiles(file, this.db)) files.set(f.path, f);
    for (const f of await store.linkingFiles(file)) files.set(f.path, f);
    const next = new Map<string, RelatedDatabase>();
    for (const f of files.values()) {
      try {
        next.set(f.path, { file: f, db: await store.load(f) });
      } catch {
        // Unreadable files are simply not offered as relations.
      }
    }
    if (this.file !== file) return;
    this.related = next;
    const needs =
      this.db?.schema.fields.some((f) => f.type === "relation") || this.backlinks().length > 0;
    if ((rerender || needs) && !this.isTyping()) this.render();
  }

  /** A related database by relation target, seen from this file. */
  private relatedFor(target: string): RelatedDatabase | null {
    const file = this.file;
    if (!file || !this.db) return null;
    const f = this.plugin.store.resolveRelation(file, target);
    if (!f) return null;
    if (f.path === file.path) return { file, db: this.db };
    return this.related.get(f.path) ?? null;
  }

  private backlinks(): Backlink[] {
    const me = this.file;
    if (!me) return [];
    const out: Backlink[] = [];
    for (const { file, db } of this.related.values()) {
      for (const field of db.schema.fields) {
        const target = field.type === "relation" ? field.relation?.target : undefined;
        if (target && this.plugin.store.resolveRelation(file, target)?.path === me.path)
          out.push({ file, db, field });
      }
    }
    return out;
  }

  private context(): ViewContext | null {
    if (!this.db || !this.file) return null;
    const file = this.file;
    const db = this.db;
    const related = (target: string) => this.relatedFor(target);
    return {
      app: this.app,
      plugin: this.plugin,
      component: this,
      file,
      db,
      fmt: this.plugin.formatContext(),
      related,
      backlinks: () => this.backlinks(),
      lookup: (field, values) => resolveLookup(db, related, field, values),
      openRecord: (f, id, mode) => {
        if (f.path === file.path) void this.showRecord(this.db?.rowById(id) ?? -1, mode);
        else void this.plugin.openDatabase(f, { mode, record: id });
      },
      newLinkedRecord: (f, prefill) => {
        void this.plugin.openDatabase(f, {
          mode: "form",
          newRecord: true,
          prefill,
          newLeaf: false,
        });
      },
      createLinkedRecord: async (target, title) => {
        const id = await createRecordInModal(this.plugin, target.file, target.db, title);
        // The input links the record right after this resolves; then show the
        // form again, in case it was redrawn while the modal was open. The
        // draft is kept in the view, so nothing typed is lost.
        if (id) window.setTimeout(() => this.render(), 0);
        return id;
      },
    };
  }

  // --- State ---------------------------------------------------------------------

  getState(): Record<string, unknown> {
    const state = super.getState();
    state.mode = this.mode;
    if (this.db && this.db.size > 0) state.record = this.db.idOf(this.row);
    return state;
  }

  async setState(state: unknown, result: ViewStateResult): Promise<void> {
    const s = (state ?? {}) as DatabaseViewState;
    this.pending = { mode: s.mode, record: s.record, newRecord: s.newRecord, prefill: s.prefill };
    await super.setState(state, result);
    if (this.db) {
      this.applyPending();
      this.render();
    }
  }

  private applyPending(): void {
    const p = this.pending;
    if (!p || !this.db) return;
    this.pending = null;
    if (p.mode) this.mode = p.mode;
    if (p.record) {
      const r = this.db.rowById(p.record);
      const n = Number(p.record);
      this.row = r >= 0 ? r : Number.isInteger(n) && n >= 1 && n <= this.db.size ? n - 1 : this.row;
      this.draft = null;
      this.draftIsNew = false;
      this.errors = {};
    }
    if (p.newRecord) this.startNewRecord(p.prefill);
  }

  private clampRow(): void {
    if (!this.db) return;
    this.row = Math.max(0, Math.min(this.row, this.db.size - 1));
  }

  // --- Rendering -------------------------------------------------------------------

  render(): void {
    if (!this.bodyEl) return;
    const ctx = this.context();
    this.form?.destroy();
    this.table?.destroy();
    this.form = null;
    this.table = null;
    this.renderToolbar();
    this.renderSearch();
    this.bodyEl.empty();
    this.footerEl.empty();
    this.contentEl.dataset.mode = this.mode;
    this.clearMobileNavbar();
    if (!ctx) return;

    const scrollTop = this.bodyEl.scrollTop;
    if (this.mode === "table") this.renderTable(ctx);
    else if (this.mode === "form") this.renderForm(ctx);
    else this.renderCardMode(ctx);
    if (this.mode !== "table") this.bodyEl.scrollTop = scrollTop;
  }

  /**
   * On phones Obsidian's floating navigation bar covers the bottom of the
   * view; keep the record navigator above it.
   */
  private clearMobileNavbar(): void {
    const bar = activeDocument.querySelector<HTMLElement>(".mobile-navbar");
    const covered = bar ? Math.max(0, window.innerHeight - bar.getBoundingClientRect().top) : 0;
    this.contentEl.setCssProps({ "--csvd-navbar-offset": `${covered}px` });
  }

  private renderToolbar(): void {
    const bar = this.toolbarEl;
    bar.empty();
    const db = this.db;
    const title = bar.createDiv({ cls: "csvd-toolbar-title" });
    setIcon(title.createSpan({ cls: "csvd-toolbar-icon" }), db?.schema.icon ?? "table-2");
    title.createSpan({
      cls: "csvd-toolbar-name",
      text: db?.schema.name || this.file?.basename || "",
    });
    if (db) title.createSpan({ cls: "csvd-count", text: String(db.size) });

    const sw = bar.createDiv({ cls: "csvd-switch", attr: { role: "tablist" } });
    for (const m of MODES) {
      const b = sw.createEl("button", {
        cls: "csvd-switch-btn",
        attr: { role: "tab", "aria-label": `${m.label} view`, type: "button" },
      });
      b.toggleClass("is-active", this.mode === m.mode);
      b.setAttr("aria-selected", String(this.mode === m.mode));
      setIcon(b.createSpan({ cls: "csvd-switch-icon" }), m.icon);
      b.createSpan({ cls: "csvd-switch-label", text: m.label });
      b.addEventListener("click", () => this.setMode(m.mode));
    }

    const actions = bar.createDiv({ cls: "csvd-toolbar-actions" });
    const action = (icon: string, label: string, fn: () => void, active = false) => {
      const b = actions.createEl("button", {
        cls: "clickable-icon csvd-action",
        attr: { "aria-label": label, type: "button" },
      });
      setIcon(b, icon);
      b.toggleClass("is-active", active);
      b.addEventListener("click", fn);
      return b;
    };
    action(
      "search",
      "Search records (Mod+F)",
      () => (this.searchOpen ? this.closeSearch() : this.openSearch()),
      this.searchOpen,
    );
    if (this.mode === "form")
      action(
        "layout-grid",
        this.layoutMode ? "Done editing layout" : "Edit form layout",
        () => this.editLayout(),
        this.layoutMode,
      );
    action(
      "sliders-horizontal",
      "Configure fields",
      () => this.file && void this.plugin.configureFields(this.file),
    );
    const add = action("plus", `New ${db?.schema.recordName?.toLowerCase() ?? "record"}`, () =>
      this.newRecord(),
    );
    add.addClass("csvd-action-primary");
  }

  /** Format context for search, which also knows the names of linked records. */
  private searchContext(): FormatContext {
    const fmt = this.plugin.formatContext();
    return {
      ...fmt,
      relationTitle: (field, id) => {
        const target = field.relation?.target;
        const rel = target ? this.relatedFor(target) : null;
        if (!rel) return undefined;
        const row = rel.db.rowById(id);
        return row < 0 ? undefined : rel.db.title(row, fmt, field.relation?.displayField);
      },
    };
  }

  private renderSearch(): void {
    if (!this.searchOpen) {
      this.searchEl.empty();
      this.search = null;
      return;
    }
    if (this.search) {
      this.renderSearchExtras();
      return;
    }
    this.searchEl.empty();
    this.search = new SearchBar(this.searchEl, {
      db: () => this.db as Database,
      fmt: () => this.searchContext(),
      onGo: (row) => this.goToMatch(row),
      onMatches: (rows) => {
        this.matches = rows;
        if (this.mode === "table") {
          if (this.onlyMatches) this.render();
          else this.table?.markMatches(new Set(rows ?? []));
        }
      },
      onClose: () => this.closeSearch(),
    });
    this.renderSearchExtras();
  }

  /** The “only matches” toggle under the search box (table only). */
  private renderSearchExtras(): void {
    this.searchEl.querySelector(".csvd-search-extras")?.remove();
    if (this.mode !== "table" || !this.search) return;
    const extras = this.search.el.createDiv({ cls: "csvd-search-extras" });
    const label = extras.createEl("label", { cls: "csvd-only-matches" });
    const box = label.createEl("input", { type: "checkbox" });
    box.checked = this.onlyMatches;
    label.createSpan({ text: "Show only matching records" });
    box.addEventListener("change", () => {
      this.onlyMatches = box.checked;
      this.render();
    });
  }

  private renderCardMode(ctx: ViewContext): void {
    const db = ctx.db;
    if (db.size === 0) {
      renderEmpty(this.bodyEl, db.schema.recordName ?? "record", () => this.newRecord());
      return;
    }
    const wrap = this.bodyEl.createDiv({ cls: "csvd-page" });
    renderCard(ctx, wrap, this.row);
    const edit = wrap.createDiv({ cls: "csvd-card-actions" });
    const b = edit.createEl("button", { cls: "csvd-card-edit", attr: { type: "button" } });
    setIcon(b.createSpan(), "pencil");
    b.createSpan({ text: "Edit" });
    b.addEventListener("click", () => this.setMode("form"));
    this.renderNav();
  }

  private renderForm(ctx: ViewContext): void {
    const db = ctx.db;
    if (db.size === 0 && !this.draft && !this.layoutMode) {
      renderEmpty(this.bodyEl, db.schema.recordName ?? "record", () => this.newRecord());
      return;
    }
    const wrap = this.bodyEl.createDiv({ cls: "csvd-page" });
    if (this.draftIsNew && this.draft && !this.layoutMode) {
      const banner = wrap.createDiv({ cls: "csvd-banner" });
      setIcon(banner.createSpan(), "sparkles");
      banner.createSpan({
        text: this.plugin.settings.autoSave
          ? `New ${db.schema.recordName?.toLowerCase() ?? "record"} — it is saved as soon as all required fields are valid.`
          : `New ${db.schema.recordName?.toLowerCase() ?? "record"} — fill it in and select Save.`,
      });
    }
    const view = this; // eslint-disable-line @typescript-eslint/no-this-alias -- host object below reads live view state
    this.form = new FormRenderer(ctx, {
      values: () => view.currentValues(),
      get row() {
        return view.draftIsNew ? null : view.row;
      },
      get errors() {
        return view.errors;
      },
      get layoutMode() {
        return view.layoutMode;
      },
      edit: (key, value) => this.editValue(key, value),
      check: (key, value) => this.checkValue(key, value),
      layoutChanged: () => {
        this.changed();
        this.render();
      },
    });
    this.form.render(wrap);
    if (this.layoutMode) {
      const done = this.footerEl.createDiv({ cls: "csvd-savebar" });
      done.createSpan({ cls: "csvd-savebar-text", text: "Editing the form layout" });
      const b = done.createEl("button", { cls: "mod-cta", text: "Done" });
      b.addEventListener("click", () => this.editLayout());
      return;
    }
    if (this.draft && (!this.plugin.settings.autoSave || this.draftIsNew)) this.renderSaveBar();
    this.renderNav();
  }

  private renderSaveBar(): void {
    const bar = this.footerEl.createDiv({ cls: "csvd-savebar" });
    bar.createSpan({
      cls: "csvd-savebar-text",
      text: this.draftIsNew ? "Not saved yet" : "Unsaved changes",
    });
    const discard = bar.createEl("button", { text: "Discard" });
    discard.addEventListener("click", () => this.discardDraft());
    const save = bar.createEl("button", { cls: "mod-cta", text: "Save" });
    save.addEventListener("click", () => this.saveDraft());
  }

  private renderTable(ctx: ViewContext): void {
    const view = this; // eslint-disable-line @typescript-eslint/no-this-alias -- host object below reads live view state
    this.table = new TableRenderer(ctx, {
      get sort() {
        return view.sort;
      },
      setSort: (s) => {
        this.sort = s;
        this.render();
      },
      get filter() {
        return view.onlyMatches && view.matches ? view.matches : null;
      },
      get focusRow() {
        return view.focusRow;
      },
      get matches() {
        return new Set(view.matches ?? []);
      },
      edit: (row, key, value) => {
        const db = this.db;
        if (!db) return null;
        const err = db.validate(row, key, value);
        if (err) return err;
        if (db.get(row, key) !== value) {
          db.set(row, key, value);
          this.changed();
        }
        return null;
      },
      open: (row, mode) => void this.showRecord(row, mode),
      duplicate: (row) => {
        const r = this.db?.duplicateRow(row);
        this.changed();
        this.focusRow = r ?? null;
        this.render();
      },
      remove: (row) => void this.deleteRecord(row),
      add: () => this.newRecord(),
    });
    this.table.render(this.bodyEl);
    this.focusRow = null;
  }

  private renderNav(): void {
    if (!this.db) return;
    const total = this.db.size;
    renderNavigator(this.footerEl, {
      index: this.draftIsNew ? -1 : this.row,
      total,
      onGo: (i) => void this.showRecord(i),
    });
  }

  // --- Records ---------------------------------------------------------------------

  private currentValues(): string[] {
    if (!this.db) return [];
    return this.draft ?? this.db.rows[this.row] ?? this.db.blankRecord();
  }

  private isTyping(): boolean {
    const el = activeDocument.activeElement;
    return (
      !!el && this.contentEl.contains(el) && (el.tagName === "INPUT" || el.tagName === "TEXTAREA")
    );
  }

  /** Validation while typing. */
  private checkValue(key: string, value: string): string | null {
    const db = this.db;
    const f = db?.field(key);
    if (!db || !f) return null;
    return validateValue(value, f, {
      column: db.column(key),
      row: this.draftIsNew ? -1 : this.row,
    });
  }

  /** A form value was finished: validate, then save or keep in the draft. */
  private editValue(key: string, value: string): string | null {
    const db = this.db;
    if (!db) return null;
    const err = this.checkValue(key, value);
    const c = db.col(key);
    delete this.errors[key];

    if (this.plugin.settings.autoSave && !this.draftIsNew) {
      if (err) return err;
      if (db.get(this.row, key) !== value) {
        db.set(this.row, key, value);
        this.changed();
      }
      return null;
    }

    // Draft: a new record, or manual saving.
    const hadDraft = !!this.draft;
    if (!this.draft) this.draft = (db.rows[this.row] ?? db.blankRecord()).slice();
    this.draft[c] = value;
    if (this.plugin.settings.autoSave && this.draftIsNew) {
      const errors = db.validateRecord(-1, this.draft);
      if (Object.keys(errors).length === 0) {
        this.commitDraft();
        return null;
      }
    }
    if (!hadDraft) this.renderFooterOnly();
    return err;
  }

  private renderFooterOnly(): void {
    this.footerEl.empty();
    if (this.mode !== "form") return;
    if (this.draft && (!this.plugin.settings.autoSave || this.draftIsNew)) this.renderSaveBar();
    this.renderNav();
  }

  private commitDraft(): void {
    const db = this.db;
    if (!db || !this.draft) return;
    if (this.draftIsNew) this.row = db.addRow(this.draft);
    else db.rows[this.row] = this.draft;
    this.draft = null;
    this.draftIsNew = false;
    this.errors = {};
    this.changed();
    this.render();
  }

  private saveDraft(): void {
    const db = this.db;
    if (!db || !this.draft) return;
    const errors = db.validateRecord(this.draftIsNew ? -1 : this.row, this.draft);
    if (Object.keys(errors).length > 0) {
      this.errors = errors;
      this.form?.showErrors(errors);
      new Notice(
        `Please fix ${Object.keys(errors).length === 1 ? "1 field" : `${Object.keys(errors).length} fields`} before saving.`,
      );
      return;
    }
    this.commitDraft();
    new Notice("Saved");
  }

  private discardDraft(): void {
    const wasNew = this.draftIsNew;
    this.draft = null;
    this.draftIsNew = false;
    this.errors = {};
    if (wasNew) this.clampRow();
    this.render();
  }

  /** Asks what to do with unsaved values; false = stay. */
  private async leaveDraft(): Promise<boolean> {
    if (!this.draft) return true;
    if (this.plugin.settings.autoSave && !this.draftIsNew) {
      this.draft = null;
      return true;
    }
    const choice = await confirm(
      this.app,
      "Unsaved changes",
      this.draftIsNew
        ? "This new record is not saved yet."
        : "This record has changes that are not saved.",
      [
        { id: "cancel", label: "Keep editing" },
        { id: "discard", label: "Discard", warning: true },
        { id: "save", label: "Save", cta: true },
      ],
    );
    if (choice === "discard") {
      this.discardDraft();
      return true;
    }
    if (choice === "save") {
      this.saveDraft();
      return !this.draft;
    }
    return false;
  }

  /** Shows a record (by index) in card or form. */
  async showRecord(row: number, mode?: ViewMode): Promise<void> {
    if (!this.db || row < 0) return;
    if (!(await this.leaveDraft())) return;
    this.row = Math.max(0, Math.min(row, this.db.size - 1));
    if (mode) this.mode = mode;
    else if (this.mode === "table") this.mode = "card";
    this.render();
    this.app.workspace.requestSaveLayout();
  }

  private goToMatch(row: number): void {
    if (this.mode === "table") {
      if (this.table) this.table.scrollToRow(row);
      return;
    }
    void this.showRecord(row);
  }

  newRecord(): void {
    void (async () => {
      if (!(await this.leaveDraft())) return;
      this.startNewRecord();
      this.render();
    })();
  }

  private startNewRecord(prefill?: Record<string, string>): void {
    if (!this.db) return;
    this.mode = "form";
    this.layoutMode = false;
    this.draft = this.db.blankRecord();
    this.draftIsNew = true;
    this.errors = {};
    if (prefill) {
      for (const [k, v] of Object.entries(prefill)) {
        const c = this.db.col(k);
        if (c >= 0) this.draft[c] = v;
      }
    }
  }

  private async deleteRecord(row: number): Promise<void> {
    const db = this.db;
    if (!db) return;
    const name = db.title(row, this.plugin.formatContext());
    const ok = await confirm(
      this.app,
      `Delete “${name}”?`,
      "The record is removed from the CSV file. This can't be undone.",
      [
        { id: "cancel", label: "Cancel" },
        { id: "delete", label: "Delete", warning: true },
      ],
    );
    if (ok !== "delete") return;
    db.deleteRow(row);
    this.clampRow();
    this.changed();
    this.render();
  }

  // --- Modes, search, layout -------------------------------------------------------

  setMode(mode: ViewMode): void {
    void (async () => {
      if (mode !== "form" && !(await this.leaveDraft())) return;
      this.mode = mode;
      if (mode !== "form") this.layoutMode = false;
      this.render();
      this.app.workspace.requestSaveLayout();
    })();
  }

  openSearch(): void {
    this.searchOpen = true;
    this.render();
    window.setTimeout(() => this.search?.focus(), 30);
  }

  closeSearch(): void {
    this.searchOpen = false;
    this.matches = null;
    this.onlyMatches = false;
    this.render();
  }

  editLayout(): void {
    if (this.mode !== "form") this.mode = "form";
    this.layoutMode = !this.layoutMode;
    this.render();
  }

  private onKey(e: KeyboardEvent): void {
    if (this.mode === "table" || this.isTyping() || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "ArrowRight" && this.db && this.row < this.db.size - 1)
      void this.showRecord(this.row + 1);
    if (e.key === "ArrowLeft" && this.row > 0) void this.showRecord(this.row - 1);
  }

  onPaneMenu(menu: Menu, source: string): void {
    if (isCsv(this.file)) this.plugin.addDatabaseMenuItems(menu, this.file, this);
    super.onPaneMenu(menu, source);
  }
}
