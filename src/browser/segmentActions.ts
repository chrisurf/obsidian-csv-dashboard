/**
 * What the segments overview and "Open segment…" do with a segment: open it,
 * rename, change its looks, duplicate, delete, pin, and put it on a
 * dashboard. Every change goes through the store into the CSV's
 * configuration line, like the segment bar of the table does.
 */

import { Notice, TFile } from "obsidian";
import type CsvDashboardPlugin from "../plugin";
import { Database } from "../data/database";
import { segmentSnippet } from "../data/segments";
import { deleteView, findView, newViewId, viewNameProblem } from "../data/tableViews";
import { isDashboardFile } from "../dashboard/switch";
import { TableView, ViewMode } from "../schema/types";
import { confirm } from "../ui/ConfirmModal";
import { askName } from "../ui/NameModal";
import { toggleInList } from "./catalog";
import { duplicateSegment, segmentKey, switcherItems } from "./segmentCatalog";
import { askSegmentLooks, FileSuggestModal, SegmentSuggestModal } from "./segmentModals";
import { loadSegments } from "./segmentSource";

export interface OpenSegmentOptions {
  /** Open the form as the segment's group form. */
  group?: boolean;
  /** Start a new record of the segment (in the group form). */
  newRecord?: boolean;
  newLeaf?: boolean;
}

/** Opens a database showing one segment, in the given mode. */
export function openSegment(
  plugin: CsvDashboardPlugin,
  file: TFile,
  id: string,
  mode: ViewMode,
  opts: OpenSegmentOptions = {},
): Promise<void> {
  return plugin.openDatabase(file, {
    mode,
    view: id,
    group: !!opts.group || !!opts.newRecord,
    ...(opts.newRecord ? { newRecord: true } : {}),
    ...(opts.newLeaf ? { newLeaf: true } : {}),
  });
}

/**
 * Changes a segment and saves the database. `change` returns the message to
 * show, or null to leave things as they are. Like the segment bar: without a
 * stored configuration (and with storing turned off) the change lives in the
 * open view only, and the notice says so.
 */
export async function changeSegment(
  plugin: CsvDashboardPlugin,
  file: TFile,
  id: string,
  change: (db: Database, view: TableView) => Promise<string | null> | string | null,
): Promise<boolean> {
  const db = await plugin.store.load(file);
  const view = findView(db.schema, id);
  if (!view) {
    new Notice("This segment no longer exists.");
    return false;
  }
  const message = await change(db, view);
  if (message === null) return false;
  if (!db.schemaStored && !plugin.settings.storeSchemaOnSave) {
    new Notice(
      "Segments are kept while the file is open. To keep them in the file, turn on “Store the configuration in the CSV” in the settings.",
    );
  } else new Notice(message);
  await plugin.store.save(file, db);
  plugin.store.emit(file.path);
  return true;
}

export function renameSegment(
  plugin: CsvDashboardPlugin,
  file: TFile,
  id: string,
): Promise<boolean> {
  return changeSegment(plugin, file, id, async (db, view) => {
    const name = await askName(plugin.app, {
      title: "Rename segment",
      label: "Name of the segment",
      value: view.name,
      submit: "Rename",
      check: (n) => viewNameProblem(db.schema, n, view.id),
    });
    if (!name || name === view.name) return null;
    view.name = name;
    return `Segment renamed to “${name}”.`;
  });
}

export function editSegmentLooks(
  plugin: CsvDashboardPlugin,
  file: TFile,
  id: string,
  fallbackIcon: string,
): Promise<boolean> {
  return changeSegment(plugin, file, id, async (_db, view) => {
    const looks = await askSegmentLooks(
      plugin.app,
      view.name,
      {
        icon: view.icon,
        color: view.color,
        description: view.description,
        pinned: view.pinned === true,
      },
      fallbackIcon,
    );
    if (!looks) return null;
    const set = <K extends "icon" | "color" | "description">(key: K, value: string | undefined) => {
      if (value) view[key] = value;
      else delete view[key];
    };
    set("icon", looks.icon);
    set("color", looks.color);
    set("description", looks.description);
    if (looks.pinned) view.pinned = true;
    else delete view.pinned;
    return `Segment “${view.name}” updated.`;
  });
}

export function togglePinned(
  plugin: CsvDashboardPlugin,
  file: TFile,
  id: string,
): Promise<boolean> {
  return changeSegment(plugin, file, id, (_db, view) => {
    if (view.pinned) delete view.pinned;
    else view.pinned = true;
    return view.pinned ? `Segment “${view.name}” pinned.` : `Segment “${view.name}” unpinned.`;
  });
}

export function duplicate(plugin: CsvDashboardPlugin, file: TFile, id: string): Promise<boolean> {
  return changeSegment(plugin, file, id, (db) => {
    const copy = duplicateSegment(db.schema, id, newViewId(db.schema));
    return copy ? `Segment “${copy.name}” created.` : null;
  });
}

export function removeSegment(
  plugin: CsvDashboardPlugin,
  file: TFile,
  id: string,
): Promise<boolean> {
  return changeSegment(plugin, file, id, async (db, view) => {
    const ok = await confirm(
      plugin.app,
      `Delete the segment “${view.name}”?`,
      "Its columns, filter and sort are forgotten. The records stay as they are.",
      [
        { id: "cancel", label: "Cancel" },
        { id: "delete", label: "Delete", warning: true },
      ],
    );
    if (ok !== "delete") return null;
    deleteView(db.schema, view.id);
    const key = segmentKey(file.path, view.id);
    if (plugin.settings.favoriteSegments.includes(key)) {
      plugin.settings.favoriteSegments = toggleInList(plugin.settings.favoriteSegments, key, false);
      await plugin.saveData(plugin.settings);
    }
    return `Segment “${view.name}” deleted.`;
  });
}

/** The `[!segment]` widget for a segment, linking the database from `from`. */
function snippetFor(
  plugin: CsvDashboardPlugin,
  file: TFile,
  view: TableView,
  from: string,
): string {
  const link = plugin.app.metadataCache.fileToLinktext(file, from, false);
  return segmentSnippet(view.name, link);
}

/** Puts the segment's widget on the clipboard. */
export async function copySnippet(
  plugin: CsvDashboardPlugin,
  file: TFile,
  view: TableView,
): Promise<void> {
  await navigator.clipboard.writeText(snippetFor(plugin, file, view, file.path));
  new Notice("Widget copied. Paste it into a dashboard note.");
}

/** Asks for a dashboard note and adds the segment's widget at its end. */
export function addToDashboard(plugin: CsvDashboardPlugin, file: TFile, view: TableView): void {
  const { app } = plugin;
  const dashboards = app.vault
    .getMarkdownFiles()
    .filter((f) => isDashboardFile(app, f))
    .sort((a, b) => a.path.localeCompare(b.path));
  if (dashboards.length === 0) {
    new Notice("There is no dashboard yet. Create one in the dashboards overview first.");
    return;
  }
  new FileSuggestModal(
    app,
    `Add “${view.name}” to a dashboard…`,
    dashboards,
    (f) => f.path.replace(/\.md$/i, ""),
    (dashboard) => {
      const snippet = snippetFor(plugin, file, view, dashboard.path);
      void app.vault
        .process(dashboard, (text) => `${text.replace(/\s*$/, "")}\n\n${snippet}`)
        .then(() => new Notice(`Added “${view.name}” to ${dashboard.basename}.`));
    },
  ).open();
}

/** "New segment": pick a database, open it as a table and explain the next step. */
export function newSegment(plugin: CsvDashboardPlugin): void {
  const files = plugin.store.allCsvFiles();
  if (files.length === 0) {
    new Notice("There are no CSV files in this vault yet. Create a database first.");
    return;
  }
  const start = (file: TFile) => {
    void plugin.openDatabase(file, { mode: "table" }).then(() => {
      new Notice(
        "Filter the table to the records you want, then choose “Save as new segment…” in the segment bar above it.",
        8000,
      );
    });
  };
  if (files.length === 1) {
    start(files[0]);
    return;
  }
  new FileSuggestModal(
    plugin.app,
    "Create a segment of…",
    files,
    (f) => f.path.replace(/\.csv$/i, ""),
    start,
  ).open();
}

/** "Open segment…": a quick switcher over every segment of every database. */
export async function pickSegment(plugin: CsvDashboardPlugin): Promise<void> {
  const loaded = await loadSegments(plugin);
  if (loaded.length === 0) {
    new Notice("No segments yet. Filter a table and save it as a segment.");
    return;
  }
  const files = new Map(loaded.map((s) => [s.file.path, s.file]));
  const items = switcherItems(loaded.map((s) => s.summary));
  new SegmentSuggestModal(plugin.app, items, (item, asCards) => {
    const file = files.get(item.path);
    if (file) void openSegment(plugin, file, item.id, asCards ? "card" : "table");
  }).open();
}
