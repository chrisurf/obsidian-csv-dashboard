/**
 * The `[!filter]` widget: the values of one field as buttons that set the
 * dashboard's clickable filters. Pure — no Obsidian dependency, so it is
 * unit tested directly.
 *
 *   > [!filter] Status
 *   > - source: [[Collaborations.csv]]
 *   > - field: Status
 *   > - default: Confirmed
 *   > - multiple: no
 */

import { Database } from "../data/database";
import {
  displayValue,
  fieldBoolean,
  FormatContext,
  normalizeText,
  splitList,
  storeBoolean,
} from "../schema/format";
import { FieldSchema } from "../schema/types";
import { CrossFilter, FilterTarget, FilterValue, toggleFilter, valueId } from "./crossFilter";

/** One button of the widget. */
export interface FilterChoice {
  /** The stored value the filter uses. */
  value: string;
  label: string;
  /** Records with this value (among the rows counted). */
  count: number;
  /** Color of a choice option. */
  color?: string;
}

/** How many values show before "More": the widget's `limit`, else 12. */
export function choiceLimit(setting: string | undefined): number {
  const n = Math.floor(Number(setting));
  return Number.isFinite(n) && n > 0 ? n : 12;
}

/** `multiple: no` (also `off`, `false`, `single`) allows one value at a time. */
export function allowsMultiple(setting: string | undefined): boolean {
  return !/^(no|off|false|0|single|one)$/i.test((setting ?? "").trim());
}

/** "Confirmed, In production" → ["Confirmed", "In production"]. */
export function parseDefaults(setting: string | undefined): string[] {
  return (setting ?? "")
    .split(",")
    .map((s) => s.trim().replace(/^["']|["']$/g, ""))
    .filter((s) => s !== "");
}

const isMulti = (f: FieldSchema) =>
  f.type === "multiselect" || (f.type === "relation" && !!f.relation?.multiple);

/**
 * The values of `field` to choose from, with counts over `rows` (all records
 * when undefined):
 * - choices: the options in their order and colors, then other values found;
 * - yes/no: Yes and No;
 * - relations: the linked records by title (`titles`: ID → title);
 * - anything else: the distinct values, sorted.
 * Records without a value are left out.
 */
export function filterChoices(
  db: Database,
  field: FieldSchema,
  opts: {
    rows?: ReadonlySet<number>;
    titles?: Map<string, string> | null;
    ctx?: FormatContext;
    /** The values of a record when they don't come from its column (lookup fields). */
    cells?: (row: number) => string[];
  } = {},
): FilterChoice[] {
  const counts = new Map<string, { value: string; count: number }>();
  for (let row = 0; row < db.size; row++) {
    const raws = (opts.cells ? opts.cells(row) : [db.get(row, field.key)])
      .map((r) => r.trim())
      .filter(Boolean);
    if (raws.length === 0) continue;
    const values = raws.flatMap((raw) => (isMulti(field) ? splitList(raw) : [raw]));
    const seen = new Set<string>();
    for (const v of values) {
      if (field.type === "boolean" && fieldBoolean(v, field) === null) continue;
      const id = valueId(v, field);
      if (seen.has(id)) continue;
      seen.add(id);
      const hit = counts.get(id) ?? { value: v, count: 0 };
      if (!opts.rows || opts.rows.has(row)) hit.count++;
      counts.set(id, hit);
    }
  }
  const count = (value: string) => counts.get(valueId(value, field))?.count ?? 0;

  if (field.type === "boolean") {
    return [true, false].map((b) => {
      const value = storeBoolean(b, field);
      return { value, label: b ? "Yes" : "No", count: count(value) };
    });
  }

  const out: FilterChoice[] = [];
  const used = new Set<string>();
  if (field.type === "select" || field.type === "multiselect") {
    for (const o of field.options ?? []) {
      const id = valueId(o.value, field);
      if (used.has(id)) continue;
      used.add(id);
      out.push({ value: o.value, label: o.value, count: count(o.value), color: o.color });
    }
  }
  const label = (v: string) =>
    field.type === "relation"
      ? (opts.titles?.get(v) ?? v)
      : opts.ctx
        ? displayValue(v, field, opts.ctx) || v
        : v;
  const rest = [...counts.entries()]
    .filter(([id]) => !used.has(id))
    .map(([, c]) => ({ value: c.value, label: label(c.value), count: c.count }));
  const sortKey = (c: FilterChoice) => (field.type === "relation" ? c.label : c.value);
  rest.sort((a, b) =>
    sortKey(a).localeCompare(sortKey(b), undefined, { numeric: true, sensitivity: "base" }),
  );
  return [...out, ...rest];
}

/**
 * The choices to show at first: the first `limit`, plus any chosen value
 * further down so an active filter is never hidden. `hidden` is how many
 * stay behind "More".
 */
export function visibleChoices(
  choices: FilterChoice[],
  limit: number,
  isChosen: (c: FilterChoice) => boolean,
): { shown: FilterChoice[]; hidden: number } {
  const shown = choices.filter((c, i) => i < limit || isChosen(c));
  return { shown, hidden: choices.length - shown.length };
}

/**
 * The values `default:` names, matched to the choices by value or label (so
 * a linked record can be named by its title). Values not among the choices
 * are kept as written.
 */
export function defaultValues(
  defaults: string[],
  choices: FilterChoice[],
  field: FieldSchema,
): FilterValue[] {
  const out: FilterValue[] = [];
  for (const d of defaults) {
    const id = valueId(d, field);
    const text = normalizeText(d);
    const hit =
      choices.find((c) => valueId(c.value, field) === id) ??
      choices.find((c) => normalizeText(c.label) === text);
    const v = hit ? { value: hit.value, label: hit.label } : { value: d, label: d };
    if (!out.some((o) => valueId(o.value, field) === valueId(v.value, field))) out.push(v);
  }
  return out;
}

/**
 * The state with a filter widget's defaults set. A field that already has a
 * filter keeps it; with `multiple: no` only the first default counts.
 */
export function withDefaults(
  state: CrossFilter,
  target: FilterTarget,
  values: FilterValue[],
  multiple: boolean,
): CrossFilter {
  if (values.length === 0) return state;
  if (state.some((f) => f.path === target.path && f.key === target.key)) return state;
  return [...state, { ...target, values: multiple ? values : values.slice(0, 1) }];
}

/**
 * A click on a value of the widget: adds or removes it, or — with
 * `multiple: no` — makes it the only value (and removes it when it was).
 */
export function chooseValue(
  state: CrossFilter,
  target: FilterTarget,
  value: FilterValue,
  field: FieldSchema,
  multiple: boolean,
): CrossFilter {
  if (multiple) return toggleFilter(state, target, value, field);
  const existing = state.find((f) => f.path === target.path && f.key === target.key);
  const id = valueId(value.value, field);
  const was =
    !!existing && existing.values.length === 1 && valueId(existing.values[0].value, field) === id;
  const rest = state.filter((f) => f !== existing);
  if (was) return rest;
  if (!existing) return [...state, { ...target, values: [value] }];
  return state.map((f) => (f === existing ? { ...f, values: [value] } : f));
}

/** The state without any filter on the field ("All"). */
export function clearField(state: CrossFilter, target: { path: string; key: string }): CrossFilter {
  return state.filter((f) => !(f.path === target.path && f.key === target.key));
}
