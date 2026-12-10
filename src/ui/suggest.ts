/**
 * Pickers: choice values for an input, records of a database and files of the
 * vault. They use Obsidian's suggestion UI, which works well with touch.
 */

import {
  AbstractInputSuggest,
  App,
  FuzzySuggestModal,
  SuggestModal,
  TFile,
  setIcon,
} from "obsidian";
import { Database } from "../data/database";
import { FormatContext, displayValue, mediaKind, normalizeText } from "../schema/format";
import { ChoiceOption } from "../schema/types";
import { hasExactName } from "../data/linkRecords";
import { MediaKind } from "./media";

interface ChoiceItem {
  value: string;
  color?: string;
  create?: boolean;
}

/** Suggestions for a choice input: known values, plus “Create …” when allowed. */
export class ChoiceSuggest extends AbstractInputSuggest<ChoiceItem> {
  constructor(
    app: App,
    private input: HTMLInputElement,
    private options: () => ChoiceOption[],
    private allowNew: boolean,
    private onPick: (value: string) => void,
    private exclude: () => string[] = () => [],
  ) {
    super(app, input);
  }

  protected getSuggestions(query: string): ChoiceItem[] {
    const q = normalizeText(query.trim());
    const taken = new Set(this.exclude());
    const items: ChoiceItem[] = this.options()
      .filter((o) => !taken.has(o.value))
      .filter((o) => !q || normalizeText(o.value).includes(q))
      .map((o) => ({ value: o.value, color: o.color }));
    const exact = this.options().some((o) => normalizeText(o.value) === q);
    if (this.allowNew && q && !exact) items.push({ value: query.trim(), create: true });
    return items;
  }

  renderSuggestion(item: ChoiceItem, el: HTMLElement): void {
    el.addClass("csvd-choice-suggestion");
    if (item.create) {
      setIcon(el.createSpan({ cls: "csvd-choice-create-icon" }), "plus");
      el.createSpan({ text: `Create “${item.value}”` });
      return;
    }
    const chip = el.createSpan({ cls: "csvd-chip", text: item.value });
    if (item.color) chip.dataset.color = item.color;
  }

  selectSuggestion(item: ChoiceItem): void {
    this.onPick(item.value);
    this.close();
  }
}

/** Stands for "Create “…”" / "New …" in the record picker. */
const CREATE = -1;

export interface RecordPickerOptions {
  db: Database;
  fmt: FormatContext;
  /** The field shown as a record's name (a relation's "Shown field"); default: the title. */
  displayField?: string;
  /** Records not offered (already linked). Asked again after every pick. */
  hide?: (row: number) => boolean;
  /** A note under a record's name, such as "Linked to Fizz Lab". */
  note?: (row: number) => string | undefined;
  onPick(row: number): void | Promise<void>;
  /** Offers to create a record: "New …" on top, or the typed name last when nothing matches exactly. */
  onCreate?: (query: string) => void;
  /** The create item while nothing is typed ("New collaboration"); none when unset. */
  newLabel?: string;
  /**
   * Several in a row: Shift-click or Shift+Enter links and keeps the search
   * open; on touch, a "Link several" switch does the same.
   */
  several?: boolean;
  placeholder?: string;
}

/**
 * The one record picker — the relation input of the form, a relation cell
 * of the table and "Link existing" on a card all use it, so it behaves the
 * same everywhere: search across all fields, the shown name (never the ID,
 * unless two records share a name and nothing else tells them apart), the
 * subtitle under it, and creating a record from the typed name.
 */
export class RecordPickerModal extends SuggestModal<number> {
  private query = "";
  private keepOpen = false;

  constructor(
    app: App,
    private o: RecordPickerOptions,
  ) {
    super(app);
    this.setPlaceholder(o.placeholder ?? `Search ${o.db.schema.name ?? "records"}…`);
    this.modalEl.addClass("csvd-record-picker");
    if (o.several) {
      this.setInstructions([
        { command: "↵", purpose: "to link" },
        { command: "shift ↵", purpose: "to link and keep searching" },
        { command: "esc", purpose: "to close" },
      ]);
      this.scope.register(["Shift"], "Enter", (evt) => {
        evt.preventDefault();
        this.resultContainerEl
          .querySelector(".suggestion-item.is-selected")
          ?.dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey: true }));
        return false;
      });
      const label = this.modalEl.createEl("label", { cls: "csvd-picker-several" });
      const box = label.createEl("input", { type: "checkbox" });
      label.createSpan({ text: "Link several" });
      box.addEventListener("change", () => (this.keepOpen = box.checked));
    }
  }

  private name(row: number): string {
    return this.o.db.title(row, this.o.fmt, this.o.displayField);
  }

  getSuggestions(query: string): number[] {
    const db = this.o.db;
    this.query = query.trim();
    const rows = [...Array(db.size).keys()].filter((r) => !this.o.hide?.(r));
    let found = rows.slice(0, 100);
    if (this.query) {
      const hits = new Set(db.search(query, this.o.fmt).map((h) => h.row));
      found = rows.filter((r) => hits.has(r)).slice(0, 100);
    }
    if (this.o.onCreate) {
      const names = [...Array(db.size).keys()].map((r) => this.name(r));
      // Nothing typed: "New …" on top. Typed: matches first (Enter picks the
      // best one), "Create “…”" last, and only without an exact match.
      if (!this.query && this.o.newLabel) found.unshift(CREATE);
      else if (this.query && !hasExactName(names, this.query)) found.push(CREATE);
    }
    return found;
  }

  renderSuggestion(row: number, el: HTMLElement): void {
    if (row === CREATE) {
      el.addClass("csvd-choice-suggestion", "csvd-record-create");
      setIcon(el.createSpan({ cls: "csvd-choice-create-icon" }), "plus");
      el.createSpan({ text: this.query ? `Create “${this.query}”` : (this.o.newLabel ?? "") });
      return;
    }
    const db = this.o.db;
    el.addClass("csvd-record-suggestion");
    const name = this.name(row);
    el.createDiv({ cls: "csvd-record-suggestion-title", text: name });
    const sub = db.schema.subtitleField;
    const subField = sub ? db.field(sub) : undefined;
    const meta: string[] = [];
    if (subField && subField.type !== "relation" && subField.key !== this.o.displayField)
      meta.push(displayValue(db.get(row, subField.key), subField, this.o.fmt));
    if (!meta.some(Boolean) && this.sharesName(row, name)) meta.push(`#${db.idOf(row)}`);
    const note = this.o.note?.(row);
    if (note) meta.push(note);
    const text = meta.filter(Boolean).join(" · ");
    if (text) el.createDiv({ cls: "csvd-record-suggestion-meta", text });
  }

  /** Another record has the same name: then the ID is the only way to tell them apart. */
  private sharesName(row: number, name: string): boolean {
    for (let r = 0; r < this.o.db.size; r++) if (r !== row && this.name(r) === name) return true;
    return false;
  }

  selectSuggestion(row: number, evt: MouseEvent | KeyboardEvent): void {
    if (row !== CREATE && this.o.several && (evt.shiftKey || this.keepOpen)) {
      void Promise.resolve(this.o.onPick(row)).then(() => {
        this.inputEl.value = "";
        this.inputEl.dispatchEvent(new Event("input"));
        this.inputEl.focus();
      });
      return;
    }
    super.selectSuggestion(row, evt);
  }

  onChooseSuggestion(row: number): void {
    if (row === CREATE) this.o.onCreate?.(this.query);
    else void this.o.onPick(row);
  }
}

/** Picks a file from the vault, optionally only images/audio/video. */
export class FilePickModal extends FuzzySuggestModal<TFile> {
  constructor(
    app: App,
    private kind: MediaKind,
    private onPick: (file: TFile) => void,
  ) {
    super(app);
    this.setPlaceholder(
      kind === "file"
        ? "Choose a file…"
        : `Choose ${kind === "image" ? "an image" : `a ${kind} file`}…`,
    );
  }

  getItems(): TFile[] {
    const files = this.app.vault.getFiles();
    if (this.kind === "file") return files;
    return files.filter((f) => mediaKind(f.path) === this.kind);
  }

  getItemText(file: TFile): string {
    return file.path;
  }

  onChooseItem(file: TFile): void {
    this.onPick(file);
  }
}
