/**
 * The table view: every record in rows, sortable columns, cells edited in
 * place (double click / Enter, or tap a selected cell on touch). Rows render
 * in chunks so large files stay fast.
 */

import { Menu, Notice, Platform, setIcon } from "obsidian";
import { fieldBoolean, splitList, storeBoolean } from "../schema/format";
import { FieldSchema, fieldLabel, TYPE_INFO } from "../schema/types";
import { withLink } from "../data/linkRecords";
import { clickSort, SortLevel, sortRows } from "../data/sort";
import { recordSortValue } from "./context";
import { renderLookup, renderValue } from "../ui/display";
import { createFieldInput } from "../ui/fieldInput";
import { RecordPickerModal } from "../ui/suggest";
import { ViewContext } from "./context";

const CHUNK = 150;
/** Types edited in a cell; the rest open the record in the form. */
const INLINE = new Set([
  "text",
  "number",
  "decimal",
  "currency",
  "percent",
  "date",
  "datetime",
  "time",
  "email",
  "phone",
  "url",
  "select",
  "rating",
]);

export interface TableHost {
  /** Columns of the selected table view; the fields shown in the table when unset. */
  columns?: FieldSchema[];
  /** Sort levels, first one first; empty when unsorted. */
  sort: SortLevel[];
  setSort(sort: SortLevel[]): void;
  /** Rows to show only (filter and search), or null for all. */
  filter: number[] | null;
  /** Rows shown although they don't match the filter (just added or edited). */
  outside: Set<number>;
  /** Columns with a filter. */
  filteredKeys: Set<string>;
  /** Opens the filter of a column under `anchor`. */
  openFilter(key: string, anchor: HTMLElement): void;
  /** Row to scroll to and highlight. */
  focusRow: number | null;
  /** Rows matching the search, highlighted. */
  matches: Set<number>;
  /** Saves a value; returns an error or null. */
  edit(row: number, key: string, value: string): string | null;
  open(row: number, mode: "card" | "form"): void;
  duplicate(row: number): void;
  remove(row: number): void;
  add(): void;
}

export class TableRenderer {
  private tbody!: HTMLElement;
  private order: number[] = [];
  private rendered = 0;
  private fields: FieldSchema[] = [];
  private selected: HTMLElement | null = null;
  private observer: IntersectionObserver | null = null;
  private scroller!: HTMLElement;

  constructor(
    private ctx: ViewContext,
    private host: TableHost,
  ) {}

  destroy(): void {
    this.observer?.disconnect();
    this.observer = null;
  }

  render(parent: HTMLElement): void {
    this.destroy();
    const { db } = this.ctx;
    this.fields = this.host.columns ?? db.schema.fields.filter((f) => f.visible.table);
    this.order = this.sortedRows();

    this.scroller = parent.createDiv({ cls: "csvd-table-scroll" });
    const table = this.scroller.createEl("table", { cls: "csvd-table" });
    const head = table.createEl("thead").createEl("tr");
    head.createEl("th", { cls: "csvd-th-num", text: "#" });
    for (const f of this.fields) {
      const th = head.createEl("th", { cls: `csvd-th csvd-type-${f.type}` });
      const inner = th.createDiv({ cls: "csvd-th-inner" });
      setIcon(inner.createSpan({ cls: "csvd-th-icon" }), TYPE_INFO[f.type].icon);
      inner.createSpan({ cls: "csvd-th-label", text: fieldLabel(f) });
      const levels = this.host.sort;
      const rank = levels.findIndex((l) => l.key === f.key);
      const sort = rank >= 0 ? levels[rank].dir : null;
      const ind = inner.createSpan({ cls: "csvd-th-sort" });
      if (sort) {
        setIcon(
          ind.createSpan({ cls: "csvd-th-sort-icon" }),
          sort === "asc" ? "arrow-up" : "arrow-down",
        );
        // With several levels the rank shows too: ↑1, ↓2.
        if (levels.length > 1) ind.createSpan({ cls: "csvd-th-sort-rank", text: String(rank + 1) });
        ind.setAttr(
          "aria-label",
          `Sorted ${sort === "asc" ? "ascending" : "descending"}${levels.length > 1 ? `, level ${rank + 1}` : ""}`,
        );
      }
      const filtered = this.host.filteredKeys.has(f.key);
      const funnel = inner.createEl("button", {
        cls: "csvd-th-filter clickable-icon",
        attr: { type: "button", "aria-label": `Filter by ${fieldLabel(f)}` },
      });
      setIcon(funnel, "filter");
      funnel.toggleClass("is-active", filtered);
      th.toggleClass("is-filtered", filtered);
      funnel.addEventListener("click", (e) => {
        e.stopPropagation();
        this.host.openFilter(f.key, th);
      });
      th.toggleClass("is-sorted", !!sort);
      th.setAttr(
        "aria-sort",
        sort === "asc" ? "ascending" : sort === "desc" ? "descending" : "none",
      );
      // Shift-click adds the column as a further sort level.
      th.setAttr("title", "Click to sort, Shift-click to sort by this too");
      th.addEventListener("click", (e) => {
        this.host.setSort(clickSort(levels, f.key, e.shiftKey));
      });
    }
    this.tbody = table.createEl("tbody");
    this.rendered = 0;
    this.renderMore();
    if (this.order.length === 0 && this.host.filter && db.size > 0) {
      this.tbody.createEl("tr", { cls: "csvd-table-none" }).createEl("td", {
        attr: { colspan: String(this.fields.length + 1) },
        text: "No records match.",
      });
    }

    const foot = parent.createDiv({ cls: "csvd-table-foot" });
    const add = foot.createEl("button", { cls: "csvd-table-add", attr: { type: "button" } });
    setIcon(add.createSpan(), "plus");
    add.createSpan({ text: `New ${db.schema.recordName?.toLowerCase() ?? "record"}` });
    add.addEventListener("click", () => this.host.add());
    const shown = this.order.length;
    foot.createSpan({
      cls: "csvd-table-count",
      text: this.host.filter
        ? `${shown} of ${db.size} records`
        : `${db.size} ${db.size === 1 ? "record" : "records"}`,
    });

    if (this.host.focusRow !== null) this.scrollToRow(this.host.focusRow);
  }

  private sortedRows(): number[] {
    const { db } = this.ctx;
    const rows = this.host.filter ?? [...Array(db.size).keys()];
    const levels = this.host.sort.filter((l) => db.field(l.key));
    return sortRows(rows, levels, (r, key) => recordSortValue(this.ctx, r, key));
  }

  private renderMore(): void {
    const end = Math.min(this.order.length, this.rendered + CHUNK);
    for (let i = this.rendered; i < end; i++) this.renderRow(this.order[i]);
    this.rendered = end;
    this.observer?.disconnect();
    if (this.rendered < this.order.length) {
      const sentinel = this.tbody.createEl("tr", { cls: "csvd-sentinel" });
      sentinel.createEl("td", {
        attr: { colspan: String(this.fields.length + 1) },
        text: "Loading more…",
      });
      this.observer = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          sentinel.remove();
          this.renderMore();
        }
      });
      this.observer.observe(sentinel);
    }
  }

  private renderRow(row: number): HTMLElement {
    const tr = this.tbody.createEl("tr", { cls: "csvd-tr" });
    tr.dataset.row = String(row);
    tr.toggleClass("is-match", this.host.matches.has(row));
    tr.toggleClass("is-focused", this.host.focusRow === row);
    if (this.host.outside.has(row)) {
      tr.addClass("is-outside-filter");
      tr.setAttr("title", "Doesn't match the filter — shown because you added or changed it");
    }

    const num = tr.createEl("td", { cls: "csvd-td-num" });
    num.createSpan({ cls: "csvd-row-num", text: String(row + 1) });
    const open = num.createEl("button", {
      cls: "csvd-row-open clickable-icon",
      attr: { "aria-label": "Open record", type: "button" },
    });
    setIcon(open, "maximize-2");
    open.addEventListener("click", (e) => {
      e.stopPropagation();
      this.host.open(row, "card");
    });

    for (const f of this.fields) {
      const td = tr.createEl("td", { cls: `csvd-td csvd-type-${f.type}` });
      td.dataset.key = f.key;
      this.paintCell(td, row, f);
      td.addEventListener("click", () => this.onCellClick(td, row, f));
      td.addEventListener("dblclick", () => this.startEdit(td, row, f));
    }
    tr.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      this.rowMenu(row).showAtMouseEvent(e);
    });
    return tr;
  }

  private paintCell(td: HTMLElement, row: number, f: FieldSchema): void {
    td.empty();
    const v = this.ctx.db.get(row, f.key);
    if (f.type === "boolean" && !f.readonly) {
      const b = fieldBoolean(v, f) ?? false;
      const box = td.createEl("input", {
        type: "checkbox",
        cls: "csvd-checkbox",
        attr: { "aria-label": fieldLabel(f) },
      });
      box.checked = b;
      box.addEventListener("click", (e) => e.stopPropagation());
      box.addEventListener("change", () => {
        this.host.edit(row, f.key, storeBoolean(box.checked, f));
      });
      return;
    }
    const inner = td.createDiv({ cls: "csvd-td-inner" });
    if (f.type === "lookup")
      renderLookup(this.ctx, inner, f, this.ctx.db.rows[row] ?? [], { compact: true });
    else renderValue(this.ctx, inner, f, v, { compact: true });
  }

  private onCellClick(td: HTMLElement, row: number, f: FieldSchema): void {
    if (td.hasClass("is-editing")) return;
    if (this.selected === td && (Platform.isMobile || Platform.isTablet)) {
      this.startEdit(td, row, f);
      return;
    }
    this.selected?.removeClass("is-selected");
    this.selected = td;
    td.addClass("is-selected");
  }

  /**
   * A relation cell opens the record search right away — the same one as
   * the form's. False when the linked database isn't loaded.
   */
  private pickRelation(td: HTMLElement, row: number, f: FieldSchema): boolean {
    const target = f.relation?.target ? this.ctx.related(f.relation.target) : null;
    if (!target) return false;
    const multiple = !!f.relation?.multiple;
    const ids = () => splitList(this.ctx.db.get(row, f.key));
    const link = (id: string) => {
      const err = this.host.edit(row, f.key, withLink(this.ctx.db.get(row, f.key), id, multiple));
      if (err) new Notice(err);
      else this.paintCell(td, row, f);
    };
    new RecordPickerModal(this.ctx.app, {
      db: target.db,
      fmt: this.ctx.fmt,
      displayField: f.relation?.displayField,
      hide: (r) => ids().includes(target.db.idOf(r)),
      onPick: (r) => link(target.db.idOf(r)),
      onCreate: target.db.schema.idField
        ? (query) =>
            void this.ctx.createLinkedRecord(target, query).then((id) => {
              if (id) link(id);
            })
        : undefined,
      several: multiple,
    }).open();
    return true;
  }

  private startEdit(td: HTMLElement, row: number, f: FieldSchema): void {
    if (f.readonly || f.type === "id" || f.type === "boolean" || f.type === "lookup") return;
    if (f.type === "relation" && this.pickRelation(td, row, f)) return;
    if (!INLINE.has(f.type)) {
      this.host.open(row, "form");
      return;
    }
    td.addClass("is-editing");
    td.empty();
    const errorEl = createDiv({ cls: "csvd-cell-error" });
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      td.removeClass("is-editing");
      this.paintCell(td, row, f);
    };
    const input = createFieldInput(td, {
      ctx: this.ctx,
      field: f,
      value: this.ctx.db.get(row, f.key),
      row,
      compact: true,
      onCommit: (v) => {
        const err = this.host.edit(row, f.key, v);
        if (err) {
          errorEl.setText(err);
          td.appendChild(errorEl);
          td.addClass("has-error");
          return;
        }
        td.removeClass("has-error");
        // Choices commit on pick; text commits on blur — both end editing.
        window.setTimeout(finish, 0);
      },
    });
    input.el.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        td.removeClass("has-error");
        finish();
      }
    });
    input.el.addEventListener("focusout", (e) => {
      if (td.contains(e.relatedTarget as Node | null)) return;
      // Keep the editor open while an error is shown.
      window.setTimeout(() => !td.hasClass("has-error") && finish(), 200);
    });
    input.focus();
  }

  private rowMenu(row: number): Menu {
    const name = this.ctx.db.schema.recordName?.toLowerCase() ?? "record";
    const menu = new Menu();
    menu.addItem((i) =>
      i
        .setTitle("Open as card")
        .setIcon("id-card")
        .onClick(() => this.host.open(row, "card")),
    );
    menu.addItem((i) =>
      i
        .setTitle("Edit in form")
        .setIcon("pencil")
        .onClick(() => this.host.open(row, "form")),
    );
    menu.addSeparator();
    menu.addItem((i) =>
      i
        .setTitle(`Duplicate ${name}`)
        .setIcon("copy")
        .onClick(() => this.host.duplicate(row)),
    );
    menu.addItem((i) => {
      i.setTitle(`Delete ${name}`)
        .setIcon("trash-2")
        .onClick(() => this.host.remove(row));
      i.setWarning(true);
    });
    return menu;
  }

  /** Scrolls a row into view (rendering more rows when needed) and marks it. */
  scrollToRow(row: number): void {
    const index = this.order.indexOf(row);
    if (index < 0) return;
    while (this.rendered <= index) {
      this.tbody.querySelector(".csvd-sentinel")?.remove();
      this.renderMore();
    }
    this.tbody.querySelectorAll(".is-focused").forEach((el) => el.removeClass("is-focused"));
    const tr = this.tbody.querySelector<HTMLElement>(`tr[data-row="${row}"]`);
    if (!tr) return;
    tr.addClass("is-focused");
    window.setTimeout(() => tr.scrollIntoView({ block: "center", behavior: "smooth" }), 30);
  }

  /** Re-paints the matches without rebuilding the table. */
  markMatches(matches: Set<number>): void {
    this.tbody.querySelectorAll<HTMLElement>("tr.csvd-tr").forEach((tr) => {
      tr.toggleClass("is-match", matches.has(Number(tr.dataset.row)));
    });
  }
}
