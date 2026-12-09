/**
 * Where a relation points to. Pure — paths only, no Obsidian.
 *
 * A relation stores its target CSV in one of two forms:
 * - the file name ("Customers.csv") when the target is in the same folder as
 *   the database (the form detection writes, and what older versions wrote);
 * - the vault path ("CRM/Customers.csv") when it is in another folder.
 *
 * A target containing "/" is a vault path; anything else is a file name in
 * the database's own folder. Older forms like "Customers" or "[[Customers]]"
 * keep working.
 */

import type { DatabaseSchema } from "./types";

/** Folder of a vault path ("" for the vault root). */
export function folderOf(path: string): string {
  const i = path.lastIndexOf("/");
  return i < 0 ? "" : path.slice(0, i);
}

/** File name of a vault path. */
export function fileNameOf(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

/** A stored target without link brackets, alias or leading slash. */
export function cleanTarget(target: string): string {
  return target
    .trim()
    .replace(/^!?\[\[|]]$/g, "")
    .split("|")[0]
    .trim()
    .replace(/^\/+/, "");
}

const withCsv = (name: string) => (/\.csv$/i.test(name) ? name : `${name}.csv`);

/** The vault path a stored target means, seen from the database at `sourcePath`. */
export function relationTargetPath(sourcePath: string, target: string): string {
  const name = cleanTarget(target);
  if (!name) return "";
  if (name.includes("/")) return withCsv(name);
  const folder = folderOf(sourcePath);
  return folder ? `${folder}/${withCsv(name)}` : withCsv(name);
}

/** How a database at `sourcePath` stores a link to the CSV at `targetPath`. */
export function relationTargetFor(sourcePath: string, targetPath: string): string {
  if (folderOf(sourcePath) === folderOf(targetPath)) return fileNameOf(targetPath);
  return targetPath;
}

/** Same as `relationTargetPath(…) === path`, case-insensitive like most file systems. */
export function targetsPath(sourcePath: string, target: string, path: string): boolean {
  return relationTargetPath(sourcePath, target).toLowerCase() === path.toLowerCase();
}

/**
 * Another CSV moved from `oldPath` to `newPath`: relations of the database at
 * `sourcePath` that pointed to it point to the new place. Changes `schema`;
 * returns whether anything changed.
 */
export function retargetSchema(
  schema: DatabaseSchema,
  sourcePath: string,
  oldPath: string,
  newPath: string,
): boolean {
  let changed = false;
  for (const f of schema.fields) {
    const rel = f.relation;
    if (f.type !== "relation" || !rel?.target) continue;
    if (!targetsPath(sourcePath, rel.target, oldPath)) continue;
    const next = relationTargetFor(sourcePath, newPath);
    if (next !== rel.target) {
      rel.target = next;
      changed = true;
    }
  }
  return changed;
}

/**
 * The database itself moved from `oldPath` to `newPath`. A relation to a file
 * that didn't move along (it still exists at its old place) is stored as its
 * vault path; one to the database itself follows it. `exists` tells whether a
 * vault path is a file now. Changes `schema`; returns whether anything changed.
 */
export function moveSchema(
  schema: DatabaseSchema,
  oldPath: string,
  newPath: string,
  exists: (path: string) => boolean,
): boolean {
  const sameFolder = folderOf(oldPath) === folderOf(newPath);
  let changed = false;
  for (const f of schema.fields) {
    const rel = f.relation;
    if (f.type !== "relation" || !rel?.target) continue;
    const before = relationTargetPath(oldPath, rel.target);
    let next: string | null = null;
    if (before.toLowerCase() === oldPath.toLowerCase()) next = relationTargetFor(newPath, newPath);
    else if (sameFolder || exists(relationTargetPath(newPath, rel.target))) continue;
    else if (exists(before)) next = relationTargetFor(newPath, before);
    if (next !== null && next !== rel.target) {
      rel.target = next;
      changed = true;
    }
  }
  return changed;
}
