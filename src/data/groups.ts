/**
 * Records in groups by the values of a field — lessons per chapter, tasks
 * per status — for the grouped `[!list]`, the `[!board]` widget and the
 * table shown as a board. Pure — works on a `Database`.
 *
 * - A record with several values (multiple choice, several linked records,
 *   a lookup through them) is in each of its groups.
 * - Records without a value are in the "None" group, last.
 * - Groups follow the field: choices in the order of their options, linked
 *   records by name (or by `order`, a field of the linked record), anything
 *   else by value (numbers and dates as such, text alphabetically).
 * - Within a group the records keep the order they come in (sort them first).
 */

import { FilterOptions, recordValues } from "./filter";
import {
  compareValues,
  displayValue,
  fieldBoolean,
  FormatContext,
  joinList,
  normalizeText,
  sortValue,
  splitList,
} from "../schema/format";
import { FieldSchema } from "../schema/types";
import type { Database } from "./database";
import type { SortKey } from "./sort";

export const NO_VALUE_LABEL = "None";

export interface RecordGroup {
  /** Stored value the group stands for ("" for records without one). */
  key: string;
  /** Text of the group's heading. */
  label: string;
  /** Color name of the choice, when the field defines one. */
  color?: string;
  rows: number[];
}

export interface GroupingOptions extends FilterOptions {
  ctx: FormatContext;
  /**
   * The order of groups of linked records by a field of the linked record
   * (`group-sort: Nr`): what the record with this ID sorts by.
   */
  order?: (id: string) => SortKey;
  /** Leave out the "None" group. */
  hideEmpty?: boolean;
  /** Groups to put first, in this order (`order: Requested, Confirmed`), by value or name. */
  first?: readonly string[];
}

export interface Grouping {
  /** The field the values come from (a lookup's linked field). */
  field: FieldSchema;
  groups: RecordGroup[];
}

/** Whether a field holds several values in one cell. */
export function isMultiValued(f: FieldSchema): boolean {
  return f.type === "multiselect" || (f.type === "relation" && !!f.relation?.multiple);
}

/** The group key of a value: the same for "Done" and "done ", yes/no read as such. */
function groupId(value: string, field: FieldSchema): string {
  if (field.type === "boolean") return value.trim() ? String(fieldBoolean(value, field)) : "";
  return normalizeText(value.trim());
}

/** Records of `rows` in groups by field `key` (a column or a lookup). */
export function groupRecords(
  db: Database,
  rows: readonly number[],
  key: string,
  o: GroupingOptions,
): Grouping {
  let field: FieldSchema = db.field(key) ?? {
    key,
    type: "text",
    visible: { table: true, form: true, card: true },
  };
  const buckets = new Map<string, RecordGroup>();
  const add = (id: string, value: string, row: number) => {
    let g = buckets.get(id);
    if (!g) {
      g = { key: value, label: "", rows: [] };
      buckets.set(id, g);
    }
    if (g.rows[g.rows.length - 1] !== row) g.rows.push(row);
  };
  for (const row of rows) {
    const cells = recordValues(db, row, key, o);
    field = cells.field;
    const f = field;
    const values = cells.values.flatMap((raw) =>
      isMultiValued(f) ? splitList(raw) : [raw.trim()],
    );
    const present = values.filter((v) => v !== "");
    if (present.length === 0) add("", "", row);
    for (const v of present) add(groupId(v, f), v, row);
  }
  // Without rows, a lookup still says which field its values come from.
  if (rows.length === 0 && db.size > 0) field = recordValues(db, 0, key, o).field;

  const titles = field.type === "relation" ? o.relationTitles?.(field) : null;
  const options = field.options ?? [];
  const optionAt = (value: string) =>
    options.findIndex((opt) => normalizeText(opt.value) === normalizeText(value));
  const groups = [...buckets.values()].filter((g) => !(o.hideEmpty && g.key === ""));
  for (const g of groups) {
    if (g.key === "") g.label = NO_VALUE_LABEL;
    else if (titles) g.label = titles.get(g.key) ?? g.key;
    else g.label = displayValue(g.key, field, o.ctx) || g.key;
    const color = g.key ? options[optionAt(g.key)]?.color : undefined;
    if (color) g.color = color;
  }

  const rank = (g: RecordGroup): SortKey => {
    if (field.type === "select" || field.type === "multiselect") {
      const at = optionAt(g.key);
      // Values that aren't options come after them, by name.
      return at >= 0 ? at : options.length;
    }
    if (field.type === "relation") return o.order ? o.order(g.key) : g.label.toLowerCase();
    return sortValue(g.key, field);
  };
  const ranks = new Map(groups.map((g) => [g, rank(g)]));
  const first = (o.first ?? []).map((v) => normalizeText(v.trim()));
  const firstAt = (g: RecordGroup) => {
    const at = Math.max(first.indexOf(normalizeText(g.key)), first.indexOf(normalizeText(g.label)));
    return at >= 0 ? at : first.length;
  };
  groups.sort((a, b) => {
    if (a.key === "" || b.key === "") return a.key === "" ? 1 : -1;
    const fa = firstAt(a);
    const fb = firstAt(b);
    if (fa !== fb) return fa - fb;
    const ra = ranks.get(a) ?? "";
    const rb = ranks.get(b) ?? "";
    return compareValues(ra, rb) || a.label.localeCompare(b.label);
  });
  return { field, groups };
}

/**
 * The value a record's field gets when it moves from group `from` to group
 * `to` (dragging a card on a board). Several values: `from` is replaced by
 * `to`. Null when the field can't change that way (lookups, IDs, read-only).
 */
export function movedValue(
  field: FieldSchema,
  raw: string,
  from: string,
  to: string,
): string | null {
  if (!canMoveBetweenGroups(field)) return null;
  if (!isMultiValued(field)) return to;
  const same = (a: string, b: string) => groupId(a, field) === groupId(b, field);
  const rest = splitList(raw).filter((v) => !same(v, from) && !same(v, to));
  return joinList(to ? [...rest, to] : rest);
}

/** Fields a board or a grouped list can group by: choices, links, lookups, text and numbers. */
export function isGroupable(field: FieldSchema): boolean {
  return [
    "select",
    "multiselect",
    "relation",
    "lookup",
    "boolean",
    "text",
    "rating",
    "number",
    "date",
  ].includes(field.type);
}

/** Whether cards may be dragged between groups of this field. */
export function canMoveBetweenGroups(field: FieldSchema): boolean {
  if (field.readonly) return false;
  return [
    "select",
    "multiselect",
    "text",
    "relation",
    "boolean",
    "number",
    "rating",
    "email",
    "url",
    "phone",
  ].includes(field.type);
}
