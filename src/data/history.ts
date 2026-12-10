/**
 * Undo and redo for the records of a database. Pure — every change that is
 * saved goes through the view, which records one step per action (a field
 * left, a checkbox ticked, a record added, duplicated or deleted). Undo turns
 * exactly those changes back, nothing else in the file; a value that changed
 * in the meantime (another device, an edit outside) is reported as a
 * conflict instead of being overwritten.
 *
 * The history lives in memory for the session only, one per database file,
 * at most `limit` steps.
 */

import type { Database } from "./database";

/** One change to the records. Rows are located by ID when the database has one. */
export type Change =
  | { kind: "set"; row: number; id: string; key: string; before: string; after: string }
  | { kind: "insert"; row: number; id: string; values: string[] }
  | { kind: "delete"; row: number; id: string; values: string[] }
  | { kind: "replace"; row: number; id: string; before: string[]; after: string[] };

/** One user action: what the notice and the list of changes say, and its changes. */
export interface Step {
  /** Short, for the notice: "Status changed". */
  label: string;
  /** Longer, for the list of changes: "Status: Requested → Confirmed". */
  detail: string;
  time: number;
  changes: Change[];
}

export type Direction = "undo" | "redo";

/** A change that can't be turned back as recorded. */
export interface Conflict {
  change: Change;
  /** The record is gone, or (re-inserting) its ID is taken again. */
  reason: "changed" | "missing" | "exists";
}

export class History {
  private done: Step[] = [];
  private undone: Step[] = [];

  constructor(private limit = 100) {}

  /** A new action: it can be undone; whatever was undone before can't be redone any more. */
  record(step: Step): void {
    if (step.changes.length === 0) return;
    this.done.push(step);
    if (this.done.length > this.limit) this.done.splice(0, this.done.length - this.limit);
    this.undone = [];
  }

  canUndo(): boolean {
    return this.done.length > 0;
  }

  canRedo(): boolean {
    return this.undone.length > 0;
  }

  /** The step undo would turn back (or redo would repeat). */
  next(dir: Direction): Step | undefined {
    const list = dir === "undo" ? this.done : this.undone;
    return list[list.length - 1];
  }

  /** The latest steps, newest first. */
  steps(dir: Direction, max = 10): Step[] {
    return (dir === "undo" ? this.done : this.undone).slice(-max).reverse();
  }

  /** The step was applied in that direction: move it to the other list. */
  moved(dir: Direction): void {
    const from = dir === "undo" ? this.done : this.undone;
    const to = dir === "undo" ? this.undone : this.done;
    const step = from.pop();
    if (step) to.push(step);
  }

  clear(): void {
    this.done = [];
    this.undone = [];
  }
}

/** Where a recorded record is now: by ID, else by position; -1 when gone. */
function locate(db: Database, row: number, id: string): number {
  if (id && db.schema.idField) return db.rowById(id);
  return row < db.size ? row : -1;
}

const same = (a: string[] | undefined, b: string[]) =>
  !!a && a.length >= b.length && b.every((v, i) => (a[i] ?? "") === v);

/** What the records must look like for a change to be turned back (or repeated) as recorded. */
export function conflicts(db: Database, step: Step, dir: Direction): Conflict[] {
  const out: Conflict[] = [];
  for (const change of step.changes) {
    const at = locate(db, change.row, change.id);
    // Undo removes what was inserted; redo removes what was deleted.
    const removes =
      (change.kind === "insert" && dir === "undo") || (change.kind === "delete" && dir === "redo");
    const adds =
      (change.kind === "delete" && dir === "undo") || (change.kind === "insert" && dir === "redo");
    if (adds) {
      if (change.id && db.schema.idField && db.rowById(change.id) >= 0)
        out.push({ change, reason: "exists" });
      continue;
    }
    if (at < 0) {
      out.push({ change, reason: "missing" });
      continue;
    }
    if (removes) {
      if (!same(db.rows[at], (change as { values: string[] }).values))
        out.push({ change, reason: "changed" });
    } else if (change.kind === "set") {
      const expected = dir === "undo" ? change.after : change.before;
      if (db.get(at, change.key) !== expected) out.push({ change, reason: "changed" });
    } else if (change.kind === "replace") {
      if (!same(db.rows[at], dir === "undo" ? change.after : change.before))
        out.push({ change, reason: "changed" });
    }
  }
  return out;
}

/**
 * Turns a step back (undo, last change first) or repeats it (redo). A value
 * that changed meanwhile is overwritten — ask first with `conflicts`. A record
 * that is gone is skipped, and one whose ID is taken again isn't inserted twice.
 */
export function applyStep(db: Database, step: Step, dir: Direction): void {
  const changes = dir === "undo" ? [...step.changes].reverse() : step.changes;
  for (const change of changes) {
    const at = locate(db, change.row, change.id);
    switch (change.kind) {
      case "set":
        if (at >= 0) db.set(at, change.key, dir === "undo" ? change.before : change.after);
        break;
      case "replace":
        if (at >= 0) db.rows[at] = (dir === "undo" ? change.before : change.after).slice();
        break;
      case "insert":
      case "delete": {
        const add = (change.kind === "delete") === (dir === "undo");
        if (!add) {
          if (at >= 0) db.deleteRow(at);
        } else if (!(change.id && db.schema.idField && db.rowById(change.id) >= 0)) {
          db.rows.splice(Math.min(change.row, db.size), 0, change.values.slice());
        }
        break;
      }
    }
  }
}

/** The row to show after a step was applied: the record it touched, if it still exists. */
export function rowAfter(db: Database, step: Step): number {
  for (const change of step.changes) {
    const at = locate(db, change.row, change.id);
    if (at >= 0) return at;
  }
  return -1;
}
