/**
 * Clickable filters along relations: a filter on one database also narrows
 * the widgets of databases linked to it, one step in either direction. Pure —
 * no Obsidian dependency, so it is unit tested directly.
 *
 * For a widget on database W and a filter on another database A:
 * - forward: W has a relation field pointing to A. A record of W stays when
 *   one of its linked records in A passes A's filters (Books → Authors:
 *   filter authors by country, see only their books);
 * - backward: A has a relation field pointing to W. A record of W stays when
 *   at least one record of A that passes the filters links to it (filter
 *   books by status, see only authors with such a book).
 * When both directions exist, forward wins. Filters on databases without a
 * direct link to W don't narrow it — there is no chain over several steps.
 * Filters on different databases combine with "and"; a cell with several
 * linked records matches when any of them does.
 */

import type { LookupResolver } from "../data/lookup";
import { Database } from "../data/database";
import { splitList } from "../schema/format";
import { CrossFilter, FieldFilter, filteredRowSet, filtersFor } from "./crossFilter";

/** A relation field of a database, with the vault path of the CSV it points to. */
export interface RelationLink {
  /** Column key of the relation field. */
  key: string;
  /** Display name of the field. */
  label: string;
  /** Vault path of the target CSV (resolved, e.g. through the store). */
  target: string;
  /** Several IDs in one cell. */
  multiple?: boolean;
}

export interface LinkedDatabase {
  /** Vault path of the CSV. */
  path: string;
  /** Display name. */
  name: string;
  db: Database;
  links: RelationLink[];
  /** Reads lookup fields, so filters on them apply too. */
  lookups?: LookupResolver;
}

/** Filters on another database that narrow a widget through a relation. */
export interface IndirectFilter {
  /** Path and name of the filtered database. */
  path: string;
  database: string;
  filters: FieldFilter[];
  direction: "forward" | "backward";
  /**
   * What the filter comes through: the widget's relation field (forward,
   * "Author") or the filtered database (backward, "Books").
   */
  via: string;
}

export interface Narrowing {
  /** Rows that pass, or undefined when nothing narrows the widget. */
  only?: Set<number>;
  /** Filters on the widget's own database. */
  direct: FieldFilter[];
  /** Filters on linked databases that narrowed it. */
  indirect: IndirectFilter[];
  /** Searches of the dashboard that narrowed it (`[!search]` with `filter: on`). */
  searches?: string[];
}

const samePath = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

function linkedIds(raw: string, multiple: boolean | undefined): string[] {
  const v = raw.trim();
  if (!v) return [];
  return multiple ? splitList(v) : [v];
}

/** Paths of the filtered databases, in the order they were first filtered. */
export function filteredPaths(state: CrossFilter): string[] {
  const out: string[] = [];
  for (const f of state) if (f.values.length > 0 && !out.includes(f.path)) out.push(f.path);
  return out;
}

/**
 * The rows of `target` a widget shows under the clickable filters: its own
 * database's filters (except `exceptKey`, a chart's grouping field) and the
 * filters of databases linked to it. `sources` looks up a filtered database
 * by path; unknown ones are skipped.
 */
export function narrowRows(
  state: CrossFilter,
  target: LinkedDatabase,
  sources: (path: string) => LinkedDatabase | undefined,
  exceptKey?: string,
): Narrowing {
  const direct = filtersFor(state, target.path, exceptKey).filter((f) => f.values.length > 0);
  let only = filteredRowSet(target.db, direct, target.lookups);
  const indirect: IndirectFilter[] = [];

  for (const path of filteredPaths(state)) {
    if (samePath(path, target.path)) continue;
    const other = sources(path);
    if (!other) continue;
    const filters = filtersFor(state, path).filter((f) => f.values.length > 0);
    const matched = filteredRowSet(other.db, filters, other.lookups);
    if (!matched) continue;

    let pass: (row: number) => boolean;
    let direction: IndirectFilter["direction"];
    let via: string;
    const forward = target.links.filter((l) => samePath(l.target, path));
    if (forward.length > 0) {
      const ids = new Set([...matched].map((r) => other.db.idOf(r).trim()));
      pass = (row) =>
        forward.some((l) =>
          linkedIds(target.db.get(row, l.key), l.multiple).some((id) => ids.has(id)),
        );
      direction = "forward";
      via = forward.map((l) => l.label).join(", ");
    } else {
      const backward = other.links.filter((l) => samePath(l.target, target.path));
      if (backward.length === 0) continue;
      const ids = new Set<string>();
      for (const r of matched)
        for (const l of backward)
          linkedIds(other.db.get(r, l.key), l.multiple).forEach((id) => ids.add(id));
      pass = (row) => ids.has(target.db.idOf(row).trim());
      direction = "backward";
      via = other.name;
    }

    const rows = new Set<number>();
    for (let row = 0; row < target.db.size; row++)
      if ((!only || only.has(row)) && pass(row)) rows.add(row);
    only = rows;
    indirect.push({ path, database: other.name, filters, direction, via });
  }
  return { only, direct, indirect };
}

const filterText = (f: FieldFilter) => `${f.field}: ${f.values.map((v) => v.label).join(" or ")}`;

/**
 * What the "Filtered" mark's tooltip says: "Status: Posted" for filters on
 * the widget's database, "Authors · Country: Japan, through Author" for
 * filters on a linked one.
 */
export function narrowingText(n: Narrowing): string {
  const parts = n.direct.map(filterText);
  for (const i of n.indirect)
    parts.push(
      `${i.filters.map((f) => `${i.database} · ${filterText(f)}`).join(", ")}, through ${i.via}`,
    );
  for (const q of n.searches ?? []) parts.push(`Search “${q}”`);
  return parts.join("; ");
}
