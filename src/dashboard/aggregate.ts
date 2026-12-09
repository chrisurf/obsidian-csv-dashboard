/**
 * The numbers behind dashboard widgets: value expressions (`count`,
 * `sum(Field)` …), `where` filters, grouping for charts and the top records
 * for lists. Pure — works on a `Database`, no Obsidian dependency.
 */

import { Database } from "../data/database";
import { DateParts, dateSortKey, parseDate, today as todayParts } from "../schema/dates";
import {
  compareValues,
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

/** A problem in a widget's settings, shown to the user as is. */
export class WidgetError extends Error {}

export interface AggregateOptions {
  /** "Today" for `where` filters (tests pin it). */
  today?: DateParts;
  /**
   * Names of linked records by ID, per relation field, so a filter can say
   * `Brand = Nonna Rosa Pasta` instead of `Brand = 3`.
   */
  relationTitles?: (field: FieldSchema) => Map<string, string> | null | undefined;
  /**
   * Only these records count — the dashboard's clickable filters, applied on
   * top of `where` (see crossFilter.ts). Undefined: all records.
   */
  only?: ReadonlySet<number>;
}

// --- Fields ------------------------------------------------------------------

/** Column key for a name written in a widget, matching keys and labels case-insensitively. */
export function findField(db: Database, name: string): string | null {
  const wanted = normalizeText(name.trim().replace(/^["'`]|["'`]$/g, ""));
  if (!wanted) return null;
  const byKey = db.header.find((k) => normalizeText(k) === wanted);
  if (byKey !== undefined) return byKey;
  const byLabel = db.schema.fields.find((f) => f.label && normalizeText(f.label) === wanted);
  return byLabel ? byLabel.key : null;
}

/** Like `findField`, but throws a readable error. */
export function requireField(db: Database, name: string): string {
  const key = findField(db, name);
  if (key === null) throw new WidgetError(`Unknown field “${name.trim()}”`);
  return key;
}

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

export type CompareOp =
  | "="
  | "!="
  | ">"
  | "<"
  | ">="
  | "<="
  | "contains"
  | "not contains"
  | "empty"
  | "not empty";

export interface Condition {
  key: string;
  op: CompareOp;
  value: string;
}

function unquote(s: string): string {
  const t = s.trim();
  return /^(["']).*\1$/.test(t) ? t.slice(1, -1) : t;
}

/** Reads `Status = Open and Amount > 100` into conditions on columns. */
export function parseWhere(db: Database, where: string | undefined): Condition[] {
  if (!where || !where.trim()) return [];
  return where
    .split(/\s+and\s+/i)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      let m = /^(.+?)\s+is\s+(not\s+)?empty$/i.exec(part);
      if (m) return { key: requireField(db, m[1]), op: m[2] ? "not empty" : "empty", value: "" };
      m = /^(.+?)\s+(not\s+contains|contains)\s+(.+)$/i.exec(part);
      if (m) {
        const op: CompareOp = /^not/i.test(m[2]) ? "not contains" : "contains";
        return { key: requireField(db, m[1]), op, value: unquote(m[3]) };
      }
      m = /^(.+?)\s*(!=|<>|>=|<=|==|=|>|<)\s*(.*)$/.exec(part);
      if (m) {
        const op = (m[2] === "==" ? "=" : m[2] === "<>" ? "!=" : m[2]) as CompareOp;
        return { key: requireField(db, m[1]), op, value: unquote(m[3]) };
      }
      throw new WidgetError(`Cannot read the filter “${part}”`);
    });
}

/** `today`, `today - 30`, `today + 7` (days) for date fields. */
function relativeDay(value: string, base: DateParts): DateParts | null {
  const m = /^today\s*(?:([+-])\s*(\d+)\s*d?(?:ays?)?)?$/i.exec(value.trim());
  if (!m) return null;
  const d = new Date(Date.UTC(base.year, base.month - 1, base.day));
  if (m[1]) d.setUTCDate(d.getUTCDate() + (m[1] === "-" ? -1 : 1) * Number(m[2]));
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: 0,
    minute: 0,
    second: 0,
  };
}

/** The comparable form of a value written in a filter. */
function literalValue(value: string, f: FieldSchema, opts: AggregateOptions): number | string {
  if (NUMERIC_TYPES.includes(f.type)) {
    const n = parseNumber(value, ".") ?? fieldNumber(value, f);
    return n ?? normalizeText(value);
  }
  if (DATE_TYPES.includes(f.type)) {
    const rel = relativeDay(value, opts.today ?? todayParts());
    if (rel) return dateSortKey(rel);
    const own = sortValue(value, f);
    if (typeof own === "number") return own;
    for (const fmt of ["YYYY-MM-DD HH:mm", "YYYY-MM-DD", "DD.MM.YYYY", "MM/DD/YYYY"]) {
      const p = parseDate(value, fmt);
      if (p) return dateSortKey(p);
    }
    return normalizeText(value);
  }
  if (f.type === "boolean") {
    const b = fieldBoolean(value, f);
    return b === null ? normalizeText(value) : b ? 1 : 0;
  }
  return normalizeText(value.trim());
}

function cellValue(raw: string, f: FieldSchema): number | string {
  if (f.type === "boolean") return fieldBoolean(raw, f) ? 1 : 0;
  const v = sortValue(raw, f);
  return typeof v === "number" ? v : normalizeText(raw.trim());
}

function matches(raw: string, f: FieldSchema, c: Condition, opts: AggregateOptions): boolean {
  const empty = raw.trim() === "";
  const titles = f.type === "relation" ? opts.relationTitles?.(f) : null;
  if (titles && c.op !== "empty" && c.op !== "not empty" && c.value.trim() !== "") {
    // A linked record matches by its ID or by its name.
    const want = normalizeText(c.value);
    const ids = splitList(raw);
    const texts = ids.flatMap((id) => [id, titles.get(id.trim()) ?? ""]).map(normalizeText);
    if (c.op === "contains" || c.op === "not contains") {
      const has = texts.some((t) => t.includes(want));
      return c.op === "contains" ? has : !has;
    }
    if (c.op === "=" || c.op === "!=") {
      const has = texts.some((t) => t === want);
      return c.op === "=" ? has : !has;
    }
  }
  switch (c.op) {
    case "empty":
      return empty;
    case "not empty":
      return !empty;
    case "contains":
    case "not contains": {
      const has = normalizeText(raw).includes(normalizeText(c.value));
      return c.op === "contains" ? has : !has;
    }
  }
  if (c.value.trim() === "" && (c.op === "=" || c.op === "!=")) {
    // `Field =` means empty, `Field !=` not empty.
    return c.op === "=" ? empty : !empty;
  }
  if (isMulti(f) && (c.op === "=" || c.op === "!=")) {
    const want = normalizeText(c.value);
    const has = splitList(raw).some((v) => normalizeText(v) === want);
    return c.op === "=" ? has : !has;
  }
  const lit = literalValue(c.value, f, opts);
  if (empty && f.type !== "boolean") return c.op === "!=";
  const val = cellValue(raw, f);
  let cmp: number;
  if (typeof val === "number" && typeof lit === "number") cmp = val - lit;
  else if (c.op === "=" || c.op === "!=") cmp = String(val) === String(lit) ? 0 : 1;
  else cmp = compareValues(String(val), String(lit));
  switch (c.op) {
    case "=":
      return cmp === 0;
    case "!=":
      return cmp !== 0;
    case ">":
      return cmp > 0;
    case "<":
      return cmp < 0;
    case ">=":
      return cmp >= 0;
    case "<=":
      return cmp <= 0;
  }
  return false;
}

/** Row indexes matching every condition of `where` (all rows without one). */
export function filterRows(db: Database, where?: string, opts: AggregateOptions = {}): number[] {
  const conds = parseWhere(db, where);
  const fields = conds.map((c) => fieldOf(db, c.key));
  const out: number[] = [];
  for (let row = 0; row < db.size; row++) {
    if (opts.only && !opts.only.has(row)) continue;
    if (conds.every((c, i) => matches(db.get(row, c.key), fields[i], c, opts))) out.push(row);
  }
  return out;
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

function aggregateRows(
  db: Database,
  rows: number[],
  expr: ValueExpr,
): Omit<AggregateResult, "total" | "filtered"> {
  if (expr.op === "count") return { op: "count", value: rows.length, matched: rows.length };
  const key = requireField(db, expr.field ?? "");
  const f = fieldOf(db, key);
  if (expr.op === "unique") {
    const seen = new Set<string>();
    for (const r of rows) {
      const raw = db.get(r, key);
      const values = isMulti(f) ? splitList(raw) : [raw.trim()];
      values.filter((v) => v !== "").forEach((v) => seen.add(normalizeText(v)));
    }
    return { op: "unique", value: seen.size, field: f, matched: rows.length };
  }

  const isDate = DATE_TYPES.includes(f.type);
  if (isDate && (expr.op === "min" || expr.op === "max")) {
    let best: { v: number; raw: string } | null = null;
    for (const r of rows) {
      const raw = db.get(r, key);
      const v = sortValue(raw, f);
      if (typeof v !== "number") continue;
      if (!best || (expr.op === "min" ? v < best.v : v > best.v)) best = { v, raw };
    }
    return { op: expr.op, value: best?.v ?? null, raw: best?.raw, field: f, matched: rows.length };
  }

  const numbers: number[] = [];
  for (const r of rows) {
    const raw = db.get(r, key);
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
  if (
    numbers.length === 0 &&
    db.column(key).some((v) => v.trim() !== "") &&
    !NUMERIC_TYPES.includes(f.type)
  ) {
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
  const filter = [where, expr.where].filter((w) => w && w.trim()).join(" and ");
  const rows = filterRows(db, filter, opts);
  return {
    ...aggregateRows(db, rows, expr),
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
  const expr = parseValueExpr(o.value);
  if (expr.op === "unique") throw new WidgetError("Charts support count, sum, avg, min and max");
  const filter = [o.where, expr.where].filter((w) => w && w.trim()).join(" and ");
  const rows = filterRows(db, filter, o);

  const buckets = new Map<string, { key: string; rows: number[] }>();
  for (const r of rows) {
    const raw = db.get(r, key).trim();
    const values = isMulti(field) ? splitList(raw) : [raw];
    for (const v of values.length ? values : [""]) {
      const id =
        field.type === "boolean" ? (v ? String(fieldBoolean(v, field)) : "") : normalizeText(v);
      const b = buckets.get(id) ?? { key: v, rows: [] };
      b.rows.push(r);
      buckets.set(id, b);
    }
  }

  let valueField: FieldSchema | undefined;
  const groups: Group[] = [];
  for (const b of buckets.values()) {
    const res = aggregateRows(db, b.rows, { op: expr.op, field: expr.field });
    valueField = res.field;
    const label = b.key === "" ? "None" : displayValue(b.key, field, ctx) || b.key;
    const color = field.options?.find(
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

/** Reads "Order date desc" into a column and a direction. */
export function parseSort(db: Database, sort: string): { key: string; dir: "asc" | "desc" } {
  const m = /^(.+?)(?:\s+(asc|desc|ascending|descending))?$/i.exec(sort.trim());
  const name = m?.[1] ?? sort;
  const dir = m?.[2]?.toLowerCase().startsWith("desc") ? "desc" : "asc";
  return { key: requireField(db, name), dir };
}

/** The records of a list widget: filtered, sorted, limited. */
export function topRecords(db: Database, o: ListOptions): ListResult {
  const rows = filterRows(db, o.where, o);
  if (o.sort && o.sort.trim()) {
    const { key, dir } = parseSort(db, o.sort);
    const f = fieldOf(db, key);
    const values = new Map(rows.map((r) => [r, sortValue(db.get(r, key), f)]));
    rows.sort((a, b) => {
      const va = values.get(a) ?? "";
      const vb = values.get(b) ?? "";
      // Empty values go last in both directions.
      if (va === "" || vb === "") return compareValues(va, vb);
      const c = compareValues(va, vb);
      return (dir === "desc" ? -c : c) || a - b;
    });
  }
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
    if (o.sort) {
      const { key } = parseSort(db, o.sort);
      if (!skip.has(key) && !columns.includes(key)) columns.push(key);
    }
  }
  return { rows: rows.slice(0, limit), columns, matched: rows.length };
}

// --- Progress ----------------------------------------------------------------

/** A goal written as a number ("100", "12.5") or null when it is an expression. */
export function goalNumber(goal: string | undefined): number | null {
  if (!goal || !goal.trim()) return null;
  return /^[\d\s.,+-]+$/.test(goal.trim()) ? parseNumber(goal, ".") : null;
}
