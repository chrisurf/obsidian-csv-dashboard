/**
 * The draft the field configurator edits: a deep copy of the schema plus the
 * pending column operations (renames, added and removed columns). Pure — no
 * Obsidian dependency, so it can be unit-tested.
 */

import type { Database } from "../data/database";
import { DetectOptions, detectSchema } from "../schema/detect";
import { splitList } from "../schema/format";
import {
  DatabaseSchema,
  FieldSchema,
  FieldType,
  fieldLabel,
  isVirtualField,
} from "../schema/types";
import { patternError, validateValue } from "../schema/validate";

export interface DraftField {
  /** Stable identity inside the editor (keys can change while editing). */
  uid: number;
  /** Column name in the file; null for a field that is added on save. */
  origKey: string | null;
  /** The field as it was loaded; null for a new field. */
  orig: FieldSchema | null;
  /** A new ID column: created with numbers 1…n (`db.addIdColumn`). */
  idColumn?: boolean;
  /** The edited field. `field.key` is the (new) column name. */
  field: FieldSchema;
}

export interface DraftSettings {
  name?: string;
  recordName?: string;
  icon?: string;
  /** Special fields, referenced by draft uid so renames need no bookkeeping. */
  idUid?: number;
  titleUid?: number;
  subtitleUid?: number;
  imageUid?: number;
}

export interface SchemaDraft {
  settings: DraftSettings;
  /** In the order shown in the list (= order of `schema.fields`). */
  fields: DraftField[];
  /** Columns of the file that are removed on save. */
  removed: string[];
  /** The removed fields of existing columns, so a removal can be undone. */
  trash: DraftField[];
}

export interface DraftProblem {
  /** Field the problem belongs to; undefined for database settings. */
  uid?: number;
  message: string;
}

export function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

let nextUid = 1;
const newUid = () => nextUid++;

/** A draft of the database's current schema. */
export function createDraft(db: Database): SchemaDraft {
  const fields: DraftField[] = db.schema.fields.map((f) => ({
    uid: newUid(),
    origKey: f.key,
    orig: cloneJson(f),
    field: cloneJson(f),
  }));
  const uidOf = (key?: string) => (key ? fields.find((d) => d.origKey === key)?.uid : undefined);
  const s = db.schema;
  return {
    settings: {
      name: s.name,
      recordName: s.recordName,
      icon: s.icon,
      idUid: uidOf(s.idField),
      titleUid: uidOf(s.titleField),
      subtitleUid: uidOf(s.subtitleField),
      imageUid: uidOf(s.imageField),
    },
    fields,
    removed: [],
    trash: [],
  };
}

/** A comparable snapshot, to know whether the draft has unsaved changes. */
export function snapshot(draft: SchemaDraft): string {
  return JSON.stringify({
    s: draft.settings,
    f: draft.fields.map((d) => [d.origKey, d.idColumn ?? false, d.field]),
    r: draft.removed,
  });
}

export function findField(draft: SchemaDraft, uid: number | undefined): DraftField | undefined {
  return uid === undefined ? undefined : draft.fields.find((d) => d.uid === uid);
}

/** Why `key` can't be the column name of field `uid`, or null. */
export function keyError(draft: SchemaDraft, uid: number | null, key: string): string | null {
  const k = key.trim();
  if (!k) return "Enter a column name.";
  if (k !== key) return "The column name can't start or end with a space.";
  if (k.startsWith("#")) return "The column name can't start with #.";
  const clash = draft.fields.find((d) => d.uid !== uid && d.field.key === k);
  if (clash) return `“${k}” is already used by another field.`;
  return null;
}

/** A column name that is not taken yet: "id", "id2", … */
export function uniqueKey(draft: SchemaDraft, base: string): string {
  const taken = new Set(draft.fields.map((d) => d.field.key));
  let name = base;
  let i = 2;
  while (taken.has(name)) name = `${base}${i++}`;
  return name;
}

/** Adds a new field at the end of the list. */
export function addField(draft: SchemaDraft, key: string, type: FieldType): DraftField {
  const field: FieldSchema = { key, type, visible: { table: true, form: true, card: true } };
  applyTypeDefaults(field);
  const df: DraftField = { uid: newUid(), origKey: null, orig: null, field };
  draft.fields.push(df);
  return df;
}

/** Adds a pending ID column (first position) and makes it the ID field. */
export function addIdField(draft: SchemaDraft): DraftField {
  const df: DraftField = {
    uid: newUid(),
    origKey: null,
    orig: null,
    idColumn: true,
    field: {
      key: uniqueKey(draft, "id"),
      type: "id",
      readonly: true,
      visible: { table: true, form: false, card: false },
    },
  };
  draft.fields.unshift(df);
  draft.settings.idUid = df.uid;
  return df;
}

/** Removes a field; an existing column is removed from the file on save. */
export function removeField(draft: SchemaDraft, uid: number): void {
  const df = findField(draft, uid);
  if (!df) return;
  draft.fields = draft.fields.filter((d) => d.uid !== uid);
  // A lookup has no column: nothing to remove from the file.
  if (df.origKey !== null && !(df.orig && isVirtualField(df.orig))) {
    draft.removed.push(df.origKey);
    draft.trash.push(df);
  }
  const s = draft.settings;
  for (const k of ["idUid", "titleUid", "subtitleUid", "imageUid"] as const) {
    if (s[k] === uid) s[k] = undefined;
  }
}

/** Undoes the removal of an existing column; the field goes to the end of the list. */
export function restoreField(draft: SchemaDraft, uid: number): DraftField | undefined {
  const df = draft.trash.find((d) => d.uid === uid);
  if (!df || df.origKey === null) return undefined;
  const origKey = df.origKey;
  draft.trash = draft.trash.filter((d) => d.uid !== uid);
  draft.removed = draft.removed.filter((k) => k !== origKey);
  draft.fields.push(df);
  return df;
}

/** Moves a field to another position in the list. */
export function moveField(draft: SchemaDraft, from: number, to: number): void {
  if (from === to || from < 0 || from >= draft.fields.length) return;
  const [df] = draft.fields.splice(from, 1);
  draft.fields.splice(Math.max(0, Math.min(to, draft.fields.length)), 0, df);
}

/** Options that only make sense for some types. */
const TYPE_PROPS: [keyof FieldSchema, FieldType[]][] = [
  ["decimals", ["decimal", "currency", "percent"]],
  ["decimalSeparator", ["decimal", "currency", "percent"]],
  ["currency", ["currency"]],
  ["locale", ["number", "decimal", "currency", "percent", "date", "datetime"]],
  ["dateFormat", ["date", "datetime"]],
  ["displayFormat", ["date", "datetime"]],
  ["trueValue", ["boolean"]],
  ["falseValue", ["boolean"]],
  ["options", ["select", "multiselect"]],
  ["allowNew", ["select", "multiselect"]],
  ["relation", ["relation"]],
  ["lookup", ["lookup"]],
];

/** Sensible settings for a field that just got its type. */
function applyTypeDefaults(field: FieldSchema): void {
  if ((field.type === "select" || field.type === "multiselect") && !field.options) {
    field.options = [];
    field.allowNew = true;
  }
  if (field.type === "rating" && field.max === undefined) field.max = 5;
  if (field.type === "relation" && !field.relation) field.relation = { target: "" };
  if (field.type === "lookup" && !field.lookup) field.lookup = { relation: "", field: "" };
}

/** A field's key changed from `from` to `to`: lookups reading through it follow. */
export function followRename(draft: SchemaDraft, from: string, to: string): void {
  if (from === to) return;
  for (const d of draft.fields) {
    if (d.field.type === "lookup" && d.field.lookup?.relation === from)
      d.field.lookup.relation = to;
  }
}

/** Relation fields of the draft a lookup can read through. */
export function draftRelations(draft: SchemaDraft): DraftField[] {
  return draft.fields.filter((d) => d.field.type === "relation");
}

/**
 * Changes the type of a field. Options of the old type that don't apply to
 * the new one are dropped; the values in the file are never touched.
 */
export function changeType(field: FieldSchema, type: FieldType): void {
  if (field.type === type) return;
  field.type = type;
  for (const [prop, types] of TYPE_PROPS) {
    if (!types.includes(type)) delete field[prop];
  }
  const ranged = [
    "number",
    "decimal",
    "currency",
    "percent",
    "rating",
    "text",
    "longtext",
    "email",
    "url",
    "phone",
  ];
  if (!ranged.includes(type)) {
    delete field.min;
    delete field.max;
  }
  applyTypeDefaults(field);
}

/** How many non-empty values would not be valid for `field` (type rules only). */
export function invalidCount(
  values: string[],
  field: FieldSchema,
): { invalid: number; filled: number } {
  const probe: FieldSchema = { ...field, required: false, unique: false };
  let invalid = 0;
  let filled = 0;
  for (const v of values) {
    if (v.trim() === "") continue;
    filled++;
    if (validateValue(v, probe)) invalid++;
  }
  return { invalid, filled };
}

/** Distinct values of a column (split for multiple choice), in first-seen order. */
export function valuesInData(column: string[], multiple: boolean): string[] {
  const seen = new Set<string>();
  for (const v of column) {
    if (multiple) splitList(v).forEach((x) => seen.add(x));
    else if (v.trim()) seen.add(v.trim());
  }
  return [...seen];
}

/** Everything that keeps the draft from being saved. */
export function draftProblems(draft: SchemaDraft): DraftProblem[] {
  const out: DraftProblem[] = [];
  for (const df of draft.fields) {
    const f = df.field;
    const name = fieldLabel(f) || "A field";
    const kErr = keyError(draft, df.uid, f.key);
    if (kErr) out.push({ uid: df.uid, message: `${name}: ${kErr}` });
    if (f.pattern) {
      const pErr = patternError(f.pattern);
      if (pErr) out.push({ uid: df.uid, message: `${name}: the pattern is not valid (${pErr}).` });
    }
    if (f.min !== undefined && f.max !== undefined && f.min > f.max) {
      out.push({ uid: df.uid, message: `${name}: the minimum is larger than the maximum.` });
    }
    if (f.type === "relation" && !f.relation?.target) {
      out.push({ uid: df.uid, message: `${name}: choose the file the relation points to.` });
    }
    if (f.type === "lookup") {
      const rel = f.lookup?.relation;
      if (!rel || !draft.fields.some((d) => d.field.type === "relation" && d.field.key === rel))
        out.push({
          uid: df.uid,
          message: `${name}: choose the relation the lookup reads through.`,
        });
      else if (!f.lookup?.field)
        out.push({ uid: df.uid, message: `${name}: choose the field of the linked record.` });
    }
    if (f.type === "select" || f.type === "multiselect") {
      const values = (f.options ?? []).map((o) => o.value);
      if (values.some((v) => !v.trim()))
        out.push({ uid: df.uid, message: `${name}: a choice is empty.` });
      if (new Set(values).size !== values.length) {
        out.push({ uid: df.uid, message: `${name}: a choice appears twice.` });
      }
    }
  }
  return out;
}

/**
 * Detects the types again from the data. Existing columns get the detected
 * type and format options; their column name, label, help text, placeholder
 * and visibility are kept. Fields added in the editor stay as they are.
 */
export function redetect(draft: SchemaDraft, db: Database, opts: DetectOptions = {}): void {
  const detected = detectSchema(db.header, db.rows, opts);
  for (const df of draft.fields) {
    if (df.origKey === null) continue;
    const d = detected.fields.find((x) => x.key === df.origKey);
    if (!d) continue;
    const old = df.field;
    df.field = {
      ...cloneJson(d),
      key: old.key,
      label: old.label,
      description: old.description,
      placeholder: old.placeholder,
      visible: { ...old.visible },
    };
    for (const k of Object.keys(df.field) as (keyof FieldSchema)[]) {
      if (df.field[k] === undefined) delete df.field[k];
    }
  }
  const s = draft.settings;
  const uidOf = (key?: string) =>
    key ? draft.fields.find((d) => d.origKey === key)?.uid : undefined;
  if (s.idUid === undefined) s.idUid = uidOf(detected.idField);
  if (s.imageUid === undefined) s.imageUid = uidOf(detected.imageField);
}

/** The schema settings of the draft as column names (for applying). */
export function settingKeys(
  draft: SchemaDraft,
): Pick<DatabaseSchema, "idField" | "titleField" | "subtitleField" | "imageField"> {
  const keyOf = (uid?: number) => findField(draft, uid)?.field.key;
  const image = findField(draft, draft.settings.imageUid);
  return {
    idField: keyOf(draft.settings.idUid),
    titleField: keyOf(draft.settings.titleUid),
    subtitleField: keyOf(draft.settings.subtitleUid),
    imageField: image?.field.type === "image" ? image.field.key : undefined,
  };
}
