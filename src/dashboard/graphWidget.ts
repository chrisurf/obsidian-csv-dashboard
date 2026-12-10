/**
 * The `[!graph]` widget's settings. Pure — the view loads the databases,
 * builds the graph (`data/graph.ts`) and draws it (`ui/graph.ts`).
 *
 *   > [!graph] Who works with whom
 *   > - source: [[Brands.csv]], [[Packages.csv]], [[Collaborations.csv]]
 *   > - via: [[Collaborations.csv]]
 *   > - start: Bloom Oat Drinks
 *   > - depth: 2
 */

import type { Database } from "../data/database";
import { normalizeText } from "../schema/format";
import { WidgetError } from "./aggregate";
import { sourceList } from "./searchWidget";

export interface GraphSettings {
  /** The databases, as written (one or more). */
  sources: string[];
  /** Connections tables shown as lines between the records they join. */
  via: string[];
  /** A record to draw the graph around: "Name", an ID, or "Database: Name". */
  start?: string;
  /** With `start`: how many links away. */
  depth: number;
  /** Records without any link: shown, or left out. */
  orphans: "show" | "hide";
  labels: "auto" | "always" | "never";
  /** Records the clickable filters leave out: faint, or not shown. */
  unmatched: "dim" | "hide";
  /** Most records drawn (the nearest to `start` first). */
  limit: number;
  /** Highest the drawing may be, in pixels. */
  height?: number;
}

const word = (v: string | undefined) => v?.trim().toLowerCase() ?? "";

export function readGraphSettings(props: Record<string, string>): GraphSettings {
  const sources = sourceList(props.source);
  if (sources.length === 0) throw new WidgetError("Add “source: [[File.csv]]”");
  const depth = Number(props.depth);
  const limit = Number(props.limit);
  const height = Number(props.height);
  const labels = word(props.labels);
  const s: GraphSettings = {
    sources,
    via: sourceList(props.via),
    depth: Number.isFinite(depth) && depth >= 1 ? Math.min(6, Math.floor(depth)) : 2,
    orphans: /^(hide|no|off|false)$/.test(word(props.orphans)) ? "hide" : "show",
    labels: labels === "always" || labels === "never" ? labels : "auto",
    unmatched: word(props.unmatched) === "hide" ? "hide" : "dim",
    limit: Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 300,
  };
  if (props.start?.trim()) s.start = props.start.trim();
  if (Number.isFinite(height) && height >= 160) s.height = height;
  return s;
}

/**
 * The record `start` names among `dbs` (in order): "Database: Name" picks a
 * database by name; otherwise the first database with a record of that ID or
 * name (case and accents ignored). Null when there is none.
 */
export function findStart(
  dbs: readonly { path: string; name: string; db: Database }[],
  start: string,
): { path: string; row: number } | null {
  let pool = dbs;
  let wanted = start.trim();
  const colon = wanted.indexOf(":");
  if (colon > 0) {
    const name = normalizeText(wanted.slice(0, colon).trim());
    const named = dbs.filter((d) => normalizeText(d.name) === name);
    if (named.length) {
      pool = named;
      wanted = wanted.slice(colon + 1).trim();
    }
  }
  for (const d of pool) {
    const r = d.db.rowById(wanted);
    if (r >= 0) return { path: d.path, row: r };
  }
  const n = normalizeText(wanted);
  for (const d of pool)
    for (let r = 0; r < d.db.size; r++)
      if (normalizeText(d.db.title(r)) === n) return { path: d.path, row: r };
  return null;
}

/** Colors of the databases in a graph, in the order they are named. */
export const GRAPH_COLORS = ["purple", "blue", "green", "orange", "red", "cyan", "pink", "yellow"];
