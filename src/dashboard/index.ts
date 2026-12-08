/**
 * Dashboards: Markdown notes with `csv-dashboard: true` in the frontmatter,
 * rendered as database tiles and widgets. This module registers the view,
 * opens dashboard notes in it, and offers the switch back to the note.
 */

import {
  MarkdownView,
  Menu,
  normalizePath,
  Notice,
  TAbstractFile,
  TFile,
  TFolder,
  ViewState,
  WorkspaceLeaf,
} from "obsidian";
import { around } from "monkey-around";
import type CsvDashboardPlugin from "../plugin";
import { VIEW_TYPE_DASHBOARD } from "../settings/settings";
import { CreateDashboardModal, DashboardCandidate } from "./CreateDashboardModal";
import { DashboardView } from "./DashboardView";
import { choseNote, isDashboardFile, showAsDashboard, showAsNote } from "./switch";
import { buildDashboardMarkdown, guessIcon } from "./template";

export { DashboardView } from "./DashboardView";
export { isDashboardFile } from "./switch";

/** Registers the dashboard view and the switch between note and dashboard. */
export function registerDashboards(plugin: CsvDashboardPlugin): void {
  const { app } = plugin;
  plugin.registerView(VIEW_TYPE_DASHBOARD, (leaf) => new DashboardView(leaf, plugin));

  // Open dashboard notes as dashboards: Markdown view states for such notes
  // become dashboard view states, unless the user chose the note in this leaf.
  plugin.register(
    around(WorkspaceLeaf.prototype, {
      setViewState(next: WorkspaceLeaf["setViewState"]) {
        return function (this: WorkspaceLeaf, state: ViewState, eState?: unknown): Promise<void> {
          const path = state.state?.file;
          if (
            state.type === "markdown" &&
            plugin.settings.openDashboards &&
            typeof path === "string" &&
            !choseNote(this, path)
          ) {
            const file = app.vault.getAbstractFileByPath(path);
            if (isDashboardFile(app, file)) state = { ...state, type: VIEW_TYPE_DASHBOARD };
          }
          return next.call(this, state, eState) as Promise<void>;
        };
      },
    }),
  );

  // "Open as dashboard" in the header of Markdown views of dashboard notes.
  const actions = new WeakMap<MarkdownView, HTMLElement>();
  const added = new Set<HTMLElement>();
  const refreshActions = () => {
    app.workspace.iterateAllLeaves((leaf) => {
      const view = leaf.view;
      if (!(view instanceof MarkdownView)) return;
      const want = isDashboardFile(app, view.file);
      const el = actions.get(view);
      if (want && !el?.isConnected) {
        const a = view.addAction("layout-dashboard", "Open as dashboard", () => {
          if (view.file) void showAsDashboard(view.leaf, view.file);
        });
        a.addClass("csvd-open-dashboard-action");
        actions.set(view, a);
        added.add(a);
      } else if (!want && el) {
        el.remove();
        actions.delete(view);
        added.delete(el);
      }
    });
  };
  plugin.registerEvent(app.workspace.on("active-leaf-change", refreshActions));
  plugin.registerEvent(app.workspace.on("file-open", refreshActions));
  plugin.registerEvent(app.workspace.on("layout-change", refreshActions));
  plugin.registerEvent(
    app.metadataCache.on("changed", (file) => {
      if (file.extension === "md") refreshActions();
    }),
  );
  app.workspace.onLayoutReady(refreshActions);
  plugin.register(() => {
    added.forEach((el) => el.remove());
    added.clear();
  });

  // The pane's "more options" menu of a dashboard note in the Markdown view.
  plugin.registerEvent(
    app.workspace.on(
      "file-menu",
      (menu: Menu, file: TAbstractFile, source: string, leaf?: WorkspaceLeaf) => {
        if (source !== "more-options" || !leaf || !(leaf.view instanceof MarkdownView)) return;
        if (!isDashboardFile(app, file)) return;
        menu.addItem((i) =>
          i
            .setTitle("Open as dashboard")
            .setIcon("layout-dashboard")
            .setSection("pane")
            .onClick(() => void showAsDashboard(leaf, file)),
        );
      },
    ),
  );

  plugin.addCommand({
    id: "toggle-dashboard",
    name: "Toggle dashboard and note view",
    checkCallback: (checking) => {
      const leaf = app.workspace.getMostRecentLeaf();
      const view = leaf?.view;
      if (!leaf || !view) return false;
      if (view instanceof DashboardView && view.file) {
        if (!checking) void showAsNote(leaf, view.file);
        return true;
      }
      if (view instanceof MarkdownView && isDashboardFile(app, view.file)) {
        if (!checking && view.file) void showAsDashboard(leaf, view.file);
        return true;
      }
      return false;
    },
  });
}

/** Asks which CSV files of `folder` to include and writes a dashboard note. */
export async function createDashboardFor(
  plugin: CsvDashboardPlugin,
  folder: TFolder,
): Promise<void> {
  const { app } = plugin;
  const files = plugin.store.csvInFolder(folder);
  if (files.length === 0) {
    new Notice("There are no CSV files in this folder.");
    return;
  }
  const candidates: DashboardCandidate[] = [];
  for (const file of files) {
    try {
      const db = await plugin.store.load(file);
      const name = db.schema.name?.trim() || file.basename;
      candidates.push({ file, db, name, icon: guessIcon(name, db) });
    } catch (e) {
      console.error(`CSV Dashboard: cannot read ${file.path}`, e);
    }
  }
  if (candidates.length === 0) {
    new Notice("The CSV files in this folder could not be read.");
    return;
  }

  const folderName = folder.isRoot() ? app.vault.getName() : folder.name;
  new CreateDashboardModal(
    app,
    folderName,
    candidates,
    plugin.settings.defaultView,
    async (choice) => {
      const base = folder.isRoot() ? "" : `${folder.path}/`;
      const clean = choice.noteName.replace(/[\\/:*?"<>|#^[\]]/g, " ").trim() || "Dashboard";
      let path = normalizePath(`${base}${clean}.md`);
      let n = 2;
      while (app.vault.getAbstractFileByPath(path))
        path = normalizePath(`${base}${clean} ${n++}.md`);

      const markdown = buildDashboardMarkdown(
        folderName,
        choice.entries.map((e) => ({
          ...e,
          link: app.metadataCache.fileToLinktext(e.file, path, false),
        })),
      );
      const file = await app.vault.create(path, markdown);
      const leaf = app.workspace.getLeaf(false);
      if (plugin.settings.openDashboards) await showAsDashboard(leaf, file);
      else await leaf.openFile(file);
      await app.workspace.revealLeaf(leaf);
    },
  ).open();
}

/** Opens a dashboard note in the dashboard view (used by other modules). */
export async function openDashboard(plugin: CsvDashboardPlugin, file: TFile): Promise<void> {
  await showAsDashboard(plugin.app.workspace.getLeaf(false), file);
}
