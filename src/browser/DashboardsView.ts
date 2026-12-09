/**
 * "Dashboards": every note with `csv-dashboard: true` in the vault, with its
 * folder, what it shows and the databases it reads. Open it as a dashboard
 * or edit the note.
 */

import { Keymap, Menu, TAbstractFile, TFile } from "obsidian";
import { showAsDashboard, showAsNote } from "../dashboard/switch";
import { isDashboardFile } from "../dashboard/switch";
import { VIEW_TYPE_DASHBOARDS } from "../settings/settings";
import { CatalogEntry, summarizeDashboard } from "./catalog";
import { CatalogColumn, CatalogTexts, CatalogView } from "./CatalogView";

interface SourceLink {
  name: string;
  file: TFile | null;
}

export interface DashboardEntry extends CatalogEntry {
  file: TFile;
  tiles: number;
  widgets: number;
  sources: SourceLink[];
}

export class DashboardsView extends CatalogView<DashboardEntry> {
  getViewType(): string {
    return VIEW_TYPE_DASHBOARDS;
  }

  protected texts(): CatalogTexts {
    return {
      title: "Dashboards",
      icon: "layout-dashboard",
      one: "dashboard",
      many: "dashboards",
      searchPlaceholder: "Search dashboards…",
      createLabel: "New dashboard",
      emptyTitle: "No dashboards yet",
      emptyText:
        "A dashboard is a note with “csv-dashboard: true” in its properties. Create one for a folder with databases.",
      sizeLabel: "Widgets",
    };
  }

  async onOpen(): Promise<void> {
    const { vault, metadataCache } = this.app;
    const md = (f: TAbstractFile) => f instanceof TFile && f.extension.toLowerCase() === "md";
    this.registerEvent(metadataCache.on("changed", (f) => md(f) && this.refresh()));
    this.registerEvent(vault.on("delete", (f) => md(f) && this.refresh()));
    this.registerEvent(vault.on("rename", (f) => md(f) && this.refresh()));
    // Database names shown as chips.
    this.register(this.plugin.store.onChange(() => this.refresh()));
    await super.onOpen();
  }

  protected async listEntries(): Promise<DashboardEntry[]> {
    const favorites = new Set(this.plugin.settings.favoriteDashboards);
    const files = this.app.vault.getMarkdownFiles().filter((f) => isDashboardFile(this.app, f));
    const entries: DashboardEntry[] = [];
    for (const file of files) {
      let summary = { tiles: 0, widgets: 0, sources: [] as string[] };
      try {
        summary = summarizeDashboard(await this.app.vault.cachedRead(file));
      } catch (e) {
        console.error(`CSV Dashboard: cannot read ${file.path}`, e);
      }
      const sources: SourceLink[] = [];
      for (const target of summary.sources) {
        const linked = this.plugin.store.resolve(file, target);
        let name =
          linked?.basename ??
          target
            .replace(/\.csv$/i, "")
            .split("/")
            .pop() ??
          target;
        if (linked) {
          try {
            name = (await this.plugin.store.load(linked)).schema.name?.trim() || name;
          } catch {
            // keep the file name
          }
        }
        sources.push({ name, file: linked });
      }
      entries.push({
        file,
        path: file.path,
        name: file.basename,
        mtime: file.stat.mtime,
        favorite: favorites.has(file.path),
        size: summary.tiles + summary.widgets,
        tiles: summary.tiles,
        widgets: summary.widgets,
        sources,
      });
    }
    return entries;
  }

  protected iconOf(): string {
    return "layout-dashboard";
  }

  protected renderTileDetails(el: HTMLElement, entry: DashboardEntry): void {
    const stats = el.createDiv({ cls: "csvd-catalog-stats" });
    stats.createSpan({ text: this.counted(entry.tiles, "database tile", "database tiles") });
    stats.createSpan({ text: this.counted(entry.widgets, "widget", "widgets") });
    this.sourceChips(el, entry);
  }

  private sourceChips(el: HTMLElement, entry: DashboardEntry): void {
    if (entry.sources.length === 0) return;
    const chips = el.createDiv({ cls: "csvd-chips csvd-catalog-sources" });
    for (const s of entry.sources) {
      const chip = chips.createSpan({ cls: "csvd-chip", text: s.name });
      if (!s.file) {
        chip.addClass("csvd-catalog-source-missing");
        chip.setAttr("aria-label", `File not found: ${s.name}`);
        continue;
      }
      const file = s.file;
      this.clickable(chip, `Open ${s.name}`, (evt) => {
        evt.stopPropagation();
        void this.plugin.openDatabase(file, {
          mode: this.plugin.settings.defaultView,
          newLeaf: Keymap.isModEvent(evt) !== false,
        });
      });
    }
  }

  protected columns(): CatalogColumn<DashboardEntry>[] {
    return [
      {
        label: "Databases",
        cls: "csvd-catalog-col-sources",
        render: (td, e) => this.sourceChips(td, e),
      },
      {
        label: "Widgets",
        sort: "size",
        cls: "csvd-catalog-col-num csvd-catalog-col-optional",
        render: (td, e) => td.setText(String(e.widgets)),
      },
    ];
  }

  protected renderActions(el: HTMLElement, entry: DashboardEntry, compact: boolean): void {
    const { file } = entry;
    this.action(el, "layout-dashboard", "Open", (evt) => void this.openDashboard(file, evt), {
      primary: true,
      iconOnly: compact,
    });
    this.action(el, "pencil", "Edit", (evt) => void this.edit(file, evt), { iconOnly: compact });
    this.action(
      el,
      "more-horizontal",
      "More options",
      (evt) => {
        const menu = new Menu();
        menu.addItem((i) =>
          i
            .setTitle("Open in new tab")
            .setIcon("file-plus")
            .onClick(() => void showAsDashboard(this.app.workspace.getLeaf("tab"), file)),
        );
        menu.addItem((i) =>
          i
            .setTitle("Open as note")
            .setIcon("file-text")
            .onClick(() => void showAsNote(this.app.workspace.getLeaf(false), file)),
        );
        menu.addSeparator();
        this.app.workspace.trigger("file-menu", menu, file, "csv-dashboard-dashboards");
        menu.showAtMouseEvent(evt);
      },
      { iconOnly: true },
    );
  }

  private async openDashboard(file: TFile, evt?: MouseEvent | KeyboardEvent): Promise<void> {
    const leaf = this.app.workspace.getLeaf(Keymap.isModEvent(evt) !== false ? "tab" : false);
    await showAsDashboard(leaf, file);
  }

  private async edit(file: TFile, evt?: MouseEvent | KeyboardEvent): Promise<void> {
    const leaf = this.app.workspace.getLeaf(Keymap.isModEvent(evt) !== false ? "tab" : false);
    await showAsNote(leaf, file, true);
  }

  protected openEntry(entry: DashboardEntry, newTab: boolean): void {
    void showAsDashboard(this.app.workspace.getLeaf(newTab ? "tab" : false), entry.file);
  }

  protected async setFavorite(entry: DashboardEntry, on: boolean): Promise<void> {
    await this.plugin.setFavorite("dashboard", entry.path, on);
  }

  protected create(): void {
    this.plugin.pickFolder("Create a dashboard for…", true, (folder) =>
      this.plugin.createDashboard(folder),
    );
  }
}
