/**
 * The bar above the records while a filter is active: one removable chip per
 * condition (tap to change it), match all / any, “12 of 340 records”, pin
 * and clear. Shown in every mode, so records hidden by a filter never look
 * lost. It folds to a single line — count, segment and the number of
 * conditions — so a long filter doesn't push the records off a phone screen.
 */

import { setIcon } from "obsidian";
import type { Database } from "../data/database";
import { isGroup } from "../data/filter";
import { describeFilter } from "../data/filterLabels";
import { FormatContext } from "../schema/format";
import { FieldSchema, RecordFilter } from "../schema/types";

export interface FilterBarOptions {
  filter: RecordFilter;
  db: Database;
  fmt: FormatContext;
  /** The field a condition is described by (lookups as their linked field); default: the schema's. */
  field?: (key: string) => FieldSchema | undefined;
  /** Name of a linked record. */
  title: (field: FieldSchema, id: string) => string | undefined;
  shown: number;
  total: number;
  /** The active filter is the one kept with the database (or with the view). */
  pinned: boolean;
  /**
   * Name of the selected table view: its filter is saved with the view
   * instead of pinned, so the bar names the view and has no pin.
   */
  view?: string;
  /** Folded to one line: the conditions and buttons hide behind the toggle. */
  collapsed: boolean;
  toggle(): void;
  edit(key: string, anchor: HTMLElement): void;
  remove(index: number): void;
  setJoin(join: "and" | "or"): void;
  pin(): void;
  unpin(): void;
  clear(): void;
}

export function renderFilterBar(parent: HTMLElement, o: FilterBarOptions): void {
  const bar = parent.createDiv({
    cls: `csvd-filterbar${o.collapsed ? " is-collapsed" : ""}`,
    attr: { role: "region", "aria-label": "Active filter" },
  });
  const lead = bar.createDiv({ cls: "csvd-filterbar-lead" });
  lead.addEventListener("click", (evt) => {
    const target = evt.target as Element | null;
    if (!target?.closest("button")) o.toggle();
  });
  setIcon(lead.createSpan({ cls: "csvd-filterbar-icon" }), "filter");
  lead.createSpan({
    cls: "csvd-filterbar-count",
    text: `${o.shown} of ${o.total} ${o.total === 1 ? "record" : "records"}`,
  });
  if (o.view !== undefined) {
    const tag = lead.createSpan({ cls: "csvd-filterbar-pinned csvd-filterbar-view", text: o.view });
    tag.toggleClass("is-modified", !o.pinned);
    tag.setAttr(
      "aria-label",
      o.pinned ? `Filter of the segment “${o.view}”` : `Changed from the segment “${o.view}”`,
    );
  } else if (o.pinned) lead.createSpan({ cls: "csvd-filterbar-pinned", text: "Pinned" });

  const n = o.filter.items.length;
  const toggle = (into: HTMLElement): void => {
    const b = into.createEl("button", {
      cls: "csvd-filterbar-toggle clickable-icon",
      attr: {
        type: "button",
        "aria-expanded": String(!o.collapsed),
        "aria-label": o.collapsed ? "Show the filter's conditions" : "Fold the filter to one line",
      },
    });
    setIcon(b, o.collapsed ? "chevron-down" : "chevron-up");
    b.addEventListener("click", () => o.toggle());
  };
  if (o.collapsed) {
    lead.createSpan({
      cls: "csvd-filterbar-summary",
      text: `${n} ${n === 1 ? "condition" : "conditions"}`,
    });
    toggle(bar);
    return;
  }

  const chips = bar.createDiv({ cls: "csvd-filterbar-chips" });
  const field = o.field ?? ((key: string) => o.db.field(key));
  o.filter.items.forEach((node, i) => {
    if (i > 0) {
      chips.createSpan({ cls: "csvd-filterbar-join", text: o.filter.join === "or" ? "or" : "and" });
    }
    const chip = chips.createDiv({ cls: "csvd-fbar-chip" });
    const text = describeFilter(node, field, o.fmt, o.title);
    const label = chip.createEl("button", {
      cls: "csvd-fbar-chip-label",
      text: isGroup(node) && node.items.length > 1 ? `(${text})` : text,
      attr: { type: "button", "aria-label": `Change filter: ${text}` },
    });
    if (!isGroup(node) && o.db.field(node.key)) {
      label.addEventListener("click", () => o.edit(node.key, chip));
    } else label.setAttr("disabled", "true");
    const x = chip.createEl("button", {
      cls: "csvd-fbar-chip-remove clickable-icon",
      attr: { type: "button", "aria-label": `Remove filter: ${text}` },
    });
    setIcon(x, "x");
    x.addEventListener("click", () => o.remove(i));
  });

  const actions = bar.createDiv({ cls: "csvd-filterbar-actions" });
  if (o.filter.items.length > 1) {
    const join = actions.createEl("select", {
      cls: "dropdown csvd-filterbar-match",
      attr: { "aria-label": "Records must match" },
    });
    join.createEl("option", { value: "and", text: "Match all" });
    join.createEl("option", { value: "or", text: "Match any" });
    join.value = o.filter.join;
    join.addEventListener("change", () => o.setJoin(join.value === "or" ? "or" : "and"));
  }
  if (o.view === undefined) {
    const pin = actions.createEl("button", {
      cls: "csvd-filterbar-btn clickable-icon",
      attr: {
        type: "button",
        "aria-label": o.pinned
          ? "Unpin filter (opens without it next time)"
          : "Pin filter (keep it when the database opens again)",
      },
    });
    setIcon(pin, o.pinned ? "pin-off" : "pin");
    pin.toggleClass("is-active", o.pinned);
    pin.addEventListener("click", () => (o.pinned ? o.unpin() : o.pin()));
  }
  const clear = actions.createEl("button", {
    cls: "csvd-filterbar-clear",
    text: "Clear all",
    attr: { type: "button" },
  });
  clear.addEventListener("click", () => o.clear());
  toggle(actions);
}
