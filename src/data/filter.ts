/**
 * Record filters: conditions on fields, joined by `and` / `or` in groups,
 * evaluated against the typed values of a database. Also reads the `where`
 * text of dashboard widgets into the same structure, so the table's column
 * filters and the dashboards share one evaluator. Pure — no Obsidian.
 */

import type { Database } from "./database";
import { DateParts, dateSortKey, parseDate, today as todayParts } from "../schema/dates";
import {
  compareValues,
  fieldBoolean,
  fieldDate,
  fieldNumber,
  normalizeText,
  parseNumber,
  sortValue,
  splitList,
} from "../schema/format";
import {
  DATE_TYPES,
  FieldSchema,
  FilterCondition,
  FilterNode,
  FilterOp,
  NUMERIC_TYPES,
  RecordFilter,
} from "../schema/types";

/** A problem in a filter (unknown field, unreadable condition), shown as is. */
export class FilterError extends Error {}

export interface FilterOptions {
  /** “Today” for relative dates (tests pin it). */
  today?: DateParts;
  /**
   * Names of linked records by ID, per relation field, so a filter can say
   * `Brand = Nonna Rosa Pasta` instead of `Brand = 3`.
   */
  relationTitles?: (field: FieldSchema) => Map<string, string> | null | undefined;
}

// --- Structure ---------------------------------------------------------------

export function isGroup(node: FilterNode): node is RecordFilter {
  return (node as RecordFilter).items !== undefined;
}

/** Operators that need no value. */
const NO_VALUE: FilterOp[] = ["empty", "not empty"];
const LIST_OPS: FilterOp[] = ["any of", "all of", "none of"];

/** True when a condition says something (a list with values, an operator with a value). */
export function isComplete(c: FilterCondition): boolean {
  if (NO_VALUE.includes(c.op)) return true;
  if (LIST_OPS.includes(c.op)) return (c.values ?? []).length > 0;
  return (c.value ?? "").trim() !== "" || c.op === "=" || c.op === "!=";
}

/** Every condition of a filter, depth first. */
export function conditions(node: FilterNode | null | undefined): FilterCondition[] {
  if (!node) return [];
  return isGroup(node) ? node.items.flatMap((n) => conditions(n)) : [node];
}

/**
 * The filter without incomplete conditions, conditions on unknown columns
 * (when `keys` is given) and empty groups; null when nothing is left.
 */
export function cleanFilter(
  node: FilterNode | null | undefined,
  keys?: string[],
): RecordFilter | null {
  const clean = (n: FilterNode): FilterNode | null => {
    if (!isGroup(n)) return isComplete(n) && (!keys || keys.includes(n.key)) ? n : null;
    const items = n.items.map(clean).filter((x): x is FilterNode => x !== null);
    return items.length ? { join: n.join, items } : null;
  };
  const out = node ? clean(node) : null;
  if (!out) return null;
  return isGroup(out) ? out : { join: "and", items: [out] };
}

/** A deep copy (filters are plain JSON). */
export function cloneFilter<T extends FilterNode>(node: T): T {
  return JSON.parse(JSON.stringify(node)) as T;
}

export function sameFilter(
  a: FilterNode | null | undefined,
  b: FilterNode | null | undefined,
): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

/** Renames a column in every condition (after a field was renamed). */
export function renameFilterKey(node: FilterNode | undefined, from: string, to: string): void {
  for (const c of conditions(node)) if (c.key === from) c.key = to;
}

// --- Column filters (the table: one condition per column) --------------------

/** The condition on a column at the top level of a filter. */
export function columnCondition(
  filter: RecordFilter | null | undefined,
  key: string,
): FilterCondition | undefined {
  return filter?.items.find((n): n is FilterCondition => !isGroup(n) && n.key === key);
}

/**
 * Sets (or removes, with null) the condition on a column, keeping the others.
 * Returns the new filter, or null when it has no conditions left.
 */
export function setColumnCondition(
  filter: RecordFilter | null | undefined,
  key: string,
  condition: FilterCondition | null,
): RecordFilter | null {
  const items = (filter?.items ?? []).slice();
  const at = items.findIndex((n) => !isGroup(n) && n.key === key);
  if (condition && at >= 0) items[at] = condition;
  else if (condition) items.push(condition);
  else if (at >= 0) items.splice(at, 1);
  return items.length ? { join: filter?.join ?? "and", items } : null;
}

// --- Dates and periods -------------------------------------------------------

const DAY = 86400000;

/** Days since 1970-01-01 (UTC) of a date, ignoring the time. */
function dayNumber(p: { year: number; month: number; day: number }): number {
  return Math.round(Date.UTC(p.year, p.month - 1, p.day) / DAY);
}

function partsOfDay(n: number): DateParts {
  const d = new Date(n * DAY);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: 0,
    minute: 0,
    second: 0,
  };
}

/** `today`, `today - 30`, `today + 7 days`; null for anything else. */
export function relativeDay(value: string, base: DateParts): DateParts | null {
  const m = /^today\s*(?:([+-])\s*(\d+)\s*(?:d|days?)?)?$/i.exec(value.trim());
  if (!m) return null;
  const n = m[1] ? (m[1] === "-" ? -1 : 1) * Number(m[2]) : 0;
  return partsOfDay(dayNumber(base) + n);
}

/** A range of days, both ends included. */
export interface Period {
  start: number;
  end: number;
}

const UNIT = "(day|days|week|weeks|month|months|year|years)";
const PERIOD_RE = new RegExp(
  `^(?:(today|yesterday|tomorrow)|(this|last|next)\\s+(week|month|year)|(last|next)\\s+(\\d+)\\s+${UNIT})$`,
  "i",
);

/** Adds months to a day, keeping the day of the month where possible. */
function addMonths(p: DateParts, months: number): number {
  const total = p.year * 12 + (p.month - 1) + months;
  const year = Math.floor(total / 12);
  const month = (total % 12) + 1;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return dayNumber({ year, month, day: Math.min(p.day, last) });
}

/**
 * Reads a period relative to today: `today`, `yesterday`, `tomorrow`,
 * `this|last|next week|month|year` (weeks start on Monday), `last|next N
 * days|weeks|months|years` (from N days ago, or until N days ahead, today
 * included). Null when the text is not a period.
 */
export function parsePeriod(text: string, base: DateParts = todayParts()): Period | null {
  const m = PERIOD_RE.exec(text.trim().replace(/\s+/g, " "));
  if (!m) return null;
  const t = dayNumber(base);
  if (m[1]) {
    const shift = { today: 0, yesterday: -1, tomorrow: 1 }[m[1].toLowerCase() as "today"];
    return { start: t + shift, end: t + shift };
  }
  if (m[2]) {
    const dir = { this: 0, last: -1, next: 1 }[m[2].toLowerCase() as "this"];
    const unit = m[3].toLowerCase();
    if (unit === "week") {
      const weekday = (new Date(t * DAY).getUTCDay() + 6) % 7; // Monday = 0
      const start = t - weekday + dir * 7;
      return { start, end: start + 6 };
    }
    if (unit === "month") {
      const first = addMonths({ ...base, day: 1 }, dir);
      const p = partsOfDay(first);
      const last = new Date(Date.UTC(p.year, p.month, 0)).getUTCDate();
      return { start: first, end: first + last - 1 };
    }
    const year = base.year + dir;
    return {
      start: dayNumber({ year, month: 1, day: 1 }),
      end: dayNumber({ year, month: 12, day: 31 }),
    };
  }
  const sign = m[4].toLowerCase() === "last" ? -1 : 1;
  const n = Number(m[5]);
  const unit = m[6].toLowerCase().replace(/s$/, "");
  let other: number;
  if (unit === "day") other = t + sign * n;
  else if (unit === "week") other = t + sign * n * 7;
  else other = addMonths(base, sign * n * (unit === "year" ? 12 : 1));
  return sign < 0 ? { start: other, end: t } : { start: t, end: other };
}

export function isPeriod(text: string): boolean {
  return PERIOD_RE.test(text.trim().replace(/\s+/g, " "));
}

/** Periods offered in pickers. */
export const PERIODS = [
  "today",
  "yesterday",
  "tomorrow",
  "this week",
  "last week",
  "next week",
  "this month",
  "last month",
  "next month",
  "this year",
  "last year",
  "next year",
  "last 7 days",
  "last 30 days",
  "last 90 days",
  "next 7 days",
  "next 30 days",
  "next 90 days",
];

/** Periods that make sense for anniversaries (birthdays, renewals). */
export const ANNIVERSARY_PERIODS = [
  "today",
  "tomorrow",
  "this week",
  "next week",
  "this month",
  "next month",
  "next 7 days",
  "next 30 days",
];

/** True when the date's day and month fall in the period, whatever its year. */
function anniversaryIn(p: DateParts, period: Period): boolean {
  const from = partsOfDay(period.start).year;
  const to = partsOfDay(period.end).year;
  for (let year = from; year <= to; year++) {
    const last = new Date(Date.UTC(year, p.month, 0)).getUTCDate();
    // 29 February counts on 28 February in other years.
    const n = dayNumber({ year, month: p.month, day: Math.min(p.day, last) });
    if (n >= period.start && n <= period.end) return true;
  }
  return false;
}

// --- Evaluation --------------------------------------------------------------

function isMulti(f: FieldSchema): boolean {
  return f.type === "multiselect" || (f.type === "relation" && !!f.relation?.multiple);
}

/** The comparable form of a value written in a filter. */
function literalValue(value: string, f: FieldSchema, opts: FilterOptions): number | string {
  if (NUMERIC_TYPES.includes(f.type)) {
    const n = parseNumber(value, ".") ?? fieldNumber(value, f);
    return n ?? normalizeText(value);
  }
  if (DATE_TYPES.includes(f.type)) {
    const rel = relativeDay(value, opts.today ?? todayParts());
    if (rel) return dateSortKey(rel);
    const own = sortValue(value, f);
    if (typeof own === "number") return own;
    for (const fmt of [
      "YYYY-MM-DD HH:mm",
      "YYYY-MM-DDTHH:mm",
      "YYYY-MM-DD",
      "DD.MM.YYYY",
      "MM/DD/YYYY",
      "HH:mm",
    ]) {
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

/** The values of a cell for list operators, normalized ("yes"/"no" for yes/no fields). */
function cellList(raw: string, f: FieldSchema): string[] {
  if (f.type === "boolean") return [fieldBoolean(raw, f) ? "yes" : "no"];
  return (isMulti(f) ? splitList(raw) : raw.trim() ? [raw.trim()] : []).map(normalizeText);
}

function wantedValue(v: string, f: FieldSchema): string {
  if (f.type === "boolean" && v !== "") {
    const b = fieldBoolean(v, f);
    if (b !== null) return b ? "yes" : "no";
  }
  return normalizeText(v.trim());
}

/** Does one stored value match a condition? */
export function matchesCondition(
  raw: string,
  f: FieldSchema,
  c: FilterCondition,
  opts: FilterOptions = {},
): boolean {
  const empty = raw.trim() === "";
  const value = c.value ?? "";
  const titles = f.type === "relation" ? opts.relationTitles?.(f) : null;

  if (LIST_OPS.includes(c.op)) {
    const wanted = (c.values ?? []).map((v) => wantedValue(v, f));
    if (wanted.length === 0) return true;
    let have = cellList(raw, f);
    if (titles) {
      // A linked record matches by its ID or by its name.
      const ids = splitList(raw);
      have = [...ids, ...ids.map((id) => titles.get(id) ?? "")].map(normalizeText);
    }
    const has = (w: string) => (w === "" ? empty : have.includes(w));
    if (c.op === "all of") return wanted.filter((w) => w !== "").every(has);
    const any = wanted.some(has);
    return c.op === "any of" ? any : !any;
  }

  if (c.op === "in" || c.op === "not in" || c.op === "anniversary in") {
    const period = parsePeriod(value, opts.today ?? todayParts());
    if (!period) return true;
    const p = empty || f.type === "time" ? null : fieldDate(raw, f);
    if (c.op === "anniversary in") return !!p && anniversaryIn(p, period);
    const inside = !!p && dayNumber(p) >= period.start && dayNumber(p) <= period.end;
    return c.op === "in" ? inside : !inside;
  }

  if (titles && c.op !== "empty" && c.op !== "not empty" && value.trim() !== "") {
    const want = normalizeText(value);
    const texts = splitList(raw)
      .flatMap((id) => [id, titles.get(id.trim()) ?? ""])
      .map(normalizeText);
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
      const has = normalizeText(raw).includes(normalizeText(value));
      return c.op === "contains" ? has : !has;
    }
  }
  if (value.trim() === "" && (c.op === "=" || c.op === "!=")) {
    // `Field =` means empty, `Field !=` not empty.
    return c.op === "=" ? empty : !empty;
  }
  if (isMulti(f) && (c.op === "=" || c.op === "!=")) {
    const want = normalizeText(value);
    const has = splitList(raw).some((v) => normalizeText(v) === want);
    return c.op === "=" ? has : !has;
  }
  const lit = literalValue(value, f, opts);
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

/** The schema of a column; a plain text field when the schema lacks it. */
function fieldOf(db: Database, key: string): FieldSchema {
  return db.field(key) ?? { key, type: "text", visible: { table: true, form: true, card: true } };
}

/** Does a record match a filter? Conditions on unknown columns are ignored. */
export function matchesRecord(
  db: Database,
  row: number,
  node: FilterNode,
  opts: FilterOptions = {},
): boolean {
  if (isGroup(node)) {
    if (node.items.length === 0) return true;
    return node.join === "or"
      ? node.items.some((n) => matchesRecord(db, row, n, opts))
      : node.items.every((n) => matchesRecord(db, row, n, opts));
  }
  if (!db.header.includes(node.key) || !isComplete(node)) return true;
  return matchesCondition(db.get(row, node.key), fieldOf(db, node.key), node, opts);
}

/** Row indexes matching a filter (all rows without one). */
export function filterRecords(
  db: Database,
  filter: FilterNode | null | undefined,
  opts: FilterOptions = {},
): number[] {
  const rows = [...Array(db.size).keys()];
  if (!filter) return rows;
  return rows.filter((r) => matchesRecord(db, r, filter, opts));
}

// --- Field names -------------------------------------------------------------

/** Column key for a name, matching keys and labels case-insensitively. */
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
  if (key === null) throw new FilterError(`Unknown field “${name.trim()}”`);
  return key;
}

// --- `where` text ------------------------------------------------------------

function unquote(s: string): string {
  const t = s.trim();
  return /^(["']).*\1$/.test(t) ? t.slice(1, -1) : t;
}

/** Splits "A, B, 'C, D'" at commas outside quotes. */
function splitValues(text: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quote = "";
  for (const ch of text) {
    if (quote) {
      if (ch === quote) quote = "";
      cur += ch;
    } else if ((ch === '"' || ch === "'") && cur.trim() === "") {
      quote = ch;
      cur += ch;
    } else if (ch === ",") {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.map(unquote).filter((v) => v !== "");
}

type Reader = (part: string) => { name: string; condition: Omit<FilterCondition, "key"> } | null;

/** The forms of one condition, tried in order. */
const READERS: Reader[] = [
  (part) => {
    const m = /^(.+?)\s+is\s+(not\s+)?empty$/i.exec(part);
    return m ? { name: m[1], condition: { op: m[2] ? "not empty" : "empty" } } : null;
  },
  (part) => {
    const m = /^(.+?)\s+anniversary\s+(?:in|is|=)\s+(.+)$/i.exec(part);
    if (!m) return null;
    if (!isPeriod(m[2])) throw new FilterError(`Unknown period “${m[2].trim()}”`);
    return { name: m[1], condition: { op: "anniversary in", value: normalizePeriod(m[2]) } };
  },
  (part) => {
    const m = /^(.+?)\s+(?:(?:is|contains)\s+)?(any|all|none)\s+of\s+(.+)$/i.exec(part);
    if (!m) return null;
    const op = `${m[2].toLowerCase()} of` as FilterOp;
    return { name: m[1], condition: { op, values: splitValues(m[3]) } };
  },
  (part) => {
    const m = /^(.+?)\s+(not\s+in|in)\s+(.+)$/i.exec(part);
    if (!m || !isPeriod(m[3])) return null;
    const op: FilterOp = /^not/i.test(m[2]) ? "not in" : "in";
    return { name: m[1], condition: { op, value: normalizePeriod(m[3]) } };
  },
  (part) => {
    const m = /^(.+?)\s+(not\s+contains|does\s+not\s+contain|contains)\s+(.+)$/i.exec(part);
    if (!m) return null;
    const op: FilterOp = /^(not|does)/i.test(m[2]) ? "not contains" : "contains";
    return { name: m[1], condition: { op, value: unquote(m[3]) } };
  },
  (part) => {
    const m = /^(.+?)\s*(!=|<>|>=|<=|==|=|>|<)\s*(.*)$/.exec(part);
    if (!m) return null;
    const op = (m[2] === "==" ? "=" : m[2] === "<>" ? "!=" : m[2]) as FilterOp;
    return { name: m[1], condition: { op, value: unquote(m[3]) } };
  },
  (part) => {
    const m = /^(.+?)\s+is\s+(not\s+)?(.+)$/i.exec(part);
    if (!m) return null;
    return { name: m[1], condition: { op: m[2] ? "!=" : "=", value: unquote(m[3]) } };
  },
];

function normalizePeriod(text: string): string {
  return text.trim().replace(/\s+/g, " ").toLowerCase();
}

/** Reads one condition; the first form whose field name exists wins. */
export function parseCondition(db: Database, part: string): FilterCondition {
  let unknown: string | null = null;
  for (const read of READERS) {
    const r = read(part);
    if (!r) continue;
    const key = findField(db, r.name);
    if (key !== null) return { key, ...r.condition };
    unknown = unknown ?? r.name;
  }
  if (unknown !== null) throw new FilterError(`Unknown field “${unknown.trim()}”`);
  throw new FilterError(`Cannot read the filter “${part}”`);
}

/**
 * Reads a `where` text into a filter: conditions joined by `and` / `or`
 * (`and` binds tighter), with optional parentheses. Values with spaces need
 * no quotes; quotes keep an `and` or `or` inside a value.
 */
export function parseWhere(db: Database, where: string | undefined): RecordFilter {
  const s = (where ?? "").trim();
  if (!s) return { join: "and", items: [] };
  let pos = 0;

  const keyword = (word: string): boolean => {
    const m = new RegExp(`^\\s+${word}(?:\\s+|(?=\\())`, "i").exec(s.slice(pos));
    if (!m) return false;
    pos += m[0].length;
    return true;
  };
  const skipWs = () => {
    while (pos < s.length && /\s/.test(s[pos])) pos++;
  };

  const readCondition = (depth: number): string => {
    const start = pos;
    let inner = 0;
    while (pos < s.length) {
      const ch = s[pos];
      if ((ch === '"' || ch === "'") && (pos === start || /[\s=<>!,]/.test(s[pos - 1]))) {
        const close = s.indexOf(ch, pos + 1);
        if (close > 0 && (close + 1 === s.length || /[\s),]/.test(s[close + 1]))) {
          pos = close + 1;
          continue;
        }
      }
      if (/\s/.test(ch) && /^\s+(and|or)(?:\s+|(?=\())/i.test(s.slice(pos))) break;
      if (ch === "(") inner++;
      if (ch === ")") {
        if (inner > 0) inner--;
        else if (depth > 0) break;
      }
      pos++;
    }
    return s.slice(start, pos).trim();
  };

  const parseTerm = (depth: number): FilterNode => {
    skipWs();
    if (s[pos] === "(") {
      pos++;
      const node = parseOr(depth + 1);
      skipWs();
      if (s[pos] !== ")") throw new FilterError("A “(” in the filter has no matching “)”");
      pos++;
      return node;
    }
    const text = readCondition(depth);
    if (!text) throw new FilterError(`Cannot read the filter “${s}”`);
    return parseCondition(db, text);
  };
  const parseAnd = (depth: number): FilterNode => {
    const items = [parseTerm(depth)];
    while (keyword("and")) items.push(parseTerm(depth));
    return items.length === 1 ? items[0] : { join: "and", items };
  };
  const parseOr = (depth: number): FilterNode => {
    const items = [parseAnd(depth)];
    while (keyword("or")) items.push(parseAnd(depth));
    return items.length === 1 ? items[0] : { join: "or", items };
  };

  const node = parseOr(0);
  skipWs();
  if (pos < s.length) throw new FilterError(`Cannot read the filter “${s.slice(pos).trim()}”`);
  return isGroup(node) ? node : { join: "and", items: [node] };
}

/** Joins several `where` texts so that all of them must match. */
export function joinWhere(...parts: (string | undefined)[]): string {
  const list = parts.map((p) => (p ?? "").trim()).filter(Boolean);
  return list.length <= 1 ? (list[0] ?? "") : list.map((p) => `(${p})`).join(" and ");
}
