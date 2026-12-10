/**
 * A `ViewContext` for a database that is not shown in a view — the form in
 * the "new linked record" modal. Loads the databases its relations point to.
 */

import { Component, TFile } from "obsidian";
import type { Database } from "../data/database";
import type CsvDashboardPlugin from "../plugin";
import { createRecordInModal } from "../ui/NewRecordModal";
import { RelatedDatabase, resolveLookup, ViewContext } from "./context";

export async function standaloneContext(
  plugin: CsvDashboardPlugin,
  component: Component,
  file: TFile,
  db: Database,
): Promise<ViewContext> {
  const loaded = new Map<string, RelatedDatabase>();
  for (const f of plugin.store.relationFiles(file, db)) {
    try {
      loaded.set(f.path, { file: f, db: await plugin.store.load(f) });
    } catch {
      // Unreadable files are simply not offered.
    }
  }
  const related = (target: string): RelatedDatabase | null => {
    const f = plugin.store.resolveRelation(file, target);
    if (!f) return null;
    if (f.path === file.path) return { file, db };
    return loaded.get(f.path) ?? null;
  };
  return {
    app: plugin.app,
    plugin,
    component,
    file,
    db,
    fmt: plugin.formatContext(),
    related,
    backlinks: () => [],
    relatedAll: () => [],
    lookup: (field, values) => resolveLookup(db, related, field, values),
    openRecord: (f, id, mode) => void plugin.openDatabase(f, { mode, record: id, newLeaf: true }),
    newLinkedRecord: (f, prefill) =>
      void plugin.openDatabase(f, { mode: "form", newRecord: true, prefill, newLeaf: true }),
    createLinkedRecord: (target, title) =>
      createRecordInModal(plugin, target.file, target.db, title),
  };
}
