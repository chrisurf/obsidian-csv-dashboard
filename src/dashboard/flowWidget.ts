/**
 * The `[!flow]` widget's settings and graph. Pure — the view loads the
 * databases and draws the result (see `ui/flow.ts`).
 *
 *   > [!flow] Learning path
 *   > - source: [[Lessons.csv]]
 *   > - relation: Requires
 *   > - start: Pasta dough
 *   > - depth: 2
 *   > - color: Chapter
 *
 * Instead of a relation, `edges:` names a table of connections with one row
 * per arrow (`from:` and `to:` name its columns, `where:` picks the rows).
 */

import { Database } from "../data/database";
import { requireField } from "../data/filter";
import { edgesFromLinks, FlowEdge } from "../data/flow";
import { normalizeText, splitList } from "../schema/format";
import { fieldLabel } from "../schema/types";
import { WidgetError } from "./aggregate";

export interface FlowSettings {
  /** The relation field of the source that holds the arrows. */
  relation?: string;
  /** A table of connections instead (its link as written). */
  edges?: string;
  /** Columns of the connections table. */
  from: string;
  to: string;
  /** The field lists what comes after the record, not before. */
  reverse: boolean;
  /** Name or ID of the record to start from. */
  start?: string;
  /** Steps shown before and after `start`. */
  depth?: number;
  /** Choice field whose colors the boxes take. */
  color?: string;
  /** Field shown as a box's second line. */
  show?: string;
  /** Records the clickable filters leave out: faint, or not shown. */
  unmatched: "dim" | "hide";
  /** Highest the drawing may be, in pixels. */
  height?: number;
}

const yes = (v: string | undefined) => /^(yes|on|true|1)$/i.test(v?.trim() ?? "");

export function readFlowSettings(props: Record<string, string>): FlowSettings {
  const depth = Number(props.depth);
  const height = Number(props.height);
  const s: FlowSettings = {
    from: props.from?.trim() || "From",
    to: props.to?.trim() || "To",
    reverse: yes(props.reverse),
    unmatched: /^hide$/i.test(props.unmatched?.trim() ?? "") ? "hide" : "dim",
  };
  if (props.relation?.trim()) s.relation = props.relation.trim();
  if (props.edges?.trim()) s.edges = props.edges.trim();
  if (props.start?.trim()) s.start = props.start.trim();
  if (Number.isFinite(depth) && depth > 0) s.depth = Math.floor(depth);
  if (props.color?.trim()) s.color = props.color.trim();
  if (props.show?.trim()) s.show = props.show.trim();
  if (Number.isFinite(height) && height >= 120) s.height = height;
  if (!s.relation && !s.edges)
    throw new WidgetError("Add “relation: Field” (or “edges: [[Connections.csv]]”)");
  return s;
}

/** A record by its ID or its name (case and accents ignored); -1 when there is none. */
export function findRecord(db: Database, nameOrId: string): number {
  const byId = db.rowById(nameOrId.trim());
  if (byId >= 0) return byId;
  const wanted = normalizeText(nameOrId.trim());
  for (let r = 0; r < db.size; r++) if (normalizeText(db.title(r)) === wanted) return r;
  return -1;
}

/**
 * The arrows of a relation field of `db` that links records of `db` itself:
 * a record comes after those it lists (before them with `reverse`).
 */
export function relationEdges(
  db: Database,
  relation: string,
  reverse: boolean,
  isSelf: boolean,
): FlowEdge[] {
  const key = requireField(db, relation);
  const field = db.field(key);
  if (field?.type !== "relation")
    throw new WidgetError(`“${field ? fieldLabel(field) : key}” is not a relation`);
  if (!isSelf)
    throw new WidgetError(
      `“${fieldLabel(field)}” links to another database. A flow needs a relation within ${db.schema.name ?? "this database"}, or “edges:”`,
    );
  const ids = [...Array(db.size).keys()].map((r) => db.idOf(r));
  return edgesFromLinks(ids, (id) => splitList(db.get(db.rowById(id), key)), reverse);
}

/**
 * The arrows of a connections table: one per row of `rows` (after `where`),
 * from the record named in `from` to the one in `to`. Cells hold IDs (a
 * relation) or names of records of `db`; several per cell are fine.
 */
export function tableEdges(
  db: Database,
  table: Database,
  rows: readonly number[],
  s: Pick<FlowSettings, "from" | "to" | "reverse">,
): FlowEdge[] {
  const fromKey = requireField(table, s.from);
  const toKey = requireField(table, s.to);
  const byName = new Map<string, string>();
  for (let r = 0; r < db.size; r++) byName.set(normalizeText(db.title(r)), db.idOf(r));
  const resolve = (value: string): string | null => {
    const v = value.trim();
    if (!v) return null;
    if (db.rowById(v) >= 0) return v;
    return byName.get(normalizeText(v)) ?? null;
  };
  const out: FlowEdge[] = [];
  const seen = new Set<string>();
  for (const r of rows) {
    const froms = splitList(table.get(r, fromKey)).map(resolve);
    const tos = splitList(table.get(r, toKey)).map(resolve);
    for (const a of froms)
      for (const b of tos) {
        if (!a || !b) continue;
        const e = s.reverse ? { from: b, to: a } : { from: a, to: b };
        const k = `${e.from}\n${e.to}`;
        if (seen.has(k)) continue;
        seen.add(k);
        out.push(e);
      }
  }
  return out;
}
