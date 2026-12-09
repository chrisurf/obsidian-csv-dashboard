/**
 * Segments: named, saved parts of a database — a filter, a sort, columns and
 * optionally defaults for new records, an icon, a color, a description and a
 * pin. They are the saved table views (`schema.views`), kept in the CSV's
 * configuration line; nothing is stored anywhere else.
 *
 * Pure: what the segments overview, the `[!segment]` / `[!segments]`
 * widgets and the database tiles show is computed here and unit tested.
 */

import { describeFilter } from "./filterLabels";
import { Database } from "./database";
import { cleanFilter, filterKeys, filterRecords, FilterOptions } from "./filter";
import { findViewByName } from "./tableViews";
import { FormatContext, normalizeText } from "../schema/format";
import { TableView } from "../schema/types";

/** One segment as the overview and the widgets show it. */
export interface SegmentSummary {
  /** Vault path of the database. */
  path: string;
  /** Display name of the database. */
  database: string;
  /** Segment (view) id and name. */
  id: string;
  name: string;
  icon?: string;
  color?: string;
  description?: string;
  pinned: boolean;
  /** Records in the segment, and in the whole database. */
  count: number;
  total: number;
  /** The filter in words, e.g. "Status is Open and City is Berlin"; "" without one. */
  filterText: string;
}

export interface SummaryOptions {
  /** Lookups and names of linked records, as the filter engine takes them. */
  filter?: FilterOptions;
  fmt: FormatContext;
  /** Title of a linked record, for the filter in words. */
  title?: (fieldKey: string, id: string) => string | undefined;
}

/** The segments of one database (none for a file without them). */
export function segmentsOf(db: Database): TableView[] {
  const views: unknown = db.schema.views;
  return Array.isArray(views)
    ? (views as TableView[]).filter((v) => !!v && typeof v.id === "string" && !!v.name)
    : [];
}

/** The records of a segment (its filter, lookups included); all of them without a filter. */
export function segmentRows(db: Database, view: TableView, opts: FilterOptions = {}): number[] {
  // A filter that names fields that are gone is cleaned first, like the table does.
  const filter = view.filter ? cleanFilter(view.filter, filterKeys(db)) : null;
  return filterRecords(db, filter, opts);
}

/** The filter of a segment in words; "" when it has none. */
export function segmentFilterText(db: Database, view: TableView, opts: SummaryOptions): string {
  const filter = view.filter ? cleanFilter(view.filter, filterKeys(db)) : null;
  if (!filter) return "";
  return describeFilter(
    filter,
    (key) => db.field(key),
    opts.fmt,
    (f, id) => opts.title?.(f.key, id),
  );
}

/** Every segment of a database with its count and its filter in words. */
export function summarizeSegments(
  db: Database,
  path: string,
  database: string,
  opts: SummaryOptions,
): SegmentSummary[] {
  return segmentsOf(db).map((v) => {
    let count = db.size;
    let filterText = "";
    try {
      count = segmentRows(db, v, opts.filter).length;
      filterText = segmentFilterText(db, v, opts);
    } catch {
      // A filter that can't be read counts everything rather than failing.
    }
    return {
      path,
      database,
      id: v.id,
      name: v.name,
      ...(v.icon ? { icon: v.icon } : {}),
      ...(v.color ? { color: v.color } : {}),
      ...(v.description ? { description: v.description } : {}),
      pinned: v.pinned === true,
      count,
      total: db.size,
      filterText,
    };
  });
}

/** A comma-separated list of names, as `only:` and `exclude:` take it. */
export function nameList(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export interface SegmentSelection {
  /** Only these segments (names or ids), in this order. */
  only?: string[];
  /** Leave these out (names or ids). */
  exclude?: string[];
  /** At most this many. */
  limit?: number;
  /** Pinned ones first either way; then by name (default) or by count, biggest first. */
  sort?: "name" | "count";
}

const sameName = (a: string, b: string) => normalizeText(a.trim()) === normalizeText(b.trim());
const named = (s: Pick<SegmentSummary, "id" | "name">, wanted: string) =>
  sameName(s.name, wanted) || s.id === wanted.trim();

/** The segments a `[!segments]` widget shows: pinned first, then by name or count. */
export function selectSegments<T extends Pick<SegmentSummary, "id" | "name" | "pinned" | "count">>(
  list: T[],
  sel: SegmentSelection = {},
): T[] {
  let out = list.slice();
  if (sel.exclude?.length) out = out.filter((s) => !sel.exclude?.some((w) => named(s, w)));
  if (sel.only?.length) {
    // The order of `only` wins (pinned still first).
    const order = (s: T) => sel.only?.findIndex((w) => named(s, w)) ?? -1;
    out = out.filter((s) => order(s) >= 0);
    out.sort((a, b) => Number(b.pinned) - Number(a.pinned) || order(a) - order(b));
  } else {
    out.sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) ||
        (sel.sort === "count" ? b.count - a.count : 0) ||
        a.name.localeCompare(b.name, undefined, { sensitivity: "base", numeric: true }),
    );
  }
  if (sel.limit !== undefined && sel.limit >= 0) out = out.slice(0, sel.limit);
  return out;
}

/** Reads `only`, `exclude`, `limit` and `sort` of a `[!segments]` widget. */
export function segmentSelection(props: Record<string, string>): SegmentSelection {
  const limit = Number(props.limit);
  const sort = (props.sort ?? "").trim().toLowerCase();
  return {
    only: nameList(props.only),
    exclude: nameList(props.exclude),
    ...(Number.isInteger(limit) && limit >= 0 && props.limit?.trim() ? { limit } : {}),
    ...(sort === "count" || sort === "name" ? { sort } : {}),
  };
}

/** The segment a widget names: `segment:`, or the older `view:`. */
export function segmentSetting(props: Record<string, string>): string | undefined {
  const v = props.segment ?? props.view;
  return v?.trim() ? v.trim() : undefined;
}

/** A segment of a database by name or id (see `findViewByName`). */
export function findSegment(db: Database, name: string | undefined): TableView | null {
  return findViewByName(db.schema, name);
}

/** "12 of 80 records". */
export function countText(count: number, total: number, locale?: string): string {
  const nf = new Intl.NumberFormat(locale);
  return `${nf.format(count)} of ${nf.format(total)} ${total === 1 ? "record" : "records"}`;
}

/** The Markdown of a `[!segment]` widget, for "Add to dashboard". */
export function segmentSnippet(segment: string, sourceLink: string, title = segment): string {
  return [
    `> [!segment] ${title}`,
    `> - source: [[${sourceLink}]]`,
    `> - segment: ${segment}`,
    "",
  ].join("\n");
}
