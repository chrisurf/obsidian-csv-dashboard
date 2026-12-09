/**
 * A database: one CSV file with its schema. Pure — reading, changing and
 * writing records, IDs and search. No Obsidian dependency.
 */

import { CsvFormat, DEFAULT_FORMAT, parseCsv, serializeCsv } from "../csv/csv";
import { decodeSchemaLine, encodeSchemaLine, isSchemaLine } from "../schema/header";
import { hiddenFieldKeys, renameInRules } from "../schema/conditions";
import { DetectOptions, detectSchema, normalizeLayout, reconcileSchema } from "../schema/detect";
import {
  displayValue,
  FormatContext,
  normalizeText,
  resolveDefault,
  splitList,
} from "../schema/format";
import { DatabaseSchema, FieldSchema, fieldLabel } from "../schema/types";
import { validateValue } from "../schema/validate";
import { cleanFilter, filterKeys, renameFilterKey } from "./filter";
import { normalizeViews, renameInViews } from "./tableViews";

export interface SearchHit {
  row: number;
  score: number;
  /** Field whose value matched best. */
  key: string;
  /** Text of that value, for the suggestion list. */
  snippet: string;
}

export class Database {
  header: string[];
  rows: string[][];
  schema: DatabaseSchema;
  format: CsvFormat;
  /** True when the file holds a schema line. */
  schemaStored: boolean;

  constructor(
    header: string[],
    rows: string[][],
    schema: DatabaseSchema,
    format: CsvFormat = DEFAULT_FORMAT,
    schemaStored = false,
  ) {
    this.header = header;
    this.rows = rows;
    this.schema = schema;
    this.format = format;
    this.schemaStored = schemaStored;
  }

  /** Reads a CSV file; detects the schema when the file has none. */
  static parse(text: string, opts: DetectOptions = {}): Database {
    const clean = text.replace(/^\ufeff/, "");
    const bom = clean.length !== text.length;
    let body = clean;
    let stored: DatabaseSchema | null = null;
    const firstBreak = clean.indexOf("\n");
    const firstLine = firstBreak < 0 ? clean : clean.slice(0, firstBreak).replace(/\r$/, "");
    if (isSchemaLine(firstLine)) {
      stored = decodeSchemaLine(firstLine);
      body = firstBreak < 0 ? "" : clean.slice(firstBreak + 1);
    }
    const parsed = parseCsv(body);
    const format: CsvFormat = { ...parsed.format, bom };
    if (firstBreak >= 0 && /\r\n/.test(clean.slice(0, firstBreak + 1))) format.newline = "\r\n";
    const [header = [], ...rest] = parsed.rows;
    const width = header.length;
    // Drop fully empty lines, pad short rows.
    const rows = rest
      .filter((r) => !(r.length === 1 && r[0] === ""))
      .map((r) => (r.length < width ? [...r, ...new Array<string>(width - r.length).fill("")] : r));

    if (stored) {
      const { schema } = reconcileSchema(stored, header, rows, opts);
      return new Database(header, rows, schema, format, true);
    }
    return new Database(header, rows, detectSchema(header, rows, opts), format, false);
  }

  /** The whole file: schema line (when wanted) and CSV. */
  serialize(includeSchema = true): string {
    const preamble = includeSchema ? [encodeSchemaLine(this.schema)] : [];
    return serializeCsv([this.header, ...this.rows], this.format, preamble);
  }

  // --- Fields --------------------------------------------------------------

  field(key: string): FieldSchema | undefined {
    return this.schema.fields.find((f) => f.key === key);
  }

  col(key: string): number {
    return this.header.indexOf(key);
  }

  get size(): number {
    return this.rows.length;
  }

  get(row: number, key: string): string {
    const c = this.col(key);
    return c < 0 ? "" : (this.rows[row]?.[c] ?? "");
  }

  set(row: number, key: string, value: string): void {
    const c = this.col(key);
    if (c < 0 || !this.rows[row]) return;
    this.rows[row][c] = value;
  }

  column(key: string): string[] {
    const c = this.col(key);
    return c < 0 ? [] : this.rows.map((r) => r[c] ?? "");
  }

  record(row: number): Record<string, string> {
    const out: Record<string, string> = {};
    this.header.forEach((k, i) => (out[k] = this.rows[row]?.[i] ?? ""));
    return out;
  }

  /** Every value present in a choice column, for dropdown suggestions. */
  choiceValues(key: string): string[] {
    const f = this.field(key);
    const values = new Set<string>((f?.options ?? []).map((o) => o.value));
    for (const v of this.column(key)) {
      if (f?.type === "multiselect") splitList(v).forEach((x) => values.add(x));
      else if (v.trim()) values.add(v.trim());
    }
    return [...values];
  }

  // --- Records -------------------------------------------------------------

  /** A new, empty record with defaults and a fresh ID (not added yet). */
  blankRecord(): string[] {
    return this.header.map((key) => {
      const f = this.field(key);
      if (!f) return "";
      if (key === this.schema.idField || f.type === "id") return this.nextId(key);
      return resolveDefault(f);
    });
  }

  addRow(values?: string[]): number {
    const row = values ?? this.blankRecord();
    this.rows.push(row.slice(0, this.header.length));
    return this.rows.length - 1;
  }

  deleteRow(row: number): void {
    this.rows.splice(row, 1);
  }

  duplicateRow(row: number): number {
    const copy = this.rows[row].slice();
    const idKey = this.schema.idField;
    if (idKey) copy[this.col(idKey)] = this.nextId(idKey);
    for (const f of this.schema.fields) {
      if (f.unique && f.key !== idKey) copy[this.col(f.key)] = "";
    }
    this.rows.splice(row + 1, 0, copy);
    return row + 1;
  }

  /** Next ID: max + 1 for numeric IDs, else a short random key. */
  nextId(key = this.schema.idField ?? "id"): string {
    const values = this.column(key).filter((v) => v.trim() !== "");
    if (values.length === 0 || values.every((v) => /^\d+$/.test(v.trim()))) {
      const max = values.reduce((m, v) => Math.max(m, Number(v)), 0);
      return String(max + 1);
    }
    const prefix = /^([A-Za-z]+-?)\d+$/.exec(values[values.length - 1])?.[1];
    if (prefix && values.every((v) => v.startsWith(prefix))) {
      const nums = values.map((v) => Number(v.slice(prefix.length)) || 0);
      const width = values[values.length - 1].length - prefix.length;
      return prefix + String(Math.max(...nums) + 1).padStart(width, "0");
    }
    const taken = new Set(values);
    let id = "";
    do id = Math.random().toString(36).slice(2, 10);
    while (taken.has(id));
    return id;
  }

  /** Adds an ID column (first position) with numbers 1…n. */
  addIdColumn(key = "id"): void {
    let name = key;
    let i = 2;
    while (this.header.includes(name)) name = `${key}${i++}`;
    this.header.unshift(name);
    this.rows.forEach((r, idx) => r.unshift(String(idx + 1)));
    const field: FieldSchema = {
      key: name,
      type: "id",
      readonly: true,
      visible: { table: true, form: false, card: false },
    };
    this.schema.fields.unshift(field);
    this.schema.idField = name;
    this.schema.layout = normalizeLayout(this.schema).layout;
  }

  /** Adds a column at the end. */
  addColumn(field: FieldSchema): void {
    this.header.push(field.key);
    this.rows.forEach((r) => r.push(""));
    this.schema.fields.push(field);
    this.schema.layout = normalizeLayout(this.schema).layout;
  }

  renameColumn(from: string, to: string): void {
    const c = this.col(from);
    if (c < 0 || !to || this.header.includes(to)) return;
    this.header[c] = to;
    const f = this.field(from);
    if (f) f.key = to;
    for (const s of this.schema.layout.sections) {
      for (const it of s.items) if (it.key === from) it.key = to;
    }
    renameInRules(this.schema.layout.sections, from, to);
    for (const k of ["idField", "titleField", "subtitleField", "imageField"] as const) {
      if (this.schema[k] === from) this.schema[k] = to;
    }
    if (this.schema.table?.sort?.key === from) this.schema.table.sort.key = to;
    renameFilterKey(this.schema.filter, from, to);
    renameInViews(this.schema, from, to);
    for (const lf of this.schema.fields) {
      if (lf.lookup?.relation === from) lf.lookup.relation = to;
    }
  }

  removeColumn(key: string): void {
    const c = this.col(key);
    if (c < 0) return;
    this.header.splice(c, 1);
    this.rows.forEach((r) => r.splice(c, 1));
    this.schema.fields = this.schema.fields.filter((f) => f.key !== key);
    for (const k of ["idField", "titleField", "subtitleField", "imageField"] as const) {
      if (this.schema[k] === key) this.schema[k] = undefined;
    }
    if (this.schema.filter)
      this.schema.filter = cleanFilter(this.schema.filter, filterKeys(this)) ?? undefined;
    this.schema.layout = normalizeLayout(this.schema).layout;
    normalizeViews(this.schema);
  }

  rowById(id: string): number {
    const key = this.schema.idField;
    if (!key) return -1;
    const c = this.col(key);
    return this.rows.findIndex((r) => (r[c] ?? "").trim() === id.trim());
  }

  idOf(row: number): string {
    const key = this.schema.idField;
    return key ? this.get(row, key) : String(row + 1);
  }

  /** Human title of a record (title field, else first non-empty value). */
  title(row: number, ctx?: FormatContext, key = this.schema.titleField): string {
    if (key) {
      const f = this.field(key);
      const v = this.get(row, key);
      if (v.trim()) return f && ctx ? displayValue(v, f, ctx) : v;
    }
    const first = this.rows[row]?.find(
      (v, i) => v.trim() && this.header[i] !== this.schema.idField,
    );
    return first ?? `${this.schema.recordName ?? "Record"} ${row + 1}`;
  }

  // --- Validation ------------------------------------------------------------

  validate(row: number, key: string, value: string): string | null {
    const f = this.field(key);
    if (!f) return null;
    return validateValue(value, f, { column: this.column(key), row });
  }

  /**
   * Errors of a whole record, by field key. Fields in sections hidden by
   * their condition are not checked (their values are kept as they are).
   */
  validateRecord(row: number, values: string[]): Record<string, string> {
    const errors: Record<string, string> = {};
    const hidden = this.hiddenFields(values);
    this.header.forEach((key, i) => {
      const f = this.field(key);
      if (!f || f.readonly || hidden.has(key)) return;
      const err = validateValue(values[i] ?? "", f, { column: this.column(key), row });
      if (err) errors[key] = err;
    });
    return errors;
  }

  /** Fields in form sections whose condition does not hold for these values. */
  hiddenFields(values: string[]): Set<string> {
    return hiddenFieldKeys(this.schema, (key) => values[this.col(key)] ?? "");
  }

  // --- Search ----------------------------------------------------------------

  /**
   * Records matching every word of the query in some field, best first.
   * Title matches and matches at the start of a word rank higher.
   */
  search(query: string, ctx: FormatContext, limit = Infinity): SearchHit[] {
    const words = normalizeText(query).split(/\s+/).filter(Boolean);
    if (words.length === 0) return [];
    const fields = this.schema.fields;
    const hits: SearchHit[] = [];
    for (let row = 0; row < this.rows.length; row++) {
      const texts = fields.map((f) => {
        const raw = this.get(row, f.key);
        let text = displayValue(raw, f, ctx) || raw;
        if (f.type === "relation" && ctx.relationTitle) {
          const names = splitList(raw).map((id) => ctx.relationTitle?.(f, id) ?? "");
          text = [text, ...names].filter(Boolean).join(" ");
        }
        return normalizeText(text);
      });
      let score = 0;
      let bestKey = "";
      let bestScore = -1;
      let ok = true;
      for (const w of words) {
        let wordBest = 0;
        texts.forEach((t, i) => {
          const at = t.indexOf(w);
          if (at < 0) return;
          let s = 1;
          if (at === 0 || /\W/.test(t[at - 1])) s += 2;
          if (t === w) s += 3;
          if (fields[i].key === this.schema.titleField) s += 3;
          if (s > wordBest) wordBest = s;
          if (s > bestScore) {
            bestScore = s;
            bestKey = fields[i].key;
          }
        });
        if (wordBest === 0) {
          ok = false;
          break;
        }
        score += wordBest;
      }
      if (!ok) continue;
      const f = this.field(bestKey);
      const raw = this.get(row, bestKey);
      let shown = f ? displayValue(raw, f, ctx) || raw : raw;
      if (f?.type === "relation" && ctx.relationTitle) {
        shown = splitList(raw)
          .map((id) => ctx.relationTitle?.(f, id) ?? id)
          .join(", ");
      }
      hits.push({
        row,
        score,
        key: bestKey,
        snippet: f ? `${fieldLabel(f)}: ${shown}` : raw,
      });
    }
    hits.sort((a, b) => b.score - a.score || a.row - b.row);
    return hits.slice(0, limit);
  }
}
