/**
 * Sorting records by several fields: "Chapter, then Nr". Shared by the table
 * (and the segments it saves) and the dashboard lists. Pure — the caller
 * says how a record's value of a field sorts (`sortValue`, a lookup's first
 * value, a linked record's name).
 *
 * Empty values go last in every level, whatever its direction; records that
 * tie in every level keep their order in the file.
 */

import { compareValues } from "../schema/format";
import type { TableSort } from "../schema/types";

export type SortDir = "asc" | "desc";

export interface SortLevel {
  key: string;
  dir: SortDir;
}

/** Most levels a table or segment keeps. */
export const MAX_SORT_LEVELS = 3;

export type SortKey = number | string;

/** Sorts `rows` by `levels`; `value` gives what a record's field sorts by. */
export function sortRows(
  rows: readonly number[],
  levels: readonly SortLevel[],
  value: (row: number, key: string) => SortKey,
): number[] {
  if (levels.length === 0) return [...rows];
  const keyed = rows.map((row, i) => ({ row, i, v: levels.map((l) => value(row, l.key)) }));
  keyed.sort((a, b) => {
    for (let l = 0; l < levels.length; l++) {
      const va = a.v[l];
      const vb = b.v[l];
      // Empty values go last in both directions.
      if (va === "" || vb === "") {
        if (va === "" && vb === "") continue;
        return va === "" ? 1 : -1;
      }
      const c = compareValues(va, vb);
      if (c !== 0) return levels[l].dir === "desc" ? -c : c;
    }
    return a.i - b.i;
  });
  return keyed.map((k) => k.row);
}

/**
 * Reads "Chapter asc, Nr desc" (directions optional, `ascending` /
 * `descending` too). `resolve` turns a written field name into its key and
 * throws for unknown ones.
 */
export function parseSortLevels(text: string, resolve: (name: string) => string): SortLevel[] {
  const out: SortLevel[] = [];
  for (const part of text.split(",")) {
    const s = part.trim();
    if (!s) continue;
    const m = /^(.+?)(?:\s+(asc|desc|ascending|descending))?$/i.exec(s);
    const name = m?.[1] ?? s;
    const dir: SortDir = m?.[2]?.toLowerCase().startsWith("desc") ? "desc" : "asc";
    const key = resolve(name);
    if (!out.some((l) => l.key === key)) out.push({ key, dir });
  }
  return out;
}

/** The levels a saved view stores: `sort` first, then `thenBy`. */
export function viewSortLevels(sort?: TableSort, thenBy?: readonly TableSort[]): SortLevel[] {
  const out: SortLevel[] = [];
  for (const s of [sort, ...(thenBy ?? [])]) {
    if (!s || typeof s.key !== "string" || !s.key) continue;
    if (s.dir !== "asc" && s.dir !== "desc") continue;
    if (out.some((l) => l.key === s.key)) continue;
    out.push({ key: s.key, dir: s.dir });
  }
  return out.slice(0, MAX_SORT_LEVELS);
}

/**
 * The next sort after a click on a column header.
 * - A plain click sorts by that column alone: ascending, then descending,
 *   then not at all.
 * - A click with Shift adds the column as the next level (ascending), turns
 *   a level of it to descending, and removes it after that.
 */
export function clickSort(levels: readonly SortLevel[], key: string, add: boolean): SortLevel[] {
  const at = levels.findIndex((l) => l.key === key);
  const current = at >= 0 ? levels[at] : null;
  if (!add) {
    if (current && levels.length === 1) return current.dir === "asc" ? [{ key, dir: "desc" }] : [];
    return [{ key, dir: "asc" }];
  }
  if (!current) return [...levels, { key, dir: "asc" as SortDir }].slice(0, MAX_SORT_LEVELS);
  if (current.dir === "asc")
    return levels.map((l, i) => (i === at ? { key, dir: "desc" } : { ...l }));
  return levels.filter((_, i) => i !== at).map((l) => ({ ...l }));
}

export function sameSortLevels(a: readonly SortLevel[], b: readonly SortLevel[]): boolean {
  return a.length === b.length && a.every((l, i) => l.key === b[i].key && l.dir === b[i].dir);
}

/** "↑1" / "↓2": direction and rank of a column, rank only with several levels. */
export function sortMark(levels: readonly SortLevel[], key: string): string {
  const at = levels.findIndex((l) => l.key === key);
  if (at < 0) return "";
  const arrow = levels[at].dir === "asc" ? "↑" : "↓";
  return levels.length > 1 ? `${arrow}${at + 1}` : arrow;
}
