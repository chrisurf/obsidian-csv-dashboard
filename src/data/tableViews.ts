/**
 * Saved table views: named sets of columns, a filter and a sort, kept in the
 * schema (`schema.views`). The built-in “All fields” view (no id) shows the
 * fields whose `visible.table` is on, with the pinned filter.
 *
 * Pure — the database view keeps the current state and calls these helpers.
 */

import { cleanFilter, cloneFilter, isGroup, renameFilterKey, sameFilter } from "./filter";
import { normalizeText } from "../schema/format";
import {
  DatabaseSchema,
  FieldSchema,
  isVirtualField,
  RecordFilter,
  TableSort,
  TableView,
} from "../schema/types";

/** What the table shows right now: columns in order, the active filter, the sort. */
export interface TableViewState {
  columns: string[];
  filter: RecordFilter | null;
  sort: TableSort | null;
}

/** Name of the built-in view. */
export const ALL_FIELDS = "All fields";

/** Columns of the “All fields” view: fields shown in the table, in field order. */
export function defaultColumns(schema: DatabaseSchema): string[] {
  return schema.fields.filter((f) => f.visible.table).map((f) => f.key);
}

/** A saved view by id; null for “All fields”, a missing id or an unknown one. */
export function findView(schema: DatabaseSchema, id: string | null | undefined): TableView | null {
  if (!id) return null;
  return schema.views?.find((v) => v.id === id) ?? null;
}

/**
 * A saved view by its name (case and accents ignored) or its id — how a
 * dashboard widget names one (`view: Open orders`). Null when there is none.
 */
export function findViewByName(
  schema: DatabaseSchema,
  name: string | null | undefined,
): TableView | null {
  const wanted = normalizeText((name ?? "").trim());
  if (!wanted) return null;
  const views = schema.views ?? [];
  return (
    views.find((v) => normalizeText(v.name.trim()) === wanted) ??
    views.find((v) => v.id === (name ?? "").trim()) ??
    null
  );
}

/**
 * Values for a new record that belongs to a view: the view's filter, read
 * as "a record like this". Only top-level conditions joined by `and`, on
 * real columns, with `=` (the value) or `any of` (its first value) count —
 * `or` groups, comparisons, periods and lookups are left out, and so are
 * placeholders like `{today}`, empty values and fields that are read-only.
 */
export function prefillFromFilter(
  schema: DatabaseSchema,
  filter: RecordFilter | null | undefined,
): Record<string, string> {
  const out: Record<string, string> = {};
  if (!filter) return out;
  // One condition alone acts like an `and` of one.
  if (filter.join !== "and" && filter.items.length > 1) return out;
  for (const node of filter.items) {
    if (isGroup(node)) continue;
    const field = schema.fields.find((f) => f.key === node.key);
    if (!field || isVirtualField(field) || field.readonly || field.type === "id") continue;
    const value =
      node.op === "="
        ? node.value
        : node.op === "any of"
          ? node.values?.find((v) => v.trim() !== "")
          : undefined;
    const v = (value ?? "").trim();
    if (!v || /\{[^}]+\}/.test(v) || out[node.key] !== undefined) continue;
    out[node.key] = v;
  }
  return out;
}

/** The fields of a list of column keys, in that order (unknown keys skipped). */
export function columnFields(schema: DatabaseSchema, columns: string[]): FieldSchema[] {
  const byKey = new Map(schema.fields.map((f) => [f.key, f]));
  const out: FieldSchema[] = [];
  const seen = new Set<string>();
  for (const key of columns) {
    const f = byKey.get(key);
    if (f && !seen.has(key)) {
      out.push(f);
      seen.add(key);
    }
  }
  return out;
}

const fieldKeys = (schema: DatabaseSchema) => schema.fields.map((f) => f.key);

function cleanColumns(schema: DatabaseSchema, columns: string[]): string[] {
  return columnFields(schema, columns).map((f) => f.key);
}

/**
 * The state a view starts with. A saved view brings its own columns, filter
 * and sort; “All fields” the default columns and the pinned filter.
 */
export function viewState(schema: DatabaseSchema, view: TableView | null): TableViewState {
  const keys = fieldKeys(schema);
  if (!view) {
    return {
      columns: defaultColumns(schema),
      filter: schema.filter ? cleanFilter(cloneFilter(schema.filter), keys) : null,
      sort: null,
    };
  }
  const columns = cleanColumns(schema, view.columns);
  return {
    columns: columns.length ? columns : defaultColumns(schema),
    filter: view.filter ? cleanFilter(cloneFilter(view.filter), keys) : null,
    sort: view.sort && keys.includes(view.sort.key) ? { ...view.sort } : null,
  };
}

const sameColumns = (a: string[], b: string[]) =>
  a.length === b.length && a.every((k, i) => k === b[i]);

const sameSort = (a: TableSort | null | undefined, b: TableSort | null | undefined) =>
  (a?.key ?? null) === (b?.key ?? null) && (a?.dir ?? null) === (b?.dir ?? null);

/**
 * True when the table differs from what the view stores. For “All fields”
 * only the columns count: its filter is the pinned filter (with its own pin
 * button) and its sort is never stored.
 */
export function isModified(
  schema: DatabaseSchema,
  view: TableView | null,
  state: TableViewState,
): boolean {
  const saved = viewState(schema, view);
  const columns = cleanColumns(schema, state.columns);
  if (!sameColumns(columns, saved.columns)) return true;
  if (!view) return false;
  const keys = fieldKeys(schema);
  return (
    !sameFilter(cleanFilter(state.filter, keys), saved.filter) || !sameSort(state.sort, saved.sort)
  );
}

/** A view holding the current state. */
export function captureView(
  schema: DatabaseSchema,
  id: string,
  name: string,
  state: TableViewState,
): TableView {
  const view: TableView = { id, name: name.trim(), columns: cleanColumns(schema, state.columns) };
  const filter = cleanFilter(state.filter, fieldKeys(schema));
  if (filter) view.filter = cloneFilter(filter);
  if (state.sort && schema.fields.some((f) => f.key === state.sort?.key))
    view.sort = { ...state.sort };
  return view;
}

/** A short id that no view of the schema uses yet. */
export function newViewId(schema: DatabaseSchema, random: () => number = Math.random): string {
  const used = new Set((schema.views ?? []).map((v) => v.id));
  let id = "";
  do id = `v${random().toString(36).slice(2, 8)}`;
  while (used.has(id) || id.length < 2);
  return id;
}

/** Why a name can't be used (empty, taken); null when it can. */
export function viewNameProblem(
  schema: DatabaseSchema,
  name: string,
  exceptId?: string,
): string | null {
  const n = name.trim();
  if (!n) return "Enter a name.";
  const lower = n.toLowerCase();
  if (lower === ALL_FIELDS.toLowerCase()) return `“${ALL_FIELDS}” is the built-in view.`;
  const taken = (schema.views ?? []).some(
    (v) => v.id !== exceptId && v.name.trim().toLowerCase() === lower,
  );
  return taken ? "A view with this name exists already." : null;
}

/** Adds (or replaces, by id) a view. */
export function saveView(schema: DatabaseSchema, view: TableView): void {
  const views = schema.views ?? [];
  const at = views.findIndex((v) => v.id === view.id);
  if (at >= 0) views[at] = view;
  else views.push(view);
  schema.views = views;
}

/** Removes a view; the default view falls back to “All fields”. */
export function deleteView(schema: DatabaseSchema, id: string): void {
  schema.views = (schema.views ?? []).filter((v) => v.id !== id);
  if (schema.views.length === 0) delete schema.views;
  if (schema.defaultView === id) delete schema.defaultView;
}

/** Follows a renamed field in every view's columns, filter and sort. */
export function renameInViews(schema: DatabaseSchema, from: string, to: string): void {
  for (const v of schema.views ?? []) {
    v.columns = v.columns.map((k) => (k === from ? to : k));
    renameFilterKey(v.filter, from, to);
    if (v.sort?.key === from) v.sort.key = to;
  }
}

/**
 * Views without unknown fields: columns, filter conditions and sorts on
 * fields that are gone are dropped, broken entries removed, duplicate ids
 * dropped, and a default view that no longer exists forgotten.
 */
export function cleanViews(schema: DatabaseSchema): {
  views: TableView[] | undefined;
  defaultView: string | undefined;
  changed: boolean;
} {
  const raw: unknown = schema.views;
  if (raw === undefined && schema.defaultView === undefined)
    return { views: undefined, defaultView: undefined, changed: false };
  const keys = fieldKeys(schema);
  const ids = new Set<string>();
  const views: TableView[] = [];
  for (const v of Array.isArray(raw) ? (raw as Partial<TableView>[]) : []) {
    if (!v || typeof v.id !== "string" || !v.id || ids.has(v.id)) continue;
    if (typeof v.name !== "string" || !v.name.trim()) continue;
    ids.add(v.id);
    const view: TableView = {
      id: v.id,
      name: v.name,
      columns: cleanColumns(
        schema,
        Array.isArray(v.columns) ? v.columns.filter((k) => typeof k === "string") : [],
      ),
    };
    const filter = v.filter ? cleanFilter(v.filter, keys) : null;
    if (filter) view.filter = filter;
    if (v.sort && keys.includes(v.sort.key) && (v.sort.dir === "asc" || v.sort.dir === "desc"))
      view.sort = { key: v.sort.key, dir: v.sort.dir };
    views.push(view);
  }
  const defaultView =
    schema.defaultView && ids.has(schema.defaultView) ? schema.defaultView : undefined;
  const out = views.length ? views : undefined;
  const changed =
    JSON.stringify(out ?? null) !== JSON.stringify(raw ?? null) ||
    defaultView !== schema.defaultView;
  return { views: out, defaultView, changed };
}

/** Applies `cleanViews` to the schema in place. */
export function normalizeViews(schema: DatabaseSchema): boolean {
  const { views, defaultView, changed } = cleanViews(schema);
  if (!changed) return false;
  if (views) schema.views = views;
  else delete schema.views;
  if (defaultView) schema.defaultView = defaultView;
  else delete schema.defaultView;
  return true;
}
