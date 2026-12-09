/**
 * The small panel that edits the filter of one column: a pick list for
 * choices, yes/no and relations, operator + value for numbers, dates and
 * text (with suggestions from the column). Changes apply at once. It hangs
 * in the view (not the table), so it stays open while the rows re-render;
 * on narrow panes it spans the width.
 */

import { AbstractInputSuggest, App, setIcon } from "obsidian";
import { ANNIVERSARY_PERIODS, isComplete, PERIODS } from "../data/filter";
import { filterKind, operatorsFor } from "../data/filterLabels";
import { normalizeText, splitList } from "../schema/format";
import { FieldSchema, fieldLabel, FilterCondition, FilterOp } from "../schema/types";
import { filterFieldOf, ViewContext } from "./context";
import { lookupResolver } from "../data/lookup";

export interface FilterPopoverHost {
  ctx: ViewContext;
  /** The condition on a column now. */
  condition(key: string): FilterCondition | undefined;
  /** Sets (or removes, with null) the condition on a column. */
  set(key: string, condition: FilterCondition | null): void;
}

interface PickItem {
  value: string;
  label: string;
  color?: string;
}

const LIST_OPS: FilterOp[] = ["any of", "all of", "none of"];
const PERIOD_OPS: FilterOp[] = ["in", "not in", "anniversary in"];

/** Suggestions from the values of a column, for text filters. */
class ValueSuggest extends AbstractInputSuggest<string> {
  constructor(
    app: App,
    private input: HTMLInputElement,
    private values: string[],
    private onPick: (value: string) => void,
  ) {
    super(app, input);
  }

  protected getSuggestions(query: string): string[] {
    const q = normalizeText(query.trim());
    return this.values.filter((v) => !q || normalizeText(v).includes(q)).slice(0, 50);
  }

  renderSuggestion(value: string, el: HTMLElement): void {
    el.setText(value);
  }

  selectSuggestion(value: string): void {
    this.input.value = value;
    this.onPick(value);
    this.close();
  }
}

export class FilterPopover {
  el: HTMLElement;
  private body!: HTMLElement;
  private clearBtn!: HTMLElement;
  private draft: FilterCondition;
  private timer: number | null = null;
  private readonly onPointer = (e: PointerEvent) => {
    const t = e.target as HTMLElement | null;
    if (!t || this.el.contains(t) || this.anchor.contains(t)) return;
    if (t.closest(".suggestion-container")) return;
    this.close();
  };
  private readonly onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape" && !activeDocument.querySelector(".suggestion-container")) {
      e.stopPropagation();
      this.close();
    }
  };

  /** The field filtered by: for a lookup, the linked field under the lookup's key. */
  private field: FieldSchema;
  /** The lookup field when the column is one (its values come from linked records). */
  private lookup: FieldSchema | null;

  constructor(
    container: HTMLElement,
    private anchor: HTMLElement,
    column: FieldSchema,
    private host: FilterPopoverHost,
    private onClose: () => void,
  ) {
    const field = (this.field = filterFieldOf(host.ctx, column));
    this.lookup = column.type === "lookup" ? column : null;
    const ops = operatorsFor(field);
    this.draft = { ...(host.condition(field.key) ?? { key: field.key, op: ops[0].op }) };
    this.el = container.createDiv({
      cls: "csvd-filter-pop",
      attr: { role: "dialog", "aria-label": `Filter by ${fieldLabel(field)}` },
    });
    this.place(container);
    this.render();
    activeDocument.addEventListener("pointerdown", this.onPointer, true);
    this.el.addEventListener("keydown", this.onKey);
  }

  get key(): string {
    return this.field.key;
  }

  close(): void {
    // A value typed a moment ago still counts.
    if (this.timer !== null) this.apply(true);
    activeDocument.removeEventListener("pointerdown", this.onPointer, true);
    this.el.remove();
    this.onClose();
  }

  /** Below the anchor, kept inside the view. */
  private place(container: HTMLElement): void {
    const c = container.getBoundingClientRect();
    const a = this.anchor.getBoundingClientRect();
    const width = Math.min(300, c.width - 16);
    const left = Math.max(8, Math.min(a.left - c.left, c.width - width - 8));
    this.el.setCssProps({
      "--csvd-pop-top": `${Math.max(8, a.bottom - c.top + 4)}px`,
      "--csvd-pop-left": `${left}px`,
    });
  }

  private render(): void {
    this.el.empty();
    const f = this.field;
    const head = this.el.createDiv({ cls: "csvd-filter-pop-head" });
    setIcon(head.createSpan({ cls: "csvd-filter-pop-icon" }), "filter");
    head.createSpan({ cls: "csvd-filter-pop-title", text: fieldLabel(f) });
    const clear = (this.clearBtn = head.createEl("button", {
      cls: "csvd-filter-pop-clear",
      text: "Clear",
      attr: { type: "button" },
    }));
    clear.toggleClass("csvd-hidden", !this.host.condition(f.key));
    clear.addEventListener("click", () => {
      if (this.timer !== null) window.clearTimeout(this.timer);
      this.timer = null;
      this.host.set(f.key, null);
      this.close();
    });

    const ops = operatorsFor(f);
    const select = this.el.createEl("select", {
      cls: "dropdown csvd-filter-op",
      attr: { "aria-label": "Condition" },
    });
    for (const o of ops) select.createEl("option", { value: o.op, text: o.label });
    select.value = this.draft.op;
    select.addEventListener("change", () => this.changeOp(select.value as FilterOp));

    this.body = this.el.createDiv({ cls: "csvd-filter-pop-body" });
    this.renderValue();

    const foot = this.el.createDiv({ cls: "csvd-filter-pop-foot" });
    const done = foot.createEl("button", {
      cls: "mod-cta",
      text: "Done",
      attr: { type: "button" },
    });
    done.addEventListener("click", () => this.close());
  }

  private changeOp(op: FilterOp): void {
    const before = this.draft;
    const next: FilterCondition = { key: before.key, op };
    if (LIST_OPS.includes(op)) next.values = (before.values ?? []).slice();
    else if (PERIOD_OPS.includes(op)) {
      const keep = PERIOD_OPS.includes(before.op) ? before.value : undefined;
      next.value = keep ?? (op === "anniversary in" ? "next 7 days" : "this month");
    } else if (op !== "empty" && op !== "not empty") {
      next.value = PERIOD_OPS.includes(before.op) ? "" : (before.value ?? "");
    }
    this.draft = next;
    this.apply(true);
    this.renderValue();
  }

  /** Hands the condition to the view (now, or after typing stops). */
  private apply(now: boolean): void {
    if (this.timer !== null) window.clearTimeout(this.timer);
    const go = () => {
      this.timer = null;
      const c = this.draft;
      this.host.set(this.field.key, isComplete(c) && !this.isBlank(c) ? { ...c } : null);
      this.clearBtn.toggleClass("csvd-hidden", !this.host.condition(this.field.key));
    };
    if (now) go();
    else this.timer = window.setTimeout(go, 250);
  }

  /** `=` without a value means “is empty” in `where`; here it means “not set yet”. */
  private isBlank(c: FilterCondition): boolean {
    return (c.op === "=" || c.op === "!=") && (c.value ?? "").trim() === "";
  }

  private renderValue(): void {
    const body = this.body;
    body.empty();
    const c = this.draft;
    const f = this.field;
    if (c.op === "empty" || c.op === "not empty") return;
    if (LIST_OPS.includes(c.op)) return this.renderPickList(body);
    if (PERIOD_OPS.includes(c.op)) {
      const sel = body.createEl("select", {
        cls: "dropdown csvd-filter-period",
        attr: { "aria-label": "Period" },
      });
      const list = c.op === "anniversary in" ? ANNIVERSARY_PERIODS : PERIODS;
      for (const p of list) sel.createEl("option", { value: p, text: p });
      if (c.value && !list.includes(c.value))
        sel.createEl("option", { value: c.value, text: c.value });
      sel.value = c.value ?? list[0];
      sel.addEventListener("change", () => {
        this.draft.value = sel.value;
        this.apply(true);
      });
      if (c.op === "anniversary in") {
        body.createDiv({
          cls: "csvd-filter-hint",
          text: "Day and month count, the year is ignored — for birthdays and renewals.",
        });
      }
      return;
    }
    const kind = filterKind(f);
    const input = body.createEl("input", {
      cls: "csvd-filter-value",
      type: kind === "date" ? "date" : kind === "time" ? "time" : "text",
      attr: { "aria-label": "Value", placeholder: kind === "number" ? "Number" : "Value" },
    });
    if (kind === "number") input.setAttr("inputmode", "decimal");
    input.value = c.value ?? "";
    input.addEventListener("input", () => {
      this.draft.value = input.value;
      this.apply(kind !== "text" && kind !== "number");
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        this.apply(true);
        this.close();
      }
    });
    if (kind === "text") {
      new ValueSuggest(this.host.ctx.app, input, this.columnValues(), (v) => {
        this.draft.value = v;
        this.apply(true);
      });
    }
    window.setTimeout(() => input.focus(), 30);
  }

  /** The stored values of the column; for a lookup, the linked records' values. */
  private storedValues(): string[] {
    const { db } = this.host.ctx;
    const lookup = this.lookup;
    if (!lookup) return db.column(this.field.key);
    const resolve = lookupResolver(db, (rel) => {
      const target = rel.relation?.target;
      return target ? (this.host.ctx.related(target)?.db ?? null) : null;
    });
    const out: string[] = [];
    for (let r = 0; r < db.size; r++) out.push(...(resolve(lookup, r)?.values ?? []));
    return out;
  }

  /** Distinct values of the column, most frequent first. */
  private columnValues(): string[] {
    const counts = new Map<string, number>();
    for (const v of this.storedValues()) {
      const t = v.trim();
      if (t && t.length <= 200) counts.set(t, (counts.get(t) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([v]) => v);
  }

  private pickItems(): PickItem[] {
    const { db, fmt } = this.host.ctx;
    const f = this.field;
    if (f.type === "boolean") {
      return [
        { value: "yes", label: "Yes" },
        { value: "no", label: "No" },
      ];
    }
    if (this.lookup) {
      // The linked field's choices, then other values the linked records have.
      const seen = new Set<string>();
      const values: string[] = [];
      const add = (v: string) => {
        const t = v.trim();
        if (t && !seen.has(normalizeText(t))) {
          seen.add(normalizeText(t));
          values.push(t);
        }
      };
      (f.options ?? []).forEach((o) => add(o.value));
      const multi = f.type === "multiselect";
      this.storedValues().forEach((v) => (multi ? splitList(v) : [v]).forEach(add));
      return values.map((v) => ({
        value: v,
        label: v,
        color: f.options?.find((o) => o.value === v)?.color,
      }));
    }
    if (f.type === "relation") {
      const rel = f.relation?.target ? this.host.ctx.related(f.relation.target) : null;
      const used = new Set(db.column(f.key).flatMap((v) => splitList(v)));
      const ids = rel ? [...Array(rel.db.size).keys()].map((r) => rel.db.idOf(r)) : [...used];
      // Linked records first, then the rest of the target.
      ids.sort((a, b) => Number(used.has(b)) - Number(used.has(a)));
      return ids.map((id) => {
        const row = rel ? rel.db.rowById(id) : -1;
        const label = rel && row >= 0 ? rel.db.title(row, fmt, f.relation?.displayField) : id;
        return { value: id, label };
      });
    }
    return db.choiceValues(f.key).map((v) => ({
      value: v,
      label: v,
      color: f.options?.find((o) => o.value === v)?.color,
    }));
  }

  private renderPickList(body: HTMLElement): void {
    const c = this.draft;
    const items = this.pickItems();
    if (c.op !== "all of" && this.field.type !== "boolean")
      items.push({ value: "", label: "(Empty)" });
    let search: HTMLInputElement | null = null;
    if (items.length > 8) {
      search = body.createEl("input", {
        cls: "csvd-filter-search",
        type: "search",
        attr: { placeholder: "Find a value…", "aria-label": "Find a value" },
      });
    }
    const list = body.createDiv({ cls: "csvd-filter-options", attr: { role: "group" } });
    const chosen = new Set(c.values ?? []);
    const rows = items.map((item) => {
      const label = list.createEl("label", { cls: "csvd-filter-option" });
      const box = label.createEl("input", { type: "checkbox" });
      box.checked = chosen.has(item.value);
      if (item.value === "") label.createSpan({ cls: "csvd-filter-empty", text: item.label });
      else {
        const chip = label.createSpan({ cls: "csvd-chip", text: item.label });
        if (item.color) chip.dataset.color = item.color;
      }
      box.addEventListener("change", () => {
        if (box.checked) chosen.add(item.value);
        else chosen.delete(item.value);
        this.draft.values = items.map((i) => i.value).filter((v) => chosen.has(v));
        this.apply(true);
      });
      return { label, text: normalizeText(item.label) };
    });
    if (items.length === 0) list.createDiv({ cls: "csvd-filter-hint", text: "No values yet." });
    search?.addEventListener("input", () => {
      const q = normalizeText(search?.value.trim() ?? "");
      for (const r of rows) r.label.toggleClass("csvd-hidden", !!q && !r.text.includes(q));
    });
  }
}
