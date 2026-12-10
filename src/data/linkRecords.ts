/**
 * Linking from the other side: on the card of a brand, link an existing
 * collaboration to it. The relation field lives in the other database
 * (Collaborations → Brand), so the link is written there, in the chosen
 * record — the open record never changes. Pure: which records can be linked,
 * and the relation value before and after.
 */

import { joinList, normalizeText, splitList } from "../schema/format";
import type { FieldSchema } from "../schema/types";
import type { Database } from "./database";

/** How a record of the linking database stands to the open record. */
export type LinkState =
  /** Already links here. */
  | { kind: "linked" }
  /** Links nowhere yet (or the field takes several links). */
  | { kind: "free" }
  /** A single link that points to other records: linking here replaces it. */
  | { kind: "elsewhere"; ids: string[] };

/** Where record `row` of `db` stands, for a link through `field` to `id`. */
export function linkState(db: Database, row: number, field: FieldSchema, id: string): LinkState {
  const ids = splitList(db.get(row, field.key));
  if (ids.includes(id.trim())) return { kind: "linked" };
  if (field.relation?.multiple || ids.length === 0) return { kind: "free" };
  return { kind: "elsewhere", ids };
}

/** The relation value with `id` linked: added to a multiple link, else instead of the old one. */
export function withLink(value: string, id: string, multiple: boolean): string {
  const ids = splitList(value);
  const clean = id.trim();
  if (ids.includes(clean)) return joinList(ids);
  return multiple ? joinList([...ids, clean]) : clean;
}

/** The relation value without `id`; other links stay. */
export function withoutLink(value: string, id: string): string {
  return joinList(splitList(value).filter((x) => x !== id.trim()));
}

/** Whether a typed name matches a record's shown name exactly (accents, case ignored). */
export function hasExactName(names: string[], query: string): boolean {
  const q = normalizeText(query.trim());
  return q !== "" && names.some((n) => normalizeText(n) === q);
}

/**
 * Heading of a "Records linking here" section: the relation's name for the
 * other direction ("Required by"); else the linking database's name, with
 * the field when it links here through several fields; for links within
 * the same database "Linked here as Requires".
 */
export function backlinkTitle(
  database: string,
  field: string,
  o: { inverse?: string; self?: boolean; several?: boolean } = {},
): string {
  if (o.inverse?.trim()) return o.inverse.trim();
  if (o.self) return `Linked here as ${field}`;
  return o.several ? `${database} · ${field}` : database;
}
