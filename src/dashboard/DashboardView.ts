/**
 * The dashboard view: renders a dashboard note as database tiles, widgets
 * and Markdown. Read-only — the note itself is edited in the Markdown view.
 */

import {
  Component,
  Keymap,
  MarkdownRenderer,
  Menu,
  setIcon,
  TextFileView,
  TFile,
  WorkspaceLeaf,
} from "obsidian";
import { Database } from "../data/database";
import { lookupFilterField, lookupRelation, lookupResolver } from "../data/lookup";
import { filterRecords } from "../data/filter";
import { isCsv } from "../data/store";
import {
  countText,
  findSegment,
  nameList,
  SegmentSummary,
  segmentRows,
  segmentSetting,
  segmentsOf,
  summarizeSegments,
} from "../data/segments";
import { findViewByName } from "../data/tableViews";
import type CsvDashboardPlugin from "../plugin";
import { displayValue, FormatContext, normalizeText, splitList } from "../schema/format";
import { relationTargetPath } from "../schema/relations";
import { CHOICE_COLORS, FieldSchema, fieldLabel, TableView, ViewMode } from "../schema/types";
import { VIEW_TYPE_DASHBOARD } from "../settings/settings";
import {
  aggregate,
  AggregateOptions,
  AggregateResult,
  filterRows,
  findField,
  formatNumber,
  formatResult,
  goalNumber,
  Group,
  groupBy,
  recordSortKey,
  topRecords,
  WidgetError,
} from "./aggregate";
import {
  chipText,
  CrossFilter,
  filterEnabled,
  FilterTarget,
  isActive,
  removeFilterValue,
  toggleFilter,
} from "./crossFilter";
import {
  allowsMultiple,
  choiceLimit,
  chooseValue,
  clearField,
  defaultValues,
  filterChoices,
  parseDefaults,
  visibleChoices,
  withDefaults,
} from "./filterWidget";
import {
  filteredPaths,
  LinkedDatabase,
  Narrowing,
  narrowingText,
  narrowRows,
} from "./linkedFilter";
import {
  DatabaseEntry,
  DashboardBlock,
  linkText,
  parseDashboard,
  stripFrontmatter,
  WidgetBlock,
} from "./parse";
import {
  emptySegmentsText,
  ofTotalText,
  pickSegments,
  segmentColor,
  segmentCountText,
  segmentError,
  segmentIcon,
  showDescription,
} from "./segmentWidget";
import { showAsNote } from "./switch";
import { canMoveBetweenGroups, groupRecords, movedValue, RecordGroup } from "../data/groups";
import { renderBoard } from "../ui/board";
import { FlowEdge, layoutFlow, neighborhood } from "../data/flow";
import { renderFlow } from "../ui/flow";
import {
  buildGraph,
  GraphSource,
  layoutGraph,
  neighborhood as graphNeighborhood,
  nodeId,
  subgraph,
  withoutOrphans,
} from "../data/graph";
import { renderGraph } from "../ui/graph";
import { findStart, GRAPH_COLORS, readGraphSettings } from "./graphWidget";
import { findRecord, readFlowSettings, relationEdges, tableEdges } from "./flowWidget";
import {
  buildIndex,
  isEmptyQuery,
  matchingRows,
  parseQuery,
  search,
  SearchIndex,
  Snippet,
  sourceList,
} from "./searchWidget";
import { changeValue } from "../ui/recordChange";
import { SortKey } from "../data/sort";
import { FoldedGroups } from "../ui/folded";

const PALETTE = CHOICE_COLORS.filter((c) => c !== "gray");

const OP_LABEL: Record<string, string> = {
  sum: "Total",
  avg: "Average",
  min: "Lowest",
  max: "Highest",
  unique: "Distinct",
};

interface Source {
  file: TFile;
  db: Database;
  /** Display name: schema name or file name. */
  name: string;
  /** The saved table view a widget or tile names (`view:`), when it exists. */
  view?: TableView;
}

/** Text with marked parts (search hits). */
function paintParts(el: HTMLElement, parts: Snippet["parts"]): void {
  for (const p of parts) {
    if (p.mark) el.createEl("mark", { cls: "csvd-search-mark", text: p.text });
    else el.appendText(p.text);
  }
}

/** A search source, ready to search: its index, filters and `show` columns. */
interface SearchSource {
  src: Source;
  opts: AggregateOptions;
  only?: Set<number>;
  show: string[];
  relations: Map<string, Map<string, string> | null>;
  index: SearchIndex;
}

function clickable(
  el: HTMLElement,
  label: string,
  onClick: (evt: MouseEvent | KeyboardEvent) => void,
): void {
  el.addClass("csvd-clickable");
  el.setAttr("tabindex", "0");
  el.setAttr("role", "button");
  el.setAttr("aria-label", label);
  el.addEventListener("click", (evt) => onClick(evt));
  el.addEventListener("keydown", (evt) => {
    if (evt.key === "Enter" || evt.key === " ") {
      evt.preventDefault();
      onClick(evt);
    }
  });
}

/**
 * A value that filters the dashboard when clicked or tapped. Stops the event
 * so the record or widget around it does not open as well.
 */
function filterControl(el: Element, label: string, pressed: boolean, onToggle: () => void): void {
  el.addClass("csvd-filter-value");
  el.toggleClass("is-active", pressed);
  el.setAttr("tabindex", "0");
  el.setAttr("role", "button");
  el.setAttr("aria-pressed", pressed ? "true" : "false");
  el.setAttr("aria-label", pressed ? `Remove filter ${label}` : `Filter by ${label}`);
  el.addEventListener("click", (evt) => {
    evt.stopPropagation();
    evt.preventDefault();
    onToggle();
  });
  el.addEventListener("keydown", (evt) => {
    if (!(evt instanceof KeyboardEvent) || (evt.key !== "Enter" && evt.key !== " ")) return;
    evt.stopPropagation();
    evt.preventDefault();
    onToggle();
  });
}

/** Field types whose values in a list widget can be clicked to filter. */
const FILTER_TYPES = new Set(["select", "multiselect", "boolean", "relation"]);

export class DashboardView extends TextFileView {
  private renderId = 0;
  private renderChild: Component | null = null;
  /** The component of the render in progress (owns what its widgets set up). */
  private building: Component | null = null;
  private unsubscribe: (() => void) | null = null;
  /** Databases loaded during one render, by path. */
  private loading = new Map<string, Promise<Database>>();
  /** Clickable filters: view state only, reset when the note is opened again. */
  private crossFilter: CrossFilter = [];
  /** Databases the widgets of the current render read, by path. */
  private widgetSources = new Set<string>();
  /** Whether the `default:` values of filter widgets were set since the note opened. */
  private defaultsApplied = false;
  /** Filter widgets showing all their values ("More"), by widget id. */
  private expanded = new Set<string>();
  /** Folded groups of grouped lists and boards, kept per vault. */
  private folded: FoldedGroups | null = null;
  /** What each search widget holds, by widget id — kept while the dashboard is open. */
  private searches = new Map<string, string>();
  /** Searches with `filter: on` of the current render: they narrow their databases. */
  private searchFilters: { id: string; paths: Set<string>; fields?: string; text: string }[] = [];
  /** Search indexes by database path and fields, until the data changes. */
  private indexes = new Map<string, SearchIndex>();
  /** Colors of databases in graphs, by path (the same in every graph of the dashboard). */
  private graphColors = new Map<string, string>();
  /** Search inputs of the render in progress, by widget id. */
  private searchInputs = new Map<string, HTMLInputElement>();
  /** The search input to focus again after a render (with its selection). */
  private refocus: { id: string; start: number; end: number } | null = null;

  constructor(
    leaf: WorkspaceLeaf,
    private plugin: CsvDashboardPlugin,
  ) {
    super(leaf);
    this.addAction("file-text", "Open as note", () => void this.openAsNote());
    this.contentEl.addClass("csvd-dashboard-view");

    // Links in the rendered Markdown: open them and show page previews.
    this.registerDomEvent(this.contentEl, "click", (evt) => {
      const a = (evt.target as HTMLElement).closest("a.internal-link");
      if (!a) return;
      evt.preventDefault();
      const href = a.getAttribute("data-href") ?? a.getAttribute("href");
      if (href)
        void this.app.workspace.openLinkText(href, this.file?.path ?? "", Keymap.isModEvent(evt));
    });
    this.registerDomEvent(this.contentEl, "mouseover", (evt) => {
      const a = (evt.target as HTMLElement).closest("a.internal-link");
      const href = a?.getAttribute("data-href") ?? a?.getAttribute("href");
      if (!a || !href) return;
      this.app.workspace.trigger("hover-link", {
        event: evt,
        source: VIEW_TYPE_DASHBOARD,
        hoverParent: this,
        targetEl: a,
        linktext: href,
        sourcePath: this.file?.path ?? "",
      });
    });
  }

  getViewType(): string {
    return VIEW_TYPE_DASHBOARD;
  }

  getIcon(): string {
    return "layout-dashboard";
  }

  getDisplayText(): string {
    return this.file?.basename ?? "Dashboard";
  }

  canAcceptExtension(extension: string): boolean {
    return extension === "md";
  }

  /** Read-only: the note is saved exactly as it was read. */
  getViewData(): string {
    return this.data;
  }

  setViewData(data: string, clear: boolean): void {
    if (clear) this.clear();
    if (this.file) this.folded = new FoldedGroups(this.app, this.file.path);
    this.data = data;
    void this.render();
  }

  clear(): void {
    this.renderId++;
    this.crossFilter = [];
    this.defaultsApplied = false;
    this.expanded.clear();
    this.searches.clear();
    this.indexes.clear();
    this.graphColors.clear();
    this.contentEl.empty();
    if (this.renderChild) this.removeChild(this.renderChild);
    this.renderChild = null;
  }

  async onOpen(): Promise<void> {
    await super.onOpen();
    this.unsubscribe = this.plugin.store.onChange(() => {
      // The data changed: search again in fresh indexes.
      this.indexes.clear();
      void this.render();
    });
  }

  async onClose(): Promise<void> {
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.crossFilter = [];
    this.defaultsApplied = false;
    this.renderId++;
    await super.onClose();
  }

  onPaneMenu(menu: Menu, source: string): void {
    menu.addItem((i) =>
      i
        .setTitle("Open as note")
        .setIcon("file-text")
        .setSection("pane")
        .onClick(() => void this.openAsNote()),
    );
    super.onPaneMenu(menu, source);
  }

  async openAsNote(): Promise<void> {
    if (this.file) await showAsNote(this.leaf, this.file);
  }

  private ctx(): FormatContext {
    return this.plugin.formatContext();
  }

  // --- Rendering -------------------------------------------------------------

  /** Renders the whole dashboard off-screen, then swaps it in. */
  async render(): Promise<void> {
    const file = this.file;
    if (!file) return;
    const id = ++this.renderId;
    this.loading.clear();
    this.widgetSources = new Set();
    const child = new Component();
    this.addChild(child);
    this.building = child;
    const root = createDiv({ cls: "csvd-dashboard" });
    const filterBar = root.createDiv({ cls: "csvd-filter-bar" });

    try {
      const blocks = parseDashboard(stripFrontmatter(this.data ?? ""));
      if (blocks.length === 0) {
        const empty = root.createDiv({ cls: "csvd-dashboard-empty" });
        setIcon(empty.createDiv({ cls: "csvd-dashboard-empty-icon" }), "layout-dashboard");
        empty.createDiv({
          text: "This dashboard is empty. Open it as a note to add databases and widgets.",
        });
      }
      // Filter widgets' `default:` values: set once each time the note opens.
      if (!this.defaultsApplied) {
        await this.applyDefaults(blocks, file);
        if (id !== this.renderId) {
          this.removeChild(child);
          return;
        }
        this.defaultsApplied = true;
      }
      this.searchInputs = new Map();
      await this.collectSearchFilters(blocks, file);
      let grid: HTMLElement | null = null;
      for (const block of blocks) {
        if (block.kind !== "widget") grid = null;
        await this.renderBlock(
          block,
          root,
          file,
          child,
          () => (grid ??= root.createDiv({ cls: "csvd-widgets" })),
        );
        if (id !== this.renderId) break;
      }
    } catch (e) {
      this.errorCard(root, e);
    }

    if (id !== this.renderId) {
      this.removeChild(child);
      return;
    }
    this.renderFilterBar(filterBar);
    const scroll = this.contentEl.scrollTop;
    this.contentEl.empty();
    this.contentEl.appendChild(root);
    this.contentEl.scrollTop = scroll;
    this.focusSearchAgain();
    if (this.renderChild) this.removeChild(this.renderChild);
    this.renderChild = child;
  }

  private async renderBlock(
    block: DashboardBlock,
    root: HTMLElement,
    file: TFile,
    child: Component,
    widgetGrid: () => HTMLElement,
  ): Promise<void> {
    switch (block.kind) {
      case "markdown": {
        const el = root.createDiv({ cls: "csvd-dashboard-markdown markdown-rendered" });
        await MarkdownRenderer.render(this.app, block.text, el, file.path, child);
        return;
      }
      case "databases": {
        const grid = root.createDiv({ cls: "csvd-db-tiles" });
        for (const row of block.rows) await this.renderTile(grid, row, file);
        return;
      }
      case "widget":
        await this.renderWidget(widgetGrid(), block, file);
        return;
    }
  }

  private errorCard(parent: HTMLElement, e: unknown, title?: string): HTMLElement {
    const card = parent.createDiv({ cls: "csvd-widget csvd-widget-error" });
    const head = card.createDiv({ cls: "csvd-widget-error-head" });
    setIcon(head.createSpan({ cls: "csvd-widget-error-icon" }), "alert-triangle");
    head.createSpan({ text: title || "Widget" });
    const msg = e instanceof Error ? e.message : String(e);
    card.createDiv({ cls: "csvd-widget-error-text", text: msg });
    if (!(e instanceof WidgetError)) console.error("CSV Dashboard:", e);
    return card;
  }

  /** Resolves and loads a CSV linked from the note. */
  private async source(target: string | undefined, from: TFile): Promise<Source> {
    const link = linkText(target ?? "");
    if (!link) throw new WidgetError("Add “source: [[File.csv]]”");
    const file = this.plugin.store.resolve(from, link);
    if (!file || !isCsv(file)) throw new WidgetError(`File not found: ${link}`);
    return this.loadSource(file);
  }

  /** Loads a CSV once per render. */
  private async loadSource(file: TFile): Promise<Source> {
    let p = this.loading.get(file.path);
    if (!p) {
      p = this.plugin.store.load(file);
      this.loading.set(file.path, p);
    }
    const db = await p;
    return { file, db, name: db.schema.name?.trim() || file.basename };
  }

  private openDatabase(
    file: TFile,
    mode: ViewMode,
    evt?: MouseEvent | KeyboardEvent,
    record?: string,
    newRecord?: boolean,
  ): void {
    void this.plugin.openDatabase(file, {
      mode,
      record,
      newRecord,
      newLeaf: !!Keymap.isModEvent(evt),
    });
  }

  /**
   * Opens the source's database — with its saved view, when there is one.
   * `group` opens the form as the view's group form (records of the group,
   * new ones filled in from it); `newRecord` starts one.
   */
  private openSource(
    src: Source,
    mode: ViewMode,
    evt?: MouseEvent | KeyboardEvent,
    opts: { newRecord?: boolean; group?: boolean } = {},
  ): void {
    const view = src.view;
    void this.plugin.openDatabase(src.file, {
      mode,
      newLeaf: !!Keymap.isModEvent(evt),
      ...(view ? { view: view.id, group: !!opts.group } : {}),
      ...(opts.newRecord ? { newRecord: true } : {}),
    });
  }

  /** The source with the view named by `view:` (when it exists). */
  private withView(src: Source, name: string | undefined): { src: Source; missing?: string } {
    const wanted = name?.trim();
    if (!wanted) return { src };
    const view = findViewByName(src.db.schema, wanted);
    return view ? { src: { ...src, view } } : { src, missing: wanted };
  }

  /**
   * The buttons of a widget or tile with a saved view: open it as cards, as
   * a table, or add a record that fits it.
   */
  private viewActions(parent: HTMLElement, src: Source, cls: string): void {
    const view = src.view;
    if (!view) return;
    const record = src.db.schema.recordName?.toLowerCase() || "record";
    const button = (icon: string, label: string, run: (evt: MouseEvent) => void) => {
      const b = parent.createEl("button", {
        cls: `clickable-icon ${cls}`,
        attr: { "aria-label": label },
      });
      setIcon(b, icon);
      b.addEventListener("click", (evt) => {
        evt.stopPropagation();
        run(evt);
      });
      b.addEventListener("keydown", (evt) => evt.stopPropagation());
    };
    button("id-card", `Open “${view.name}” as cards`, (evt) => this.openSource(src, "card", evt));
    button("table", `Open “${view.name}” as table`, (evt) => this.openSource(src, "table", evt));
    button("pencil", `Open “${view.name}” in the group form`, (evt) =>
      this.openSource(src, "form", evt, { group: true }),
    );
    button("plus", `New ${record} in “${view.name}”`, (evt) =>
      this.openSource(src, "form", evt, { newRecord: true, group: true }),
    );
  }

  // --- Database tiles --------------------------------------------------------

  private async renderTile(grid: HTMLElement, row: DatabaseEntry, from: TFile): Promise<void> {
    const tile = grid.createDiv({ cls: "csvd-db-tile" });
    let src: Source;
    try {
      src = await this.source(row.target, from);
    } catch (e) {
      tile.addClass("csvd-db-tile-missing");
      setIcon(tile.createDiv({ cls: "csvd-db-tile-icon" }), "alert-triangle");
      const text = tile.createDiv({ cls: "csvd-db-tile-text" });
      text.createDiv({ cls: "csvd-db-tile-name", text: row.name });
      text.createDiv({
        cls: "csvd-db-tile-count",
        text: e instanceof Error ? e.message : String(e),
      });
      return;
    }
    const viewed = this.withView(src, row.view);
    src = viewed.src;
    const { file, db } = src;
    const mode = row.openAs ?? this.plugin.settings.defaultView;
    clickable(tile, `Open ${row.name}`, (evt) =>
      this.openSource(src, mode, evt, { group: mode === "form" }),
    );

    setIcon(tile.createDiv({ cls: "csvd-db-tile-icon" }), row.icon || db.schema.icon || "table-2");
    const text = tile.createDiv({ cls: "csvd-db-tile-text" });
    text.createDiv({ cls: "csvd-db-tile-name", text: row.name });
    const nf = new Intl.NumberFormat(this.ctx().locale);
    const records = (n: number) => `${n === 1 ? "record" : "records"}`;
    let count = `${nf.format(db.size)} ${records(db.size)}`;
    if (src.view) {
      // With a view: only its records count, "12 of 80 records".
      const shown = src.view.filter
        ? filterRecords(db, src.view.filter, await this.filterOptions(src)).length
        : db.size;
      count = `${nf.format(shown)} of ${nf.format(db.size)} ${records(db.size)}`;
    }
    const countEl = text.createDiv({ cls: "csvd-db-tile-count", text: count });
    const segments = segmentCountText(segmentsOf(db).length, this.ctx().locale);
    if (segments) countEl.createSpan({ cls: "csvd-db-tile-segments", text: ` · ${segments}` });
    if (viewed.missing)
      text.createDiv({
        cls: "csvd-db-tile-count csvd-view-missing",
        text: `Unknown segment “${viewed.missing}”`,
      });

    const actions = tile.createDiv({ cls: "csvd-db-tile-actions" });
    if (src.view) {
      this.viewActions(actions, src, "csvd-db-tile-action");
      return;
    }
    const action = (icon: string, label: string, run: (evt: MouseEvent) => void) => {
      const b = actions.createEl("button", {
        cls: "clickable-icon csvd-db-tile-action",
        attr: { "aria-label": label },
      });
      setIcon(b, icon);
      b.addEventListener("click", (evt) => {
        evt.stopPropagation();
        run(evt);
      });
      b.addEventListener("keydown", (evt) => evt.stopPropagation());
    };
    action("id-card", "Open as cards", (evt) => this.openDatabase(file, "card", evt));
    action("table", "Open as table", (evt) => this.openDatabase(file, "table", evt));
    action("pencil", "Open as form", (evt) => this.openDatabase(file, "form", evt));
    action("plus", `New ${db.schema.recordName?.toLowerCase() || "record"}`, (evt) =>
      this.openDatabase(file, "form", evt, undefined, true),
    );
  }

  // --- Widgets ---------------------------------------------------------------

  private async renderWidget(grid: HTMLElement, w: WidgetBlock, from: TFile): Promise<void> {
    if (w.error) {
      this.errorCard(grid, new WidgetError(w.error), w.title);
      return;
    }
    const card = grid.createDiv({ cls: `csvd-widget csvd-widget-${w.type}` });
    try {
      if (w.type === "segment") {
        await this.renderSegment(card, w, from);
        return;
      }
      if (w.type === "search") {
        await this.renderSearch(card, w, from);
        return;
      }
      if (w.type === "graph") {
        await this.renderGraphWidget(card, w, from);
        return;
      }
      if (w.type === "segments") {
        await this.renderSegments(card, w, from);
        return;
      }
      const viewed = this.withView(
        await this.source(w.props.source, from),
        segmentSetting(w.props),
      );
      const src = viewed.src;
      const title = w.title || src.name;
      const opts = await this.filterOptions(src);
      const narrowing = await this.narrowing(w, src);
      if (narrowing.only) opts.only = narrowing.only;
      switch (w.type) {
        case "metric":
          this.renderMetric(card, w, title, src, opts);
          break;
        case "chart":
          await this.renderChart(card, w, title, src, opts);
          break;
        case "list":
          await this.renderList(card, w, title, src, opts);
          break;
        case "board":
          await this.renderBoardWidget(card, w, title, src, opts);
          break;
        case "flow":
          await this.renderFlowWidget(card, w, title, src, opts);
          break;
        case "progress":
          this.renderProgress(card, w, title, src, opts);
          break;
        case "filter":
          await this.renderFilter(card, w, title, src, opts);
          break;
      }
      if (narrowing.only) this.filteredMark(card, narrowing);
      const head = card.querySelector<HTMLElement>(".csvd-widget-head");
      if (head && src.view) {
        const actions = head.createDiv({ cls: "csvd-widget-head-actions" });
        this.viewActions(actions, src, "csvd-widget-head-action");
      }
      if (viewed.missing)
        card.createDiv({
          cls: "csvd-widget-caption csvd-view-missing",
          text: `Unknown segment “${viewed.missing}”`,
        });
    } catch (e) {
      card.remove();
      this.errorCard(grid, e, w.title);
    }
  }

  // --- Segment widgets -------------------------------------------------------

  /**
   * `[!segment]`: one segment as a tile — its count under the clickable
   * filters, "of 16 records", its description and the actions. The filter
   * is the segment's own; a `where:` of the widget is not read.
   */
  private async renderSegment(card: HTMLElement, w: WidgetBlock, from: TFile): Promise<void> {
    const base = await this.source(w.props.source, from);
    const name = segmentSetting(w.props);
    const view = name ? findSegment(base.db, name) : null;
    if (!view) throw new WidgetError(segmentError(name, base.name));
    const src: Source = { ...base, view };
    const opts = await this.filterOptions(src);
    const narrowing = await this.narrowing(w, src);
    const only = narrowing.only;
    const rows = segmentRows(src.db, view, opts).filter((r) => !only || only.has(r));
    const locale = this.ctx().locale;

    card.addClass("csvd-segment-tile");
    this.segmentAccent(card, w.props.color, view);
    const head = this.header(card, w.title || view.name, segmentIcon(w.props.icon, view.icon));
    const actions = head.createDiv({ cls: "csvd-widget-head-actions" });
    this.viewActions(actions, src, "csvd-widget-head-action");
    card.createDiv({
      cls: "csvd-metric-value csvd-segment-count",
      text: new Intl.NumberFormat(locale).format(rows.length),
    });
    card.createDiv({ cls: "csvd-widget-caption", text: ofTotalText(src.db.size, locale) });
    if (showDescription(w.props.description, false, view.description))
      card.createDiv({ cls: "csvd-segment-description", text: view.description });
    clickable(card, this.tableLabel(src), (evt) => this.openSource(src, "table", evt));
    if (only) this.filteredMark(card, narrowing);
  }

  /** The color of a segment tile: the widget's `color:`, else the segment's. */
  private segmentAccent(el: HTMLElement, setting: string | undefined, view: TableView): void {
    const color = segmentColor(setting, view.color);
    if (color) el.addClasses(["has-color", `csvd-color-${color}`]);
  }

  /**
   * `[!segments]`: the segments of a database as compact tiles — or, without
   * a source, the pinned segments of every database in the vault.
   */
  private async renderSegments(card: HTMLElement, w: WidgetBlock, from: TFile): Promise<void> {
    const withSource = !!linkText(w.props.source ?? "");
    const wantsAll = withSource || nameList(w.props.only).length > 0;
    const sources: Source[] = [];
    if (withSource) sources.push(await this.source(w.props.source, from));
    else {
      for (const file of this.plugin.store.allCsvFiles()) {
        try {
          const src = await this.loadSource(file);
          const views = segmentsOf(src.db);
          if (wantsAll ? views.length > 0 : views.some((v) => v.pinned)) sources.push(src);
        } catch {
          // A file that can't be read has no segments to show.
        }
      }
    }

    const items: (SegmentSummary & { src: Source })[] = [];
    let filtered: Narrowing | null = null;
    const ctx = this.ctx();
    for (const base of sources) {
      const opts = await this.filterOptions(base);
      const narrowing = await this.narrowing(w, base);
      const only = narrowing.only;
      if (only && !filtered) filtered = narrowing;
      const title = (key: string, id: string) => {
        const f = base.db.field(key);
        return f ? (opts.relationTitles?.(f)?.get(id) ?? undefined) : undefined;
      };
      const summaries = summarizeSegments(base.db, base.file.path, base.name, {
        filter: opts,
        fmt: ctx,
        title,
      });
      for (const s of summaries) {
        const view = findSegment(base.db, s.id);
        if (!view) continue;
        let count = s.count;
        if (only) {
          try {
            count = segmentRows(base.db, view, opts).filter((r) => only.has(r)).length;
          } catch {
            // Keep the count without the clickable filters.
          }
        }
        items.push({ ...s, count, src: { ...base, view } });
      }
    }

    const head = this.header(
      card,
      w.title || (withSource ? sources[0].name : "Pinned segments"),
      w.props.icon || "filter",
    );
    if (withSource) this.tableAction(head, sources[0]);
    const shown = pickSegments(items, w.props, withSource);
    if (shown.length === 0) {
      card.createDiv({ cls: "csvd-widget-caption", text: emptySegmentsText(withSource) });
      return;
    }
    const grid = card.createDiv({ cls: "csvd-segment-grid" });
    for (const s of shown) this.segmentMini(grid, w, s, s.src, !withSource);
    if (filtered) this.filteredMark(card, filtered);
  }

  /** One compact tile of a `[!segments]` widget. */
  private segmentMini(
    grid: HTMLElement,
    w: WidgetBlock,
    s: SegmentSummary,
    src: Source,
    withDatabase: boolean,
  ): void {
    const view = src.view;
    if (!view) return;
    const tile = grid.createDiv({ cls: "csvd-segment-mini" });
    this.segmentAccent(tile, undefined, view);
    clickable(tile, this.tableLabel(src), (evt) => this.openSource(src, "table", evt));
    if (s.filterText) tile.setAttr("title", s.filterText);
    const top = tile.createDiv({ cls: "csvd-segment-mini-top" });
    setIcon(top.createDiv({ cls: "csvd-segment-mini-icon" }), segmentIcon(undefined, view.icon));
    const text = top.createDiv({ cls: "csvd-segment-mini-text" });
    text.createDiv({ cls: "csvd-segment-mini-name", text: s.name });
    const count = countText(s.count, s.total, this.ctx().locale);
    text.createDiv({
      cls: "csvd-segment-mini-count",
      text: withDatabase ? `${s.database} · ${count}` : count,
    });
    if (showDescription(w.props.description, true, view.description))
      tile.createDiv({ cls: "csvd-segment-description", text: view.description });
    const actions = tile.createDiv({ cls: "csvd-segment-mini-actions" });
    this.viewActions(actions, src, "csvd-segment-mini-action");
  }

  private header(card: HTMLElement, title: string, icon?: string): HTMLElement {
    const head = card.createDiv({ cls: "csvd-widget-head" });
    if (icon) setIcon(head.createSpan({ cls: "csvd-widget-icon" }), icon);
    head.createSpan({ cls: "csvd-widget-title", text: title });
    return head;
  }

  // --- Clickable filters -----------------------------------------------------

  /**
   * The rows a widget shows under the clickable filters — those on its own
   * database and, through relations, those on linked ones (none with
   * `filter: off`).
   */
  private async narrowing(w: WidgetBlock, src: Source): Promise<Narrowing> {
    if (!filterEnabled(w.props.filter)) return { direct: [], indirect: [] };
    this.widgetSources.add(src.file.path);
    // A chart keeps all its groups visible, a filter widget all its values:
    // their own field does not filter them.
    const ownName =
      w.type === "chart"
        ? (w.props.group ?? w.props.by ?? "")
        : w.type === "filter"
          ? (w.props.field ?? "")
          : "";
    const own = ownName ? findField(src.db, ownName) : null;
    const others = new Map<string, LinkedDatabase>();
    for (const path of filteredPaths(this.crossFilter)) {
      if (path === src.file.path) continue;
      const file = this.app.vault.getAbstractFileByPath(path);
      if (!isCsv(file)) continue;
      try {
        others.set(path, await this.linked(await this.loadSource(file)));
      } catch {
        // A database that can't be read narrows nothing.
      }
    }
    const narrowing = narrowRows(
      this.crossFilter,
      await this.linked(src),
      (p) => others.get(p),
      own ?? undefined,
    );
    return this.withSearchFilters(narrowing, src);
  }

  // --- Search ----------------------------------------------------------------

  /** Searches with `filter: on` and their databases, read before the widgets render. */
  private async collectSearchFilters(blocks: DashboardBlock[], from: TFile): Promise<void> {
    const out: typeof this.searchFilters = [];
    for (const b of blocks) {
      if (b.kind !== "widget" || b.type !== "search" || b.error) continue;
      if (!/^(on|yes|true)$/i.test(b.props.filter?.trim() ?? "")) continue;
      const paths = new Set<string>();
      for (const link of sourceList(b.props.source)) {
        const file = this.plugin.store.resolve(from, link);
        if (file && isCsv(file)) paths.add(file.path);
      }
      const id = this.searchId(b);
      out.push({ id, paths, fields: b.props.fields, text: this.searches.get(id) ?? "" });
    }
    this.searchFilters = out;
  }

  /** Narrows a widget's rows to the records an active search finds in its database. */
  private async withSearchFilters(n: Narrowing, src: Source): Promise<Narrowing> {
    let only = n.only;
    const searches: string[] = [];
    for (const f of this.searchFilters) {
      const q = parseQuery(f.text);
      if (isEmptyQuery(q) || !f.paths.has(src.file.path)) continue;
      const found = matchingRows(await this.searchIndex(src, f.fields), q);
      only = new Set([...(only ?? found)].filter((r) => found.has(r)));
      searches.push(f.text.trim());
    }
    return searches.length ? { ...n, only, searches } : n;
  }

  private searchId(w: WidgetBlock): string {
    return `search\n${w.title}\n${w.props.source ?? ""}\n${w.props.fields ?? ""}`;
  }

  /** The fields a search reads: `fields:` or every field shown in the card or the table. */
  private searchFields(src: Source, names: string | undefined): FieldSchema[] {
    const db = src.db;
    if (names?.trim()) {
      return names
        .split(",")
        .map((n) => n.trim())
        .filter(Boolean)
        .map((n) => {
          const key = findField(db, n);
          const f = key === null ? undefined : db.field(key);
          if (!f) throw new WidgetError(`Unknown field “${n}” in ${src.name}`);
          return f;
        });
    }
    return db.schema.fields.filter((f) => f.visible.card || f.visible.table);
  }

  /** The search index of a database (built once until the data changes). */
  private async searchIndex(src: Source, names: string | undefined): Promise<SearchIndex> {
    const key = `${src.file.path}\n${names ?? ""}`;
    const hit = this.indexes.get(key);
    if (hit) return hit;
    const fields = this.searchFields(src, names);
    const opts = await this.filterOptions(src);
    const titles = new Map<string, Map<string, string> | null>();
    for (const f of fields)
      if (f.type === "relation") titles.set(f.key, await this.relationTitles(f, src));
    const ctx = this.ctx();
    const index = buildIndex(
      [...Array(src.db.size).keys()],
      fields.map((f) => ({ key: f.key, label: fieldLabel(f) })),
      (row, k) => {
        const f = src.db.field(k);
        return this.cellText(k, f, row, src.db.get(row, k), titles.get(k), opts);
      },
      (row) => src.db.title(row, ctx),
    );
    this.indexes.set(key, index);
    return index;
  }

  /**
   * `[!search]`: a search field over one or more databases (`source:` with
   * several links). Hits show as you type, with the found words marked
   * where they occur; a click opens the card. With `filter: on` the search
   * also narrows every widget on its databases, like a clickable filter.
   */
  private async renderSearch(card: HTMLElement, w: WidgetBlock, from: TFile): Promise<void> {
    const links = sourceList(w.props.source);
    if (links.length === 0) throw new WidgetError("Add “source: [[File.csv]]”");
    const sources: Source[] = [];
    for (const link of links) sources.push(await this.source(link, from));
    const id = this.searchId(w);
    const filtering = /^(on|yes|true)$/i.test(w.props.filter?.trim() ?? "");
    const limit = Number(w.props.limit) || 10;
    const ctx = this.ctx();
    const names = sources.map((x) => x.name);
    this.header(card, w.title || "Search", w.props.icon ?? "search");

    const field = card.createDiv({ cls: "csvd-search-field" });
    setIcon(field.createSpan({ cls: "csvd-search-field-icon" }), "search");
    const input = field.createEl("input", {
      cls: "csvd-search-input",
      type: "search",
      attr: {
        placeholder: `Search ${names.join(", ").toLowerCase()}…`,
        "aria-label": `Search ${names.join(", ")}`,
        enterkeyhint: "search",
        autocomplete: "off",
        spellcheck: "false",
      },
    });
    input.value = this.searches.get(id) ?? "";
    this.searchInputs.set(id, input);
    const results = card.createDiv({ cls: "csvd-search-results" });

    // Per source: its index, its clickable-filter narrowing (searches aside), its `show` columns.
    const prepared: SearchSource[] = [];
    for (const src of sources) {
      this.widgetSources.add(src.file.path);
      const opts = await this.filterOptions(src);
      const n = narrowRows(this.crossFilter, await this.linked(src), () => undefined);
      const show = (w.props.show ?? "")
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean)
        .map((name) => findField(src.db, name))
        .filter((k): k is string => k !== null);
      const relations = new Map<string, Map<string, string> | null>();
      for (const k of show) {
        const f = src.db.field(k);
        if (f) relations.set(k, await this.relationTitles(f, src));
      }
      prepared.push({
        src,
        opts,
        only: n.only,
        show,
        relations,
        index: await this.searchIndex(src, w.props.fields),
      });
    }
    const total = sources.reduce((s, x) => s + x.db.size, 0);

    const paint = () => {
      results.empty();
      const q = parseQuery(input.value);
      if (isEmptyQuery(q)) {
        results.createDiv({
          cls: "csvd-widget-caption",
          text: `Type to search ${new Intl.NumberFormat(ctx.locale).format(total)} records`,
        });
        return;
      }
      const hits = prepared.flatMap((p) =>
        search(p.index, q, p.src.db.schema.titleField)
          .filter((h) => !p.only || p.only.has(h.row))
          .map((h) => ({ ...h, p })),
      );
      hits.sort((a, b) => b.score - a.score);
      if (hits.length === 0) {
        results.createDiv({ cls: "csvd-widget-caption", text: "No matches" });
        return;
      }
      const list = results.createDiv({ cls: "csvd-list csvd-search-hits" });
      for (const h of hits.slice(0, limit)) {
        const { src, opts } = h.p;
        const item = list.createDiv({ cls: "csvd-list-item csvd-search-hit" });
        clickable(item, `Open ${h.title}`, (evt) =>
          this.openDatabase(src.file, "card", evt, src.db.idOf(h.row)),
        );
        const main = item.createDiv({ cls: "csvd-search-hit-main" });
        const head = main.createDiv({ cls: "csvd-list-title" });
        const titleSnippet = h.snippets.find((x) => x.key === src.db.schema.titleField);
        if (titleSnippet) paintParts(head, titleSnippet.parts);
        else head.setText(h.title);
        if (sources.length > 1) main.createSpan({ cls: "csvd-search-source", text: src.name });
        for (const sn of h.snippets.filter((x) => x !== titleSnippet).slice(0, 2)) {
          const where = main.createDiv({ cls: "csvd-search-snippet" });
          where.createSpan({ cls: "csvd-search-snippet-label", text: `${sn.label}: ` });
          paintParts(where, sn.parts);
        }
        if (h.p.show.length) {
          const cells = item.createDiv({ cls: "csvd-list-cells" });
          for (const k of h.p.show) {
            const f = src.db.field(k);
            const text = this.cellText(
              k,
              f,
              h.row,
              src.db.get(h.row, k),
              h.p.relations.get(k),
              opts,
            );
            if (text)
              cells.createSpan({
                cls: "csvd-list-cell",
                text,
                attr: { title: f ? fieldLabel(f) : k },
              });
          }
        }
      }
      const fmt = new Intl.NumberFormat(ctx.locale);
      results.createDiv({
        cls: "csvd-widget-caption",
        text:
          hits.length > limit
            ? `${fmt.format(limit)} of ${fmt.format(hits.length)} matches`
            : `${fmt.format(hits.length)} ${hits.length === 1 ? "match" : "matches"}`,
      });
    };
    paint();

    let timer = 0;
    const commit = () => {
      this.searches.set(id, input.value);
      if (filtering) {
        // The whole dashboard follows; the field keeps its focus and cursor.
        this.refocus = {
          id,
          start: input.selectionStart ?? input.value.length,
          end: input.selectionEnd ?? input.value.length,
        };
        void this.render();
      } else paint();
    };
    input.addEventListener("input", () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(commit, 200);
    });
    input.addEventListener("keydown", (evt) => {
      if (evt.key === "Escape" && input.value) {
        evt.preventDefault();
        input.value = "";
        window.clearTimeout(timer);
        commit();
      }
      if (evt.key === "Enter") {
        window.clearTimeout(timer);
        commit();
      }
    });
    this.building?.register(() => window.clearTimeout(timer));
  }

  // --- Graph -----------------------------------------------------------------

  /**
   * `[!graph]`: the records of one or more databases as dots, their links as
   * lines — across databases, many-to-many through a connections table
   * (`via:`), around one record (`start:`, `depth:`). Clickable filters dim
   * the records they leave out (`unmatched: hide`: not shown).
   */
  private async renderGraphWidget(card: HTMLElement, w: WidgetBlock, from: TFile): Promise<void> {
    const s = readGraphSettings(w.props);
    const ctx = this.ctx();
    const sources: Source[] = [];
    for (const link of s.sources) sources.push(await this.source(link, from));
    const via: string[] = [];
    for (const link of s.via) {
      const file = this.plugin.store.resolve(from, link);
      if (!file || !isCsv(file)) throw new WidgetError(`File not found: ${link}`);
      if (!sources.some((x) => x.file.path === file.path))
        sources.push(await this.loadSource(file));
      via.push(file.path);
    }
    const title = w.title || sources.map((x) => x.name).join(", ");
    const head = this.header(card, title, w.props.icon ?? "git-fork");
    if (sources.length === 1) this.tableAction(head, sources[0]);

    // What the clickable filters (and a search with filter: on) leave in.
    const passing = new Map<string, Set<number> | undefined>();
    const graphSources: GraphSource[] = [];
    let filtered = false;
    for (const src of sources) {
      this.widgetSources.add(src.file.path);
      const linked = await this.linked(src);
      const others = new Map<string, LinkedDatabase>();
      for (const path of filteredPaths(this.crossFilter)) {
        if (path === src.file.path) continue;
        const other = sources.find((x) => x.file.path === path);
        if (other) others.set(path, await this.linked(other));
      }
      const n = await this.withSearchFilters(
        narrowRows(this.crossFilter, linked, (p) => others.get(p)),
        src,
      );
      passing.set(src.file.path, n.only);
      if (n.only) filtered = true;
      graphSources.push({
        path: src.file.path,
        name: src.name,
        db: src.db,
        links: linked.links.map((l) => ({ key: l.key, label: l.label, target: l.target })),
        ...(n.only && s.unmatched === "hide" ? { rows: [...n.only] } : {}),
      });
    }

    let graph = buildGraph(graphSources, via);
    let start: string | undefined;
    if (s.start) {
      const found = findStart(
        sources.map((x) => ({ path: x.file.path, name: x.name, db: x.db })),
        s.start,
      );
      if (!found)
        throw new WidgetError(`No record “${s.start}” in ${sources.map((x) => x.name).join(", ")}`);
      const src = sources.find((x) => x.file.path === found.path);
      start = nodeId(found.path, src?.db.idOf(found.row).trim() ?? "");
      graph = graphNeighborhood(graph, start, s.depth, s.limit);
    } else if (graph.nodes.length > s.limit) {
      // The busiest records first, when there are too many to draw.
      const keep = [...graph.nodes].sort((a, b) => b.degree - a.degree).slice(0, s.limit);
      graph = subgraph(graph, new Set(keep.map((n) => n.id)));
    }
    if (s.orphans === "hide") graph = withoutOrphans(graph);

    const byPath = new Map(sources.map((x) => [x.file.path, x]));
    const legend = sources
      .filter((x) => !via.includes(x.file.path))
      .map((x) => ({ source: x.file.path, name: x.name, color: this.graphColor(x.file.path) }));
    renderGraph(card, {
      graph,
      positions: layoutGraph(graph, start),
      legend,
      start,
      labels: s.labels,
      height: s.height,
      dot: (id) => {
        const node = graph.nodes.find((n) => n.id === id);
        const src = node ? byPath.get(node.source) : undefined;
        const only = node ? passing.get(node.source) : undefined;
        return {
          label: src && node ? src.db.title(node.row, ctx) : id,
          source: node?.source ?? "",
          ...(only && node && !only.has(node.row) ? { dimmed: true } : {}),
        };
      },
      open: (id, evt) => {
        const node = graph.nodes.find((n) => n.id === id);
        const src = node ? byPath.get(node.source) : undefined;
        if (src && node) this.openDatabase(src.file, "card", evt, node.recordId);
      },
    });
    if (filtered) {
      card.addClass("is-filtered");
      const mark = createSpan({ cls: "csvd-widget-filtered", attr: { "aria-label": "Filtered" } });
      setIcon(mark.createSpan({ cls: "csvd-widget-filtered-icon" }), "filter");
      mark.createSpan({ cls: "csvd-widget-filtered-text", text: "Filtered" });
      head.querySelector(".csvd-widget-title")?.after(mark);
    }
  }

  /** One color per database for every graph of the dashboard, in the order they first appear. */
  private graphColor(path: string): string {
    let c = this.graphColors.get(path);
    if (!c) {
      c = GRAPH_COLORS[this.graphColors.size % GRAPH_COLORS.length];
      this.graphColors.set(path, c);
    }
    return c;
  }

  /** Focuses the search field the user was typing in, after the dashboard rendered again. */
  private focusSearchAgain(): void {
    const r = this.refocus;
    this.refocus = null;
    const input = r ? this.searchInputs.get(r.id) : undefined;
    if (!r || !input) return;
    input.focus();
    input.setSelectionRange(r.start, r.end);
  }

  /** A database with the files its relation fields point to (across folders too). */
  private async linked(src: Source): Promise<LinkedDatabase> {
    const links = src.db.schema.fields.flatMap((f) => {
      const target = f.type === "relation" ? f.relation?.target : undefined;
      if (!target) return [];
      const file = this.plugin.store.resolveRelation(src.file, target);
      return [
        {
          key: f.key,
          label: fieldLabel(f),
          target: file?.path ?? relationTargetPath(src.file.path, target),
          multiple: !!f.relation?.multiple,
        },
      ];
    });
    const { lookups } = await this.filterOptions(src);
    return { path: src.file.path, name: src.name, db: src.db, links, lookups };
  }

  private filterTarget(src: Source, field: FieldSchema): FilterTarget {
    return { path: src.file.path, database: src.name, key: field.key, field: fieldLabel(field) };
  }

  private setFilters(next: CrossFilter): void {
    this.crossFilter = next;
    void this.render();
  }

  /** Adds or removes `value` of a field as a filter on the database. */
  private toggleValue(src: Source, field: FieldSchema, value: string, label: string): void {
    this.setFilters(
      toggleFilter(this.crossFilter, this.filterTarget(src, field), { value, label }, field),
    );
  }

  private valueActive(src: Source, field: FieldSchema, value: string): boolean {
    return isActive(this.crossFilter, { path: src.file.path, key: field.key }, value, field);
  }

  private hasFilterOn(src: Source, field: FieldSchema): boolean {
    return this.crossFilter.some((f) => f.path === src.file.path && f.key === field.key);
  }

  /** "Filtered" in the widget's head; the tooltip names the filters and what they come through. */
  private filteredMark(card: HTMLElement, narrowing: Narrowing): void {
    const head = card.querySelector(".csvd-widget-head");
    if (!head) return;
    const text = narrowingText(narrowing);
    card.addClass("is-filtered");
    const mark = createSpan({
      cls: "csvd-widget-filtered",
      attr: { "aria-label": `Filtered by ${text}`, title: `Filtered by ${text}` },
    });
    setIcon(mark.createSpan({ cls: "csvd-widget-filtered-icon" }), "filter");
    mark.createSpan({ cls: "csvd-widget-filtered-text", text: "Filtered" });
    const title = head.querySelector(".csvd-widget-title");
    if (title) title.after(mark);
    else head.appendChild(mark);
  }

  /** Active filters as chips, each with a remove button, and "Clear all". */
  private renderFilterBar(bar: HTMLElement): void {
    bar.empty();
    const active = this.crossFilter.filter((f) => f.values.length > 0);
    const searching = this.searchFilters.filter((f) => !isEmptyQuery(parseQuery(f.text)));
    bar.toggleClass("is-empty", active.length === 0 && searching.length === 0);
    if (active.length === 0 && searching.length === 0) return;
    const withDatabase = this.widgetSources.size > 1 || new Set(active.map((f) => f.path)).size > 1;
    const label = bar.createDiv({ cls: "csvd-filter-bar-label" });
    setIcon(label.createSpan({ cls: "csvd-filter-bar-icon" }), "filter");
    label.createSpan({ text: "Filtered by" });
    const chips = bar.createDiv({ cls: "csvd-filter-chips" });
    for (const f of active) {
      for (const v of f.values) {
        const text = chipText(f, v, withDatabase);
        const chip = chips.createEl("button", {
          cls: "csvd-filter-chip",
          attr: { "aria-label": `Remove filter ${text}` },
        });
        chip.createSpan({ cls: "csvd-filter-chip-text", text });
        setIcon(chip.createSpan({ cls: "csvd-filter-chip-remove" }), "x");
        chip.addEventListener("click", () =>
          this.setFilters(removeFilterValue(this.crossFilter, f, v.value)),
        );
      }
    }
    for (const f of searching) {
      const text = `Search: “${f.text.trim()}”`;
      const chip = chips.createEl("button", {
        cls: "csvd-filter-chip",
        attr: { "aria-label": `Remove filter ${text}` },
      });
      chip.createSpan({ cls: "csvd-filter-chip-text", text });
      setIcon(chip.createSpan({ cls: "csvd-filter-chip-remove" }), "x");
      chip.addEventListener("click", () => {
        this.searches.delete(f.id);
        void this.render();
      });
    }
    const clearAll = bar.createEl("button", { cls: "csvd-filter-clear", text: "Clear all" });
    clearAll.addEventListener("click", () => {
      // Clear all empties the search fields with filter: on too.
      for (const f of this.searchFilters) this.searches.delete(f.id);
      this.setFilters([]);
    });
  }

  /** Lets `where` filters name linked records (`Brand = Nonna Rosa Pasta`). */
  private async filterOptions(src: Source): Promise<AggregateOptions> {
    const titles = new Map<string, Map<string, string> | null>();
    for (const f of src.db.schema.fields)
      if (f.type === "relation") titles.set(f.key, await this.relationTitles(f, src));
    // Lookups read the databases their relations link to, loaded once here.
    const targets = new Map<string, Database>();
    for (const f of src.db.schema.fields) {
      const rel = f.type === "lookup" ? lookupRelation(src.db, f) : undefined;
      const target = rel?.relation?.target;
      if (!rel || !target || targets.has(rel.key)) continue;
      try {
        targets.set(rel.key, (await this.source(target, src.file)).db);
      } catch {
        // A missing target leaves the lookup without values.
      }
    }
    return {
      relationTitles: (f) => titles.get(f.key),
      lookups: lookupResolver(src.db, (rel) => targets.get(rel.key) ?? null),
      locale: this.ctx().locale,
    };
  }

  private renderMetric(
    card: HTMLElement,
    w: WidgetBlock,
    title: string,
    src: Source,
    opts: AggregateOptions,
  ): void {
    const ctx = this.ctx();
    const res = aggregate(src.db, w.props.value, w.props.where, opts);
    this.header(card, title, w.props.icon);
    card.createDiv({ cls: "csvd-metric-value", text: formatResult(res, ctx) });
    card.createDiv({ cls: "csvd-widget-caption", text: w.props.caption ?? this.caption(res, src) });
    clickable(card, this.tableLabel(src), (evt) => this.openSource(src, "table", evt));
  }

  private caption(res: AggregateResult, src: Source): string {
    const nf = new Intl.NumberFormat(this.ctx().locale);
    const noun = res.total === 1 ? "record" : "records";
    if (res.op === "count")
      return res.filtered
        ? `of ${nf.format(res.total)} ${noun} in ${src.name}`
        : `${noun} in ${src.name}`;
    const what = `${OP_LABEL[res.op] ?? res.op} of ${res.field ? fieldLabel(res.field) : "values"}`;
    return res.filtered
      ? `${what} · ${nf.format(res.matched)} of ${nf.format(res.total)} ${noun}`
      : what;
  }

  /** ID → record title of a relation's target database, for labels. */
  private async relationTitles(
    field: FieldSchema,
    src: Source,
  ): Promise<Map<string, string> | null> {
    if (field.type !== "relation" || !field.relation?.target) return null;
    try {
      const target = await this.source(field.relation.target, src.file);
      const map = new Map<string, string>();
      const show = field.relation.displayField;
      for (let r = 0; r < target.db.size; r++)
        map.set(target.db.idOf(r).trim(), target.db.title(r, this.ctx(), show));
      return map;
    } catch {
      return null;
    }
  }

  private async renderChart(
    card: HTMLElement,
    w: WidgetBlock,
    title: string,
    src: Source,
    opts: AggregateOptions,
  ): Promise<void> {
    const ctx = this.ctx();
    const limit = Number(w.props.limit) || 8;
    const res = groupBy(
      src.db,
      {
        group: w.props.group ?? w.props.by ?? "",
        value: w.props.value,
        where: w.props.where,
        limit,
        ...opts,
      },
      ctx,
    );
    const titles = await this.relationTitles(res.field, src);
    const groups: Group[] = res.groups.map((g) => ({ ...g, label: titles?.get(g.key) ?? g.label }));
    const shown = groups.reduce((s, g) => s + g.value, 0);
    if (res.hidden > 0 && (res.op === "count" || res.op === "sum") && res.total > shown) {
      groups.push({
        key: "__other__",
        label: `Other (${res.hidden})`,
        value: res.total - shown,
        color: "gray",
      });
    }
    const colors = groups.map((g, i) =>
      g.key === "" ? "gray" : (g.color ?? PALETTE[i % PALETTE.length]),
    );
    const fmt = (n: number) => formatNumber(n, res.valueField, ctx);

    const head = this.header(card, title, w.props.icon);
    const kind = (w.props.type ?? "bar").toLowerCase();
    // With clickable filters, a click on a group filters; the table opens from the head.
    const filtering = filterEnabled(w.props.filter);
    if (filtering) this.tableAction(head, src);
    else clickable(card, this.tableLabel(src), (evt) => this.openSource(src, "table", evt));
    const anyActive = filtering && this.hasFilterOn(src, res.field);
    const fieldName = fieldLabel(res.field);
    /** Makes a group's element a filter (not the "Other" group). */
    const filterable = (el: Element, g: Group) => {
      if (!filtering || g.key === "__other__") return;
      const on = this.valueActive(src, res.field, g.key);
      el.toggleClass("is-dimmed", anyActive && !on);
      filterControl(el, `${fieldName}: ${g.label}`, on, () =>
        this.toggleValue(src, res.field, g.key, g.label),
      );
    };
    if (groups.length === 0) {
      card.createDiv({ cls: "csvd-widget-caption", text: "No records" });
      return;
    }

    if (kind === "donut" || kind === "pie") {
      card.addClass("csvd-chart-donut");
      const body = card.createDiv({ cls: "csvd-donut-body" });
      const figure = body.createDiv({ cls: "csvd-donut" });
      const total = groups.reduce((s, g) => s + Math.max(0, g.value), 0);
      const svg = figure.createSvg("svg", {
        cls: "csvd-donut-svg",
        attr: { viewBox: "0 0 42 42", role: "img", "aria-label": title },
      });
      const circle = { cx: "21", cy: "21", r: "15.9155", fill: "none" };
      svg.createSvg("circle", { cls: "csvd-donut-track", attr: circle });
      let offset = 0;
      groups.forEach((g, i) => {
        const pct = total > 0 ? (Math.max(0, g.value) / total) * 100 : 0;
        if (pct <= 0) return;
        const seg = svg.createSvg("circle", {
          cls: ["csvd-donut-segment", `csvd-color-${colors[i]}`],
          attr: {
            ...circle,
            "stroke-dasharray": `${pct} ${100 - pct}`,
            "stroke-dashoffset": String(25 - offset),
          },
        });
        seg.createSvg("title").textContent = `${g.label}: ${fmt(g.value)}`;
        if (filtering && g.key !== "__other__") {
          // Segments filter by click or tap; the legend below is the keyboard path.
          const on = this.valueActive(src, res.field, g.key);
          seg.addClass("csvd-filter-value");
          seg.toggleClass("is-active", on);
          seg.toggleClass("is-dimmed", anyActive && !on);
          seg.addEventListener("click", (evt) => {
            evt.stopPropagation();
            this.toggleValue(src, res.field, g.key, g.label);
          });
        }
        offset += pct;
      });
      const center = figure.createDiv({ cls: "csvd-donut-center" });
      center.createDiv({ cls: "csvd-donut-total", text: fmt(res.total) });
      center.createDiv({
        cls: "csvd-donut-label",
        text: res.op === "count" ? (res.total === 1 ? "record" : "records") : "total",
      });

      const legend = body.createDiv({ cls: "csvd-legend" });
      groups.forEach((g, i) => {
        const item = legend.createDiv({ cls: "csvd-legend-item" });
        item.createSpan({ cls: `csvd-swatch csvd-color-${colors[i]}` });
        item.createSpan({ cls: "csvd-legend-label", text: g.label });
        item.createSpan({ cls: "csvd-legend-value", text: fmt(g.value) });
        filterable(item, g);
      });
      return;
    }

    card.addClass("csvd-chart-bar");
    const max = Math.max(...groups.map((g) => g.value), 0);
    const bars = card.createDiv({ cls: "csvd-bars" });
    groups.forEach((g, i) => {
      const row = bars.createDiv({ cls: "csvd-bar-row" });
      row.createDiv({ cls: "csvd-bar-label", text: g.label, attr: { title: g.label } });
      const track = row.createDiv({ cls: "csvd-bar-track" });
      const fill = track.createDiv({ cls: `csvd-bar-fill csvd-color-${colors[i]}` });
      fill.setCssProps({
        "--csvd-bar-size": `${max > 0 ? Math.max(0, (g.value / max) * 100) : 0}%`,
      });
      row.createDiv({ cls: "csvd-bar-value", text: fmt(g.value) });
      filterable(row, g);
    });
  }

  private async renderList(
    card: HTMLElement,
    w: WidgetBlock,
    title: string,
    src: Source,
    opts: AggregateOptions,
  ): Promise<void> {
    const ctx = this.ctx();
    const { db } = src;
    const grouped = !!w.props.group?.trim();
    // A grouped list shows up to 10 records per group, a plain one 5.
    const limit = Number(w.props.limit) || (grouped ? 10 : 5);
    const res = topRecords(db, {
      ...opts,
      sort: w.props.sort,
      limit: grouped ? Infinity : limit,
      show: w.props.show ?? w.props.columns,
      where: w.props.where,
    });
    const head = this.header(card, title, w.props.icon);
    this.tableAction(head, src);

    if (res.rows.length === 0) {
      card.createDiv({ cls: "csvd-widget-caption", text: "No records" });
      return;
    }
    const item = await this.listItems(w, src, res.columns, opts);

    if (grouped) {
      const groups = await this.groupsOf(w, src, res.rows, opts);
      const id = this.widgetId(w, src, title);
      const wrap = card.createDiv({ cls: "csvd-list-groups" });
      for (const g of groups) {
        const gid = `${id}\n${g.key}`;
        const folded = this.folded?.has(gid) ?? false;
        const section = wrap.createDiv({ cls: "csvd-list-group" });
        section.toggleClass("is-collapsed", folded);
        if (g.color) section.dataset.color = g.color;
        const toggle = section.createEl("button", {
          cls: "csvd-list-group-head",
          attr: { type: "button", "aria-expanded": String(!folded) },
        });
        setIcon(
          toggle.createSpan({ cls: "csvd-list-group-chevron" }),
          folded ? "chevron-right" : "chevron-down",
        );
        toggle.createSpan({ cls: "csvd-list-group-dot" });
        toggle.createSpan({ cls: "csvd-list-group-title", text: g.label });
        toggle.createSpan({ cls: "csvd-count", text: String(g.rows.length) });
        toggle.addEventListener("click", () => {
          this.folded?.toggle(gid);
          void this.render();
        });
        if (folded) continue;
        const list = section.createDiv({ cls: "csvd-list" });
        const all = this.expanded.has(gid);
        const shown = all ? g.rows : g.rows.slice(0, limit);
        for (const row of shown) item(list, row);
        if (shown.length < g.rows.length) {
          const more = section.createEl("button", {
            cls: "csvd-list-more",
            text: `+ ${g.rows.length - shown.length} more`,
            attr: { type: "button" },
          });
          more.addEventListener("click", () => {
            this.expanded.add(gid);
            void this.render();
          });
        }
      }
      return;
    }

    const list = card.createDiv({ cls: "csvd-list" });
    for (const row of res.rows) item(list, row);
    if (res.matched > res.rows.length) {
      card.createDiv({
        cls: "csvd-widget-caption",
        text: `${res.rows.length} of ${new Intl.NumberFormat(ctx.locale).format(res.matched)} ${src.name.toLowerCase()}`,
      });
    }
  }

  /**
   * `[!board]`: the groups of a field as columns of cards (title and the
   * `show` fields). Dragging a card to another column changes the field,
   * unless `move: off` or the field can't change that way (a lookup).
   */
  private async renderBoardWidget(
    card: HTMLElement,
    w: WidgetBlock,
    title: string,
    src: Source,
    opts: AggregateOptions,
  ): Promise<void> {
    const ctx = this.ctx();
    const { db, file } = src;
    const res = topRecords(db, {
      ...opts,
      sort: w.props.sort,
      limit: Infinity,
      show: w.props.show ?? w.props.columns,
      where: w.props.where,
    });
    const head = this.header(card, title, w.props.icon);
    this.tableAction(head, src);
    const groups = await this.groupsOf(w, src, res.rows, opts);
    const key = findField(db, w.props.group ?? "") ?? "";
    const field = db.field(key);
    const id = this.widgetId(w, src, title);
    const columns = res.columns.filter((k) => k !== key);
    const relations = new Map<string, Map<string, string> | null>();
    for (const k of columns) {
      const f = db.field(k);
      if (f) relations.set(k, await this.relationTitles(f, src));
    }
    const movable =
      !!field &&
      canMoveBetweenGroups(field) &&
      !/^(off|no|false)$/i.test(w.props.move?.trim() ?? "");
    const limit = Number(w.props.limit) || 20;
    const destroy = renderBoard(card, {
      groups,
      limit,
      expanded: (g) => this.expanded.has(`${id}\n${g}`),
      onMore: (g) => {
        this.expanded.add(`${id}\n${g}`);
        void this.render();
      },
      collapsed: (g) => this.folded?.has(`${id}\n${g}`) ?? false,
      onToggle: (g) => {
        this.folded?.toggle(`${id}\n${g}`);
        void this.render();
      },
      name: (row) => db.title(row, ctx),
      card: (row, el) => {
        el.createDiv({ cls: "csvd-board-card-title", text: db.title(row, ctx) });
        for (const k of columns) {
          const f = db.field(k);
          const text = this.cellText(k, f, row, db.get(row, k), relations.get(k), opts);
          if (text)
            el.createDiv({
              cls: "csvd-board-card-field",
              text,
              attr: { title: f ? fieldLabel(f) : k },
            });
        }
      },
      open: (row, evt) => this.openDatabase(file, "card", evt, db.idOf(row)),
      move:
        movable && field
          ? (row, from, to) => {
              const value = movedValue(field, db.get(row, key), from, to);
              if (value === null) return;
              const target = groups.find((g) => g.key === to)?.label ?? to;
              void changeValue(
                this.plugin,
                file,
                db,
                row,
                key,
                value,
                `“${db.title(row, ctx)}” moved to ${target}`,
              ).then(() => this.render());
            }
          : undefined,
    });
    this.building?.register(destroy);
    card.toggleClass("can-move", movable);
  }

  /**
   * `[!flow]`: the records as boxes in steps along a relation within the
   * database (or the rows of a connections table), from `start` when set.
   * Records the clickable filters leave out are faint (`unmatched: hide`:
   * not shown).
   */
  private async renderFlowWidget(
    card: HTMLElement,
    w: WidgetBlock,
    title: string,
    src: Source,
    opts: AggregateOptions,
  ): Promise<void> {
    const ctx = this.ctx();
    const { db, file } = src;
    const s = readFlowSettings(w.props);
    const head = this.header(card, title, w.props.icon);
    this.tableAction(head, src);

    let edges: FlowEdge[];
    let ids = filterRows(db, s.edges ? undefined : w.props.where, {
      ...opts,
      only: undefined,
    }).map((r) => db.idOf(r));
    if (s.edges) {
      const table = await this.source(s.edges, file);
      const rows = filterRows(table.db, w.props.where, await this.filterOptions(table));
      edges = tableEdges(db, table.db, rows, s);
    } else {
      const key = findField(db, s.relation ?? "");
      const target = key ? db.field(key)?.relation?.target : undefined;
      const self = !!target && this.plugin.store.resolveRelation(file, target)?.path === file.path;
      edges = relationEdges(db, s.relation ?? "", s.reverse, self);
    }
    if (s.start) {
      const row = findRecord(db, s.start);
      if (row < 0) throw new WidgetError(`No record “${s.start}” in ${src.name}`);
      const around = neighborhood(edges, db.idOf(row), s.depth);
      ids = ids.filter((id) => around.has(id));
    }
    const only = opts.only;
    const passes = (id: string) => !only || only.has(db.rowById(id));
    if (only && s.unmatched === "hide") ids = ids.filter(passes);

    const colorKey = s.color ? findField(db, s.color) : null;
    if (s.color && colorKey === null) throw new WidgetError(`Unknown field “${s.color}”`);
    const colorField = colorKey ? db.field(colorKey) : undefined;
    const showKey = s.show ? findField(db, s.show) : colorKey;
    if (s.show && showKey === null) throw new WidgetError(`Unknown field “${s.show}”`);
    const showField = showKey ? db.field(showKey) : undefined;
    const titles = showField ? await this.relationTitles(showField, src) : null;

    renderFlow(card, {
      layout: layoutFlow(ids, edges),
      start: s.start ? db.idOf(findRecord(db, s.start)) : undefined,
      maxHeight: s.height,
      box: (id) => {
        const row = db.rowById(id);
        const value = colorKey ? db.get(row, colorKey).trim() : "";
        const color = colorField?.options?.find(
          (o) => normalizeText(o.value) === normalizeText(value),
        )?.color;
        const sub = showKey
          ? this.cellText(showKey, showField, row, db.get(row, showKey), titles, opts)
          : "";
        return {
          label: db.title(row, ctx),
          ...(sub ? { sub } : {}),
          ...(color ? { color } : {}),
          ...(passes(id) ? {} : { dimmed: true }),
        };
      },
      open: (id, evt) => this.openDatabase(file, "card", evt, id),
    });
  }

  /** A stable id of a widget, for its folded and expanded groups. */
  private widgetId(w: WidgetBlock, src: Source, title: string): string {
    return `${w.type}\n${src.file.path}\n${title}\n${w.props.group ?? ""}`;
  }

  /**
   * The groups of a grouped list or a board (`group:`), with `group-sort:`
   * ordering groups of linked records by a field of the linked record and
   * `empty: hide` leaving out records without a value.
   */
  private async groupsOf(
    w: WidgetBlock,
    src: Source,
    rows: number[],
    opts: AggregateOptions,
  ): Promise<RecordGroup[]> {
    const name = w.props.group ?? "";
    if (!name.trim()) throw new WidgetError("Add “group: Field”");
    const key = findField(src.db, name);
    if (key === null) throw new WidgetError(`Unknown field “${name.trim()}”`);
    let order: ((id: string) => SortKey) | undefined;
    const by = w.props["group-sort"]?.trim();
    const own = src.db.field(key);
    const relation = own?.type === "lookup" ? undefined : own;
    if (by && relation?.type === "relation" && relation.relation?.target) {
      const target = await this.source(relation.relation.target, src.file);
      const sortKey = findField(target.db, by);
      if (sortKey === null) throw new WidgetError(`Unknown field “${by}” in ${target.name}`);
      const targetOpts = await this.filterOptions(target);
      order = (id) => {
        const r = target.db.rowById(id);
        return r < 0 ? "" : recordSortKey(target.db, r, sortKey, targetOpts);
      };
    }
    return groupRecords(src.db, rows, key, {
      ...opts,
      ctx: this.ctx(),
      order,
      hideEmpty: /^(hide|no|off|false)$/i.test(w.props.empty?.trim() ?? ""),
      first: (w.props.order ?? "")
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean),
    }).groups;
  }

  /** Renders one record of a list: its title and the `show` columns (choices as filter chips). */
  private async listItems(
    w: WidgetBlock,
    src: Source,
    columnKeys: string[],
    opts: AggregateOptions,
  ): Promise<(list: HTMLElement, row: number) => void> {
    const ctx = this.ctx();
    const { db, file } = src;
    const filtering = filterEnabled(w.props.filter);
    const columns = columnKeys.map((key) => ({ key, field: db.field(key) }));
    const relations = new Map<string, Map<string, string> | null>();
    for (const c of columns)
      if (c.field) relations.set(c.key, await this.relationTitles(c.field, src));
    return (list, row) => {
      const item = list.createDiv({ cls: "csvd-list-item" });
      const name = db.title(row, ctx);
      clickable(item, `Open ${name}`, (evt) => this.openDatabase(file, "card", evt, db.idOf(row)));
      item.createDiv({ cls: "csvd-list-title", text: name });
      const cells = item.createDiv({ cls: "csvd-list-cells" });
      for (const c of columns) {
        const raw = db.get(row, c.key);
        const titles = relations.get(c.key);
        if (filtering && c.field && FILTER_TYPES.has(c.field.type) && raw.trim()) {
          this.listFilterValues(cells, src, c.field, raw, titles);
          continue;
        }
        const text = this.cellText(c.key, c.field, row, raw, titles, opts);
        if (!text) continue;
        cells.createSpan({
          cls: "csvd-list-cell",
          text,
          attr: { title: c.field ? fieldLabel(c.field) : c.key },
        });
      }
    };
  }

  /** A field of a record as text: lookups' values, linked records' names, formatted values. */
  private cellText(
    key: string,
    field: FieldSchema | undefined,
    row: number,
    raw: string,
    titles: Map<string, string> | null | undefined,
    opts: AggregateOptions,
  ): string {
    const ctx = this.ctx();
    const lookup = field?.type === "lookup" ? opts.lookups?.(field, row) : null;
    if (lookup) return lookup.values.map((v) => displayValue(v, lookup.field, ctx) || v).join(", ");
    if (titles)
      return splitList(raw)
        .map((v) => titles.get(v) ?? v)
        .join(", ");
    return field ? displayValue(raw, field, ctx) : raw;
  }

  /** "Open Orders as table", or "Open “Open orders” as table" with a view. */
  private tableLabel(src: Source): string {
    return src.view ? `Open “${src.view.name}” as table` : `Open ${src.name} as table`;
  }

  /** The "Open as table" button in a widget's head (a view brings its own buttons). */
  private tableAction(head: HTMLElement, src: Source): void {
    if (src.view) return;
    const more = head.createEl("button", {
      cls: "clickable-icon csvd-widget-head-action",
      attr: { "aria-label": `Open ${src.name} as table` },
    });
    setIcon(more, "table");
    more.addEventListener("click", (evt) => {
      evt.stopPropagation();
      this.openSource(src, "table", evt);
    });
  }

  /** Values of a choice, yes/no or relation column in a list, each a filter chip. */
  private listFilterValues(
    cells: HTMLElement,
    src: Source,
    field: FieldSchema,
    raw: string,
    titles: Map<string, string> | null | undefined,
  ): void {
    const multi =
      field.type === "multiselect" || (field.type === "relation" && !!field.relation?.multiple);
    const values = multi ? splitList(raw) : [raw.trim()];
    const ctx = this.ctx();
    for (const value of values) {
      const label = titles?.get(value) ?? (displayValue(value, field, ctx) || value);
      const chip = cells.createSpan({
        cls: "csvd-list-cell csvd-list-chip",
        text: label,
        attr: { title: fieldLabel(field) },
      });
      filterControl(
        chip,
        `${fieldLabel(field)}: ${label}`,
        this.valueActive(src, field, value),
        () => this.toggleValue(src, field, value, label),
      );
    }
  }

  // --- Filter widget ---------------------------------------------------------

  /**
   * The field a filter widget offers (`field:`): a column, or a lookup typed
   * like the linked field. `cells` reads a lookup's values per record.
   */
  private async filterField(
    w: WidgetBlock,
    src: Source,
  ): Promise<{ field: FieldSchema; cells?: (row: number) => string[] }> {
    const name = w.props.field ?? "";
    if (!name.trim()) throw new WidgetError("Add “field: …”");
    const key = findField(src.db, name);
    if (key === null) throw new WidgetError(`Unknown field “${name.trim()}”`);
    const own = src.db.field(key);
    if (own?.type === "lookup") {
      const relation = lookupRelation(src.db, own);
      const target = relation?.relation?.target;
      let linked: FieldSchema | undefined;
      try {
        if (target)
          linked = (await this.source(target, src.file)).db.field(own.lookup?.field ?? "");
      } catch {
        // A missing database: the lookup offers no values.
      }
      const { lookups } = await this.filterOptions(src);
      return {
        field: lookupFilterField(own, relation, linked),
        cells: (row) => lookups?.(own, row)?.values ?? [],
      };
    }
    if (!src.db.header.includes(key))
      throw new WidgetError(`“${name.trim()}” isn't stored in the file and can't filter`);
    return {
      field: own ?? { key, type: "text", visible: { table: true, form: true, card: true } },
    };
  }

  /** Sets the `default:` values of the filter widgets (fields already filtered keep theirs). */
  private async applyDefaults(blocks: DashboardBlock[], from: TFile): Promise<void> {
    let state = this.crossFilter;
    for (const b of blocks) {
      if (b.kind !== "widget" || b.type !== "filter" || b.error) continue;
      const defaults = parseDefaults(b.props.default);
      if (defaults.length === 0) continue;
      try {
        const src = await this.source(b.props.source, from);
        const { field, cells } = await this.filterField(b, src);
        const titles = await this.relationTitles(field, src);
        const choices = filterChoices(src.db, field, { titles, ctx: this.ctx(), cells });
        state = withDefaults(
          state,
          this.filterTarget(src, field),
          defaultValues(defaults, choices, field),
          allowsMultiple(b.props.multiple),
        );
      } catch {
        // The widget itself shows what is wrong.
      }
    }
    this.crossFilter = state;
  }

  /** `[!filter]`: the values of a field as buttons that set the clickable filters. */
  private async renderFilter(
    card: HTMLElement,
    w: WidgetBlock,
    title: string,
    src: Source,
    opts: AggregateOptions,
  ): Promise<void> {
    const { field, cells } = await this.filterField(w, src);
    const ctx = this.ctx();
    const nf = new Intl.NumberFormat(ctx.locale);
    const rows =
      w.props.where || opts.only ? new Set(filterRows(src.db, w.props.where, opts)) : undefined;
    const titles = await this.relationTitles(field, src);
    const choices = filterChoices(src.db, field, { rows, titles, ctx, cells });
    const multiple = allowsMultiple(w.props.multiple);
    const target = this.filterTarget(src, field);

    const head = this.header(card, w.title || fieldLabel(field), w.props.icon);
    this.tableAction(head, src);
    if (choices.length === 0) {
      card.createDiv({ cls: "csvd-widget-caption", text: "No values" });
      return;
    }

    const id = `${src.file.path}\n${field.key}\n${title}`;
    const chosen = (value: string) => this.valueActive(src, field, value);
    const all = this.expanded.has(id);
    const { shown, hidden } = all
      ? { shown: choices, hidden: 0 }
      : visibleChoices(choices, choiceLimit(w.props.limit), (c) => chosen(c.value));
    const anyActive = this.hasFilterOn(src, field);

    const group = card.createDiv({
      cls: "csvd-filter-buttons",
      attr: { role: "group", "aria-label": title },
    });
    const button = (cls: string, pressed: boolean | null, label: string) => {
      const b = group.createEl("button", { cls: `csvd-filter-button ${cls}`.trim() });
      if (pressed !== null) {
        b.toggleClass("is-active", pressed);
        b.setAttr("aria-pressed", pressed ? "true" : "false");
      }
      b.setAttr("aria-label", label);
      return b;
    };

    const allButton = button("csvd-filter-all", !anyActive, `All ${fieldLabel(field)}`);
    allButton.setText("All");
    allButton.addEventListener("click", () => {
      if (anyActive) this.setFilters(clearField(this.crossFilter, target));
    });

    for (const c of shown) {
      const on = chosen(c.value);
      const b = button(
        c.count === 0 && !on ? "is-empty" : "",
        on,
        `${fieldLabel(field)}: ${c.label} (${nf.format(c.count)})`,
      );
      if (c.color) b.createSpan({ cls: `csvd-swatch csvd-color-${c.color}` });
      b.createSpan({ cls: "csvd-filter-button-label", text: c.label });
      b.createSpan({ cls: "csvd-filter-button-count", text: nf.format(c.count) });
      b.addEventListener("click", () =>
        this.setFilters(
          chooseValue(
            this.crossFilter,
            target,
            { value: c.value, label: c.label },
            field,
            multiple,
          ),
        ),
      );
    }

    if (hidden > 0 || (all && choices.length > choiceLimit(w.props.limit))) {
      const more = button(
        "csvd-filter-more",
        null,
        all ? "Show fewer values" : `Show ${hidden} more values`,
      );
      more.setText(all ? "Fewer" : `More (${nf.format(hidden)})…`);
      more.addEventListener("click", () => {
        if (all) this.expanded.delete(id);
        else this.expanded.add(id);
        void this.render();
      });
    }
  }

  private renderProgress(
    card: HTMLElement,
    w: WidgetBlock,
    title: string,
    src: Source,
    opts: AggregateOptions,
  ): void {
    const ctx = this.ctx();
    const value = aggregate(src.db, w.props.value, w.props.where, opts);
    const fixed = goalNumber(w.props.goal);
    let goal: number | null;
    let goalText: string;
    if (fixed !== null) {
      goal = fixed;
      goalText = formatNumber(
        fixed,
        value.op === "count" || value.op === "unique" ? undefined : value.field,
        ctx,
      );
    } else {
      // Without a goal: the same value over all records (e.g. closed of all tickets).
      const goalRes = aggregate(
        src.db,
        w.props.goal || (value.op === "count" ? "count" : w.props.value),
        undefined,
        opts,
      );
      goal = goalRes.value;
      goalText = formatResult(goalRes, ctx);
    }
    const v = value.value ?? 0;
    const ratio = goal && goal > 0 ? v / goal : 0;
    const pct = Math.round(ratio * 100);

    this.header(card, title, w.props.icon);
    const line = card.createDiv({ cls: "csvd-progress-line" });
    line.createSpan({ cls: "csvd-progress-value", text: formatResult(value, ctx) });
    line.createSpan({ cls: "csvd-progress-goal", text: `of ${goalText}` });
    line.createSpan({ cls: "csvd-progress-pct", text: `${pct} %` });
    const track = card.createDiv({
      cls: "csvd-progress-track",
      attr: {
        role: "progressbar",
        "aria-valuemin": "0",
        "aria-valuemax": "100",
        "aria-valuenow": String(pct),
      },
    });
    const fill = track.createDiv({ cls: `csvd-progress-fill${ratio >= 1 ? " is-complete" : ""}` });
    fill.setCssProps({ "--csvd-bar-size": `${Math.max(0, Math.min(100, ratio * 100))}%` });
    if (w.props.caption) card.createDiv({ cls: "csvd-widget-caption", text: w.props.caption });
    clickable(card, this.tableLabel(src), (evt) => this.openSource(src, "table", evt));
  }
}
