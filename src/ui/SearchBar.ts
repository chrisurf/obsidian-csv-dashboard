/**
 * Search across all fields with autocomplete, a match counter and
 * previous/next. The view decides what “go to a match” means (scroll to a
 * table row or show the record).
 */

import { setIcon } from "obsidian";
import { Database, SearchHit } from "../data/database";
import { FormatContext } from "../schema/format";

export interface SearchBarOptions {
  db: () => Database;
  fmt: () => FormatContext;
  /** Rows the search is limited to (an active filter), or null for all. */
  rows?: () => Set<number> | null;
  /** Show a record (a match was chosen or stepped to). */
  onGo: (row: number) => void;
  /** The set of matching rows changed (null = search cleared). */
  onMatches?: (rows: number[] | null) => void;
  onClose: () => void;
}

export class SearchBar {
  el: HTMLElement;
  private input: HTMLInputElement;
  private counter: HTMLElement;
  private list: HTMLElement;
  private hits: SearchHit[] = [];
  /** Index of the current match in `hits`. */
  private current = -1;
  /** Highlighted suggestion while the list is open. */
  private active = -1;

  constructor(
    parent: HTMLElement,
    private opts: SearchBarOptions,
  ) {
    this.el = parent.createDiv({ cls: "csvd-search" });
    const box = this.el.createDiv({ cls: "csvd-search-box" });
    setIcon(box.createSpan({ cls: "csvd-search-icon" }), "search");
    this.input = box.createEl("input", {
      cls: "csvd-search-input",
      type: "search",
      attr: {
        placeholder: "Search records…",
        "aria-label": "Search records",
        enterkeyhint: "search",
      },
    });
    this.counter = box.createSpan({ cls: "csvd-search-count" });
    const prev = this.button(box, "chevron-up", "Previous match", () => this.step(-1));
    const next = this.button(box, "chevron-down", "Next match", () => this.step(1));
    prev.addClass("csvd-search-step");
    next.addClass("csvd-search-step");
    this.button(box, "x", "Close search", () => this.opts.onClose());
    this.list = this.el.createDiv({
      cls: "csvd-search-list csvd-hidden",
      attr: { role: "listbox" },
    });

    this.input.addEventListener("input", () => this.update());
    this.input.addEventListener("keydown", (e) => this.onKey(e));
    this.input.addEventListener("focus", () => this.hits.length && this.showList());
    this.input.addEventListener("blur", () => window.setTimeout(() => this.hideList(), 150));
  }

  private button(parent: HTMLElement, icon: string, label: string, fn: () => void): HTMLElement {
    const b = parent.createEl("button", {
      cls: "clickable-icon csvd-search-btn",
      attr: { "aria-label": label, type: "button" },
    });
    setIcon(b, icon);
    b.addEventListener("click", fn);
    return b;
  }

  get query(): string {
    return this.input.value;
  }

  focus(): void {
    this.input.focus();
    this.input.select();
  }

  /** Re-runs the search (e.g. after the data changed). */
  update(): void {
    const q = this.input.value.trim();
    this.hits = q ? this.opts.db().search(q, this.opts.fmt()) : [];
    const only = this.opts.rows?.();
    if (only) this.hits = this.hits.filter((h) => only.has(h.row));
    this.current = -1;
    this.active = this.hits.length ? 0 : -1;
    this.renderCount();
    this.renderList();
    this.opts.onMatches?.(q ? this.hits.map((h) => h.row).sort((a, b) => a - b) : null);
  }

  private renderCount(): void {
    const q = this.input.value.trim();
    this.el.toggleClass("has-query", !!q);
    if (!q) return this.counter.setText("");
    const n = this.hits.length;
    if (n === 0) this.counter.setText("No matches");
    else if (this.current >= 0) this.counter.setText(`${this.current + 1} of ${n}`);
    else this.counter.setText(`${n} ${n === 1 ? "match" : "matches"}`);
    this.counter.toggleClass("is-empty", n === 0);
  }

  private renderList(): void {
    this.list.empty();
    if (!this.hits.length) return this.hideList();
    const db = this.opts.db();
    const fmt = this.opts.fmt();
    this.hits.slice(0, 8).forEach((h, i) => {
      const item = this.list.createDiv({ cls: "csvd-search-item", attr: { role: "option" } });
      item.toggleClass("is-active", i === this.active);
      item.createDiv({ cls: "csvd-search-item-title", text: db.title(h.row, fmt) });
      if (h.key !== db.schema.titleField)
        item.createDiv({ cls: "csvd-search-item-snippet", text: h.snippet });
      item.addEventListener("mousedown", (e) => {
        e.preventDefault();
        this.go(i);
      });
    });
    if (this.hits.length > 8) {
      this.list.createDiv({
        cls: "csvd-search-more",
        text: `${this.hits.length - 8} more — use the arrows to step through all`,
      });
    }
    if (activeDocument.activeElement === this.input) this.showList();
  }

  private showList(): void {
    if (this.hits.length) this.list.removeClass("csvd-hidden");
  }

  private hideList(): void {
    this.list.addClass("csvd-hidden");
  }

  private go(index: number): void {
    const h = this.hits[index];
    if (!h) return;
    this.current = index;
    this.renderCount();
    this.hideList();
    this.opts.onGo(h.row);
  }

  /** Steps to the previous/next match (in record order, wrapping). */
  step(dir: 1 | -1): void {
    if (!this.hits.length) return;
    const n = this.hits.length;
    this.go(this.current < 0 ? (dir === 1 ? 0 : n - 1) : (this.current + dir + n) % n);
  }

  private onKey(e: KeyboardEvent): void {
    const open = !this.list.hasClass("csvd-hidden");
    if (e.key === "ArrowDown" && open) {
      e.preventDefault();
      this.active = Math.min(this.active + 1, Math.min(this.hits.length, 8) - 1);
      this.renderList();
    } else if (e.key === "ArrowUp" && open) {
      e.preventDefault();
      this.active = Math.max(this.active - 1, 0);
      this.renderList();
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (open && this.active >= 0) this.go(this.active);
      else this.step(e.shiftKey ? -1 : 1);
    } else if (e.key === "Escape") {
      e.preventDefault();
      if (open) this.hideList();
      else this.opts.onClose();
    }
  }
}
