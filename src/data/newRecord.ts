/**
 * A new record of a linked database, created from a relation input. Pure —
 * which fields the small form asks for and the prefilled values.
 */

import { FieldSchema, isVirtualField } from "../schema/types";
import type { Database } from "./database";

/** Field types a typed name can go into. */
const TITLE_TYPES = new Set(["text", "longtext", "email", "url", "phone", "select"]);

/**
 * Fields of the form, in layout order: those shown in the form (and required
 * ones even when hidden, so the record can be saved), editable, with a column.
 */
export function newRecordFields(db: Database): FieldSchema[] {
  const keys = db.schema.layout.sections.flatMap((s) => s.items.map((i) => i.key));
  const ordered = [...keys, ...db.schema.fields.map((f) => f.key).filter((k) => !keys.includes(k))];
  return ordered
    .map((k) => db.field(k))
    .filter(
      (f): f is FieldSchema =>
        !!f &&
        (f.visible.form || !!f.required) &&
        !f.readonly &&
        f.type !== "id" &&
        f.key !== db.schema.idField &&
        !isVirtualField(f) &&
        db.col(f.key) >= 0,
    );
}

/** A blank record of `db` with `title` in its title field (when it takes text). */
export function prefilledRecord(db: Database, title: string): string[] {
  const values = db.blankRecord();
  const key = db.schema.titleField;
  const f = key ? db.field(key) : undefined;
  const c = key ? db.col(key) : -1;
  if (title.trim() && f && c >= 0 && TITLE_TYPES.has(f.type)) values[c] = title.trim();
  return values;
}
