/**
 * The numbers behind dashboard widgets: value expressions (`count`,
 * `sum(Field)` …), `where` filters, grouping for charts and the top records
 * for lists. Pure — works on a `Database`, no Obsidian dependency.
 */

import { Database } from "../data/database";
import {
  filterRecords,
  FilterError,
  FilterOptions,
  findField,
  joinWhere,
  parseWhere,
  recordValues,
  requireField,
} from "../data/filter";
import {
  displayValue,
  fieldBoolean,
  fieldNumber,
  formatCurrency,
  FormatContext,
  normalizeText,
  parseNumber,
  sortValue,
  splitList,
} from "../schema/format";
import { DATE_TYPES, FieldSchema, fieldLabel, NUMERIC_TYPES } from "../schema/types";
import { parseSortLevels, SortKey, SortLevel, sortRows } from "../data/sort";

/** A problem in a widget's settings, shown to the user as is (the filter engine's error). */
export const WidgetError = FilterError;
export type WidgetError = FilterError;

/** "Today" for `where` filters and the names of linked records (see `FilterOptions`). */
export interface AggregateOptions extends FilterOptions {
  /**
   * Only these records count — the dashboard's clickable filters, applied on
   * top of `where` (see crossFilter.ts). Undefined: all records.
   */
  only?: ReadonlySet<number>;
}

// --- Fields ------------------------------------------------------------------

export { findField, requireField, parseWhere, joinWhere };

/** The schema of a column; a plain text field when the schema lacks it. */
function fieldOf(db: Database, key: string): FieldSchema {
  return db.field(key) ?? { key, type: "text", visible: { table: true, form: true, card: true } };
}

function isMulti(f: FieldSchema): boolean {
  return f.type === "multiselect" || (f.type === "relation" && !!f.relation?.multiple);
}

// --- Value expressions -------------------------------------------------------

export type AggregateOp = "count" | "sum" | "avg" | "min" | "max" | "unique";
const OPS: AggregateOp[] = ["count", "sum", "avg", "min", "max", "unique"];

export interface ValueExpr {
  op: AggregateOp;
  /** Field name as written (resolved against a database later). */
  field?: string;
  /** Inline filter: `count where Status = Open`. */
  where?: string;
}

/** Reads `count`, `sum(Amount)`, `avg(Price) where Active = yes` … */
export function parseValueExpr(text: string | undefined): ValueExpr {
  const raw = (text ?? "").trim() || "count";
  const [head, ...rest] = raw.split(/\s+where\s+/i);
  const where = rest.join(" where ").trim() || undefined;
  const s = head.trim();
  const m = /^([a-z]+)\s*(?:\(\s*(.*?)\s*\))?$/i.exec(s);
  const op = m?.[1].toLowerCase() as AggregateOp | undefined;
  if (!m || !op || !OPS.includes(op)) {
    throw new WidgetError(
      `Unknown value “${s}” (use count, sum(…), avg(…), min(…), max(…) or unique(…))`,
    );
  }
  const field = m[2]?.trim() || undefined;
  if (op !== "count" && !field) throw new WidgetError(`${op}(…) needs a field, e.g. ${op}(Amount)`);
  return { op, field, where };
}

// --- Filters -----------------------------------------------------------------

/**
 * Row indexes matching `where` (all rows without one). The text is read into
 * the shared filter structure (see `data/filter.ts`): conditions joined by
 * `and` / `or`, parentheses, and dates such as `today - 30` or `in this month`.
 */
export function filterRows(db: Database, where?: string, opts: AggregateOptions = {}): number[] {
  const rows = filterRecords(db, parseWhere(db, where), opts);
  return opts.only ? rows.filter((row) => opts.only?.has(row)) : rows;
}

// --- Aggregation -------------------------------------------------------------

export interface AggregateResult {
  op: AggregateOp;
  /** The number; null when there was nothing to compute (e.g. no values). */
  value: number | null;
  /** The field the value was computed from (format with it, e.g. currency). */
  field?: FieldSchema;
  /** For min/max of a date field: the stored value of the extreme record. */
  raw?: string;
  /** Records that passed the filter. */
  matched: number;
  /** All records of the database. */
  total: number;
  /** True when a filter was applied. */
  filtered: boolean;
}

/**
 * The field a value is read by and every value of `key` in `rows`. A lookup
 * gives the linked records' values (one per linked record) and their field.
 */
function columnValues(
  db: Database,
  rows: number[],
  key: string,
  opts: AggregateOptions,
): { field: FieldSchema; values: string[] } {
  let field = fieldOf(db, key);
  const values: string[] = [];
  for (const r of rows) {
    const cells = recordValues(db, r, key, opts);
    field = cells.field;
    values.push(...cells.values);
  }
  // Without rows, a lookup still reports its linked field.
  if (rows.length === 0 && db.size > 0) field = recordValues(db, 0, key, opts).field;
  return { field, values };
}

function aggregateRows(
  db: Database,
  rows: number[],
  expr: ValueExpr,
  opts: AggregateOptions = {},
): Omit<AggregateResult, "total" | "filtered"> {
  if (expr.op === "count") return { op: "count", value: rows.length, matched: rows.length };
  const key = requireField(db, expr.field ?? "");
  const { field: f, values: cells } = columnValues(db, rows, key, opts);
  if (expr.op === "unique") {
    const seen = new Set<string>();
    for (const raw of cells) {
      const values = isMulti(f) ? splitList(raw) : [raw.trim()];
      values.filter((v) => v !== "").forEach((v) => seen.add(normalizeText(v)));
    }
    return { op: "unique", value: seen.size, field: f, matched: rows.length };
  }

  const isDate = DATE_TYPES.includes(f.type);
  if (isDate && (expr.op === "min" || expr.op === "max")) {
    let best: { v: number; raw: string } | null = null;
    for (const raw of cells) {
      const v = sortValue(raw, f);
      if (typeof v !== "number") continue;
      if (!best || (expr.op === "min" ? v < best.v : v > best.v)) best = { v, raw };
    }
    return { op: expr.op, value: best?.v ?? null, raw: best?.raw, field: f, matched: rows.length };
  }

  const numbers: number[] = [];
  for (const raw of cells) {
    const n =
      f.type === "boolean"
        ? raw.trim()
          ? fieldBoolean(raw, f)
            ? 1
            : 0
          : null
        : fieldNumber(raw, f);
    if (n !== null) numbers.push(n);
  }
  /** True when any record has a value (so the field has values, just no numbers). */
  const anyValue = () =>
    columnValues(db, [...Array(db.size).keys()], key, opts).values.some((v) => v.trim() !== "");
  if (numbers.length === 0 && !NUMERIC_TYPES.includes(f.type) && anyValue()) {
    throw new WidgetError(`“${fieldLabel(f)}” has no numbers to ${expr.op}`);
  }
  let value: number | null = null;
  if (numbers.length > 0) {
    switch (expr.op) {
      case "sum":
        value = numbers.reduce((a, b) => a + b, 0);
        break;
      case "avg":
        value = numbers.reduce((a, b) => a + b, 0) / numbers.length;
        break;
      case "min":
        value = Math.min(...numbers);
        break;
      case "max":
        value = Math.max(...numbers);
        break;
    }
  } else if (expr.op === "sum") value = 0;
  return { op: expr.op, value, field: f, matched: rows.length };
}

/**
 * Computes a value expression over a database. `where` (the widget's
 * setting) and an inline `… where …` in the expression are combined.
 */
export function aggregate(
  db: Database,
  expression: string | undefined,
  where?: string,
  opts: AggregateOptions = {},
): AggregateResult {
  const expr = parseValueExpr(expression);
  const filter = joinWhere(where, expr.where);
  const rows = filterRows(db, filter, opts);
  return {
    ...aggregateRows(db, rows, expr, opts),
    total: db.size,
    filtered: filter !== "" || !!opts.only,
  };
}

/** Readable text of a result: currency for currency fields, dates for dates. */
export function formatResult(result: AggregateResult, ctx: FormatContext): string {
  const { value, field, op } = result;
  if (value === null) return "–";
  if (result.raw !== undefined && field) return displayValue(result.raw, field, ctx) || result.raw;
  return formatNumber(value, op === "count" || op === "unique" ? undefined : field, ctx);
}

/** A number formatted the way `field` shows its values. */
export function formatNumber(
  value: number,
  field: FieldSchema | undefined,
  ctx: FormatContext,
): string {
  const locale = field?.locale || ctx.locale;
  if (field?.type === "currency") return formatCurrency(value, field, ctx);
  const nf = (max: number) => {
    try {
      return new Intl.NumberFormat(locale, { maximumFractionDigits: max }).format(value);
    } catch {
      return String(Math.round(value * 10 ** max) / 10 ** max);
    }
  };
  if (field?.type === "percent") return `${nf(field.decimals ?? 1)} %`;
  if (field?.type === "decimal") return nf(field.decimals ?? 2);
  return nf(Number.isInteger(value) ? 0 : field?.type === "rating" ? 1 : 2);
}

// --- Groups (charts) ---------------------------------------------------------

export interface Group {
  /** Stored value ("" for records without one). */
  key: string;
  /** Text shown in the legend. */
  label: string;
  value: number;
  /** Color name of the choice, when the field defines one. */
  color?: string;
}

export interface GroupResult {
  groups: Group[];
  /** Field the records were grouped by. */
  field: FieldSchema;
  /** Field of the summed value (for currency formatting); undefined for counts. */
  valueField?: FieldSchema;
  op: AggregateOp;
  /** Sum of all group values, including groups cut by `limit`. */
  total: number;
  /** Groups not shown because of `limit`. */
  hidden: number;
}

export interface GroupOptions extends AggregateOptions {
  group: string;
  value?: string;
  where?: string;
  limit?: number;
}

/** Records grouped by a field (multiple choices count once per choice). */
export function groupBy(db: Database, o: GroupOptions, ctx: FormatContext): GroupResult {
  if (!o.group || !o.group.trim()) throw new WidgetError("A chart needs “group: Field”");
  const key = requireField(db, o.group);
  const field = fieldOf(db, key);
  // The values grouped by: a lookup's come from the linked field.
  let valuesField = field;
  const expr = parseValueExpr(o.value);
  if (expr.op === "unique") throw new WidgetError("Charts support count, sum, avg, min and max");
  const filter = joinWhere(o.where, expr.where);
  const rows = filterRows(db, filter, o);

  const buckets = new Map<string, { key: string; rows: number[] }>();
  for (const r of rows) {
    const cells = recordValues(db, r, key, o);
    const vf = (valuesField = cells.field);
    const values = cells.values.flatMap((raw) => (isMulti(vf) ? splitList(raw) : [raw.trim()]));
    // A lookup through several links counts a record once per distinct value.
    const distinct = [...new Map(values.map((v) => [normalizeText(v), v])).values()];
    for (const v of distinct.filter((x) => x !== "").length ? distinct : [""]) {
      const id = vf.type === "boolean" ? (v ? String(fieldBoolean(v, vf)) : "") : normalizeText(v);
      const b = buckets.get(id) ?? { key: v, rows: [] };
      b.rows.push(r);
      buckets.set(id, b);
    }
  }

  let valueField: FieldSchema | undefined;
  const groups: Group[] = [];
  for (const b of buckets.values()) {
    const res = aggregateRows(db, b.rows, { op: expr.op, field: expr.field }, o);
    valueField = res.field;
    const label = b.key === "" ? "None" : displayValue(b.key, valuesField, ctx) || b.key;
    const color = valuesField.options?.find(
      (opt) => normalizeText(opt.value) === normalizeText(b.key),
    )?.color;
    groups.push({ key: b.key, label, value: res.value ?? 0, ...(color ? { color } : {}) });
  }
  groups.sort(
    (a, b) =>
      b.value - a.value || (a.key === "" ? 1 : b.key === "" ? -1 : a.label.localeCompare(b.label)),
  );
  const total = groups.reduce((s, g) => s + g.value, 0);
  const limit = o.limit && o.limit > 0 ? o.limit : groups.length;
  return {
    groups: groups.slice(0, limit),
    field,
    valueField: expr.op === "count" ? undefined : valueField,
    op: expr.op,
    total,
    hidden: Math.max(0, groups.length - limit),
  };
}

// --- Lists -------------------------------------------------------------------

export interface ListOptions extends AggregateOptions {
  /** "Field", "Field desc" or "Field asc". */
  sort?: string;
  limit?: number;
  /** "A, B": columns shown next to the title. */
  show?: string;
  where?: string;
}

export interface ListResult {
  rows: number[];
  /** Column keys to show next to each record's title. */
  columns: string[];
  matched: number;
}

/** Reads "Order date desc" into a column and a direction (the first level of `parseSorts`). */
export function parseSort(db: Database, sort: string): { key: string; dir: "asc" | "desc" } {
  const [first] = parseSorts(db, sort);
  if (!first) throw new WidgetError("Add a field to sort by");
  return first;
}

/** Reads "Chapter asc, Nr desc" into sort levels. */
export function parseSorts(db: Database, sort: string | undefined): SortLevel[] {
  return parseSortLevels(sort ?? "", (name) => requireField(db, name));
}

/**
 * What a record sorts by in a dashboard: a lookup by its first value (typed
 * like the linked field), a relation by the name of its first linked record,
 * anything else by its value.
 */
export function recordSortKey(
  db: Database,
  row: number,
  key: string,
  o: AggregateOptions = {},
): SortKey {
  const cells = recordValues(db, row, key, o);
  const first = cells.values[0] ?? "";
  if (cells.field.type === "relation") {
    const id = splitList(first)[0];
    if (!id) return "";
    return (o.relationTitles?.(cells.field)?.get(id) ?? id).toLowerCase();
  }
  return cells.values.length ? sortValue(first, cells.field) : "";
}

/** The records of a list widget: filtered, sorted, limited. */
export function topRecords(db: Database, o: ListOptions): ListResult {
  let rows = filterRows(db, o.where, o);
  const levels = parseSorts(db, o.sort);
  rows = sortRows(rows, levels, (r, key) => recordSortKey(db, r, key, o));
  const limit = o.limit && o.limit > 0 ? o.limit : 5;
  let columns: string[];
  if (o.show && o.show.trim()) {
    columns = o.show
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((name) => requireField(db, name));
  } else {
    const skip = new Set([db.schema.idField, db.schema.titleField]);
    const sub = db.schema.subtitleField;
    columns = sub && !skip.has(sub) ? [sub] : [];
    for (const { key } of levels) if (!skip.has(key) && !columns.includes(key)) columns.push(key);
  }
  return { rows: rows.slice(0, limit), columns, matched: rows.length };
}

// --- Progress ----------------------------------------------------------------

/** A goal written as a number ("100", "12.5") or null when it is an expression. */
export function goalNumber(goal: string | undefined): number | null {
  if (!goal || !goal.trim()) return null;
  return /^[\d\s.,+-]+$/.test(goal.trim()) ? parseNumber(goal, ".") : null;
}
