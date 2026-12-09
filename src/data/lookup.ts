/**
 * Lookup fields: values of the record(s) linked through a relation field,
 * computed when shown and never stored. Pure — no Obsidian dependency.
 */

import { compareValues, displayValue, FormatContext, sortValue, splitList } from "../schema/format";
import { FieldSchema, fieldLabel } from "../schema/types";
import type { Database } from "./database";

export type LookupProblem =
  /** The lookup names no relation, or a field that is not a relation. */
  | "no-relation"
  /** The relation's target database is not found or not loaded. */
  | "no-target"
  /** The target has no field with that key. */
  | "no-field";

export interface LookupResult {
  /** The relation field of the source database. */
  relation?: FieldSchema;
  /** The field of the target whose values are shown. */
  field?: FieldSchema;
  /** Stored values of the linked records, in link order; empty ones left out. */
  values: string[];
  problem?: LookupProblem;
}

/** The relation field a lookup reads through, when it is one. */
export function lookupRelation(source: Database, lookup: FieldSchema): FieldSchema | undefined {
  const key = lookup.lookup?.relation;
  const rel = key ? source.field(key) : undefined;
  return rel?.type === "relation" ? rel : undefined;
}

/**
 * Values of `lookup` for one record of `source` (`values` in header order),
 * read from `target`, the relation's database (null when not available).
 */
export function lookupValues(
  source: Database,
  values: string[],
  lookup: FieldSchema,
  target: Database | null,
): LookupResult {
  const relation = lookupRelation(source, lookup);
  if (!relation) return { values: [], problem: "no-relation" };
  if (!target) return { relation, values: [], problem: "no-target" };
  const key = lookup.lookup?.field ?? "";
  const field = target.field(key);
  if (!field || field.type === "lookup") return { relation, values: [], problem: "no-field" };
  const c = source.col(relation.key);
  const ids = splitList(c < 0 ? "" : (values[c] ?? ""));
  const out: string[] = [];
  for (const id of ids) {
    const row = target.rowById(id);
    if (row < 0) continue;
    const v = target.get(row, field.key);
    if (v.trim() !== "") out.push(v);
  }
  return { relation, field, values: out };
}

/** The values as text, e.g. for search and dashboards ("Japan, Italy"). */
export function lookupText(res: LookupResult, ctx: FormatContext): string {
  const f = res.field;
  if (!f) return "";
  return res.values.map((v) => displayValue(v, f, ctx) || v).join(", ");
}

/** Sort key of a lookup: the first value, sorted the way its field sorts. */
export function lookupSortValue(res: LookupResult): number | string {
  if (!res.field || res.values.length === 0) return "";
  return sortValue(res.values[0], res.field);
}

/** Compares two lookup results for sorting. */
export function compareLookups(a: LookupResult, b: LookupResult): number {
  return compareValues(lookupSortValue(a), lookupSortValue(b));
}

/** Plain-language explanation of a problem, for the form and card. */
export function lookupProblemText(lookup: FieldSchema, res: LookupResult): string {
  switch (res.problem) {
    case "no-relation":
      return "Choose the relation in “Configure fields”.";
    case "no-target":
      return res.relation
        ? `The database linked by ${fieldLabel(res.relation)} is not found.`
        : "The linked database is not found.";
    case "no-field":
      return `The linked database has no field “${lookup.lookup?.field ?? ""}”.`;
    default:
      return "";
  }
}

/** Fields of a target database a lookup can show (not relations or lookups). */
export function lookupChoices(target: Database): FieldSchema[] {
  return target.schema.fields.filter((f) => f.type !== "relation" && f.type !== "lookup");
}

/** The values of a lookup for one record, and the linked database's field they come from. */
export interface LookupCells {
  field: FieldSchema;
  values: string[];
}

/** Resolves lookups of one database for many records (filters, dashboards). */
export type LookupResolver = (lookup: FieldSchema, row: number) => LookupCells | null;

/**
 * A resolver for the lookups of `source`: `target` gives the database a
 * relation field points to (null when not available). Each target is indexed
 * by ID once, on first use, so filtering or grouping many records stays fast.
 * Returns null for a lookup that cannot be resolved (see `lookupValues`).
 */
export function lookupResolver(
  source: Database,
  target: (relation: FieldSchema) => Database | null,
): LookupResolver {
  interface Plan {
    col: number;
    db: Database;
    field: FieldSchema;
    index: Map<string, number>;
  }
  const plans = new Map<string, Plan | null>();
  const plan = (lookup: FieldSchema): Plan | null => {
    if (plans.has(lookup.key)) return plans.get(lookup.key) ?? null;
    let out: Plan | null = null;
    const relation = lookupRelation(source, lookup);
    const db = relation ? target(relation) : null;
    const field = db?.field(lookup.lookup?.field ?? "");
    if (relation && db && field && field.type !== "lookup") {
      const index = new Map<string, number>();
      // Like `rowById`: records are found by the ID field only.
      for (let r = 0; db.schema.idField && r < db.size; r++) {
        const id = db.idOf(r).trim();
        if (id !== "" && !index.has(id)) index.set(id, r);
      }
      out = { col: source.col(relation.key), db, field, index };
    }
    plans.set(lookup.key, out);
    return out;
  };
  return (lookup, row) => {
    const p = plan(lookup);
    if (!p) return null;
    const values: string[] = [];
    for (const id of splitList(p.col < 0 ? "" : (source.rows[row]?.[p.col] ?? ""))) {
      const r = p.index.get(id);
      if (r === undefined) continue;
      const v = p.db.get(r, p.field.key);
      if (v.trim() !== "") values.push(v);
    }
    return { field: p.field, values };
  };
}

/**
 * The lookup as a field of the linked database's type, for the filter UI:
 * its key and label, the linked field's type, format and choices. Through a
 * to-many relation a single choice becomes a multiple choice (several values).
 */
export function lookupFilterField(
  lookup: FieldSchema,
  relation: FieldSchema | undefined,
  target: FieldSchema | undefined,
): FieldSchema {
  if (!target) return { ...lookup, type: "text" };
  const multi = !!relation?.relation?.multiple && target.type === "select";
  return {
    ...target,
    key: lookup.key,
    label: fieldLabel(lookup),
    visible: lookup.visible,
    ...(multi ? { type: "multiselect" as const } : {}),
  };
}
