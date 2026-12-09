/**
 * Shared frame of the "Databases" and "Dashboards" overviews: a header with
 * title, count, search (with suggestions), folder and favorites filters,
 * sort, the tiles / table switch and a create button; below it favorites
 * first, then the rest — as tiles (grouped by folder when sorted by folder)
 * or as a table with sortable columns. Subclasses list the files and fill
 * the details of each entry.
 */

import {
  AbstractInputSuggest,
  App,
  debounce,
  ItemView,
  Keymap,
  setIcon,
  setTooltip,
  ViewStateResult,
  WorkspaceLeaf,
} from "obsidian";
import type CsvDashboardPlugin from "../plugin";
import {
  CATALOG_SORTS,
  CatalogEntry,
  CatalogLayout,
  CatalogSort,
  CatalogSuggestion,
  defaultDirection,
  entryKey,
  filterEntries,
  folderOf,
  foldersOf,
  groupEntries,
  GroupBy,
  searchSuggestions,
  SortDirection,
} from "./catalog";

interface CatalogState {
  layout?: CatalogLayout;
  groupByFolder?: boolean;
  /** A grouping id, or "none" (overviews with several groupings). */
  groupBy?: string;
  /** Only the entries of this file (see `CatalogFilter.path`); "" = all. */
  only?: string;
  sort?: CatalogSort;
  direction?: SortDirection;
}

export interface CatalogTexts {
  title: string;
  icon: string;
  /** Singular and plural noun for counts ("1 database", "3 databases"). */
  one: string;
  many: string;
  searchPlaceholder: string;
  createLabel: string;
  emptyTitle: string;
  emptyText: string;
  /** Label of the size column and sort ("Records", "Widgets"). */
  sizeLabel: string;
  /** Header of the name column ("Name" when unset). */
  nameLabel?: string;
}

/** A way to group the entries, besides none. */
export interface CatalogGrouping {
  id: string;
  /** Label of the toggle or the option ("Group by folder"). */
  label: string;
  /** Icon of the toggle and of the group headings. */
  icon: string;
}

const FOLDER_GROUPING: CatalogGrouping = {
  id: "folder",
  label: "Group by folder",
  icon: "folder-tree",
};
const NO_GROUPING = "none";

/** A column of the table between name/folder and the changed date. */
export interface CatalogColumn<T> {
  label: string;
  cls?: string;
  /** Sorting when the header is clicked. */
  sort?: CatalogSort;
  render(td: HTMLElement, entry: T): void;
}

const ALL_FOLDERS = "\u0000all";

export abstract class CatalogView<T extends CatalogEntry> extends ItemView {
  private query = "";
  private folder: string | undefined = undefined;
  private favoritesOnly = false;
  private layout: CatalogLayout = "tiles";
  private sort: CatalogSort = this.groupsByFolder() ? "folder" : "name";
  private grouping: string | null = this.defaultGrouping();
  private onlyPath: string | undefined = undefined;
  private direction: SortDirection = "asc";
  private loadId = 0;
  private entries: T[] = [];

  private listEl: HTMLElement | null = null;
  private countEl: HTMLElement | null = null;
  private searchEl: HTMLInputElement | null = null;
  private folderEl: HTMLSelectElement | null = null;
  private sortEl: HTMLSelectElement | null = null;
  private directionEl: HTMLElement | null = null;
  private favoritesEl: HTMLElement | null = null;
  private groupEl: HTMLElement | null = null;
  private groupSelectEl: HTMLSelectElement | null = null;
  private onlyEl: HTMLElement | null = null;
  private layoutEls = new Map<CatalogLayout, HTMLElement>();

  /** Lists the files again after vault changes, batched. */
  protected readonly refresh = debounce(() => void this.reload(), 300, true);

  constructor(
    leaf: WorkspaceLeaf,
    protected plugin: CsvDashboardPlugin,
  ) {
    super(leaf);
  }

  // --- What subclasses provide ----------------------------------------------

  protected abstract texts(): CatalogTexts;
  /** All entries, with names and details loaded. */
  protected abstract listEntries(): Promise<T[]>;
  /** Icon name of an entry. */
  protected abstract iconOf(entry: T): string;
  /** Extra lines of a tile (counts, chips). */
  protected abstract renderTileDetails(el: HTMLElement, entry: T): void;
  /** Extra columns of the table. */
  protected abstract columns(): CatalogColumn<T>[];
  /** Action buttons of an entry; `compact` for table rows. */
  protected abstract renderActions(el: HTMLElement, entry: T, compact: boolean): void;
  /** Opens an entry the default way (click on a tile or row). */
  protected abstract openEntry(entry: T, newTab: boolean): void;
  /** Stores the favorite flag of an entry. */
  protected abstract setFavorite(entry: T, on: boolean): Promise<void>;
  /** The create button in the header and the empty state. */
  protected abstract create(): void;
  /**
   * Whether entries start out grouped by folder (databases, where a folder
   * holds databases that belong together); the user can switch it.
   */
  protected groupsByFolder(): boolean {
    return false;
  }

  /** The ways entries can be grouped; one shows as a toggle, several as a menu. */
  protected groupings(): CatalogGrouping[] {
    return [FOLDER_GROUPING];
  }

  /** The grouping a new overview starts with (null = none). */
  protected defaultGrouping(): string | null {
    return this.groupsByFolder() ? "folder" : null;
  }

  /** Key and heading of an entry's group for a custom grouping (not "folder"). */
  protected groupOf(entry: T, grouping: string): { key: string; label: string } {
    void grouping;
    const folder = folderOf(entry.path);
    return { key: folder, label: folder || this.app.vault.getName() };
  }

  /** Name of the file the overview is narrowed to (see `setOnlyPath`). */
  protected onlyLabel(path: string): string {
    const entry = this.entries.find((e) => e.path === path);
    return (
      entry?.context ??
      path
        .split("/")
        .pop()
        ?.replace(/\.csv$/i, "") ??
      path
    );
  }

  /** Adds to a tile after it is drawn (accent color, markers). */
  protected decorateTile(card: HTMLElement, entry: T): void {
    void card;
    void entry;
  }

  /** Whether the table has a folder column (else an extra column says where). */
  protected showsFolderColumn(): boolean {
    return true;
  }

  /** Narrows the overview to the entries of one file (undefined = all). */
  protected setOnlyPath(path: string | undefined): void {
    this.onlyPath = path || undefined;
    this.renderList();
    this.saveState();
  }
  getIcon(): string {
    return this.texts().icon;
  }

  getDisplayText(): string {
    return this.texts().title;
  }

  // --- State (layout and sort survive restarts) ------------------------------

  getState(): Record<string, unknown> {
    return {
      ...super.getState(),
      layout: this.layout,
      groupByFolder: this.grouping === "folder",
      groupBy: this.grouping ?? NO_GROUPING,
      only: this.onlyPath ?? "",
      sort: this.sort,
      direction: this.direction,
    };
  }

  async setState(state: unknown, result: ViewStateResult): Promise<void> {
    const s = (state ?? {}) as CatalogState;
    if (s.layout === "tiles" || s.layout === "table") this.layout = s.layout;
    const ids = this.groupings().map((g) => g.id);
    if (typeof s.groupBy === "string" && (s.groupBy === NO_GROUPING || ids.includes(s.groupBy)))
      this.grouping = s.groupBy === NO_GROUPING ? null : s.groupBy;
    else if (typeof s.groupByFolder === "boolean")
      this.grouping = s.groupByFolder && ids.includes("folder") ? "folder" : null;
    if (typeof s.only === "string") this.onlyPath = s.only || undefined;
    if (s.sort && CATALOG_SORTS.includes(s.sort)) this.sort = s.sort;
    if (s.direction === "asc" || s.direction === "desc") this.direction = s.direction;
    this.syncControls();
    this.renderList();
    await super.setState(state, result);
  }

  private saveState(): void {
    this.app.workspace.requestSaveLayout();
  }

  // --- Frame ------------------------------------------------------------------

  async onOpen(): Promise<void> {
    const t = this.texts();
    this.contentEl.empty();
    this.contentEl.addClass("csvd-catalog-view");
    const root = this.contentEl.createDiv({ cls: "csvd-catalog" });

    const head = root.createDiv({ cls: "csvd-catalog-head" });
    const title = head.createDiv({ cls: "csvd-catalog-title" });
    setIcon(title.createSpan({ cls: "csvd-catalog-title-icon" }), t.icon);
    title.createEl("h2", { text: t.title });
    this.countEl = title.createSpan({ cls: "csvd-count" });
    const add = title.createEl("button", { cls: "mod-cta csvd-catalog-create" });
    setIcon(add.createSpan({ cls: "csvd-catalog-create-icon" }), "plus");
    add.createSpan({ cls: "csvd-catalog-create-label", text: t.createLabel });
    add.setAttr("aria-label", t.createLabel);
    this.registerDomEvent(add, "click", () => this.create());

    const tools = head.createDiv({ cls: "csvd-catalog-tools" });

    // Search with suggestions.
    const search = tools.createDiv({ cls: "csvd-catalog-search search-input-container" });
    this.searchEl = search.createEl("input", {
      type: "search",
      attr: { placeholder: t.searchPlaceholder, "aria-label": t.searchPlaceholder },
    });
    this.searchEl.value = this.query;
    this.registerDomEvent(this.searchEl, "input", () => {
      this.query = this.searchEl?.value ?? "";
      this.renderList();
    });
    this.registerDomEvent(this.searchEl, "keydown", (evt) => {
      if (evt.key === "Escape" && this.searchEl?.value) {
        evt.stopPropagation();
        this.setQuery("");
      }
    });
    new CatalogSuggest(
      this.app,
      this.searchEl,
      () => this.entries,
      (item, evt) => {
        if (item.kind === "folder") {
          this.folder = item.value;
          this.setQuery("");
          this.syncControls();
          return;
        }
        const entry = this.entries.find((e) => entryKey(e) === (item.key ?? item.path));
        if (!entry) return;
        this.setQuery("");
        this.openEntry(entry, Keymap.isModEvent(evt) !== false);
      },
    );

    const filters = tools.createDiv({ cls: "csvd-catalog-filters" });

    // Folder filter.
    this.folderEl = filters.createEl("select", {
      cls: "dropdown csvd-catalog-folder",
      attr: { "aria-label": "Folder" },
    });
    this.registerDomEvent(this.folderEl, "change", () => {
      const v = this.folderEl?.value ?? ALL_FOLDERS;
      this.folder = v === ALL_FOLDERS ? undefined : v;
      this.renderList();
    });

    // Favorites only.
    this.favoritesEl = this.toolButton(filters, "star", "Show favorites only", () => {
      this.favoritesOnly = !this.favoritesOnly;
      this.syncControls();
      this.renderList();
    });

    // Grouping: a toggle for one way, a menu for several.
    const groupings = this.groupings();
    if (groupings.length === 1) {
      const only = groupings[0];
      this.groupEl = this.toolButton(filters, only.icon, only.label, () => {
        this.grouping = this.grouping ? null : only.id;
        this.syncControls();
        this.renderList();
        this.saveState();
      });
    } else {
      this.groupSelectEl = filters.createEl("select", {
        cls: "dropdown csvd-catalog-group-by",
        attr: { "aria-label": "Group by" },
      });
      this.groupSelectEl.createEl("option", { value: NO_GROUPING, text: "No groups" });
      for (const g of groupings)
        this.groupSelectEl.createEl("option", { value: g.id, text: g.label });
      this.registerDomEvent(this.groupSelectEl, "change", () => {
        const v = this.groupSelectEl?.value ?? NO_GROUPING;
        this.grouping = v === NO_GROUPING ? null : v;
        this.renderList();
        this.saveState();
      });
    }

    // Sort and direction.
    this.sortEl = filters.createEl("select", {
      cls: "dropdown csvd-catalog-sort",
      attr: { "aria-label": "Sort by" },
    });
    for (const [value, text] of [
      ["folder", "Folder"],
      ["name", "Name"],
      ["modified", "Last changed"],
      ["size", t.sizeLabel],
    ] as const)
      this.sortEl.createEl("option", { value, text });
    this.registerDomEvent(this.sortEl, "change", () => {
      this.setSort((this.sortEl?.value as CatalogSort) || "folder");
    });
    this.directionEl = this.toolButton(filters, "arrow-up-narrow-wide", "Sort direction", () => {
      this.direction = this.direction === "asc" ? "desc" : "asc";
      this.syncControls();
      this.renderList();
      this.saveState();
    });

    // Tiles / table.
    const switcher = filters.createDiv({ cls: "csvd-catalog-layout" });
    for (const [layout, icon, label] of [
      ["tiles", "layout-grid", "Show as tiles"],
      ["table", "table", "Show as table"],
    ] as const) {
      const b = this.toolButton(switcher, icon, label, () => {
        this.layout = layout;
        this.syncControls();
        this.renderList();
        this.saveState();
      });
      this.layoutEls.set(layout, b);
    }

    this.onlyEl = root.createDiv({ cls: "csvd-catalog-scope csvd-hidden" });
    this.listEl = root.createDiv({ cls: "csvd-catalog-list" });
    this.syncControls();
    await this.reload();
  }

  async onClose(): Promise<void> {
    this.loadId++;
    this.listEl = null;
    this.contentEl.empty();
    await super.onClose();
  }

  private toolButton(
    parent: HTMLElement,
    icon: string,
    label: string,
    run: () => void,
  ): HTMLElement {
    const b = parent.createEl("button", {
      cls: "clickable-icon csvd-catalog-tool",
      attr: { "aria-label": label },
    });
    setIcon(b, icon);
    this.registerDomEvent(b, "click", run);
    return b;
  }

  private setQuery(text: string): void {
    this.query = text;
    if (this.searchEl) this.searchEl.value = text;
    this.renderList();
  }

  private setSort(sort: CatalogSort, direction = defaultDirection(sort)): void {
    this.sort = sort;
    this.direction = direction;
    this.syncControls();
    this.renderList();
    this.saveState();
  }

  /** Brings the header controls in line with the current settings. */
  private syncControls(): void {
    if (this.sortEl) this.sortEl.value = this.sort;
    if (this.directionEl) {
      setIcon(
        this.directionEl,
        this.direction === "asc" ? "arrow-up-narrow-wide" : "arrow-down-wide-narrow",
      );
      const label = this.direction === "asc" ? "Ascending" : "Descending";
      this.directionEl.setAttr("aria-label", label);
      setTooltip(this.directionEl, label);
    }
    this.favoritesEl?.toggleClass("is-active", this.favoritesOnly);
    this.favoritesEl?.setAttr("aria-pressed", String(this.favoritesOnly));
    this.groupEl?.toggleClass("is-active", this.grouping !== null);
    this.groupEl?.setAttr("aria-pressed", String(this.grouping !== null));
    if (this.groupSelectEl) this.groupSelectEl.value = this.grouping ?? NO_GROUPING;
    for (const [layout, el] of this.layoutEls) {
      el.toggleClass("is-active", layout === this.layout);
      el.setAttr("aria-pressed", String(layout === this.layout));
    }
    this.fillFolders();
  }

  private fillFolders(): void {
    const sel = this.folderEl;
    if (!sel) return;
    const folders = foldersOf(this.entries);
    if (this.folder !== undefined && !folders.includes(this.folder)) this.folder = undefined;
    sel.empty();
    sel.createEl("option", { value: ALL_FOLDERS, text: "All folders" });
    for (const f of folders)
      sel.createEl("option", { value: f, text: f || `${this.app.vault.getName()} (root)` });
    sel.value = this.folder ?? ALL_FOLDERS;
    sel.toggleClass("csvd-hidden", folders.length < 2);
  }

  // --- Listing ----------------------------------------------------------------

  /** Lists the files again and redraws. */
  async reload(): Promise<void> {
    const id = ++this.loadId;
    const entries = await this.listEntries();
    if (id !== this.loadId) return;
    this.entries = entries;
    this.fillFolders();
    this.renderList();
  }

  protected renderList(): void {
    const list = this.listEl;
    if (!list) return;
    const t = this.texts();
    const scroll = this.contentEl.scrollTop;
    list.empty();
    list.toggleClass("is-table", this.layout === "table");

    this.renderOnly();
    const shown = filterEntries(this.entries, {
      text: this.query,
      folder: this.folder,
      favoritesOnly: this.favoritesOnly,
      path: this.onlyPath,
    });
    const total = this.entries.length;
    this.countEl?.setText(shown.length === total ? `${total}` : `${shown.length} / ${total}`);

    if (total === 0) {
      const empty = list.createDiv({ cls: "csvd-catalog-empty" });
      setIcon(empty.createDiv({ cls: "csvd-catalog-empty-icon" }), t.icon);
      empty.createDiv({ cls: "csvd-catalog-empty-title", text: t.emptyTitle });
      empty.createDiv({ cls: "csvd-muted", text: t.emptyText });
      const b = empty.createEl("button", { cls: "mod-cta", text: t.createLabel });
      b.addEventListener("click", () => this.create());
      return;
    }
    if (shown.length === 0) {
      const empty = list.createDiv({ cls: "csvd-catalog-empty" });
      empty.createDiv({ cls: "csvd-muted", text: `No ${t.many} match the search or filters.` });
      const b = empty.createEl("button", { text: "Clear search and filters" });
      b.addEventListener("click", () => {
        this.folder = undefined;
        this.favoritesOnly = false;
        this.onlyPath = undefined;
        this.syncControls();
        this.setQuery("");
      });
      return;
    }

    const grouping = this.grouping;
    const by: boolean | GroupBy<T> =
      grouping === null ? false : grouping === "folder" ? true : (e) => this.groupOf(e, grouping);
    const groups = groupEntries(shown, this.sort, this.direction, by);
    if (this.layout === "table") this.renderTable(list, groups);
    else
      for (const g of groups) {
        const section = list.createDiv({ cls: "csvd-catalog-group" });
        // Without folders, headings only tell favorites from the rest.
        if (groups.length > 1) this.groupHead(section, g.key, g.folder, g.entries.length, g.label);
        const grid = section.createDiv({ cls: "csvd-catalog-grid" });
        for (const entry of g.entries) this.renderTile(grid, entry);
      }
    this.contentEl.scrollTop = scroll;
  }

  /** The chip "Only <database> ✕" above the list while the overview is narrowed. */
  private renderOnly(): void {
    const el = this.onlyEl;
    if (!el) return;
    el.empty();
    el.toggleClass("csvd-hidden", this.onlyPath === undefined);
    const only = this.onlyPath;
    if (only === undefined) return;
    el.createSpan({ cls: "csvd-muted", text: "Only" });
    const label = this.onlyLabel(only);
    const chip = el.createEl("button", {
      cls: "csvd-catalog-scope-chip",
      attr: { "aria-label": `Show all, not only ${label}` },
    });
    chip.createSpan({ text: label });
    setIcon(chip.createSpan({ cls: "csvd-catalog-scope-remove" }), "x");
    chip.addEventListener("click", () => this.setOnlyPath(undefined));
  }

  private groupTitle(key: string, folder: string | undefined, label?: string): [string, string] {
    if (key === "favorites") return ["star", "Favorites"];
    if (key === "all") return [this.texts().icon, this.texts().title];
    if (key.startsWith("group:")) {
      const g = this.groupings().find((x) => x.id === this.grouping);
      return [g?.icon ?? "folder", label ?? key.slice(6)];
    }
    return ["folder", folder || this.app.vault.getName()];
  }

  private groupHead(
    parent: HTMLElement,
    key: string,
    folder: string | undefined,
    n: number,
    label?: string,
  ): void {
    const [icon, text] = this.groupTitle(key, folder, label);
    const h = parent.createDiv({
      cls: `csvd-catalog-group-head csvd-catalog-group-${key.split(":")[0]}`,
    });
    setIcon(h.createSpan({ cls: "csvd-catalog-group-icon" }), icon);
    h.createSpan({ cls: "csvd-catalog-group-title", text });
    h.createSpan({ cls: "csvd-count", text: String(n) });
  }

  // --- Tiles ------------------------------------------------------------------

  private renderTile(grid: HTMLElement, entry: T): void {
    const card = grid.createDiv({ cls: "csvd-catalog-card" });
    if (entry.favorite) card.addClass("is-favorite");
    this.clickable(card, `Open ${entry.name}`, (evt) =>
      this.openEntry(entry, Keymap.isModEvent(evt) !== false),
    );

    const top = card.createDiv({ cls: "csvd-catalog-card-top" });
    setIcon(top.createDiv({ cls: "csvd-catalog-card-icon" }), this.iconOf(entry));
    const text = top.createDiv({ cls: "csvd-catalog-card-text" });
    text.createDiv({ cls: "csvd-catalog-card-name", text: entry.name });
    const where = text.createDiv({ cls: "csvd-catalog-card-path" });
    if (entry.context) {
      setIcon(where.createSpan({ cls: "csvd-catalog-card-path-icon" }), "database");
      where.createSpan({ cls: "csvd-catalog-card-context", text: entry.context });
      where.createSpan({ cls: "csvd-catalog-card-sep", text: "·" });
    } else setIcon(where.createSpan({ cls: "csvd-catalog-card-path-icon" }), "folder");
    where.createSpan({ text: folderOf(entry.path) || this.app.vault.getName() });
    setTooltip(where, entry.path);
    this.starButton(top, entry);

    const details = card.createDiv({ cls: "csvd-catalog-card-details" });
    this.renderTileDetails(details, entry);

    const foot = card.createDiv({ cls: "csvd-catalog-card-foot" });
    foot.createSpan({ cls: "csvd-catalog-card-changed", text: this.changed(entry.mtime) });
    this.renderActions(foot.createDiv({ cls: "csvd-catalog-actions" }), entry, false);
    this.decorateTile(card, entry);
  }

  // --- Table ------------------------------------------------------------------

  private renderTable(list: HTMLElement, groups: ReturnType<typeof groupEntries<T>>): void {
    const extra = this.columns();
    const wrap = list.createDiv({ cls: "csvd-catalog-table-wrap" });
    const table = wrap.createEl("table", { cls: "csvd-catalog-table" });
    const headRow = table.createEl("thead").createEl("tr");
    headRow.createEl("th", { cls: "csvd-catalog-col-star", attr: { "aria-label": "Favorite" } });
    const header = (label: string, sort: CatalogSort | undefined, cls: string) => {
      const th = headRow.createEl("th", { cls });
      if (!sort) {
        th.setText(label);
        return;
      }
      const b = th.createEl("button", { cls: "csvd-catalog-th-sort" });
      b.createSpan({ text: label });
      if (this.sort === sort) {
        th.addClass("is-sorted");
        th.setAttr("aria-sort", this.direction === "asc" ? "ascending" : "descending");
        setIcon(
          b.createSpan({ cls: "csvd-catalog-th-arrow" }),
          this.direction === "asc" ? "chevron-up" : "chevron-down",
        );
      }
      b.addEventListener("click", () => {
        if (this.sort === sort) this.setSort(sort, this.direction === "asc" ? "desc" : "asc");
        else this.setSort(sort);
      });
    };
    const folderColumn = this.showsFolderColumn();
    header(this.texts().nameLabel ?? "Name", "name", "csvd-catalog-col-name");
    if (folderColumn) header("Folder", "folder", "csvd-catalog-col-folder");
    for (const c of extra) header(c.label, c.sort, `csvd-catalog-col-extra ${c.cls ?? ""}`);
    header("Changed", "modified", "csvd-catalog-col-changed");
    headRow.createEl("th", { cls: "csvd-catalog-col-actions", attr: { "aria-label": "Actions" } });

    const span = (folderColumn ? 5 : 4) + extra.length;
    for (const g of groups) {
      const body = table.createEl("tbody");
      if (groups.length > 1) {
        const td = body.createEl("tr", { cls: "csvd-catalog-table-group" }).createEl("td", {
          attr: { colspan: String(span) },
        });
        const [icon, text] = this.groupTitle(g.key, g.folder, g.label);
        setIcon(td.createSpan({ cls: "csvd-catalog-group-icon" }), icon);
        td.createSpan({ text });
        td.createSpan({ cls: "csvd-count", text: String(g.entries.length) });
      }
      for (const entry of g.entries) {
        const tr = body.createEl("tr", { cls: "csvd-catalog-row" });
        this.clickable(tr, `Open ${entry.name}`, (evt) =>
          this.openEntry(entry, Keymap.isModEvent(evt) !== false),
        );
        this.starButton(tr.createEl("td", { cls: "csvd-catalog-col-star" }), entry);
        const name = tr.createEl("td", { cls: "csvd-catalog-col-name" });
        setIcon(name.createSpan({ cls: "csvd-catalog-row-icon" }), this.iconOf(entry));
        name.createSpan({ cls: "csvd-catalog-row-name", text: entry.name });
        if (folderColumn) {
          const folder = tr.createEl("td", {
            cls: "csvd-catalog-col-folder",
            text: folderOf(entry.path) || this.app.vault.getName(),
          });
          setTooltip(folder, entry.path);
        }
        for (const c of extra)
          c.render(tr.createEl("td", { cls: `csvd-catalog-col-extra ${c.cls ?? ""}` }), entry);
        tr.createEl("td", {
          cls: "csvd-catalog-col-changed",
          text: window.moment(entry.mtime).fromNow(),
        });
        this.renderActions(
          tr
            .createEl("td", { cls: "csvd-catalog-col-actions" })
            .createDiv({ cls: "csvd-catalog-actions" }),
          entry,
          true,
        );
      }
    }
  }

  // --- Helpers ------------------------------------------------------------------

  private starButton(parent: HTMLElement, entry: T): void {
    const label = entry.favorite ? "Remove from favorites" : "Add to favorites";
    const b = this.action(
      parent,
      "star",
      label,
      () => {
        entry.favorite = !entry.favorite;
        void this.setFavorite(entry, entry.favorite).then(() => this.renderList());
      },
      { iconOnly: true },
    );
    b.addClass("csvd-catalog-star");
    b.toggleClass("is-active", entry.favorite);
    b.setAttr("aria-pressed", String(entry.favorite));
  }

  /** Makes `el` open something on click / Enter. */
  protected clickable(
    el: HTMLElement,
    label: string,
    run: (evt: MouseEvent | KeyboardEvent) => void,
  ): void {
    el.addClass("csvd-clickable");
    el.setAttr("tabindex", "0");
    el.setAttr("aria-label", label);
    el.addEventListener("click", (evt) => run(evt));
    el.addEventListener("keydown", (evt) => {
      if (evt.target !== el) return;
      if (evt.key === "Enter" || evt.key === " ") {
        evt.preventDefault();
        run(evt);
      }
    });
  }

  /** A button in an action row; its clicks do not open the card. */
  protected action(
    parent: HTMLElement,
    icon: string,
    label: string,
    run: (evt: MouseEvent) => void,
    opts: { primary?: boolean; iconOnly?: boolean; text?: string } = {},
  ): HTMLButtonElement {
    const cls = ["csvd-catalog-action"];
    if (opts.primary) cls.push("is-primary");
    if (opts.iconOnly) cls.push("is-icon", "clickable-icon");
    const b = parent.createEl("button", { cls: cls.join(" "), attr: { "aria-label": label } });
    setIcon(b.createSpan({ cls: "csvd-catalog-action-icon" }), icon);
    if (!opts.iconOnly) {
      b.createSpan({ cls: "csvd-catalog-action-label", text: opts.text ?? label });
      if (opts.text && opts.text !== label) setTooltip(b, label);
    } else setTooltip(b, label);
    b.addEventListener("click", (evt) => {
      evt.stopPropagation();
      run(evt);
    });
    b.addEventListener("keydown", (evt) => evt.stopPropagation());
    return b;
  }

  /** "Changed 3 days ago". */
  protected changed(mtime: number): string {
    return `Changed ${window.moment(mtime).fromNow()}`;
  }

  /** A number with the locale's digit grouping. */
  protected number(n: number): string {
    return new Intl.NumberFormat(this.plugin.formatContext().locale).format(n);
  }

  /** "1 record" / "1,200 records". */
  protected counted(n: number, one: string, many: string): string {
    return `${this.number(n)} ${n === 1 ? one : many}`;
  }
}

/** Search suggestions: entries (open on pick) and folders (filter on pick). */
class CatalogSuggest extends AbstractInputSuggest<CatalogSuggestion> {
  constructor(
    app: App,
    input: HTMLInputElement,
    private entries: () => CatalogEntry[],
    private onPick: (item: CatalogSuggestion, evt: MouseEvent | KeyboardEvent) => void,
  ) {
    super(app, input);
    this.limit = 8;
  }

  protected getSuggestions(query: string): CatalogSuggestion[] {
    if (!query.trim()) return [];
    return searchSuggestions(this.entries(), query, this.limit);
  }

  renderSuggestion(item: CatalogSuggestion, el: HTMLElement): void {
    el.addClass("csvd-catalog-suggestion");
    setIcon(
      el.createSpan({ cls: "csvd-catalog-suggestion-icon" }),
      item.kind === "folder" ? "folder" : "arrow-up-right",
    );
    const text = el.createDiv({ cls: "csvd-catalog-suggestion-text" });
    text.createDiv({ text: item.value });
    if (item.kind === "entry" && item.path)
      text.createDiv({
        cls: "csvd-muted",
        text: [item.context, folderOf(item.path) || "/"].filter(Boolean).join(" · "),
      });
    else text.createDiv({ cls: "csvd-muted", text: "Show this folder" });
  }

  selectSuggestion(item: CatalogSuggestion, evt: MouseEvent | KeyboardEvent): void {
    this.close();
    this.onPick(item, evt);
  }
}
