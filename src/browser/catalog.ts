/**
 * The lists behind the "Databases" and "Dashboards" overviews: searching
 * with suggestions, filtering, sorting, favorites on top, grouping by
 * folder, keeping favorites in step with renames, and what a dashboard note
 * contains. Pure — no Obsidian dependency, so it is unit tested directly.
 */

import { normalizeText } from "../schema/format";
import { baseName, linkText, parseDashboard, stripFrontmatter } from "../dashboard/parse";

export interface CatalogEntry {
  /** Vault path of the file. */
  path: string;
  /** Display name: the database or dashboard name, else the file name. */
  name: string;
  /** Last modification, in ms. */
  mtime: number;
  /** Size used for sorting: records of a database, widgets and tiles of a dashboard. */
  size: number;
  favorite: boolean;
  /**
   * Unique key when several entries share a file (segments: `path#id`);
   * the path otherwise.
   */
  key?: string;
  /** What the entry belongs to, shown and searched besides its name (a segment's database). */
  context?: string;
  /** Comes first within its group, whatever the sort (pinned segments). */
  pinned?: boolean;
}

/** The unique key of an entry. */
export function entryKey(e: CatalogEntry): string {
  return e.key ?? e.path;
}

export type CatalogSort = "name" | "folder" | "modified" | "size";
export const CATALOG_SORTS: CatalogSort[] = ["folder", "name", "modified", "size"];
export type SortDirection = "asc" | "desc";
export type CatalogLayout = "tiles" | "table";

/** The direction a sort starts in when it is chosen: newest and biggest first. */
export function defaultDirection(sort: CatalogSort): SortDirection {
  return sort === "modified" || sort === "size" ? "desc" : "asc";
}

export interface CatalogFilter {
  /** Search text: every word must match the name or the path. */
  text: string;
  /** Only entries directly in this folder ("" = vault root); undefined = all. */
  folder?: string;
  favoritesOnly?: boolean;
  /** Only entries of this file (a segment overview narrowed to one database). */
  path?: string;
}

export interface CatalogGroup<T extends CatalogEntry> {
  /** "favorites", "all", or "folder:<path>". */
  key: string;
  /** Folder path for folder groups ("" = vault root). */
  folder?: string;
  /** Heading of a custom group (see `GroupBy`). */
  label?: string;
  entries: T[];
}

/** Folder part of a vault path; "" for files in the root. */
export function folderOf(path: string): string {
  const i = path.lastIndexOf("/");
  return i < 0 ? "" : path.slice(0, i);
}

/** The folders of the entries, sorted, root first. */
export function foldersOf(entries: CatalogEntry[]): string[] {
  return [...new Set(entries.map((e) => folderOf(e.path)))].sort(compareFolders);
}

function compareFolders(a: string, b: string): number {
  if (a === b) return 0;
  if (a === "") return -1;
  if (b === "") return 1;
  return a.localeCompare(b, undefined, { sensitivity: "base", numeric: true });
}

function words(text: string): string[] {
  return normalizeText(text).split(/\s+/).filter(Boolean);
}

/** Entries that pass the filter: folder, favorites, and every search word in name or path. */
export function filterEntries<T extends CatalogEntry>(entries: T[], filter: CatalogFilter): T[] {
  const ws = words(filter.text);
  return entries.filter((e) => {
    if (filter.favoritesOnly && !e.favorite) return false;
    if (filter.folder !== undefined && folderOf(e.path) !== filter.folder) return false;
    if (filter.path !== undefined && e.path !== filter.path) return false;
    if (ws.length === 0) return true;
    const hay = normalizeText(`${e.name} ${e.context ?? ""} ${e.path}`);
    return ws.every((w) => hay.includes(w));
  });
}

const byName = (a: CatalogEntry, b: CatalogEntry) =>
  a.name.localeCompare(b.name, undefined, { sensitivity: "base", numeric: true }) ||
  a.path.localeCompare(b.path);

/** Sorts a copy of the entries; ties are broken by name. */
export function sortEntries<T extends CatalogEntry>(
  entries: T[],
  sort: CatalogSort,
  direction: SortDirection = defaultDirection(sort),
): T[] {
  const sign = direction === "asc" ? 1 : -1;
  const key: (a: T, b: T) => number =
    sort === "name"
      ? () => 0
      : sort === "folder"
        ? (a, b) => compareFolders(folderOf(a.path), folderOf(b.path))
        : sort === "modified"
          ? (a, b) => a.mtime - b.mtime
          : (a, b) => a.size - b.size;
  return entries
    .slice()
    .sort(
      (a, b) => Number(!!b.pinned) - Number(!!a.pinned) || sign * key(a, b) || sign * byName(a, b),
    );
}

/** A custom grouping: the key and heading of an entry's group (e.g. its database). */
export type GroupBy<T> = (entry: T) => { key: string; label: string };

/**
 * Splits sorted entries into the groups a view shows: favorites first, then
 * the rest — one group per folder when `byFolder` is true, one group per
 * key when it is a `GroupBy` (sorted by heading), else a single group.
 */
export function groupEntries<T extends CatalogEntry>(
  entries: T[],
  sort: CatalogSort,
  direction: SortDirection,
  byFolder: boolean | GroupBy<T>,
): CatalogGroup<T>[] {
  const sorted = sortEntries(entries, sort, direction);
  const groups: CatalogGroup<T>[] = [];
  const favorites = sorted.filter((e) => e.favorite);
  const rest = sorted.filter((e) => !e.favorite);
  if (favorites.length > 0) groups.push({ key: "favorites", entries: favorites });
  if (rest.length === 0) return groups;
  if (!byFolder) {
    groups.push({ key: "all", entries: rest });
    return groups;
  }
  if (typeof byFolder === "function") {
    const byKey = new Map<string, CatalogGroup<T>>();
    for (const e of rest) {
      const { key, label } = byFolder(e);
      const g = byKey.get(key) ?? { key: `group:${key}`, label, entries: [] };
      g.entries.push(e);
      byKey.set(key, g);
    }
    const custom = [...byKey.values()].sort(
      (a, b) =>
        (a.label ?? "").localeCompare(b.label ?? "", undefined, {
          sensitivity: "base",
          numeric: true,
        }) || a.key.localeCompare(b.key),
    );
    return [...groups, ...custom];
  }
  const byPath = new Map<string, T[]>();
  for (const e of rest) {
    const f = folderOf(e.path);
    byPath.set(f, [...(byPath.get(f) ?? []), e]);
  }
  const folders = [...byPath.keys()].sort(compareFolders);
  if (sort === "folder" && direction === "desc") folders.reverse();
  for (const folder of folders)
    groups.push({ key: `folder:${folder}`, folder, entries: byPath.get(folder) ?? [] });
  return groups;
}

// --- Search suggestions ------------------------------------------------------

export interface CatalogSuggestion {
  kind: "entry" | "folder";
  /** Name of the entry, or the folder path. */
  value: string;
  /** Vault path of the entry (entries only). */
  path?: string;
  /** Unique key of the entry (see `entryKey`; entries only). */
  key?: string;
  /** The entry's context, e.g. a segment's database (entries only). */
  context?: string;
}

/**
 * Suggestions while typing: entries whose name matches, then folders, best
 * matches first (name starts with the text, then a word starts with it,
 * then it appears anywhere). Empty text suggests favorites, then the rest.
 */
export function searchSuggestions(
  entries: CatalogEntry[],
  text: string,
  limit = 8,
): CatalogSuggestion[] {
  const q = normalizeText(text.trim());
  const rank = (value: string): number => {
    const v = normalizeText(value);
    if (!q) return 3;
    if (v.startsWith(q)) return 0;
    if (v.split(/[\s/_-]+/).some((w) => w.startsWith(q))) return 1;
    if (words(text).every((w) => v.includes(w))) return 2;
    return -1;
  };
  const named = entries
    .map((e) => ({ e, r: rank(e.name) }))
    .filter((x) => x.r >= 0)
    .sort((a, b) => a.r - b.r || Number(b.e.favorite) - Number(a.e.favorite) || byName(a.e, b.e))
    .map<CatalogSuggestion>(({ e }) => ({
      kind: "entry",
      value: e.name,
      path: e.path,
      key: entryKey(e),
      ...(e.context ? { context: e.context } : {}),
    }));
  const folders = q
    ? foldersOf(entries)
        .filter((f) => f !== "")
        .map((f) => ({ f, r: rank(f) }))
        .filter((x) => x.r >= 0)
        .sort((a, b) => a.r - b.r || compareFolders(a.f, b.f))
        .map<CatalogSuggestion>(({ f }) => ({ kind: "folder", value: f }))
    : [];
  return [...named, ...folders].slice(0, limit);
}

// --- Favorites ---------------------------------------------------------------

/** The favorites after `oldPath` (a file or a folder) was renamed to `newPath`. */
export function renameInList(list: string[], oldPath: string, newPath: string): string[] {
  const prefix = `${oldPath}/`;
  return list.map((p) =>
    p === oldPath ? newPath : p.startsWith(prefix) ? `${newPath}/${p.slice(prefix.length)}` : p,
  );
}

/** The favorites without `path` (a deleted file or folder). */
export function removeFromList(list: string[], path: string): string[] {
  const prefix = `${path}/`;
  return list.filter((p) => p !== path && !p.startsWith(prefix));
}

/** Adds or removes `path`. */
export function toggleInList(list: string[], path: string, on: boolean): string[] {
  const rest = list.filter((p) => p !== path);
  return on ? [...rest, path] : rest;
}

// --- Dashboards --------------------------------------------------------------

export interface DashboardSummary {
  /** Database tiles in the note's database tables. */
  tiles: number;
  /** Widget callouts, also those of unknown type. */
  widgets: number;
  /** Link targets of the databases the dashboard uses (tiles and widget sources), first use wins. */
  sources: string[];
}

/** What a dashboard note shows: counts and the databases it reads from. */
export function summarizeDashboard(text: string): DashboardSummary {
  const blocks = parseDashboard(stripFrontmatter(text));
  let tiles = 0;
  let widgets = 0;
  const sources: string[] = [];
  const seen = new Set<string>();
  const add = (target: string | undefined) => {
    const link = linkText(target ?? "");
    if (!link) return;
    const key = baseName(link).toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    sources.push(link);
  };
  for (const b of blocks) {
    if (b.kind === "databases") {
      tiles += b.rows.length;
      b.rows.forEach((r) => add(r.target));
    } else if (b.kind === "widget") {
      widgets++;
      add(b.props.source);
    }
  }
  return { tiles, widgets, sources };
}
