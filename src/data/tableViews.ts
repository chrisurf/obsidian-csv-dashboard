/**
 * Saved table views: named sets of columns, a filter and a sort, kept in the
 * schema (`schema.views`). The built-in “All fields” view (no id) shows the
 * fields whose `visible.table` is on, with the pinned filter.
 *
 * Pure — the database view keeps the current state and calls these helpers.
 */

import {
  cleanFilter,
  cloneFilter,
  conditions,
  isGroup,
  renameFilterKey,
  sameFilter,
} from "./filter";
import { joinList, normalizeText, splitList } from "../schema/format";
import { sameSortLevels, SortLevel, viewSortLevels } from "./sort";
import {
  DatabaseSchema,
  FieldSchema,
  FilterCondition,
  FilterNode,
  isVirtualField,
  RecordFilter,
  TableView,
} from "../schema/types";

/** What the table shows right now: columns in order, the active filter, the sort levels. */
export interface TableViewState {
  columns: string[];
  filter: RecordFilter | null;
  /** Sort levels, first one first; empty when unsorted. */
  sort: SortLevel[];
  /** The field the table is shown as a board by; null for rows. */
  board: string | null;
}

/** Name of the built-in view. */
export const ALL_FIELDS = "All records";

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

/** What a new record of a group (a saved view) starts with. */
export interface GroupPrefill {
  /** Values by column key: the view's own defaults over what its filter says. */
  values: Record<string, string>;
  /** Keys set by the filter — the fields that make the group; locked in the form. */
  locked: string[];
  /** Conditions that can't fill in a value (comparisons, periods, lookups …). */
  skipped: FilterCondition[];
}

export interface PrefillOptions {
  /** The ID of a linked record named in a filter (by title or ID); null when unknown. */
  relationId?: (field: FieldSchema, value: string) => string | null;
}

/**
 * The values a new record of a group starts with, read from the view's
 * filter as "a record like this", then the view's own `defaults` on top:
 *
 * - `=` on a column sets that value; `any of` and `contains` on a choice
 *   the first value — added to what a multiple choice holds already;
 * - a relation gets the linked record's ID (`relationId` maps a title);
 * - of an `or` group, the first alternative that fills in anything counts;
 * - comparisons, periods, `is empty` / `is not empty`, `!=`, placeholders,
 *   lookups, IDs and read-only fields set nothing (`skipped`).
 *
 * Pure: the form and the dashboard both use it.
 */
export function prefillFromView(
  schema: DatabaseSchema,
  view: Pick<TableView, "filter" | "defaults"> | null | undefined,
  opts: PrefillOptions = {},
): GroupPrefill {
  const values: Record<string, string> = {};
  const skipped: FilterCondition[] = [];
  const byKey = new Map(schema.fields.map((f) => [f.key, f]));

  /** The value one condition sets, or null when it sets none. */
  const valueOf = (c: FilterCondition): { field: FieldSchema; value: string } | null => {
    const field = byKey.get(c.key);
    if (!field || isVirtualField(field) || field.readonly || field.type === "id") return null;
    const choice = field.type === "select" || field.type === "multiselect";
    const relation = field.type === "relation";
    const first = (c.values ?? []).find((v) => v.trim() !== "");
    let raw: string | undefined;
    if (c.op === "=") raw = c.value;
    else if (c.op === "any of") raw = first;
    else if (c.op === "contains" && (choice || relation)) raw = c.value ?? first;
    let v = (raw ?? "").trim();
    if (!v || /\{[^}]+\}/.test(v)) return null;
    if (relation) v = opts.relationId?.(field, v) ?? v;
    return { field, value: v };
  };

  /** Fills in `node` into `into`; true when it set anything. */
  const fill = (
    node: FilterNode,
    into: Record<string, string>,
    skip: FilterCondition[],
  ): boolean => {
    if (!isGroup(node)) {
      const hit = valueOf(node);
      if (!hit) {
        skip.push(node);
        return false;
      }
      const { field, value } = hit;
      const several =
        field.type === "multiselect" || (field.type === "relation" && !!field.relation?.multiple);
      const before = into[field.key];
      if (several && before) {
        const list = splitList(before);
        if (!list.some((x) => normalizeText(x) === normalizeText(value)))
          into[field.key] = joinList([...list, value]);
      } else if (before === undefined) into[field.key] = value;
      return true;
    }
    if (node.join === "and") {
      let any = false;
      for (const item of node.items) any = fill(item, into, skip) || any;
      return any;
    }
    // or: the first alternative that fills in something.
    for (const item of node.items) {
      const tryInto = { ...into };
      const trySkip: FilterCondition[] = [];
      if (fill(item, tryInto, trySkip)) {
        Object.assign(into, tryInto);
        skip.push(...trySkip);
        return true;
      }
    }
    skip.push(...conditions(node));
    return false;
  };

  if (view?.filter) fill(view.filter, values, skipped);
  const locked = Object.keys(values);
  for (const [key, value] of Object.entries(view?.defaults ?? {})) {
    const field = byKey.get(key);
    if (!field || isVirtualField(field) || field.type === "id" || field.readonly) continue;
    if (value.trim() !== "") values[key] = value;
  }
  return { values, locked, skipped };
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
      sort: [],
      board: null,
    };
  }
  const columns = cleanColumns(schema, view.columns);
  return {
    columns: columns.length ? columns : defaultColumns(schema),
    filter: view.filter ? cleanFilter(cloneFilter(view.filter), keys) : null,
    sort: viewSortLevels(view.sort, view.thenBy).filter((l) => keys.includes(l.key)),
    board: view.board && keys.includes(view.board) ? view.board : null,
  };
}

const sameColumns = (a: string[], b: string[]) =>
  a.length === b.length && a.every((k, i) => k === b[i]);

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
    !sameFilter(cleanFilter(state.filter, keys), saved.filter) ||
    !sameSortLevels(state.sort, saved.sort) ||
    (state.board ?? null) !== saved.board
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
  const levels = state.sort.filter((l) => schema.fields.some((f) => f.key === l.key));
  setViewSort(view, levels);
  if (state.board && schema.fields.some((f) => f.key === state.board)) view.board = state.board;
  return view;
}

/** Stores sort levels in a view: the first as `sort`, the rest as `thenBy`. */
export function setViewSort(view: TableView, levels: readonly SortLevel[]): void {
  const [first, ...rest] = levels;
  if (first) view.sort = { key: first.key, dir: first.dir };
  else delete view.sort;
  if (rest.length) view.thenBy = rest.map((l) => ({ key: l.key, dir: l.dir }));
  else delete view.thenBy;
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
  return taken ? "A segment with this name exists already." : null;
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
    for (const t of v.thenBy ?? []) if (t.key === from) t.key = to;
    if (v.board === from) v.board = to;
    if (v.defaults && from in v.defaults) {
      const next: Record<string, string> = {};
      for (const [k, val] of Object.entries(v.defaults)) next[k === from ? to : k] = val;
      v.defaults = next;
    }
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
    setViewSort(
      view,
      viewSortLevels(v.sort, Array.isArray(v.thenBy) ? v.thenBy : undefined).filter((l) =>
        keys.includes(l.key),
      ),
    );
    if (typeof v.board === "string" && keys.includes(v.board)) view.board = v.board;
    const defaults = cleanDefaults(schema, v.defaults);
    if (defaults) view.defaults = defaults;
    // What makes a saved view a segment: optional looks and a pin.
    if (typeof v.icon === "string" && v.icon.trim()) view.icon = v.icon.trim();
    if (typeof v.color === "string" && v.color.trim()) view.color = v.color.trim();
    if (typeof v.description === "string" && v.description.trim())
      view.description = v.description.trim();
    if (v.pinned === true) view.pinned = true;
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

/** Defaults on fields that can take a value (no lookups, IDs or unknown fields). */
function cleanDefaults(schema: DatabaseSchema, raw: unknown): Record<string, string> | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const f = schema.fields.find((x) => x.key === key);
    if (!f || isVirtualField(f) || f.type === "id" || typeof value !== "string") continue;
    if (value.trim() !== "") out[key] = value;
  }
  return Object.keys(out).length ? out : undefined;
}
