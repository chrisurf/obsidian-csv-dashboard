/**
 * Obsidian glue for the segments overview and the "Open segment…" command:
 * reads every database with segments through the store and counts each
 * segment with its filter — lookups and names of linked records included.
 */

import { TFile } from "obsidian";
import type CsvDashboardPlugin from "../plugin";
import { Database } from "../data/database";
import { lookupRelation, lookupResolver } from "../data/lookup";
import { SegmentSummary, segmentsOf, summarizeSegments, SummaryOptions } from "../data/segments";
import { guessIcon } from "../dashboard/template";
import { TableView } from "../schema/types";

export interface LoadedSegment {
  file: TFile;
  db: Database;
  view: TableView;
  summary: SegmentSummary;
  /** Icon of the database (its own, or one guessed from the name). */
  dbIcon: string;
}

/** Display name of a database: its configured name, else the file name. */
export function databaseName(file: TFile, db: Database): string {
  return db.schema.name?.trim() || file.basename;
}

/** What counting needs: linked databases for lookups, and titles of linked records. */
export async function summaryOptions(
  plugin: CsvDashboardPlugin,
  file: TFile,
  db: Database,
): Promise<SummaryOptions> {
  const fmt = plugin.formatContext();
  const loaded = new Map<string, Database | null>();
  const target = async (relationTarget: string): Promise<Database | null> => {
    if (loaded.has(relationTarget)) return loaded.get(relationTarget) ?? null;
    let out: Database | null = null;
    const linked = plugin.store.resolveRelation(file, relationTarget);
    if (linked) {
      try {
        out = await plugin.store.load(linked);
      } catch {
        out = null;
      }
    }
    loaded.set(relationTarget, out);
    return out;
  };
  // Relations: names of linked records by ID (for "Brand is Nonna Rosa Pasta").
  const titles = new Map<string, Map<string, string>>();
  const relationTargets = new Map<string, Database>();
  for (const f of db.schema.fields) {
    if (f.type !== "relation" || !f.relation?.target) continue;
    const t = await target(f.relation.target);
    if (!t) continue;
    relationTargets.set(f.key, t);
    const map = new Map<string, string>();
    for (let r = 0; r < t.size; r++)
      map.set(t.idOf(r).trim(), t.title(r, fmt, f.relation.displayField));
    titles.set(f.key, map);
  }
  // Lookups read the databases their relations point to.
  for (const f of db.schema.fields) {
    const rel = f.type === "lookup" ? lookupRelation(db, f) : undefined;
    const t = rel?.relation?.target;
    if (rel && t && !relationTargets.has(rel.key)) {
      const linked = await target(t);
      if (linked) relationTargets.set(rel.key, linked);
    }
  }
  return {
    fmt,
    filter: {
      locale: fmt.locale,
      relationTitles: (field) => titles.get(field.key),
      lookups: lookupResolver(db, (rel) => relationTargets.get(rel.key) ?? null),
    },
    title: (key, id) => titles.get(key)?.get(id.trim()),
  };
}

/** Every segment of every database in the vault, counted. */
export async function loadSegments(plugin: CsvDashboardPlugin): Promise<LoadedSegment[]> {
  const out: LoadedSegment[] = [];
  for (const file of plugin.store.allCsvFiles()) {
    let db: Database;
    try {
      db = await plugin.store.load(file);
    } catch {
      continue;
    }
    const views = segmentsOf(db);
    if (views.length === 0) continue;
    const name = databaseName(file, db);
    const summaries = summarizeSegments(
      db,
      file.path,
      name,
      await summaryOptions(plugin, file, db),
    );
    const dbIcon = guessIcon(name, db);
    summaries.forEach((summary, i) => out.push({ file, db, view: views[i], summary, dbIcon }));
  }
  return out;
}
