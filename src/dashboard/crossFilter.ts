/**
 * Clickable filters on a dashboard: clicking a chart bar or a choice in a
 * list narrows every widget on the same database to the records with that
 * value. A separate layer on top of the widgets' own `where` settings —
 * temporary view state, never written to the note. Pure — no Obsidian
 * dependency, so it is unit tested directly.
 *
 * Values of one field combine with "or", different fields with "and".
 */

import { Database } from "../data/database";
import type { LookupResolver } from "../data/lookup";
import { fieldBoolean, normalizeText, splitList } from "../schema/format";
import { FieldSchema } from "../schema/types";

export interface FilterValue {
  /** The stored value ("" for records without one). */
  value: string;
  /** Text shown on the chip. */
  label: string;
}

/** The values chosen for one field of one database. */
export interface FieldFilter {
  /** Path of the CSV file. */
  path: string;
  /** Display name of the database. */
  database: string;
  /** Column key. */
  key: string;
  /** Display name of the field. */
  field: string;
  values: FilterValue[];
}

/** All active filters of a dashboard, in the order they were chosen. */
export type CrossFilter = FieldFilter[];

export interface FilterTarget {
  path: string;
  database: string;
  key: string;
  field: string;
}

function isMulti(f: FieldSchema): boolean {
  return f.type === "multiselect" || (f.type === "relation" && !!f.relation?.multiple);
}

/** Comparable form of a value: yes/no for yes/no fields, otherwise text without case or accents. */
export function valueId(value: string, field: FieldSchema): string {
  const v = value.trim();
  if (field.type === "boolean") return v ? String(fieldBoolean(v, field)) : "";
  return normalizeText(v);
}

const same = (a: FieldFilter, t: { path: string; key: string }) =>
  a.path === t.path && a.key === t.key;

/** True when `value` of the field is one of the chosen values. */
export function isActive(
  state: CrossFilter,
  target: { path: string; key: string },
  value: string,
  field: FieldSchema,
): boolean {
  const f = state.find((x) => same(x, target));
  const id = valueId(value, field);
  return !!f && f.values.some((v) => valueId(v.value, field) === id);
}

/** Adds the value, or removes it when it is already chosen. Returns a new state. */
export function toggleFilter(
  state: CrossFilter,
  target: FilterTarget,
  value: FilterValue,
  field: FieldSchema,
): CrossFilter {
  const id = valueId(value.value, field);
  const existing = state.find((x) => same(x, target));
  if (!existing) return [...state, { ...target, values: [value] }];
  const has = existing.values.some((v) => valueId(v.value, field) === id);
  const values = has
    ? existing.values.filter((v) => valueId(v.value, field) !== id)
    : [...existing.values, value];
  return state
    .map((x) => (x === existing ? { ...x, values } : x))
    .filter((x) => x.values.length > 0);
}

/** Removes one value (from a chip in the filter bar). Returns a new state. */
export function removeFilterValue(
  state: CrossFilter,
  target: { path: string; key: string },
  value: string,
): CrossFilter {
  return state
    .map((x) => (same(x, target) ? { ...x, values: x.values.filter((v) => v.value !== value) } : x))
    .filter((x) => x.values.length > 0);
}

/**
 * The filters that apply to a widget on the database at `path`. A chart
 * leaves out its own grouping field (`exceptKey`), so it keeps showing every
 * group and the chosen ones stand out.
 */
export function filtersFor(state: CrossFilter, path: string, exceptKey?: string): FieldFilter[] {
  return state.filter((f) => f.path === path && f.key !== exceptKey);
}

/** True when the filter can apply to the database: a column, or a lookup field (with `lookups`). */
function applies(db: Database, f: FieldFilter, lookups?: LookupResolver): boolean {
  if (db.header.includes(f.key)) return true;
  return !!lookups && db.field(f.key)?.type === "lookup";
}

/**
 * True when the record matches every filter. Fields the database lacks are
 * ignored; lookup fields are read through `lookups` (values of the linked
 * records, typed like the linked field).
 */
export function matchesFilters(
  db: Database,
  row: number,
  filters: FieldFilter[],
  lookups?: LookupResolver,
): boolean {
  return filters.every((f) => {
    if (!applies(db, f, lookups)) return true;
    const own = db.field(f.key);
    if (own?.type === "lookup" && lookups) {
      const cells = lookups(own, row);
      const typed = cells?.field ?? own;
      const values = (cells?.values ?? []).flatMap((v) =>
        isMulti(typed) ? splitList(v) : [v.trim()],
      );
      const ids = (values.length ? values : [""]).map((v) => valueId(v, typed));
      const wanted = new Set(f.values.map((v) => valueId(v.value, typed)));
      return ids.some((id) => wanted.has(id));
    }
    const field = db.field(f.key) ?? {
      key: f.key,
      type: "text",
      visible: { table: true, form: true, card: true },
    };
    const raw = db.get(row, f.key).trim();
    const values = isMulti(field) ? splitList(raw) : [raw];
    const ids = (values.length ? values : [""]).map((v) => valueId(v, field));
    const wanted = new Set(f.values.map((v) => valueId(v.value, field)));
    return ids.some((id) => wanted.has(id));
  });
}

/**
 * Row indexes that pass the filters, or undefined when no filter applies
 * (so the widget is computed exactly as without clickable filters).
 */
export function filteredRowSet(
  db: Database,
  filters: FieldFilter[],
  lookups?: LookupResolver,
): Set<number> | undefined {
  const active = filters.filter((f) => f.values.length > 0 && applies(db, f, lookups));
  if (active.length === 0) return undefined;
  const out = new Set<number>();
  for (let row = 0; row < db.size; row++)
    if (matchesFilters(db, row, active, lookups)) out.add(row);
  return out;
}

/** "Status: Booked" or "Collaborations · Status: Booked" when several databases are filtered. */
export function chipText(f: FieldFilter, v: FilterValue, withDatabase: boolean): string {
  return `${withDatabase ? `${f.database} · ` : ""}${f.field}: ${v.label}`;
}

/** `filter: off` (also `no`, `false`, `none`) keeps a widget out of clickable filters. */
export function filterEnabled(setting: string | undefined): boolean {
  return !/^(off|no|false|none|0)$/i.test((setting ?? "").trim());
}
