/**
 * "Segments": every saved segment of every database, with its count, its
 * filter in words, its icon and color. Open it as cards, table or group
 * form, add a record to it, or rename, restyle, duplicate, pin, delete it
 * and put it on a dashboard.
 */

import { Keymap, Menu, setIcon, TFile } from "obsidian";
import { countText, SegmentSummary } from "../data/segments";
import { TableView, ViewMode } from "../schema/types";
import { VIEW_TYPE_SEGMENTS } from "../settings/settings";
import { CatalogEntry, folderOf } from "./catalog";
import { CatalogColumn, CatalogGrouping, CatalogTexts, CatalogView } from "./CatalogView";
import {
  addToDashboard,
  copySnippet,
  duplicate,
  editSegmentLooks,
  newSegment,
  openSegment,
  OpenSegmentOptions,
  removeSegment,
  renameSegment,
  togglePinned,
} from "./segmentActions";
import { segmentKey } from "./segmentCatalog";
import { loadSegments } from "./segmentSource";

export interface SegmentEntry extends CatalogEntry {
  key: string;
  /** Name of the database. */
  context: string;
  file: TFile;
  view: TableView;
  summary: SegmentSummary;
  /** Icon of the database, used when the segment has none. */
  dbIcon: string;
  /** "record", or the database's record name. */
  recordName: string;
}

export class SegmentsView extends CatalogView<SegmentEntry> {
  getViewType(): string {
    return VIEW_TYPE_SEGMENTS;
  }

  protected texts(): CatalogTexts {
    return {
      title: "Segments",
      icon: "layers",
      one: "segment",
      many: "segments",
      searchPlaceholder: "Search segments…",
      createLabel: "New segment",
      emptyTitle: "No segments yet",
      emptyText:
        "A segment is a saved part of a database: a filter, columns and a sort, like “Open deals”. Filter a table and choose “Save as new segment…”.",
      sizeLabel: "Records",
      nameLabel: "Segment",
    };
  }

  protected groupings(): CatalogGrouping[] {
    return [
      { id: "database", label: "Group by database", icon: "database" },
      { id: "folder", label: "Group by folder", icon: "folder-tree" },
    ];
  }

  protected defaultGrouping(): string | null {
    return "database";
  }

  protected groupOf(entry: SegmentEntry): { key: string; label: string } {
    return { key: entry.path, label: entry.context };
  }

  protected showsFolderColumn(): boolean {
    return false;
  }

  /** Shows only the segments of one database (the "3 segments" link of a database tile). */
  showDatabase(path: string | undefined): void {
    this.setOnlyPath(path);
  }

  async onOpen(): Promise<void> {
    this.register(this.plugin.store.onChange(() => this.refresh()));
    await super.onOpen();
  }

  protected async listEntries(): Promise<SegmentEntry[]> {
    const favorites = new Set(this.plugin.settings.favoriteSegments);
    return (await loadSegments(this.plugin)).map(({ file, db, view, summary, dbIcon }) => {
      const key = segmentKey(file.path, view.id);
      return {
        key,
        path: file.path,
        name: view.name,
        context: summary.database,
        mtime: file.stat.mtime,
        size: summary.count,
        favorite: favorites.has(key),
        pinned: summary.pinned,
        file,
        view,
        summary,
        dbIcon,
        recordName: db.schema.recordName?.trim().toLowerCase() || "record",
      };
    });
  }

  protected iconOf(entry: SegmentEntry): string {
    return entry.view.icon || entry.dbIcon;
  }

  private count(entry: SegmentEntry): string {
    return countText(entry.summary.count, entry.summary.total, this.plugin.formatContext().locale);
  }

  protected renderTileDetails(el: HTMLElement, entry: SegmentEntry): void {
    el.createDiv({ cls: "csvd-segment-count", text: this.count(entry) });
    const filter = el.createDiv({
      cls: "csvd-segment-filter csvd-muted",
      text: entry.summary.filterText || "No filter: every record",
    });
    filter.setAttr("title", entry.summary.filterText);
    if (entry.summary.description)
      el.createDiv({ cls: "csvd-segment-description", text: entry.summary.description });
  }

  protected decorateTile(card: HTMLElement, entry: SegmentEntry): void {
    card.addClass("csvd-segment-card");
    if (entry.summary.color) card.setAttr("data-color", entry.summary.color);
    if (entry.summary.pinned) {
      card.addClass("is-pinned");
      const name = card.querySelector(".csvd-catalog-card-name");
      if (name?.instanceOf(HTMLElement)) {
        const pin = name.createSpan({ cls: "csvd-segment-pin", attr: { "aria-label": "Pinned" } });
        setIcon(pin, "pin");
      }
    }
  }

  protected columns(): CatalogColumn<SegmentEntry>[] {
    return [
      {
        label: "Database",
        sort: "folder",
        cls: "csvd-catalog-col-database",
        render: (td, e) => {
          td.setText(e.context);
          td.setAttr("title", e.path);
          const folder = folderOf(e.path);
          if (folder) td.createDiv({ cls: "csvd-muted csvd-segment-folder", text: folder });
        },
      },
      {
        label: "Count",
        sort: "size",
        cls: "csvd-catalog-col-num csvd-segment-count-col",
        render: (td, e) => td.setText(this.count(e)),
      },
      {
        label: "Filter",
        cls: "csvd-catalog-col-filter csvd-catalog-col-optional",
        render: (td, e) => {
          td.addClass("csvd-muted");
          td.setText(e.summary.filterText || "—");
        },
      },
    ];
  }

  private go(
    entry: SegmentEntry,
    mode: ViewMode,
    evt?: MouseEvent | KeyboardEvent,
    opts: OpenSegmentOptions = {},
  ): void {
    void openSegment(this.plugin, entry.file, entry.view.id, mode, {
      ...opts,
      newLeaf: Keymap.isModEvent(evt) !== false,
    });
  }

  protected renderActions(el: HTMLElement, entry: SegmentEntry, compact: boolean): void {
    const name = entry.view.name;
    const text = (t: string) => (compact ? {} : { text: t });
    this.action(el, "id-card", `Open “${name}” as cards`, (evt) => this.go(entry, "card", evt), {
      iconOnly: compact,
      ...text("Cards"),
    });
    this.action(el, "table", `Open “${name}” as table`, (evt) => this.go(entry, "table", evt), {
      iconOnly: compact,
      ...text("Table"),
    });
    this.action(
      el,
      "pencil",
      `Open “${name}” in the group form`,
      (evt) => this.go(entry, "form", evt, { group: true }),
      { iconOnly: compact, ...text("Form") },
    );
    this.action(
      el,
      "plus",
      `New ${entry.recordName} in “${name}”`,
      (evt) => this.go(entry, "form", evt, { group: true, newRecord: true }),
      { iconOnly: true },
    );
    this.action(el, "more-horizontal", "More options", (evt) => this.menu(entry, evt), {
      iconOnly: true,
    });
  }

  private menu(entry: SegmentEntry, evt: MouseEvent): void {
    const { plugin } = this;
    const { file, view } = entry;
    const menu = new Menu();
    menu.addItem((i) =>
      i
        .setTitle("Rename…")
        .setIcon("pencil-line")
        .onClick(() => void renameSegment(plugin, file, view.id)),
    );
    menu.addItem((i) =>
      i
        .setTitle("Icon and color…")
        .setIcon("palette")
        .onClick(() => void editSegmentLooks(plugin, file, view.id, entry.dbIcon)),
    );
    menu.addItem((i) =>
      i
        .setTitle("Edit filter")
        .setIcon("filter")
        .onClick(() => void openSegment(plugin, file, view.id, "table")),
    );
    menu.addItem((i) =>
      i
        .setTitle("Duplicate")
        .setIcon("copy")
        .onClick(() => void duplicate(plugin, file, view.id)),
    );
    menu.addItem((i) =>
      i
        .setTitle(view.pinned ? "Unpin" : "Pin")
        .setIcon(view.pinned ? "pin-off" : "pin")
        .onClick(() => void togglePinned(plugin, file, view.id)),
    );
    menu.addSeparator();
    menu.addItem((i) =>
      i
        .setTitle("Add to dashboard…")
        .setIcon("layout-dashboard")
        .onClick(() => addToDashboard(plugin, file, view)),
    );
    menu.addItem((i) =>
      i
        .setTitle("Copy snippet")
        .setIcon("clipboard-copy")
        .onClick(() => void copySnippet(plugin, file, view)),
    );
    menu.addSeparator();
    menu.addItem((i) =>
      i
        .setTitle("Delete…")
        .setIcon("trash-2")
        .setWarning(true)
        .onClick(() => void removeSegment(plugin, file, view.id)),
    );
    menu.showAtMouseEvent(evt);
  }

  protected openEntry(entry: SegmentEntry, newTab: boolean): void {
    void openSegment(this.plugin, entry.file, entry.view.id, "table", { newLeaf: newTab });
  }

  protected async setFavorite(entry: SegmentEntry, on: boolean): Promise<void> {
    await this.plugin.setFavorite("segment", entry.key, on);
  }

  protected create(): void {
    newSegment(this.plugin);
  }
}
