/**
 * "Databases": every CSV database of the vault with its name, folder, size
 * and last change. Open it as cards, table or form, or configure its fields.
 */

import { Keymap, Menu, TFile } from "obsidian";
import { guessIcon } from "../dashboard/template";
import { segmentsOf } from "../data/segments";
import { ViewMode } from "../schema/types";
import { VIEW_TYPE_DATABASES } from "../settings/settings";
import { CatalogEntry } from "./catalog";
import { CatalogColumn, CatalogTexts, CatalogView } from "./CatalogView";
import { openCatalog } from "./index";
import { segmentCountText } from "./segmentCatalog";

export interface DatabaseEntry extends CatalogEntry {
  file: TFile;
  icon: string;
  fields: number;
  relations: number;
  /** Saved segments of the database. */
  segments: number;
  /** Set when the file could not be read. */
  error?: string;
}

const MODES: [ViewMode, string, string][] = [
  ["card", "id-card", "Cards"],
  ["table", "table", "Table"],
  ["form", "pencil", "Form"],
];

export class DatabasesView extends CatalogView<DatabaseEntry> {
  getViewType(): string {
    return VIEW_TYPE_DATABASES;
  }

  protected groupsByFolder(): boolean {
    return true;
  }

  protected texts(): CatalogTexts {
    return {
      title: "Databases",
      icon: "database",
      one: "database",
      many: "databases",
      searchPlaceholder: "Search databases…",
      createLabel: "New database",
      emptyTitle: "No databases yet",
      emptyText: "Every CSV file in your vault shows up here. Create one to get started.",
      sizeLabel: "Records",
    };
  }

  async onOpen(): Promise<void> {
    this.register(this.plugin.store.onChange(() => this.refresh()));
    await super.onOpen();
  }

  protected async listEntries(): Promise<DatabaseEntry[]> {
    const favorites = new Set(this.plugin.settings.favoriteDatabases);
    const entries: DatabaseEntry[] = [];
    for (const file of this.plugin.store.allCsvFiles()) {
      const base = {
        file,
        path: file.path,
        mtime: file.stat.mtime,
        favorite: favorites.has(file.path),
      };
      try {
        const db = await this.plugin.store.load(file);
        const name = db.schema.name?.trim() || file.basename;
        entries.push({
          ...base,
          name,
          icon: guessIcon(name, db),
          size: db.size,
          fields: db.schema.fields.length,
          relations: db.schema.fields.filter((f) => f.type === "relation").length,
          segments: segmentsOf(db).length,
        });
      } catch (e) {
        entries.push({
          ...base,
          name: file.basename,
          icon: "alert-triangle",
          size: 0,
          fields: 0,
          relations: 0,
          segments: 0,
          error: e instanceof Error ? e.message : String(e),
        });
      }
    }
    return entries;
  }

  protected iconOf(entry: DatabaseEntry): string {
    return entry.icon;
  }

  protected renderTileDetails(el: HTMLElement, entry: DatabaseEntry): void {
    if (entry.error) {
      el.createDiv({ cls: "csvd-catalog-error", text: `Cannot read this file: ${entry.error}` });
      return;
    }
    const stats = el.createDiv({ cls: "csvd-catalog-stats" });
    stats.createSpan({ text: this.counted(entry.size, "record", "records") });
    stats.createSpan({ text: this.counted(entry.fields, "field", "fields") });
    if (entry.relations > 0)
      stats.createSpan({ text: this.counted(entry.relations, "relation", "relations") });
    if (entry.segments > 0) this.segmentsLink(stats, entry);
  }

  /** "3 segments": opens the segments overview narrowed to this database. */
  private segmentsLink(parent: HTMLElement, entry: DatabaseEntry): void {
    const link = parent.createSpan({
      cls: "csvd-catalog-segments-link",
      text: segmentCountText(entry.segments),
    });
    this.clickable(link, `Show the segments of ${entry.name}`, (evt) => {
      evt.stopPropagation();
      void openCatalog(this.plugin, "segment", entry.path);
    });
    link.addEventListener("keydown", (evt) => evt.stopPropagation());
  }

  protected columns(): CatalogColumn<DatabaseEntry>[] {
    return [
      {
        label: "Records",
        sort: "size",
        cls: "csvd-catalog-col-num",
        render: (td, e) => td.setText(e.error ? "—" : this.number(e.size)),
      },
      {
        label: "Fields",
        cls: "csvd-catalog-col-num csvd-catalog-col-optional",
        render: (td, e) => td.setText(e.error ? "—" : String(e.fields)),
      },
      {
        label: "Segments",
        cls: "csvd-catalog-col-num csvd-catalog-col-optional",
        render: (td, e) => {
          if (e.segments > 0) this.segmentsLink(td, e);
          else td.setText("—");
        },
      },
    ];
  }

  protected renderActions(el: HTMLElement, entry: DatabaseEntry, compact: boolean): void {
    const { file } = entry;
    for (const [mode, icon, label] of MODES)
      this.action(
        el,
        icon,
        compact ? `Open as ${label.toLowerCase()}` : label,
        (evt) => this.openAs(file, mode, evt),
        {
          iconOnly: compact,
        },
      );
    this.action(
      el,
      "sliders-horizontal",
      "Configure fields",
      () => void this.plugin.configureFields(file),
      {
        iconOnly: true,
      },
    );
    this.action(
      el,
      "more-horizontal",
      "More options",
      (evt) => {
        const menu = new Menu();
        this.plugin.addDatabaseMenuItems(menu, file);
        menu.showAtMouseEvent(evt);
      },
      { iconOnly: true },
    );
  }

  private openAs(file: TFile, mode: ViewMode, evt?: MouseEvent | KeyboardEvent): void {
    void this.plugin.openDatabase(file, { mode, newLeaf: Keymap.isModEvent(evt) !== false });
  }

  protected openEntry(entry: DatabaseEntry, newTab: boolean): void {
    void this.plugin.openDatabase(entry.file, {
      mode: this.plugin.settings.defaultView,
      newLeaf: newTab,
    });
  }

  protected async setFavorite(entry: DatabaseEntry, on: boolean): Promise<void> {
    await this.plugin.setFavorite("database", entry.path, on);
  }

  protected create(): void {
    this.plugin.pickFolder("Create the database in…", false, (folder) =>
      this.plugin.newDatabase(folder),
    );
  }
}
