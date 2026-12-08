/**
 * The field configurator: a large modal with the field list on the left and
 * the details of the selected field (or the database settings) on the right.
 * On phones and narrow windows the list comes first and a tap opens the
 * details with a back button.
 *
 * Everything edits a draft; the file is only written on Save.
 */

import {
  ButtonComponent,
  DropdownComponent,
  Modal,
  Notice,
  Platform,
  setIcon,
  TFile,
} from "obsidian";
import Sortable from "sortablejs";
import { Database } from "../data/database";
import type WidgetBasePlugin from "../plugin";
import { FIELD_TYPES, FieldType, fieldLabel, TYPE_INFO } from "../schema/types";
import { applyDraft } from "./apply";
import { confirmAction } from "./confirm";
import { renderDatabaseDetails } from "./databaseDetails";
import {
  addField,
  cloneJson,
  createDraft,
  DraftField,
  draftProblems,
  findField,
  keyError,
  moveField,
  redetect,
  SchemaDraft,
  snapshot,
} from "./draft";
import { renderFieldDetails } from "./fieldDetails";
import { EditorHost } from "./host";

export class SchemaEditorModal extends Modal implements EditorHost {
  draft: SchemaDraft;
  private initial: string;
  private selected: number | "db" = "db";
  private showingDetails = false;
  private discardConfirmed = false;
  private confirming = false;
  private saving = false;

  private rootEl!: HTMLElement;
  private listEl!: HTMLElement;
  private detailEl!: HTMLElement;
  private problemsEl!: HTMLElement;
  private stateEl!: HTMLElement;
  private saveButton!: ButtonComponent;
  private sortable?: Sortable;
  private detailCleanup?: () => void;

  constructor(
    public plugin: WidgetBasePlugin,
    public file: TFile,
    public db: Database,
  ) {
    super(plugin.app);
    this.draft = createDraft(db);
    this.initial = snapshot(this.draft);
  }

  // --- Lifecycle ----------------------------------------------------------------

  onOpen(): void {
    this.modalEl.addClass("wb-se-modal");
    this.setTitle(`Fields of ${this.db.schema.name?.trim() || this.file.basename}`);
    this.contentEl.empty();
    this.rootEl = this.contentEl.createDiv("wb-se");
    if (Platform.isPhone) this.rootEl.addClass("is-phone");

    const panes = this.rootEl.createDiv("wb-se-panes");
    const listPane = panes.createDiv("wb-se-list-pane");
    this.listEl = listPane.createDiv("wb-se-list");
    this.renderListTools(listPane);
    this.detailEl = panes.createDiv("wb-se-detail-pane");

    const footer = this.rootEl.createDiv("wb-se-footer");
    this.problemsEl = footer.createDiv("wb-se-problems");
    this.stateEl = footer.createDiv("wb-se-state");
    const buttons = footer.createDiv("wb-se-buttons");
    new ButtonComponent(buttons).setButtonText("Cancel").onClick(() => this.close());
    this.saveButton = new ButtonComponent(buttons)
      .setButtonText("Save")
      .setCta()
      .onClick(() => void this.save());

    this.renderList();
    this.renderDetails();
    this.updateFooter();
  }

  onClose(): void {
    this.sortable?.destroy();
    this.detailCleanup?.();
    this.contentEl.empty();
  }

  /** Asks before throwing away unsaved changes (Esc, ×, Cancel). */
  close(): void {
    if (this.discardConfirmed || this.saving || !this.isDirty()) {
      super.close();
      return;
    }
    if (this.confirming) return;
    this.confirming = true;
    void confirmAction(
      this.app,
      "Discard changes?",
      "Your changes to the fields have not been saved.",
      "Discard",
      true,
    ).then((ok) => {
      this.confirming = false;
      if (!ok) return;
      this.discardConfirmed = true;
      this.close();
    });
  }

  private isDirty(): boolean {
    return snapshot(this.draft) !== this.initial;
  }

  // --- EditorHost -----------------------------------------------------------------

  changed(list = false): void {
    if (list) this.renderList();
    this.updateFooter();
  }

  refreshDetails(): void {
    this.renderDetails();
  }

  select(target: number | "db"): void {
    this.selected = target;
    this.showingDetails = true;
    this.listEl.querySelectorAll(".wb-se-row").forEach((row) => {
      row.toggleClass("is-selected", row.getAttr("data-uid") === String(target));
    });
    this.renderDetails();
  }

  // --- List ---------------------------------------------------------------------

  private renderList(): void {
    const scroll = this.listEl.scrollTop;
    this.sortable?.destroy();
    this.listEl.empty();
    const problems = new Set(draftProblems(this.draft).map((p) => p.uid));

    // The database entry.
    const dbRow = this.listEl.createDiv({
      cls: "wb-se-row wb-se-db-row",
      attr: { "data-uid": "db" },
    });
    dbRow.toggleClass("is-selected", this.selected === "db");
    const dbIcon = dbRow.createSpan("wb-se-row-icon");
    setIcon(dbIcon, this.draft.settings.icon?.trim() || "database");
    if (dbIcon.childElementCount === 0) setIcon(dbIcon, "database");
    const dbText = dbRow.createDiv("wb-se-row-text");
    dbText.createDiv({ cls: "wb-se-row-label", text: "Database" });
    dbText.createDiv({ cls: "wb-se-row-key", text: "Name, icon, ID and title" });
    this.onActivate(dbRow, () => this.select("db"));

    const heading = this.listEl.createDiv("wb-se-list-heading");
    heading.setText(`Fields (${this.draft.fields.length})`);

    const fieldsEl = this.listEl.createDiv("wb-se-fields");
    for (const df of this.draft.fields) this.renderRow(fieldsEl, df, problems.has(df.uid));
    if (this.draft.fields.length === 0)
      fieldsEl.createDiv({ cls: "wb-se-empty", text: "No fields." });

    this.sortable = Sortable.create(fieldsEl, {
      handle: ".wb-se-handle",
      draggable: ".wb-se-row",
      animation: 150,
      onEnd: (evt) => {
        const from = evt.oldIndex ?? -1;
        const to = evt.newIndex ?? -1;
        if (from < 0 || to < 0 || from === to) return;
        moveField(this.draft, from, to);
        this.updateFooter();
      },
    });
    this.listEl.scrollTop = scroll;
  }

  private renderRow(parent: HTMLElement, df: DraftField, hasProblem: boolean): void {
    const f = df.field;
    const row = parent.createDiv({ cls: "wb-se-row", attr: { "data-uid": String(df.uid) } });
    row.toggleClass("is-selected", this.selected === df.uid);
    row.toggleClass("is-invalid", hasProblem);

    const handle = row.createSpan({
      cls: "wb-se-handle",
      attr: { "aria-label": "Drag to reorder" },
    });
    setIcon(handle, "grip-vertical");
    const icon = row.createSpan({
      cls: "wb-se-row-icon",
      attr: { "aria-label": TYPE_INFO[f.type].label },
    });
    setIcon(icon, TYPE_INFO[f.type].icon);

    const text = row.createDiv("wb-se-row-text");
    text.createDiv({ cls: "wb-se-row-label", text: fieldLabel(f) || "Untitled field" });
    if (f.label?.trim() && f.label.trim() !== f.key)
      text.createDiv({ cls: "wb-se-row-key", text: f.key });

    const badges = row.createDiv("wb-se-badges");
    const badge = (label: string, cls = "") =>
      badges.createSpan({ cls: `wb-se-badge ${cls}`.trim(), text: label });
    if (hasProblem) {
      const warn = badges.createSpan({
        cls: "wb-se-badge-icon is-error",
        attr: { "aria-label": "Needs attention" },
      });
      setIcon(warn, "alert-triangle");
    }
    if (df.origKey === null) badge("New", "is-accent");
    else if (df.origKey !== f.key) badge("Renamed", "is-accent");
    if (f.required) badge("Required");
    const hidden = (["table", "form", "card"] as const).filter((v) => !f.visible[v]);
    if (hidden.length === 3) badge("Hidden", "is-muted");
    else if (hidden.length > 0) badge(`No ${hidden.join(", ")}`, "is-muted");

    this.onActivate(row, () => this.select(df.uid), ".wb-se-handle");
  }

  /** Click and Enter/Space activate a row (except on its drag handle). */
  private onActivate(el: HTMLElement, fn: () => void, ignore?: string): void {
    el.tabIndex = 0;
    el.setAttr("role", "button");
    el.addEventListener("click", (e) => {
      if (ignore && e.target instanceof Element && e.target.closest(ignore)) return;
      fn();
    });
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        fn();
      }
    });
  }

  private renderListTools(pane: HTMLElement): void {
    const tools = pane.createDiv("wb-se-list-tools");
    const addRow = tools.createDiv("wb-se-add");
    const nameInput = addRow.createEl("input", {
      cls: "wb-se-add-name",
      attr: { type: "text", placeholder: "New field name", "aria-label": "New field name" },
    });
    const typeDropdown = new DropdownComponent(addRow);
    for (const t of FIELD_TYPES) typeDropdown.addOption(t, TYPE_INFO[t].label);
    typeDropdown.setValue("text");
    typeDropdown.selectEl.addClass("wb-se-add-type");
    const error = tools.createDiv("wb-se-error");

    const add = () => {
      const key = nameInput.value.trim();
      const err = keyError(this.draft, null, key);
      error.setText(err ?? "");
      nameInput.toggleClass("is-invalid", !!err);
      if (err) {
        nameInput.focus();
        return;
      }
      const df = addField(this.draft, key, typeDropdown.getValue() as FieldType);
      nameInput.value = "";
      this.renderList();
      this.updateFooter();
      this.select(df.uid);
      this.listEl.querySelector(`[data-uid="${df.uid}"]`)?.scrollIntoView({ block: "nearest" });
    };
    nameInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        add();
      }
    });
    nameInput.addEventListener("input", () => {
      error.setText("");
      nameInput.removeClass("is-invalid");
    });
    new ButtonComponent(addRow)
      .setIcon("plus")
      .setTooltip("Add field")
      .onClick(add)
      .buttonEl.addClass("wb-se-add-button");

    new ButtonComponent(tools)
      .setButtonText("Detect types again")
      .setTooltip("Guess the type of every column from its values")
      .onClick(() => void this.detectAgain())
      .buttonEl.addClass("wb-se-detect");
  }

  private async detectAgain(): Promise<void> {
    const ok = await confirmAction(
      this.app,
      "Detect types again?",
      "The type and format of every column are guessed again from the values in the file. Column names, labels, help texts and visibility are kept. Nothing is written until you save.",
      "Detect",
    );
    if (!ok) return;
    const opts = await this.plugin.store.detectOptions(this.file);
    redetect(this.draft, this.db, opts);
    this.renderList();
    this.renderDetails();
    this.updateFooter();
    new Notice("Types detected again. Review them and save.");
  }

  // --- Details ------------------------------------------------------------------

  private renderDetails(): void {
    this.detailCleanup?.();
    this.detailCleanup = undefined;
    const scroll = this.detailEl.scrollTop;
    const sameTarget = this.detailEl.getAttr("data-uid") === String(this.selected);
    this.detailEl.empty();
    this.rootEl.toggleClass("is-showing-details", this.showingDetails);

    const back = this.detailEl.createEl("button", { cls: "wb-se-back" });
    setIcon(back.createSpan(), "chevron-left");
    back.createSpan({ text: "All fields" });
    back.addEventListener("click", () => {
      this.showingDetails = false;
      this.rootEl.removeClass("is-showing-details");
    });

    const body = this.detailEl.createDiv("wb-se-detail");
    const df = this.selected === "db" ? undefined : findField(this.draft, this.selected);
    if (!df) {
      this.selected = "db";
      renderDatabaseDetails(this, body);
    } else {
      this.detailCleanup = renderFieldDetails(this, body, df);
    }
    this.detailEl.setAttr("data-uid", String(this.selected));
    this.detailEl.scrollTop = sameTarget ? scroll : 0;
  }

  // --- Footer and saving ----------------------------------------------------------

  private updateFooter(): void {
    const problems = draftProblems(this.draft);
    this.problemsEl.empty();
    if (problems.length > 0) {
      const first = problems[0];
      const link = this.problemsEl.createEl("button", { cls: "wb-se-problem" });
      setIcon(link.createSpan(), "alert-triangle");
      link.createSpan({
        text:
          problems.length > 1 ? `${first.message} (+${problems.length - 1} more)` : first.message,
      });
      link.addEventListener("click", () => this.select(first.uid ?? "db"));
    }
    const dirty = this.isDirty();
    this.stateEl.setText(dirty ? "Unsaved changes" : "");
    this.saveButton.setDisabled(problems.length > 0 || !dirty);
    this.saveButton.buttonEl.toggleClass("is-disabled", problems.length > 0 || !dirty);
  }

  private async save(): Promise<void> {
    if (this.saving || draftProblems(this.draft).length > 0) return;
    this.saving = true;
    this.saveButton.setDisabled(true);
    try {
      // Apply to a copy of the current state, so a failed save changes nothing.
      const current = await this.plugin.store.load(this.file);
      const next = new Database(
        cloneJson(current.header),
        cloneJson(current.rows),
        cloneJson(current.schema),
        { ...current.format },
        current.schemaStored,
      );
      applyDraft(next, this.draft);
      await this.plugin.store.save(this.file, next);
    } catch (e) {
      this.saving = false;
      this.updateFooter();
      new Notice(`Could not save the fields: ${e instanceof Error ? e.message : String(e)}`);
      return;
    }
    this.initial = snapshot(this.draft);
    this.close();
    new Notice("Fields saved");
  }
}
