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
