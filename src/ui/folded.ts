/**
 * Which groups of a grouped list or board are folded, kept per vault in
 * Obsidian's local storage — a personal view preference, not configuration,
 * so it survives closing and reopening a dashboard but stays out of the
 * notes and CSV files.
 */

import { App, requireApiVersion } from "obsidian";

const STORAGE_KEY = "csv-dashboard-folded";
/** Folded groups kept per place, at most (the oldest go first). */
const MAX_PER_SCOPE = 200;

type Stored = Record<string, string[]>;

/** Obsidian before 1.8.7 has no local storage API: there, folds last for the session. */
let session: Stored = {};

function read(app: App): Stored {
  if (!requireApiVersion("1.8.7")) return session;
  try {
    const raw: unknown = app.loadLocalStorage(STORAGE_KEY);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const out: Stored = {};
    for (const [k, v] of Object.entries(raw as Record<string, unknown>))
      if (Array.isArray(v)) out[k] = v.filter((x): x is string => typeof x === "string");
    return out;
  } catch {
    return {};
  }
}

/** Folded groups of one place (a dashboard note, a database). */
export class FoldedGroups {
  constructor(
    private app: App,
    /** The place: a dashboard's or a database's vault path. */
    private scope: string,
  ) {}

  has(id: string): boolean {
    return (read(this.app)[this.scope] ?? []).includes(id);
  }

  toggle(id: string): void {
    const all = read(this.app);
    const list = all[this.scope] ?? [];
    const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
    if (next.length) all[this.scope] = next.slice(-MAX_PER_SCOPE);
    else delete all[this.scope];
    if (requireApiVersion("1.8.7")) this.app.saveLocalStorage(STORAGE_KEY, all);
    else session = all;
  }
}
