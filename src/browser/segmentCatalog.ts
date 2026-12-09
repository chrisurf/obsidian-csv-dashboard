/**
 * The lists behind the "Segments" overview and the "Open segment…" command:
 * favorite keys (`path#id`) and how they follow renames and deletes, the
 * quick switcher's items, names for duplicates and the count on database
 * tiles. Pure — unit tested directly.
 */

import { SegmentSummary } from "../data/segments";
import { viewNameProblem } from "../data/tableViews";
import { DatabaseSchema, TableView } from "../schema/types";
import { removeFromList, renameInList } from "./catalog";

/** A segment's favorite key: the database's vault path and the segment's id. */
export function segmentKey(path: string, id: string): string {
  return `${path}#${id}`;
}

/** Path and id of a favorite key; null for a key without an id. */
export function parseSegmentKey(key: string): { path: string; id: string } | null {
  const i = key.lastIndexOf("#");
  if (i <= 0 || i === key.length - 1) return null;
  return { path: key.slice(0, i), id: key.slice(i + 1) };
}

/** The favorites after a file or folder was renamed from `oldPath` to `newPath`. */
export function renameSegmentFavorites(list: string[], oldPath: string, newPath: string): string[] {
  return list.map((key) => {
    const k = parseSegmentKey(key);
    if (!k) return key;
    const [path] = renameInList([k.path], oldPath, newPath);
    return path === k.path ? key : segmentKey(path, k.id);
  });
}

/** The favorites without the segments of a deleted file or folder. */
export function removeSegmentFavorites(list: string[], path: string): string[] {
  return list.filter((key) => {
    const k = parseSegmentKey(key);
    return !k || removeFromList([k.path], path).length > 0;
  });
}

/** One line of the "Open segment…" switcher. */
export interface SegmentSwitcherItem {
  path: string;
  id: string;
  /** "Open deals — Collaborations" (with the folder when two databases share a name). */
  text: string;
  pinned: boolean;
}

/** The switcher's items: pinned first, then by segment and database name. */
export function switcherItems(
  segments: Pick<SegmentSummary, "path" | "database" | "id" | "name" | "pinned">[],
): SegmentSwitcherItem[] {
  // Databases with the same name in different folders get their folder added.
  const folders = new Map<string, Set<string>>();
  for (const s of segments) {
    const set = folders.get(s.database) ?? new Set<string>();
    set.add(s.path);
    folders.set(s.database, set);
  }
  const folderOf = (path: string) => {
    const i = path.lastIndexOf("/");
    return i < 0 ? "/" : path.slice(0, i);
  };
  const cmp = (a: string, b: string) =>
    a.localeCompare(b, undefined, { sensitivity: "base", numeric: true });
  return segments
    .map((s) => {
      const where =
        (folders.get(s.database)?.size ?? 0) > 1
          ? `${s.database} (${folderOf(s.path)})`
          : s.database;
      return { path: s.path, id: s.id, text: `${s.name} — ${where}`, pinned: s.pinned };
    })
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || cmp(a.text, b.text));
}

/** "3 segments", "1 segment". */
export function segmentCountText(n: number): string {
  return `${n} ${n === 1 ? "segment" : "segments"}`;
}

/** A free name for a copy: "Open deals (copy)", then "Open deals (copy 2)" … */
export function copyName(schema: DatabaseSchema, name: string): string {
  const base = name.replace(/ \(copy(?: \d+)?\)$/, "");
  let candidate = `${base} (copy)`;
  for (let n = 2; viewNameProblem(schema, candidate) !== null; n++)
    candidate = `${base} (copy ${n})`;
  return candidate;
}

/**
 * Adds a copy of a segment right after it, with a new id and name (filter,
 * columns, sort, defaults and looks copied; not pinned). Returns the copy.
 */
export function duplicateSegment(
  schema: DatabaseSchema,
  id: string,
  newId: string,
): TableView | null {
  const views = schema.views ?? [];
  const at = views.findIndex((v) => v.id === id);
  if (at < 0) return null;
  const copy = JSON.parse(JSON.stringify(views[at])) as TableView;
  copy.id = newId;
  copy.name = copyName(schema, views[at].name);
  delete copy.pinned;
  views.splice(at + 1, 0, copy);
  schema.views = views;
  return copy;
}
