import {
  Menu,
  moment,
  Notice,
  Plugin,
  TAbstractFile,
  TFile,
  TFolder,
  normalizePath,
} from "obsidian";
import { Database } from "./data/database";
import { DatabaseStore, isCsv } from "./data/store";
import { registerDashboards, createDashboardFor, DashboardView } from "./dashboard";
import {
  allFolders,
  CatalogKind,
  csvFolders,
  FolderSuggestModal,
  openCatalog,
  registerCatalogs,
} from "./browser";
import { toggleInList } from "./browser/catalog";
import { shouldShowWhatsNew } from "./whatsNew/whatsNew";
import { WhatsNewModal } from "./whatsNew/WhatsNewModal";
import { openSchemaEditor } from "./schemaEditor";
import { FormatContext } from "./schema/format";
import { ViewMode } from "./schema/types";
import {
  DEFAULT_SETTINGS,
  VIEW_TYPE_DASHBOARD,
  VIEW_TYPE_DASHBOARDS,
  VIEW_TYPE_DATABASE,
  VIEW_TYPE_DATABASES,
  VIEW_TYPE_SEGMENTS,
  CsvDashboardSettings,
} from "./settings/settings";
import { CsvDashboardSettingTab } from "./settings/SettingTab";
import { NewDatabaseModal, TEMPLATE_TYPES } from "./ui/NewDatabaseModal";
import { FieldType } from "./schema/types";
import { DatabaseView } from "./views/DatabaseView";

export interface OpenOptions {
  mode?: ViewMode;
  /** ID (or 1-based number when there is no ID field) of the record to show. */
  record?: string;
  /** Start a new record. */
  newRecord?: boolean;
  /** Values for the new record, by column name. */
  prefill?: Record<string, string>;
  /** Open in a new tab. */
  newLeaf?: boolean;
  /**
   * Id of a saved table view to show, with its filter (also in the card and
   * form). It wins over the view the tab showed before.
   */
  view?: string;
  /**
   * With `view`: open the form as the view's group form — it steps through
   * the group's records, and new records start with the group's values.
   */
  group?: boolean;
}

export default class CsvDashboardPlugin extends Plugin {
  settings: CsvDashboardSettings = { ...DEFAULT_SETTINGS };
  store!: DatabaseStore;

  async onload(): Promise<void> {
    await this.loadSettings();
    this.store = new DatabaseStore(this);

    this.registerView(VIEW_TYPE_DATABASE, (leaf) => new DatabaseView(leaf, this));
    try {
      // Shows CSV files in the explorer and opens them with CSV Dashboard.
      this.registerExtensions(["csv"], VIEW_TYPE_DATABASE);
    } catch {
      new Notice(
        "Another plugin already opens CSV files. To use them as databases, choose “open as database” in the file menu.",
      );
    }

    // Page previews of links in databases and dashboards (Settings → Page preview).
    this.registerHoverLinkSource(VIEW_TYPE_DATABASE, {
      display: "CSV Dashboard",
      defaultMod: true,
    });
    this.registerHoverLinkSource(VIEW_TYPE_DASHBOARD, {
      display: "CSV Dashboard dashboards",
      defaultMod: true,
    });
    registerDashboards(this);
    registerCatalogs(this);
    this.registerMenus();
    this.registerCommands();
    this.addSettingTab(new CsvDashboardSettingTab(this.app, this));

    this.app.workspace.onLayoutReady(() => {
      if (this.settings.autoStoreSchemaInAllFiles) void this.storeSchemaInAllFiles();
      this.maybeShowWhatsNew();
    });
  }

  // --- Settings --------------------------------------------------------------

  async loadSettings(): Promise<void> {
    const saved = ((await this.loadData()) ?? {}) as Partial<CsvDashboardSettings>;
    this.settings = { ...DEFAULT_SETTINGS, ...saved };
    for (const key of ["favoriteDatabases", "favoriteDashboards", "favoriteSegments"] as const) {
      const list: unknown = this.settings[key];
      this.settings[key] = Array.isArray(list)
        ? list.filter((p): p is string => typeof p === "string")
        : [];
    }
  }

  /**
   * Marks a database, dashboard or segment as favorite (or not) and updates
   * the overviews. `path` is a vault path, for a segment `path#segmentId`.
   */
  async setFavorite(kind: CatalogKind, path: string, on: boolean): Promise<void> {
    const key =
      kind === "database"
        ? "favoriteDatabases"
        : kind === "dashboard"
          ? "favoriteDashboards"
          : "favoriteSegments";
    this.settings[key] = toggleInList(this.settings[key], path, on);
    await this.saveData(this.settings);
    this.refreshCatalogs();
  }

  /** Re-lists the open "Databases", "Dashboards" and "Segments" overviews. */
  refreshCatalogs(): void {
    for (const type of [VIEW_TYPE_DATABASES, VIEW_TYPE_DASHBOARDS, VIEW_TYPE_SEGMENTS])
      this.app.workspace.getLeavesOfType(type).forEach((l) => {
        const view = l.view as { reload?: () => Promise<void> };
        if (typeof view.reload === "function") void view.reload();
      });
  }

  /** Asks for a folder: any folder, or (`csvOnly`) one with CSV files. */
  pickFolder(placeholder: string, csvOnly: boolean, onPick: (folder: TFolder) => void): void {
    const folders = csvOnly ? csvFolders(this.app) : allFolders(this.app);
    if (folders.length === 0) {
      new Notice("There are no CSV files in this vault yet. Create a database first.");
      return;
    }
    if (folders.length === 1) {
      onPick(folders[0]);
      return;
    }
    new FolderSuggestModal(this.app, placeholder, folders, onPick).open();
  }

  createDashboard(folder: TFolder): void {
    void createDashboardFor(this, folder);
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
    this.refreshViews();
  }

  /** Locale, currency and date format used for display. */
  formatContext(): FormatContext {
    return {
      locale: this.settings.locale || moment.locale() || "en-US",
      currency: this.settings.currency || "EUR",
      dateDisplay: this.settings.dateDisplay || "D MMM YYYY",
    };
  }

  // --- Views -----------------------------------------------------------------

  openDatabaseViews(): DatabaseView[] {
    return this.app.workspace
      .getLeavesOfType(VIEW_TYPE_DATABASE)
      .map((l) => l.view)
      .filter((v): v is DatabaseView => v instanceof DatabaseView);
  }

  refreshViews(): void {
    this.openDatabaseViews().forEach((v) => v.render());
    this.app.workspace.getLeavesOfType(VIEW_TYPE_DASHBOARD).forEach((l) => {
      if (l.view instanceof DashboardView) void l.view.render();
    });
  }

  /** Opens a database in the given view, optionally at a record. */
  async openDatabase(file: TFile, opts: OpenOptions = {}): Promise<void> {
    const existing = opts.newLeaf
      ? undefined
      : this.openDatabaseViews().find((v) => v.file?.path === file.path);
    const leaf = existing?.leaf ?? this.app.workspace.getLeaf(opts.newLeaf ? "tab" : false);
    await leaf.setViewState({
      type: VIEW_TYPE_DATABASE,
      active: true,
      state: {
        file: file.path,
        mode: opts.mode,
        record: opts.record,
        newRecord: opts.newRecord,
        prefill: opts.prefill,
        ...(opts.view !== undefined
          ? { view: opts.view, resetView: true, group: !!opts.group }
          : {}),
      },
    });
    await this.app.workspace.revealLeaf(leaf);
  }

  activeDatabaseView(): DatabaseView | null {
    return this.app.workspace.getActiveViewOfType(DatabaseView);
  }

  async configureFields(file: TFile): Promise<void> {
    await openSchemaEditor(this, file);
  }

  // --- What's new -----------------------------------------------------------

  showWhatsNew(): void {
    new WhatsNewModal(this.app, this.manifest.version, {
      databases: () => void openCatalog(this, "database"),
      dashboards: () => void openCatalog(this, "dashboard"),
    }).open();
  }

  /** Shows "What's new" once after an install or an update. */
  private maybeShowWhatsNew(): void {
    const current = this.manifest.version;
    if (!shouldShowWhatsNew(current, this.settings.lastWhatsNewVersion)) return;
    this.settings.lastWhatsNewVersion = current;
    void this.saveData(this.settings);
    this.showWhatsNew();
  }

  // --- Commands and menus ----------------------------------------------------

  private registerCommands(): void {
    this.addCommand({
      id: "show-whats-new",
      name: "Show what's new",
      callback: () => this.showWhatsNew(),
    });
    this.addCommand({
      id: "new-database",
      name: "Create new database",
      callback: () => this.newDatabase(this.currentFolder()),
    });
    this.addCommand({
      id: "create-dashboard",
      name: "Create dashboard for this folder",
      callback: () => void createDashboardFor(this, this.currentFolder()),
    });

    const withView = (fn: (v: DatabaseView) => void) => (checking: boolean) => {
      const v = this.activeDatabaseView();
      if (!v) return false;
      if (!checking) fn(v);
      return true;
    };
    for (const mode of ["card", "table", "form"] as ViewMode[]) {
      this.addCommand({
        id: `show-${mode}`,
        name: `Show as ${mode}`,
        checkCallback: withView((v) => v.setMode(mode)),
      });
    }
    this.addCommand({
      id: "new-record",
      name: "Add a new record",
      checkCallback: withView((v) => v.newRecord()),
    });
    this.addCommand({
      id: "search-records",
      name: "Search records",
      checkCallback: withView((v) => v.openSearch()),
    });
    this.addCommand({
      id: "configure-fields",
      name: "Configure fields",
      checkCallback: withView((v) => v.file && void this.configureFields(v.file)),
    });
    this.addCommand({
      id: "edit-layout",
      name: "Edit form layout",
      checkCallback: withView((v) => v.editLayout()),
    });
    this.addCommand({
      id: "export-clean-csv",
      name: "Export clean CSV (without the schema line)",
      checkCallback: withView((v) => v.file && void this.exportClean(v.file)),
    });
    this.addCommand({
      id: "store-schema-everywhere",
      name: "Store the detected schema in all CSV files",
      callback: () => void this.storeSchemaInAllFiles(true),
    });
  }

  private registerMenus(): void {
    this.registerEvent(
      this.app.workspace.on("file-menu", (menu: Menu, file: TAbstractFile) => {
        if (isCsv(file)) this.addDatabaseMenuItems(menu, file);
        if (file instanceof TFolder) {
          menu.addItem((i) =>
            i
              .setTitle("New database")
              .setIcon("table-2")
              .setSection("action")
              .onClick(() => this.newDatabase(file)),
          );
          if (this.store.csvInFolder(file).length > 0) {
            menu.addItem((i) =>
              i
                .setTitle("Create dashboard")
                .setIcon("layout-dashboard")
                .setSection("action")
                .onClick(() => void createDashboardFor(this, file)),
            );
          }
        }
      }),
    );
  }

  /** Items shared by the explorer's context menu and the view's ⋯ menu. */
  addDatabaseMenuItems(menu: Menu, file: TFile, view?: DatabaseView): void {
    if (!view) {
      for (const [mode, icon, label] of [
        ["card", "id-card", "Open as cards"],
        ["table", "table", "Open as table"],
        ["form", "pencil", "Open as form"],
      ] as const) {
        menu.addItem((i) =>
          i
            .setTitle(label)
            .setIcon(icon)
            .setSection("open")
            .onClick(() => void this.openDatabase(file, { mode })),
        );
      }
    }
    menu.addItem((i) =>
      i
        .setTitle("Configure fields")
        .setIcon("sliders-horizontal")
        .setSection("action")
        .onClick(() => void this.configureFields(file)),
    );
    if (view) {
      menu.addItem((i) =>
        i
          .setTitle("Edit form layout")
          .setIcon("layout-grid")
          .setSection("action")
          .onClick(() => view.editLayout()),
      );
    }
    menu.addItem((i) =>
      i
        .setTitle("Create dashboard")
        .setIcon("layout-dashboard")
        .setSection("action")
        .onClick(() => file.parent && void createDashboardFor(this, file.parent)),
    );
    menu.addItem((i) =>
      i
        .setTitle("Export clean CSV")
        .setIcon("file-output")
        .setSection("action")
        .onClick(() => void this.exportClean(file)),
    );
  }

  private currentFolder(): TFolder {
    const file = this.app.workspace.getActiveFile();
    return file?.parent ?? this.app.vault.getRoot();
  }

  newDatabase(folder: TFolder): void {
    new NewDatabaseModal(this.app, async (name, csv) => {
      const base = folder.isRoot() ? "" : `${folder.path}/`;
      let path = normalizePath(`${base}${name}.csv`);
      let n = 2;
      while (this.app.vault.getAbstractFileByPath(path))
        path = normalizePath(`${base}${name} ${n++}.csv`);
      const db = Database.parse(csv, { currency: this.settings.currency });
      db.schema.name = name;
      for (const f of db.schema.fields) {
        const type = TEMPLATE_TYPES[f.key] as FieldType | undefined;
        if (type) f.type = type;
        if (type === "select") f.allowNew = true;
        if (type === "currency") f.decimals = 2;
      }
      if (db.field("Email")) db.schema.subtitleField = "Email";
      if (db.field("Photo")) db.schema.imageField = "Photo";
      if (db.field("Image")) db.schema.imageField = "Image";
      const file = await this.app.vault.create(path, db.serialize(true));
      await this.openDatabase(file, { mode: "table" });
    }).open();
  }

  /** Writes a copy of the CSV without the schema line next to the file. */
  async exportClean(file: TFile): Promise<void> {
    const db = await this.store.load(file);
    const base = file.path.replace(/\.csv$/i, "");
    let path = `${base} (clean).csv`;
    let n = 2;
    while (this.app.vault.getAbstractFileByPath(path)) path = `${base} (clean ${n++}).csv`;
    await this.app.vault.create(path, db.serialize(false));
    new Notice(`Exported ${path}`);
  }

  /** Writes the detected schema into every CSV that has none yet. */
  async storeSchemaInAllFiles(report = false): Promise<void> {
    let count = 0;
    for (const file of this.store.allCsvFiles()) {
      const db = await this.store.load(file);
      if (db.schemaStored) continue;
      db.schemaStored = true;
      await this.store.save(file, db);
      count++;
    }
    if (report)
      new Notice(`CSV Dashboard stored the schema in ${count} CSV file${count === 1 ? "" : "s"}.`);
  }
}
