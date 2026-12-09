/**
 * Applies a field-configurator draft to a database. Pure — the caller saves
 * the database afterwards.
 */

import type { Database } from "../data/database";
import { normalizeLayout } from "../schema/detect";
import { normalizeViews, renameInViews } from "../data/tableViews";
import { isVirtualField } from "../schema/types";
import { DraftField, SchemaDraft, cloneJson, settingKeys } from "./draft";

const trimmed = (s?: string) => (s?.trim() ? s.trim() : undefined);

/**
 * Removes, renames and adds columns, replaces the fields (in the order of the
 * draft — the CSV columns keep their order) and the database settings, then
 * normalizes the layout and marks the schema as stored.
 */
export function applyDraft(db: Database, draft: SchemaDraft): void {
  const widths = db.schema.table?.widths;

  // 1. Removed columns.
  for (const key of draft.removed) {
    db.removeColumn(key);
    if (widths) delete widths[key];
  }

  // 2. Renames, in two steps so that swapping names (A→B, B→A) works.
  const renames = draft.fields.filter(
    (d): d is DraftField & { origKey: string } =>
      d.origKey !== null && d.origKey !== d.field.key && db.header.includes(d.origKey),
  );
  const temp = new Map<number, string>();
  renames.forEach((d, i) => {
    let t = `__csvd_rename_${i}`;
    while (db.header.includes(t)) t += "_";
    db.renameColumn(d.origKey, t);
    temp.set(d.uid, t);
  });
  const movedWidths: Record<string, number> = {};
  for (const d of renames) {
    db.renameColumn(temp.get(d.uid) ?? d.origKey, d.field.key);
    if (widths && widths[d.origKey] !== undefined) {
      movedWidths[d.field.key] = widths[d.origKey];
      delete widths[d.origKey];
    }
  }
  if (widths) Object.assign(widths, movedWidths);

  // Lookups have no column: a rename only moves their layout place. Lookups
  // follow renamed relation fields.
  const renamed = new Map(
    draft.fields
      .filter((d) => d.origKey !== null && d.origKey !== d.field.key)
      .map((d) => [d.origKey as string, d.field.key]),
  );
  const currentKeys = new Set(draft.fields.map((d) => d.field.key));
  for (const d of draft.fields) {
    if (!isVirtualField(d.field)) continue;
    if (d.origKey !== null && d.origKey !== d.field.key) {
      for (const s of db.schema.layout.sections)
        for (const it of s.items) if (it.key === d.origKey) it.key = d.field.key;
      renameInViews(db.schema, d.origKey, d.field.key);
    }
    const lookup = d.field.lookup;
    const to = lookup ? renamed.get(lookup.relation) : undefined;
    if (lookup && to && !currentKeys.has(lookup.relation)) lookup.relation = to;
  }

  // 3. Added columns (an ID column goes first and is numbered).
  for (const d of draft.fields) {
    if (d.origKey !== null || isVirtualField(d.field) || db.header.includes(d.field.key)) continue;
    if (d.idColumn) db.addIdColumn(d.field.key);
    else db.addColumn(cloneJson(d.field));
  }

  // 4. Fields in list order; every column of the file keeps a field, lookups
  // stay without one.
  const fields = draft.fields
    .filter((d) =>
      isVirtualField(d.field) ? !db.header.includes(d.field.key) : db.header.includes(d.field.key),
    )
    .map((d) => cloneJson(d.field));
  const listed = new Set(fields.map((f) => f.key));
  for (const f of db.schema.fields)
    if (!listed.has(f.key) && !isVirtualField(f) && db.header.includes(f.key)) fields.push(f);
  db.schema.fields = fields;

  // 5. Database settings.
  const s = draft.settings;
  db.schema.name = trimmed(s.name);
  db.schema.recordName = trimmed(s.recordName);
  db.schema.icon = trimmed(s.icon);
  const keys = settingKeys(draft);
  for (const k of ["idField", "titleField", "subtitleField", "imageField"] as const) {
    const key = keys[k];
    db.schema[k] = key && db.header.includes(key) ? key : undefined;
  }

  db.schema.layout = normalizeLayout(db.schema).layout;
  // Views drop columns, filters and sorts on fields that are gone.
  normalizeViews(db.schema);
  db.schemaStored = true;
}
