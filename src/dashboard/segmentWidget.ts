/**
 * The `[!segment]` and `[!segments]` widgets: which segments they show, how
 * a tile looks (icon, color, description) and the texts around them. Pure —
 * the dashboard view only renders what is decided here.
 *
 *   > [!segment] Open deals
 *   > - source: [[Collaborations.csv]]
 *   > - segment: Open deals
 *
 *   > [!segments] Customer groups
 *   > - source: [[Collaborations.csv]]
 */

import { SegmentSummary, segmentSelection, selectSegments } from "../data/segments";
import { CHOICE_COLORS } from "../schema/types";

const OFF = /^(off|no|false|hide|hidden|none|0)$/i;
const ON = /^(on|yes|true|show|shown|1)$/i;

/**
 * Whether a tile shows the segment's description: `[!segment]` shows it
 * when the segment has one (`description: hide` turns it off), the compact
 * tiles of `[!segments]` only with `description: show`.
 */
export function showDescription(
  setting: string | undefined,
  compact: boolean,
  description: string | undefined,
): boolean {
  if (!description?.trim()) return false;
  const v = (setting ?? "").trim();
  if (OFF.test(v)) return false;
  if (ON.test(v)) return true;
  return !compact;
}

/** The tile's color: the widget's `color:` wins over the segment's; only theme colors. */
export function segmentColor(setting: string | undefined, own: string | undefined): string | null {
  for (const c of [setting, own]) {
    const v = (c ?? "").trim().toLowerCase();
    if ((CHOICE_COLORS as readonly string[]).includes(v)) return v;
  }
  return null;
}

/** The tile's icon: the widget's `icon:` wins over the segment's, then a default. */
export function segmentIcon(setting: string | undefined, own: string | undefined): string {
  const clean = (v: string | undefined) => {
    const s = (v ?? "").replace(/[`:]/g, "").trim().toLowerCase();
    return /^[a-z0-9-]+$/.test(s) ? s : "";
  };
  return clean(setting) || clean(own) || "filter";
}

/** "of 16 records" under the big count. */
export function ofTotalText(total: number, locale?: string): string {
  return `of ${new Intl.NumberFormat(locale).format(total)} ${total === 1 ? "record" : "records"}`;
}

/** "3 segments" on a database tile; "" without any. */
export function segmentCountText(n: number, locale?: string): string {
  if (n <= 0) return "";
  return `${new Intl.NumberFormat(locale).format(n)} ${n === 1 ? "segment" : "segments"}`;
}

/** What a `[!segments]` widget says when there is nothing to show. */
export function emptySegmentsText(withSource: boolean): string {
  return withSource
    ? "No segments yet — save one in the table with “Save as new segment…”"
    : "No pinned segments yet — pin one in the table or the segments overview, or name a database with “source: [[File.csv]]”";
}

/** The error of a `[!segment]` widget whose segment is missing or unknown. */
export function segmentError(name: string | undefined, database: string): string {
  return name?.trim()
    ? `Unknown segment “${name.trim()}” in ${database}`
    : "Add “segment: …” with the name of a segment";
}

/**
 * The segments a `[!segments]` widget shows. With a source: all segments of
 * that database. Without one, every database in the vault counts: only the
 * pinned segments — unless `only:` names segments, which then come from all
 * of them. Then `only` / `exclude` / `limit` / `sort` (pinned first).
 */
export function pickSegments<T extends SegmentSummary>(
  list: T[],
  props: Record<string, string>,
  withSource: boolean,
): T[] {
  const sel = segmentSelection(props);
  const pool = withSource || sel.only?.length ? list : list.filter((s) => s.pinned);
  return selectSegments(pool, sel);
}
