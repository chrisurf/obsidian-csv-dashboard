/**
 * The view of a CSV database. Owns the parsed `Database`, the current mode
 * (card, table or form), the shown record, drafts, search and related
 * databases, and hands rendering to the three renderers.
 *
 * Saving goes through Obsidian's `TextFileView`: `requestSave()` writes
 * `getViewData()` — the CSV with its schema line — a moment later.
 */

import {
  Keymap,
  Menu,
  Notice,
  Platform,
  requireApiVersion,
  Scope,
  setIcon,
  TextFileView,
  TFile,
  ViewStateResult,
  WorkspaceLeaf,
} from "obsidian";
import { linkHandlers } from "./links";
import { SortLevel, sortRows } from "../data/sort";
import { canMoveBetweenGroups, groupRecords, isGroupable, movedValue } from "../data/groups";
import { renderBoard } from "../ui/board";
import { FoldedGroups } from "../ui/folded";
import { Database } from "../data/database";
import {
  cleanFilter,
  cloneFilter,
  columnCondition,
  conditions,
  filterKeys,
  filterRecords,
  FilterOptions,
  matchesDraft,
  sameFilter,
  setColumnCondition,
} from "../data/filter";
import { applyStep, Change, conflicts, Direction, History, rowAfter } from "../data/history";
import { lookupResolver } from "../data/lookup";
import { isCsv } from "../data/store";
import {
  ALL_FIELDS,
  captureView,
  columnFields,
  deleteView,
  findView,
  isModified,
  GroupPrefill,
  newViewId,
  prefillFromView,
  saveView,
  TableViewState,
  viewNameProblem,
  viewState,
} from "../data/tableViews";
import { folderOf } from "../schema/relations";
import { createRecordInModal } from "../ui/NewRecordModal";
import { askViewDefaults } from "../ui/ViewDefaultsModal";
import type CsvDashboardPlugin from "../plugin";
import { displayValue, FormatContext, splitList } from "../schema/format";
import {
  FieldSchema,
  fieldLabel,
  RecordFilter,
  TableView,
  TYPE_INFO,
  ViewMode,
} from "../schema/types";
import { validateValue } from "../schema/validate";
import { VIEW_TYPE_DATABASE } from "../settings/settings";
import { chooseColumns } from "../ui/ColumnPickerModal";
import { chooseSort } from "../ui/SortModal";
import { confirm } from "../ui/ConfirmModal";
import { askName } from "../ui/NameModal";
import { renderNavigator } from "../ui/RecordNavigator";
import { SearchBar } from "../ui/SearchBar";
import { renderCard, renderEmpty } from "./CardRenderer";
import {
  Backlink,
  filterFieldOf,
  recordSortValue,
  RelatedDatabase,
  resolveLookup,
  ViewContext,
} from "./context";
import { renderLookup, renderValue } from "../ui/display";
import { renderFilterBar } from "./FilterBar";
import { FilterPopover } from "./FilterPopover";
import { FormRenderer } from "./FormRenderer";
import { TableRenderer } from "./TableRenderer";
import { renderTableViewBar } from "./TableViewBar";

interface DatabaseViewState {
  mode?: ViewMode;
  record?: string;
  newRecord?: boolean;
  prefill?: Record<string, string>;
  /** Id of the selected table view; "" for “All fields”. */
  view?: string;
  /**
   * Set when the view is asked for (from a dashboard), not restored: it is
   * applied afresh, with its own filter, even when the tab already shows it.
   */
  resetView?: boolean;
  /** The form is the selected view's group form. */
  group?: boolean;
}

/** Per device: whether the filter bar is folded (local storage of the vault). */
const FILTERBAR_COLLAPSED = "csv-dashboard-filterbar-collapsed";
/** The choice once made, shared by every open database (null: not chosen yet). */
let filterbarCollapsed: boolean | null = null;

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
  /** Sort levels of the table (first one first); empty when unsorted. */
  private sort: SortLevel[] = [];
  /** The table shown as a board, grouped by this field; null for rows. */
  private board: string | null = null;
  /** Ends dragging on the board shown now. */
  private boardDestroy: (() => void) | null = null;
  /** Board columns showing all their cards. */
  private boardExpanded = new Set<string>();

  private searchOpen = false;
  private search: SearchBar | null = null;
  private matches: number[] | null = null;
  private onlyMatches = false;
  private focusRow: number | null = null;

  /** The active filter (temporary, or a copy of the pinned one). */
  private filter: RecordFilter | null = null;
  /** The selected saved table view; null for “All fields”. */
  private viewId: string | null = null;
  /**
   * Group form: the form keeps to the selected view's records, and new
   * records start with the group's values (`prefillFromView`).
   */
  private group = false;
  /** Fields of the group the user unlocked in the form. */
  private unlocked = new Set<string>();
  /** Columns chosen since the view was selected; null = the view's own. */
  private columns: string[] | null = null;
  /** Rows matching the filter, computed on render; null without a filter. */
  private filterMatch: Set<number> | null = null;
  /** Rows added or changed while filtering: shown although they may not match. */
  private keep = new Set<number>();
  private popover: FilterPopover | null = null;
  private titleMaps = new Map<string, Map<string, string>>();

  private related = new Map<string, RelatedDatabase>();
  private pending: DatabaseViewState | null = null;
  private form: FormRenderer | null = null;
  private table: TableRenderer | null = null;
  private unsubscribe: (() => void) | null = null;
  /** Undo and redo in the toolbar; updated without a full render. */
  private undoBtn: HTMLButtonElement | null = null;
  private redoBtn: HTMLButtonElement | null = null;
  /** The text field being edited and its value before, for "Reset field" and Escape. */
  private fieldStart: { el: HTMLInputElement | HTMLTextAreaElement; value: string } | null = null;
  private undoNotice: Notice | null = null;

  private toolbarEl!: HTMLElement;
  private viewEl!: HTMLElement;
  private searchEl!: HTMLElement;
  private filterEl!: HTMLElement;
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
    // Undo / redo of saved changes; inside a text field, the field's own undo.
    const undoKey = (dir: Direction) => () => {
      if (this.isTyping()) return true;
      void this.undo(dir);
      return false;
    };
    this.scope.register(["Mod"], "z", undoKey("undo"));
    this.scope.register(["Mod", "Shift"], "z", undoKey("redo"));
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
    this.viewEl = this.contentEl.createDiv({ cls: "csvd-viewbar-slot" });
    this.searchEl = this.contentEl.createDiv({ cls: "csvd-search-slot" });
    this.filterEl = this.contentEl.createDiv({ cls: "csvd-filter-slot" });
    this.bodyEl = this.contentEl.createDiv({ cls: "csvd-body" });
    this.footerEl = this.contentEl.createDiv({ cls: "csvd-footer" });
    this.unsubscribe = this.plugin.store.onChange((path) => {
      void this.onStoreChange(path);
    });
    this.contentEl.addEventListener("keydown", (e) => this.onKey(e));
    this.registerLinks();
    this.trackFields();
    await super.onOpen();
  }

  /** Internal links in rendered Markdown work like in a note (see `links.ts`). */
  private registerLinks(): void {
    const sourcePath = () => this.file?.path ?? "";
    const links = linkHandlers(this.contentEl, {
      open: (href, evt) =>
        void this.app.workspace.openLinkText(href, sourcePath(), Keymap.isModEvent(evt)),
      hover: (href, a, evt) =>
        this.app.workspace.trigger("hover-link", {
          event: evt,
          source: VIEW_TYPE_DATABASE,
          hoverParent: this,
          targetEl: a,
          linktext: href,
          sourcePath: sourcePath(),
        }),
    });
    this.registerDomEvent(this.contentEl, "click", links.click, { capture: true });
    this.registerDomEvent(this.contentEl, "dblclick", links.dblclick, { capture: true });
    this.registerDomEvent(this.contentEl, "mouseover", links.mouseover);
  }

  /** Closing the tab or opening another file: save a valid draft first, when that's the setting. */
  async onUnloadFile(file: TFile): Promise<void> {
    this.saveDraftOnLeave();
    await super.onUnloadFile(file);
  }

  async onClose(): Promise<void> {
    this.unsubscribe?.();
    this.popover?.close();
    this.form?.destroy();
    this.table?.destroy();
    this.boardDestroy?.();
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
      this.row = 0;
      // The default view — or the pinned filter of “All fields” — applies as
      // soon as the database opens.
      this.popover?.close();
      this.applyView(this.db.schema.defaultView ?? null);
      this.keep.clear();
    } else {
      if (keepId) {
        const r = this.db.rowById(keepId);
        if (r >= 0) this.row = r;
      }
      if (!findView(this.db.schema, this.viewId)) this.viewId = null;
      this.filter = cleanFilter(this.filter, filterKeys(this.db));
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
    // The filter of the view (the pinned one for “All fields”) follows renames.
    const before = this.db ? this.savedState().filter : null;
    const wasSaved = !!this.filter && sameFilter(this.filter, before);
    this.db = db;
    if (!findView(db.schema, this.viewId)) this.viewId = null;
    const saved = this.savedState().filter;
    this.filter =
      wasSaved && saved
        ? cleanFilter(saved, filterKeys(db))
        : cleanFilter(this.filter, filterKeys(db));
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
    this.titleMaps.clear();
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
    // Relations within this database (a lesson requires another lesson):
    // the other direction shows on the linked record's card too.
    if (this.db)
      for (const field of this.db.schema.fields) {
        const target = field.type === "relation" ? field.relation?.target : undefined;
        if (target && this.plugin.store.resolveRelation(me, target)?.path === me.path)
          out.push({ file: me, db: this.db, field });
      }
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
      relatedAll: () => [...this.related.values()],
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
    state.view = this.viewId ?? "";
    state.group = this.group && !!this.viewId;
    if (this.db && this.db.size > 0) state.record = this.db.idOf(this.row);
    return state;
  }

  async setState(state: unknown, result: ViewStateResult): Promise<void> {
    const s = (state ?? {}) as DatabaseViewState;
    this.pending = {
      mode: s.mode,
      record: s.record,
      newRecord: s.newRecord,
      prefill: s.prefill,
      view: typeof s.view === "string" ? s.view : undefined,
      resetView: s.resetView === true,
      group: s.group === true,
    };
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
    // The view this tab showed last time (only when it still exists).
    if (p.view !== undefined && (p.resetView || (p.view || null) !== this.viewId)) {
      if (!p.view || findView(this.db.schema, p.view)) {
        this.applyView(p.view || null);
        this.keep.clear();
      }
    }
    // The group form belongs to the view it came with (or the one restored).
    if (p.view !== undefined) {
      const group = !!p.group && !!this.viewId;
      if (group !== this.group) this.unlocked.clear();
      this.group = group;
    }
    if (p.record) {
      const r = this.db.rowById(p.record);
      const n = Number(p.record);
      this.row = r >= 0 ? r : Number.isInteger(n) && n >= 1 && n <= this.db.size ? n - 1 : this.row;
      this.draft = null;
      this.draftIsNew = false;
      this.errors = {};
    }
    if (p.newRecord) {
      if (this.group && !p.prefill) this.startGroupRecord();
      else this.startNewRecord(p.prefill);
    }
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
    this.boardDestroy?.();
    this.form = null;
    this.table = null;
    this.boardDestroy = null;
    this.computeFilter();
    this.renderToolbar();
    this.renderViewBar();
    this.renderSearch();
    this.renderFilterBar();
    this.bodyEl.empty();
    this.bodyEl.removeClass("csvd-board-body");
    this.footerEl.empty();
    this.contentEl.dataset.mode = this.mode;
    this.clearMobileNavbar();
    if (!ctx) return;

    const scrollTop = this.bodyEl.scrollTop;
    if (this.mode !== "table" && !this.draftIsNew && !this.layoutMode && this.filterMatch) {
      const rows = this.navRows();
      if (rows.length === 0 && ctx.db.size > 0) {
        this.renderNoMatch();
        return;
      }
      if (!rows.includes(this.row)) this.row = rows[0];
    }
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
    if (db) {
      const shown = this.visibleRows();
      const count = title.createSpan({
        cls: "csvd-count",
        text: shown ? `${shown.length} / ${db.size}` : String(db.size),
      });
      count.toggleClass("is-filtered", !!shown);
      if (shown) count.setAttr("aria-label", `Filtered: ${shown.length} of ${db.size} records`);
    }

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
    this.undoBtn = this.historyButton(actions, "undo");
    this.redoBtn = this.historyButton(actions, "redo");
    this.updateUndoButtons();
    action(
      "search",
      "Search records (Mod+F)",
      () => (this.searchOpen ? this.closeSearch() : this.openSearch()),
      this.searchOpen,
    );
    const nFilters = conditions(this.filter).length;
    const filterBtn = action(
      "filter",
      nFilters ? `Filter records (${nFilters} active)` : "Filter records",
      () => this.filterMenu(filterBtn),
      nFilters > 0,
    );
    filterBtn.addClass("csvd-action-filter");
    if (nFilters) filterBtn.createSpan({ cls: "csvd-action-badge", text: String(nFilters) });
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
      rows: () => {
        const rows = this.visibleRows();
        return rows ? new Set(rows) : null;
      },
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
    const actions = wrap.createDiv({ cls: "csvd-card-actions" });
    const row = this.row;
    const del = actions.createEl("button", {
      cls: "csvd-card-edit csvd-card-delete",
      attr: { type: "button" },
    });
    setIcon(del.createSpan(), "trash-2");
    del.createSpan({ text: "Delete" });
    del.addEventListener("click", () => this.deleteRecord(row));
    const b = actions.createEl("button", { cls: "csvd-card-edit", attr: { type: "button" } });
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
    this.renderGroupBar(wrap);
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
      locked: (key) => this.isLocked(key),
      unlock: (key) => {
        this.unlocked.add(key);
        this.render();
      },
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
      text: this.draftIsNew
        ? "Not saved yet"
        : this.savesOnLeave
          ? "Unsaved changes — saved when you leave this record"
          : "Unsaved changes",
    });
    const discard = bar.createEl("button", { text: "Discard" });
    discard.addEventListener("click", () => this.discardDraft());
    const save = bar.createEl("button", { cls: "mod-cta", text: "Save" });
    save.addEventListener("click", () => this.saveDraft());
  }

  private renderTable(ctx: ViewContext): void {
    const view = this; // eslint-disable-line @typescript-eslint/no-this-alias -- host object below reads live view state
    const columns = columnFields(ctx.db.schema, this.tableState().columns);
    if (this.board && ctx.db.field(this.board)) {
      this.renderBoardMode(ctx, this.board, columns);
      return;
    }
    this.table = new TableRenderer(ctx, {
      columns,
      get sort() {
        return view.sort;
      },
      setSort: (s) => {
        this.sort = s;
        this.render();
      },
      get filter() {
        const shown = view.visibleRows();
        const found = view.onlyMatches && view.matches ? view.matches : null;
        if (!found) return shown;
        if (!shown) return found;
        const set = new Set(shown);
        return found.filter((r) => set.has(r));
      },
      get outside() {
        const match = view.filterMatch;
        return new Set(match ? [...view.keep].filter((r) => !match.has(r)) : []);
      },
      get filteredKeys() {
        return new Set(conditions(view.filter).map((c) => c.key));
      },
      openFilter: (key, anchor) => this.openFilter(key, anchor),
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
        const before = db.get(row, key);
        if (before !== value) {
          db.set(row, key, value);
          this.keepRow(row);
          this.changed();
          this.recordSet(row, key, before, value);
        }
        return null;
      },
      open: (row, mode) => void this.showRecord(row, mode),
      duplicate: (row) => {
        const r = this.db?.duplicateRow(row);
        if (r !== undefined && this.db) {
          this.shiftKept(row + 1, 1);
          this.keepRow(r);
          const db = this.db;
          this.record(
            [{ kind: "insert", row: r, id: this.idFor(r), values: db.rows[r].slice() }],
            `“${db.title(row, this.plugin.formatContext())}” duplicated`,
          );
        }
        this.changed();
        this.focusRow = r ?? null;
        this.render();
      },
      remove: (row) => this.deleteRecord(row),
      add: () => this.newRecord(),
    });
    this.table.render(this.bodyEl);
    this.focusRow = null;
  }

  /**
   * The table as a board: the records (filtered, searched, sorted) in
   * columns by the board's field. A card opens the record; dragging it to
   * another column changes the field, like an edit in the table.
   */
  private renderBoardMode(ctx: ViewContext, key: string, columns: FieldSchema[]): void {
    const db = ctx.db;
    const fmt = ctx.fmt;
    const field = db.field(key);
    if (!field) return;
    const shown = this.visibleRows() ?? [...Array(db.size).keys()];
    const found = this.onlyMatches && this.matches ? new Set(this.matches) : null;
    const rows = sortRows(
      found ? shown.filter((r) => found.has(r)) : shown,
      this.sort.filter((l) => db.field(l.key)),
      (r, k) => recordSortValue(ctx, r, k),
    );
    const { groups } = groupRecords(db, rows, key, { ...this.filterOptions(), ctx: fmt });
    const folded = this.file ? new FoldedGroups(this.app, this.file.path) : null;
    const gid = (g: string) => `board\n${key}\n${g}`;
    const titleKey = db.schema.titleField;
    const extra = columns.filter((f) => f.key !== titleKey && f.key !== key).slice(0, 3);
    const movable = canMoveBetweenGroups(field);
    this.bodyEl.addClass("csvd-board-body");
    this.boardDestroy = renderBoard(this.bodyEl, {
      groups,
      limit: 50,
      expanded: (g) => this.boardExpanded.has(gid(g)),
      onMore: (g) => {
        this.boardExpanded.add(gid(g));
        this.render();
      },
      collapsed: (g) => folded?.has(gid(g)) ?? false,
      onToggle: (g) => {
        folded?.toggle(gid(g));
        this.render();
      },
      name: (row) => db.title(row, fmt),
      card: (row, el) => {
        el.toggleClass("is-match", !!this.matches?.includes(row));
        el.createDiv({ cls: "csvd-board-card-title", text: db.title(row, fmt) });
        for (const f of extra) {
          const value = el.createDiv({
            cls: "csvd-board-card-field",
            attr: { title: fieldLabel(f) },
          });
          const done =
            f.type === "lookup"
              ? renderLookup(ctx, value, f, db.rows[row] ?? [], { compact: true })
              : renderValue(ctx, value, f, db.get(row, f.key), { compact: true });
          if (!done) value.remove();
        }
      },
      open: (row) => void this.showRecord(row, "card"),
      move: movable
        ? (row, from, to) => {
            const value = movedValue(field, db.get(row, key), from, to);
            const before = db.get(row, key);
            if (value === null || value === before) return this.render();
            const err = db.validate(row, key, value);
            if (err) {
              new Notice(err);
              this.render();
              return;
            }
            db.set(row, key, value);
            this.keepRow(row);
            this.changed();
            this.recordSet(row, key, before, value);
            this.render();
          }
        : undefined,
    });
    const foot = this.bodyEl.createDiv({ cls: "csvd-table-foot" });
    const add = foot.createEl("button", { cls: "csvd-table-add", attr: { type: "button" } });
    setIcon(add.createSpan(), "plus");
    add.createSpan({ text: `New ${db.schema.recordName?.toLowerCase() ?? "record"}` });
    add.addEventListener("click", () => this.newRecord());
    foot.createSpan({
      cls: "csvd-table-count",
      text: this.filterMatch ? `${rows.length} of ${db.size} records` : `${db.size} records`,
    });
  }

  private renderNav(): void {
    if (!this.db) return;
    const rows = this.navRows();
    renderNavigator(this.footerEl, {
      index: this.draftIsNew ? -1 : rows.indexOf(this.row),
      total: rows.length,
      filteredFrom: this.filterMatch ? this.db.size : undefined,
      onGo: (i) => rows[i] !== undefined && void this.showRecord(rows[i]),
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
      const before = db.get(this.row, key);
      if (before !== value) {
        db.set(this.row, key, value);
        this.keepRow(this.row);
        this.changed();
        this.recordSet(this.row, key, before, value);
      }
      return null;
    }

    // Draft: a new record, or manual saving. A value that didn't change
    // (a field reset with Escape) doesn't start one.
    if (!this.draft && !this.draftIsNew && db.get(this.row, key) === value) return err;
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
    const fmt = this.plugin.formatContext();
    if (this.draftIsNew) {
      this.row = db.addRow(this.draft);
      this.record(
        [{ kind: "insert", row: this.row, id: this.idFor(this.row), values: this.draft.slice() }],
        `“${db.title(this.row, fmt)}” added`,
      );
    } else {
      const before = (db.rows[this.row] ?? []).slice();
      db.rows[this.row] = this.draft;
      this.record(
        [
          {
            kind: "replace",
            row: this.row,
            id: this.idFor(this.row),
            before,
            after: this.draft.slice(),
          },
        ],
        `“${db.title(this.row, fmt)}” saved`,
      );
    }
    this.keepRow(this.row);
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

  /** Manual saving that saves a record's changes when the user leaves it. */
  private get savesOnLeave(): boolean {
    return !this.plugin.settings.autoSave && this.plugin.settings.saveOnLeave;
  }

  /** Saves the draft without asking, when it is valid and saving on leave is on. */
  private saveDraftOnLeave(): boolean {
    const db = this.db;
    if (!db || !this.draft || !this.savesOnLeave) return false;
    const errors = db.validateRecord(this.draftIsNew ? -1 : this.row, this.draft);
    if (Object.keys(errors).length > 0) return false;
    this.commitDraft();
    return true;
  }

  /** Asks what to do with unsaved values; false = stay. */
  private async leaveDraft(): Promise<boolean> {
    if (!this.draft) return true;
    if (this.plugin.settings.autoSave && !this.draftIsNew) {
      this.draft = null;
      return true;
    }
    if (this.saveDraftOnLeave()) return true;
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
    // A record opened directly (link, table) stays reachable while filtering.
    if (this.filterMatch && !this.filterMatch.has(this.row)) this.keepRow(this.row);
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
      if (this.groupView()) this.startGroupRecord();
      else this.startNewRecord();
      this.render();
    })();
  }

  // --- Group form ------------------------------------------------------------------

  /** The view whose group form this is; null when the form is the normal one. */
  private groupView(): TableView | null {
    return this.group ? this.activeView() : null;
  }

  /** What a new record of the group starts with, and which fields make the group. */
  private groupPrefill(): GroupPrefill | null {
    const db = this.db;
    const view = this.groupView();
    if (!db || !view) return null;
    const fmt = this.plugin.formatContext();
    return prefillFromView(db.schema, view, {
      // A linked record named by its title in the filter: its ID.
      relationId: (field, value) => {
        const target = field.relation?.target;
        const rel = target ? this.relatedFor(target) : null;
        if (!rel) return null;
        if (rel.db.rowById(value) >= 0) return value;
        const wanted = value.trim().toLowerCase();
        for (let r = 0; r < rel.db.size; r++)
          if (rel.db.title(r, fmt, field.relation?.displayField).trim().toLowerCase() === wanted)
            return rel.db.idOf(r);
        return null;
      },
    });
  }

  /** A new record of the group, filled in from it (a hint when nothing can be). */
  private startGroupRecord(): void {
    const prefill = this.groupPrefill();
    this.startNewRecord(prefill?.values);
    if (prefill && Object.keys(prefill.values).length === 0)
      new Notice(
        `“${this.groupView()?.name ?? ""}” doesn't say what a new record holds — it starts empty.`,
      );
  }

  /** True when a field of the group is locked in the form. */
  private isLocked(key: string): boolean {
    if (!this.groupView() || this.unlocked.has(key)) return false;
    return this.groupPrefill()?.locked.includes(key) ?? false;
  }

  /** Back to the normal form over all records. */
  private leaveGroup(): void {
    this.group = false;
    this.unlocked.clear();
    this.selectView(null);
  }

  /** The bar above the group form: its name, what it sets, a warning, ✕. */
  private renderGroupBar(parent: HTMLElement): void {
    const db = this.db;
    const view = this.groupView();
    if (!db || !view || this.layoutMode) return;
    const prefill = this.groupPrefill();
    const bar = parent.createDiv({ cls: "csvd-groupbar" });
    const head = bar.createDiv({ cls: "csvd-groupbar-head" });
    setIcon(head.createSpan({ cls: "csvd-groupbar-icon" }), "layers");
    head.createSpan({ cls: "csvd-groupbar-label", text: "Group:" });
    head.createSpan({ cls: "csvd-groupbar-name", text: view.name });
    const leave = head.createEl("button", {
      cls: "clickable-icon csvd-groupbar-leave",
      attr: { type: "button", "aria-label": "Leave the group" },
    });
    setIcon(leave, "x");
    leave.addEventListener("click", () => this.leaveGroup());

    const set = Object.entries(prefill?.values ?? {});
    if (set.length > 0) {
      const chips = bar.createDiv({ cls: "csvd-groupbar-values" });
      chips.createSpan({ cls: "csvd-groupbar-hint", text: "New records get" });
      const fmt = this.plugin.formatContext();
      for (const [key, value] of set) {
        const f = db.field(key);
        const shown = f ? displayValue(value, f, fmt) || value : value;
        chips.createSpan({
          cls: "csvd-groupbar-chip",
          text: `${f ? fieldLabel(f) : key}: ${shown}`,
        });
      }
    }
    // A record that no longer fits the group's filter: say so (it is saved anyway).
    const values = this.currentValues();
    if (
      view.filter &&
      values.length &&
      !matchesDraft(db, values, view.filter, this.filterOptions())
    )
      bar.createDiv({
        cls: "csvd-groupbar-warning",
        text: `This record no longer belongs to the group “${view.name}”.`,
      });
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

  private deleteRecord(row: number): void {
    const db = this.db;
    if (!db) return;
    // No question first: the notice offers Undo, and so does the toolbar.
    const name = db.title(row, this.plugin.formatContext());
    const values = (db.rows[row] ?? []).slice();
    const id = this.idFor(row);
    db.deleteRow(row);
    this.record([{ kind: "delete", row, id, values }], `“${name}” deleted`);
    this.keep.delete(row);
    this.shiftKept(row + 1, -1);
    this.clampRow();
    this.changed();
    this.render();
  }

  // --- Undo and redo ---------------------------------------------------------------

  private get history(): History | null {
    return this.file ? this.plugin.store.history(this.file.path) : null;
  }

  /** ID of a record for the history ("" without an ID field: then by position). */
  private idFor(row: number): string {
    return this.db?.schema.idField ? this.db.idOf(row) : "";
  }

  /** A saved change: into the history, with a notice that offers to undo it. */
  private record(changes: Change[], label: string, detail = label): void {
    const h = this.history;
    if (!h || changes.length === 0) return;
    h.record({ label, detail, time: Date.now(), changes });
    this.updateUndoButtons();
    this.showUndoNotice(label);
  }

  /** One field of one record changed. */
  private recordSet(row: number, key: string, before: string, after: string): void {
    const db = this.db;
    if (!db) return;
    const f = db.field(key);
    const name = f ? fieldLabel(f) : key;
    const fmt = this.searchContext();
    const show = (v: string) => {
      if (!v.trim()) return "empty";
      if (f?.type === "relation")
        return splitList(v)
          .map((id) => fmt.relationTitle?.(f, id) ?? id)
          .join(", ");
      return f ? displayValue(v, f, fmt) : v;
    };
    this.record(
      [{ kind: "set", row, id: this.idFor(row), key, before, after }],
      `${name} changed`,
      `${db.title(row, fmt)} · ${name}: ${show(before)} → ${show(after)}`,
    );
  }

  /** "Status changed · Undo" for a few seconds — at the top, never over the keyboard. */
  private showUndoNotice(label: string): void {
    this.undoNotice?.hide();
    const frag = createFragment();
    const wrap = frag.createDiv({ cls: "csvd-undo-notice" });
    wrap.createSpan({ cls: "csvd-undo-notice-text", text: label });
    const b = wrap.createEl("button", { cls: "csvd-undo-notice-btn", text: "Undo" });
    const notice = new Notice(frag, 5000);
    this.undoNotice = notice;
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      notice.hide();
      void this.undo("undo");
    });
  }

  /** The text field being edited differs from its value before: undo resets it. */
  private fieldDirty(): boolean {
    const s = this.fieldStart;
    return !!s && s.el.isConnected && s.el.value !== s.value;
  }

  /** Puts the field being edited back to its value before; nothing is saved. */
  private resetField(): boolean {
    const s = this.fieldStart;
    if (!s || !this.fieldDirty()) return false;
    s.el.value = s.value;
    s.el.dispatchEvent(new Event("input", { bubbles: true }));
    this.fieldStart = null;
    s.el.blur();
    this.updateUndoButtons();
    return true;
  }

  /** Remembers a text field's value when editing starts (form and table). */
  private trackFields(): void {
    const isText = (el: EventTarget | null): el is HTMLInputElement | HTMLTextAreaElement =>
      (el instanceof HTMLTextAreaElement ||
        (el instanceof HTMLInputElement &&
          !["checkbox", "radio", "range", "file", "button"].includes(el.type))) &&
      !el.closest(".csvd-search-slot, .csvd-filter-pop");
    this.registerDomEvent(this.contentEl, "focusin", (e) => {
      if (!isText(e.target)) return;
      if (this.fieldStart?.el !== e.target)
        this.fieldStart = { el: e.target, value: e.target.value };
      this.updateUndoButtons();
    });
    this.registerDomEvent(this.contentEl, "input", () => this.updateUndoButtons());
    this.registerDomEvent(this.contentEl, "focusout", () => {
      window.setTimeout(() => {
        if (this.fieldStart && activeDocument.activeElement !== this.fieldStart.el) {
          this.fieldStart = null;
          this.updateUndoButtons();
        }
      }, 0);
    });
    // Escape in a form field: back to the value before, nothing saved.
    this.registerDomEvent(
      this.contentEl,
      "keydown",
      (e) => {
        if (e.key !== "Escape" || this.mode !== "form" || !this.fieldDirty()) return;
        e.preventDefault();
        e.stopPropagation();
        this.resetField();
      },
      { capture: true },
    );
  }

  /** Undo or redo in the toolbar: a click acts, a long press or right-click lists the changes. */
  private historyButton(parent: HTMLElement, dir: Direction): HTMLButtonElement {
    const b = parent.createEl("button", {
      cls: `clickable-icon csvd-action csvd-action-${dir}`,
      attr: { type: "button" },
    });
    // Keep the focus in a field being edited, so undo can reset it.
    b.addEventListener("mousedown", (e) => e.preventDefault());
    let timer = 0;
    let long = false;
    const cancel = () => window.clearTimeout(timer);
    b.addEventListener("pointerdown", () => {
      long = false;
      cancel();
      timer = window.setTimeout(() => {
        long = true;
        this.historyMenu(b, dir);
      }, 500);
    });
    b.addEventListener("pointerup", cancel);
    b.addEventListener("pointerleave", cancel);
    b.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      cancel();
      if (!long) this.historyMenu(b, dir);
      long = true;
    });
    b.addEventListener("click", () => {
      if (long) {
        long = false;
        return;
      }
      void this.undo(dir);
    });
    return b;
  }

  private updateUndoButtons(): void {
    const h = this.history;
    const reset = this.fieldDirty();
    const paint = (b: HTMLButtonElement | null, dir: Direction) => {
      if (!b) return;
      const step = h?.next(dir);
      const can = dir === "undo" ? reset || !!step : !!step;
      b.empty();
      setIcon(b, dir === "undo" ? (reset ? "rotate-ccw" : "undo-2") : "redo-2");
      b.toggleClass("is-disabled", !can);
      b.toggleClass("is-reset", dir === "undo" && reset);
      b.setAttr("aria-disabled", String(!can));
      const key = dir === "undo" ? "Mod+Z" : "Mod+Shift+Z";
      b.setAttr(
        "aria-label",
        dir === "undo" && reset
          ? "Reset field (Esc)"
          : step
            ? `${dir === "undo" ? "Undo" : "Redo"}: ${step.detail} (${key})`
            : dir === "undo"
              ? "Nothing to undo"
              : "Nothing to redo",
      );
    };
    paint(this.undoBtn, "undo");
    paint(this.redoBtn, "redo");
  }

  /** The latest changes; selecting one undoes (or redoes) everything down to it. */
  private historyMenu(anchor: HTMLElement, dir: Direction): void {
    const steps = this.history?.steps(dir, 10) ?? [];
    const menu = new Menu();
    if (steps.length === 0)
      menu.addItem((i) =>
        i.setTitle(dir === "undo" ? "Nothing to undo" : "Nothing to redo").setDisabled(true),
      );
    steps.forEach((step, n) =>
      menu.addItem((i) =>
        i
          .setTitle(step.detail)
          .setIcon(dir === "undo" ? "undo-2" : "redo-2")
          .onClick(async () => {
            for (let k = 0; k <= n; k++) if (!(await this.undo(dir))) break;
          }),
      ),
    );
    const r = anchor.getBoundingClientRect();
    menu.showAtPosition({ x: r.left, y: r.bottom });
  }

  /**
   * Turns the last change back (or repeats it): exactly that change, checked
   * like any edit, then saved as usual. A value that changed meanwhile — on
   * another device, or outside Obsidian — is not overwritten without asking.
   */
  async undo(dir: Direction): Promise<boolean> {
    if (dir === "undo" && this.resetField()) return true;
    const db = this.db;
    const h = this.history;
    const step = h?.next(dir);
    if (!db || !h || !step) return false;
    if (!(await this.leaveDraft())) return false;
    const verb = dir === "undo" ? "Undo" : "Redo";
    if (conflicts(db, step, dir).length > 0) {
      const answer = await confirm(
        this.app,
        "Changed since",
        `${step.detail}. The record changed since — on another device or outside Obsidian. ${verb} anyway?`,
        [
          { id: "cancel", label: "Cancel" },
          { id: "apply", label: `${verb} anyway`, warning: true },
        ],
      );
      if (answer !== "apply") return false;
    }
    for (const change of step.changes) {
      if (change.kind !== "set") continue;
      const value = dir === "undo" ? change.before : change.after;
      const at = change.id ? db.rowById(change.id) : change.row;
      const err = at >= 0 ? db.validate(at, change.key, value) : null;
      if (err) {
        new Notice(`Can't ${verb.toLowerCase()}: ${err}`);
        return false;
      }
    }
    applyStep(db, step, dir);
    h.moved(dir);
    this.undoNotice?.hide();
    this.keep.clear();
    const at = rowAfter(db, step);
    if (at >= 0) {
      this.row = at;
      this.keepRow(at);
      this.focusRow = this.mode === "table" ? at : null;
    }
    this.clampRow();
    this.changed();
    this.render();
    new Notice(`${dir === "undo" ? "Undone" : "Redone"}: ${step.label}`, 2500);
    return true;
  }

  // --- Filter ------------------------------------------------------------------------

  /** Names of linked records by ID, for filters on relation fields; lookup values. */
  private filterOptions(): FilterOptions {
    const db = this.db;
    return {
      locale: this.plugin.formatContext().locale,
      lookups: db
        ? lookupResolver(db, (rel) => {
            const target = rel.relation?.target;
            return target ? (this.relatedFor(target)?.db ?? null) : null;
          })
        : undefined,
      relationTitles: (field) => {
        const target = field.relation?.target;
        if (!target) return null;
        let map = this.titleMaps.get(target);
        if (!map) {
          const rel = this.relatedFor(target);
          if (!rel) return null;
          const fmt = this.plugin.formatContext();
          map = new Map();
          for (let r = 0; r < rel.db.size; r++)
            map.set(rel.db.idOf(r), rel.db.title(r, fmt, field.relation?.displayField));
          this.titleMaps.set(target, map);
        }
        return map;
      },
    };
  }

  private computeFilter(): void {
    const db = this.db;
    this.filter = db ? cleanFilter(this.filter, filterKeys(db)) : null;
    this.filterMatch =
      db && this.filter ? new Set(filterRecords(db, this.filter, this.filterOptions())) : null;
  }

  /** Rows shown while filtering (matches and kept rows, in file order); null without a filter. */
  private visibleRows(): number[] | null {
    const db = this.db;
    const match = this.filterMatch;
    if (!db || !match) return null;
    const rows = new Set(match);
    for (const r of this.keep) if (r < db.size) rows.add(r);
    return [...rows].sort((a, b) => a - b);
  }

  /** Rows the card and form step through. */
  private navRows(): number[] {
    return this.visibleRows() ?? [...Array(this.db?.size ?? 0).keys()];
  }

  private keepRow(row: number): void {
    if (this.filter) this.keep.add(row);
  }

  /** Moves kept rows at or after `from` by `by` (rows inserted or deleted). */
  private shiftKept(from: number, by: number): void {
    this.keep = new Set([...this.keep].map((r) => (r >= from ? r + by : r)));
  }

  private setFilter(next: RecordFilter | null): void {
    this.filter = next && next.items.length ? next : null;
    this.keep.clear();
    this.computeFilter();
    const rows = this.visibleRows();
    if (this.mode !== "table" && rows && rows.length && !rows.includes(this.row))
      this.row = rows[0];
    if (this.search) this.search.update();
    this.render();
  }

  private openFilter(key: string, anchor: HTMLElement): void {
    const field = this.db?.field(key);
    const ctx = this.context();
    const same = this.popover?.key === key;
    this.popover?.close();
    if (!field || !ctx || same) return;
    this.popover = new FilterPopover(
      this.contentEl,
      anchor,
      field,
      {
        ctx,
        condition: (k) => columnCondition(this.filter, k),
        set: (k, c) => this.setFilter(setColumnCondition(this.filter, k, c)),
      },
      () => (this.popover = null),
    );
  }

  /** The toolbar's filter button: pick a field, or clear / restore. */
  private filterMenu(anchor: HTMLElement): void {
    const db = this.db;
    if (!db) return;
    const menu = new Menu();
    for (const f of db.schema.fields) {
      menu.addItem((i) =>
        i
          .setTitle(fieldLabel(f))
          .setIcon(TYPE_INFO[f.type].icon)
          .setChecked(!!columnCondition(this.filter, f.key))
          .onClick(() => this.openFilter(f.key, anchor)),
      );
    }
    const view = this.activeView();
    const pinned = this.savedState().filter;
    if (this.filter || (pinned && !sameFilter(pinned, this.filter))) menu.addSeparator();
    if (pinned && !sameFilter(pinned, this.filter)) {
      menu.addItem((i) =>
        i
          .setTitle(view ? "Restore the segment's filter" : "Restore pinned filter")
          .setIcon(view ? "layers" : "pin")
          .onClick(() => this.setFilter(cleanFilter(pinned, filterKeys(db)))),
      );
    }
    if (this.filter) {
      menu.addItem((i) =>
        i
          .setTitle("Clear filter")
          .setIcon("filter-x")
          .onClick(() => this.setFilter(null)),
      );
    }
    const r = anchor.getBoundingClientRect();
    menu.showAtPosition({ x: r.left, y: r.bottom });
  }

  private renderFilterBar(): void {
    this.filterEl.empty();
    const db = this.db;
    const filter = this.filter;
    const rows = this.visibleRows();
    if (!db || !filter || !rows) return;
    const fmt = this.plugin.formatContext();
    const titles = this.filterOptions().relationTitles;
    const view = this.activeView();
    renderFilterBar(this.filterEl, {
      filter,
      db,
      fmt,
      title: (f: FieldSchema, id: string) => titles?.(f)?.get(id),
      field: (key) => {
        const f = db.field(key);
        const ctx = f?.type === "lookup" ? this.context() : null;
        return f && ctx ? filterFieldOf(ctx, f) : f;
      },
      shown: rows.length,
      total: db.size,
      pinned: sameFilter(filter, view ? this.savedState().filter : db.schema.filter),
      view: view?.name,
      collapsed: this.filterCollapsed(),
      toggle: () => {
        filterbarCollapsed = !this.filterCollapsed();
        if (requireApiVersion("1.8.7")) {
          this.app.saveLocalStorage(FILTERBAR_COLLAPSED, filterbarCollapsed);
        }
        this.renderFilterBar();
      },
      edit: (key, anchor) => this.openFilter(key, anchor),
      remove: (index) => {
        const items = filter.items.filter((_, i) => i !== index);
        this.setFilter({ join: filter.join, items });
      },
      setJoin: (join) => this.setFilter({ ...filter, join }),
      pin: () => this.pinFilter(),
      unpin: () => {
        delete db.schema.filter;
        this.changed();
        this.render();
      },
      clear: () => this.setFilter(null),
    });
  }

  /**
   * Whether the filter bar is folded to one line: the choice last made on
   * this device, else folded on phones, where room for records is scarce.
   */
  private filterCollapsed(): boolean {
    if (filterbarCollapsed === null && requireApiVersion("1.8.7")) {
      const saved: unknown = this.app.loadLocalStorage(FILTERBAR_COLLAPSED);
      if (typeof saved === "boolean") filterbarCollapsed = saved;
    }
    return filterbarCollapsed ?? Platform.isPhone;
  }

  /** Keeps the active filter in the database's configuration line. */
  private pinFilter(): void {
    const db = this.db;
    if (!db || !this.filter) return;
    db.schema.filter = cloneFilter(this.filter);
    if (!db.schemaStored && !this.plugin.settings.storeSchemaOnSave) {
      new Notice(
        "The filter is kept while the file is open. To keep it in the file, turn on “Store the configuration in the CSV” in the settings.",
      );
    } else new Notice("Filter pinned — it applies whenever this database opens.");
    this.changed();
    this.render();
  }

  // --- Table views -------------------------------------------------------------------

  /** The selected saved view; null for “All fields”. */
  private activeView(): TableView | null {
    return this.db ? findView(this.db.schema, this.viewId) : null;
  }

  /** What the selected view stores: columns, filter and sort. */
  private savedState(): TableViewState {
    if (!this.db) return { columns: [], filter: null, sort: [], board: null };
    return viewState(this.db.schema, this.activeView());
  }

  /** What the table shows now. */
  private tableState(): TableViewState {
    return {
      columns: this.columns ?? this.savedState().columns,
      filter: this.filter,
      sort: this.sort,
      board: this.board,
    };
  }

  /**
   * Selects a view without rendering: its columns, its sort and its filter,
   * which becomes the active filter (“All fields” brings the pinned filter).
   */
  private applyView(id: string | null): void {
    const db = this.db;
    if (!db) return;
    this.viewId = findView(db.schema, id) ? id : null;
    const saved = this.savedState();
    this.columns = null;
    this.sort = saved.sort;
    this.board = saved.board;
    this.filter = cleanFilter(saved.filter, filterKeys(db));
  }

  private selectView(id: string | null): void {
    this.popover?.close();
    // Another view ends the group form.
    if (id !== this.viewId) {
      this.group = false;
      this.unlocked.clear();
    }
    this.applyView(id);
    this.setFilter(this.filter);
    this.app.workspace.requestSaveLayout();
  }

  private renderViewBar(): void {
    this.viewEl.empty();
    const db = this.db;
    if (!db || this.mode !== "table") return;
    const state = this.tableState();
    const active = this.activeView();
    renderTableViewBar(this.viewEl, {
      views: db.schema.views ?? [],
      active,
      defaultView: db.schema.defaultView,
      modified: isModified(db.schema, active, state),
      shown: columnFields(db.schema, state.columns).length,
      total: db.schema.fields.length,
      select: (id) => this.selectView(id),
      saveAsNew: () => void this.saveViewAs(),
      update: () => this.updateView(),
      revert: () => this.selectView(this.viewId),
      chooseColumns: () => void this.pickColumns(),
      sortLevels: state.sort.length,
      chooseSort: () => void this.pickSort(),
      board: state.board ? (db.field(state.board) ?? null) : null,
      boardFields: db.schema.fields.filter(isGroupable),
      setBoard: (key) => {
        this.board = key;
        this.render();
      },
      rename: () => void this.renameView(),
      remove: () => void this.removeView(),
      setDefault: (id) => this.setDefaultView(id),
      editDefaults: () => void this.editViewDefaults(),
    });
  }

  /** Saves a change to the views (the configuration line only) and says so. */
  private viewsChanged(message: string): void {
    const db = this.db;
    if (!db) return;
    if (!db.schemaStored && !this.plugin.settings.storeSchemaOnSave) {
      new Notice(
        "Views are kept while the file is open. To keep them in the file, turn on “Store the configuration in the CSV” in the settings.",
      );
    } else new Notice(message);
    this.changed();
    this.render();
    this.app.workspace.requestSaveLayout();
  }

  private async saveViewAs(): Promise<void> {
    const db = this.db;
    if (!db) return;
    const name = await askName(this.app, {
      title: "Save as new segment",
      label: "Name of the segment",
      placeholder: "Open deals",
      submit: "Save segment",
      check: (n) => viewNameProblem(db.schema, n),
    });
    if (!name || this.db !== db) return;
    const view = captureView(db.schema, newViewId(db.schema), name, this.tableState());
    saveView(db.schema, view);
    this.viewId = view.id;
    this.columns = null;
    this.viewsChanged(`Segment “${view.name}” saved.`);
  }

  private updateView(): void {
    const db = this.db;
    const view = this.activeView();
    if (!db || !view) return;
    const updated = captureView(db.schema, view.id, view.name, this.tableState());
    // Updating keeps the segment's looks, pin and defaults.
    const { defaults, icon, color, description, pinned } = view;
    Object.assign(updated, {
      ...(defaults ? { defaults: { ...defaults } } : {}),
      ...(icon ? { icon } : {}),
      ...(color ? { color } : {}),
      ...(description ? { description } : {}),
      ...(pinned ? { pinned } : {}),
    });
    saveView(db.schema, updated);
    this.columns = null;
    this.viewsChanged(`Segment “${view.name}” updated.`);
  }

  /** The values new records of the selected view (its group) start with. */
  private async editViewDefaults(): Promise<void> {
    const db = this.db;
    const view = this.activeView();
    if (!db || !view) return;
    const next = await askViewDefaults(this.app, db.schema, view.name, view.defaults ?? {});
    if (!next || this.db !== db) return;
    if (Object.keys(next).length) view.defaults = next;
    else delete view.defaults;
    this.viewsChanged(`Defaults of “${view.name}” saved.`);
  }

  private async renameView(): Promise<void> {
    const db = this.db;
    const view = this.activeView();
    if (!db || !view) return;
    const name = await askName(this.app, {
      title: "Rename segment",
      label: "Name of the segment",
      value: view.name,
      submit: "Rename",
      check: (n) => viewNameProblem(db.schema, n, view.id),
    });
    if (!name || name === view.name || this.db !== db) return;
    view.name = name;
    this.viewsChanged(`Segment renamed to “${name}”.`);
  }

  private async removeView(): Promise<void> {
    const db = this.db;
    const view = this.activeView();
    if (!db || !view) return;
    const ok = await confirm(
      this.app,
      `Delete the segment “${view.name}”?`,
      "Its columns, filter and sort are forgotten. The records stay as they are.",
      [
        { id: "cancel", label: "Cancel" },
        { id: "delete", label: "Delete", warning: true },
      ],
    );
    if (ok !== "delete" || this.db !== db) return;
    deleteView(db.schema, view.id);
    this.applyView(null);
    this.keep.clear();
    this.viewsChanged(`Segment “${view.name}” deleted.`);
  }

  private setDefaultView(id: string | null): void {
    const db = this.db;
    if (!db) return;
    const view = findView(db.schema, id);
    if (view) db.schema.defaultView = view.id;
    else delete db.schema.defaultView;
    this.viewsChanged(`The database now opens with “${view?.name ?? ALL_FIELDS}”.`);
  }

  private async pickColumns(): Promise<void> {
    const db = this.db;
    if (!db) return;
    const picked = await chooseColumns(this.app, db.schema.fields, this.tableState().columns);
    if (!picked || this.db !== db) return;
    this.columns = picked;
    this.render();
  }

  private async pickSort(): Promise<void> {
    const db = this.db;
    if (!db) return;
    const fields = columnFields(db.schema, this.tableState().columns);
    const picked = await chooseSort(this.app, fields, this.sort);
    if (!picked || this.db !== db) return;
    this.sort = picked;
    this.render();
  }

  /** Card and form when the filter leaves no record. */
  private renderNoMatch(): void {
    const empty = this.bodyEl.createDiv({ cls: "csvd-empty csvd-filter-nomatch" });
    setIcon(empty.createDiv({ cls: "csvd-empty-icon" }), "filter-x");
    empty.createDiv({ cls: "csvd-empty-title", text: "No records match the filter" });
    empty.createDiv({
      cls: "csvd-empty-text",
      text: `${this.db?.size ?? 0} records are hidden. Change or clear the filter to see them.`,
    });
    const b = empty.createEl("button", { cls: "mod-cta", text: "Clear filter" });
    b.addEventListener("click", () => this.setFilter(null));
  }

  // --- Modes, search, layout -------------------------------------------------------

  setMode(mode: ViewMode): void {
    void (async () => {
      if (mode !== "form" && !(await this.leaveDraft())) return;
      this.popover?.close();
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
    if (this.draftIsNew || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
    const rows = this.navRows();
    const i = rows.indexOf(this.row);
    const next = e.key === "ArrowRight" ? rows[i + 1] : i > 0 ? rows[i - 1] : undefined;
    if (next !== undefined) void this.showRecord(next);
  }

  onPaneMenu(menu: Menu, source: string): void {
    if (isCsv(this.file)) this.plugin.addDatabaseMenuItems(menu, this.file, this);
    super.onPaneMenu(menu, source);
  }
}
