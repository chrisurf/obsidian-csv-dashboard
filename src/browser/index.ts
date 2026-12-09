/**
 * The "Databases", "Dashboards" and "Segments" overviews: views, ribbon
 * icons, commands, favorites that follow renames, and a folder picker for
 * creating new ones.
 */

import { App, FuzzySuggestModal, TAbstractFile, TFile, TFolder, WorkspaceLeaf } from "obsidian";
import type CsvDashboardPlugin from "../plugin";
import {
  VIEW_TYPE_DASHBOARDS,
  VIEW_TYPE_DATABASES,
  VIEW_TYPE_SEGMENTS,
} from "../settings/settings";
import { removeFromList, renameInList } from "./catalog";
import { DashboardsView } from "./DashboardsView";
import { DatabasesView } from "./DatabasesView";
import { pickSegment } from "./segmentActions";
import { removeSegmentFavorites, renameSegmentFavorites } from "./segmentCatalog";
import { SegmentsView } from "./SegmentsView";

export type CatalogKind = "database" | "dashboard" | "segment";

const VIEW_TYPES: Record<CatalogKind, string> = {
  database: VIEW_TYPE_DATABASES,
  dashboard: VIEW_TYPE_DASHBOARDS,
  segment: VIEW_TYPE_SEGMENTS,
};

export function registerCatalogs(plugin: CsvDashboardPlugin): void {
  plugin.registerView(VIEW_TYPE_DATABASES, (leaf) => new DatabasesView(leaf, plugin));
  plugin.registerView(VIEW_TYPE_DASHBOARDS, (leaf) => new DashboardsView(leaf, plugin));
  plugin.registerView(VIEW_TYPE_SEGMENTS, (leaf) => new SegmentsView(leaf, plugin));

  plugin.addRibbonIcon("database", "Open databases", () => void openCatalog(plugin, "database"));
  plugin.addRibbonIcon(
    "layout-dashboard",
    "Open dashboards",
    () => void openCatalog(plugin, "dashboard"),
  );
  plugin.addRibbonIcon("layers", "Open segments", () => void openCatalog(plugin, "segment"));

  plugin.addCommand({
    id: "open-databases",
    name: "Open databases overview",
    callback: () => void openCatalog(plugin, "database"),
  });
  plugin.addCommand({
    id: "open-dashboards",
    name: "Open dashboards overview",
    callback: () => void openCatalog(plugin, "dashboard"),
  });
  plugin.addCommand({
    id: "open-segments",
    name: "Open segments overview",
    callback: () => void openCatalog(plugin, "segment"),
  });
  plugin.addCommand({
    id: "open-segment",
    name: "Open segment…",
    callback: () => void pickSegment(plugin),
  });

  // Favorites are stored by path: keep them in step with renames and deletes.
  const { vault } = plugin.app;
  plugin.registerEvent(
    vault.on("rename", (_f: TAbstractFile, old: string) => {
      const s = plugin.settings;
      const db = renameInList(s.favoriteDatabases, old, _f.path);
      const dash = renameInList(s.favoriteDashboards, old, _f.path);
      const seg = renameSegmentFavorites(s.favoriteSegments, old, _f.path);
      if (
        changed(db, s.favoriteDatabases) ||
        changed(dash, s.favoriteDashboards) ||
        changed(seg, s.favoriteSegments)
      ) {
        s.favoriteDatabases = db;
        s.favoriteDashboards = dash;
        s.favoriteSegments = seg;
        void plugin.saveData(s);
      }
    }),
  );
  plugin.registerEvent(
    vault.on("delete", (f: TAbstractFile) => {
      const s = plugin.settings;
      const db = removeFromList(s.favoriteDatabases, f.path);
      const dash = removeFromList(s.favoriteDashboards, f.path);
      const seg = removeSegmentFavorites(s.favoriteSegments, f.path);
      if (
        changed(db, s.favoriteDatabases) ||
        changed(dash, s.favoriteDashboards) ||
        changed(seg, s.favoriteSegments)
      ) {
        s.favoriteDatabases = db;
        s.favoriteDashboards = dash;
        s.favoriteSegments = seg;
        void plugin.saveData(s);
      }
    }),
  );
}

function changed(a: string[], b: string[]): boolean {
  return a.length !== b.length || a.some((p, i) => p !== b[i]);
}

/**
 * Shows the overview in its existing tab, or in a new tab. `scope` narrows
 * the segments overview to one database (its path).
 */
export async function openCatalog(
  plugin: CsvDashboardPlugin,
  kind: CatalogKind,
  scope?: string,
): Promise<void> {
  const { workspace } = plugin.app;
  const type = VIEW_TYPES[kind];
  let leaf: WorkspaceLeaf | undefined = workspace.getLeavesOfType(type)[0];
  if (!leaf) {
    leaf = workspace.getLeaf("tab");
    await leaf.setViewState({ type, active: true, state: scope ? { only: scope } : {} });
  } else if (scope && leaf.view instanceof SegmentsView) leaf.view.showDatabase(scope);
  await workspace.revealLeaf(leaf);
}

/** Folders to choose from: all folders, or only those with CSV files. */
export class FolderSuggestModal extends FuzzySuggestModal<TFolder> {
  constructor(
    app: App,
    placeholder: string,
    private folders: TFolder[],
    private onPick: (folder: TFolder) => void,
  ) {
    super(app);
    this.setPlaceholder(placeholder);
  }

  getItems(): TFolder[] {
    return this.folders;
  }

  getItemText(folder: TFolder): string {
    return folder.isRoot() ? "/" : folder.path;
  }

  onChooseItem(folder: TFolder): void {
    this.onPick(folder);
  }
}

/** All folders of the vault, root first. */
export function allFolders(app: App): TFolder[] {
  return app.vault
    .getAllLoadedFiles()
    .filter((f): f is TFolder => f instanceof TFolder)
    .sort((a, b) => (a.isRoot() ? -1 : b.isRoot() ? 1 : a.path.localeCompare(b.path)));
}

/** Folders that hold at least one CSV file. */
export function csvFolders(app: App): TFolder[] {
  const set = new Set<TFolder>();
  for (const f of app.vault.getFiles())
    if (f instanceof TFile && f.extension.toLowerCase() === "csv" && f.parent) set.add(f.parent);
  return [...set].sort((a, b) => (a.isRoot() ? -1 : b.isRoot() ? 1 : a.path.localeCompare(b.path)));
}
