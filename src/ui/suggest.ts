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

/** Stands for "Create “…”" in the record picker. */
const CREATE = -1;

/**
 * Picks a record of a database (relations). With `onCreate`, a typed name
 * without an exact match offers to create a record with it.
 */
export class RecordSuggestModal extends SuggestModal<number> {
  private query = "";

  constructor(
    app: App,
    private db: Database,
    private fmt: FormatContext,
    private onPick: (row: number) => void,
    private displayField?: string,
    private exclude: Set<string> = new Set(),
    private onCreate?: (query: string) => void,
  ) {
    super(app);
    this.setPlaceholder(`Search ${db.schema.name ?? "records"}…`);
  }

  getSuggestions(query: string): number[] {
    this.query = query.trim();
    const rows = [...Array(this.db.size).keys()].filter((r) => !this.exclude.has(this.db.idOf(r)));
    let found = rows.slice(0, 100);
    if (this.query) {
      const hits = new Set(this.db.search(query, this.fmt).map((h) => h.row));
      found = rows.filter((r) => hits.has(r)).slice(0, 100);
    }
    if (this.onCreate && this.query) {
      const q = normalizeText(this.query);
      const exact = [...Array(this.db.size).keys()].some(
        (r) => normalizeText(this.db.title(r, this.fmt, this.displayField)) === q,
      );
      if (!exact) found.push(CREATE);
    }
    return found;
  }

  renderSuggestion(row: number, el: HTMLElement): void {
    if (row === CREATE) {
      el.addClass("csvd-choice-suggestion", "csvd-record-create");
      setIcon(el.createSpan({ cls: "csvd-choice-create-icon" }), "plus");
      el.createSpan({ text: `Create “${this.query}”` });
      return;
    }
    el.addClass("csvd-record-suggestion");
    el.createDiv({
      cls: "csvd-record-suggestion-title",
      text: this.db.title(row, this.fmt, this.displayField),
    });
    const sub = this.db.schema.subtitleField;
    const subField = sub ? this.db.field(sub) : undefined;
    const meta = [`#${this.db.idOf(row)}`];
    if (subField && subField.type !== "relation")
      meta.push(displayValue(this.db.get(row, subField.key), subField, this.fmt));
    el.createDiv({ cls: "csvd-record-suggestion-meta", text: meta.filter(Boolean).join(" · ") });
  }

  onChooseSuggestion(row: number): void {
    if (row === CREATE) this.onCreate?.(this.query);
    else this.onPick(row);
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
