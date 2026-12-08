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
import { isCsv } from "../data/store";
import type CsvDashboardPlugin from "../plugin";
import { displayValue, FormatContext, splitList } from "../schema/format";
import { CHOICE_COLORS, FieldSchema, fieldLabel, ViewMode } from "../schema/types";
import { VIEW_TYPE_DASHBOARD } from "../settings/settings";
import {
  aggregate,
  AggregateOptions,
  AggregateResult,
  formatNumber,
  formatResult,
  goalNumber,
  Group,
  groupBy,
  topRecords,
  WidgetError,
} from "./aggregate";
import {
  DatabaseEntry,
  DashboardBlock,
  linkText,
  parseDashboard,
  stripFrontmatter,
  WidgetBlock,
} from "./parse";
import { showAsNote } from "./switch";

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

export class DashboardView extends TextFileView {
  private renderId = 0;
  private renderChild: Component | null = null;
  private unsubscribe: (() => void) | null = null;
  /** Databases loaded during one render, by path. */
  private loading = new Map<string, Promise<Database>>();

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
    this.data = data;
    void this.render();
  }

  clear(): void {
    this.renderId++;
    this.contentEl.empty();
    if (this.renderChild) this.removeChild(this.renderChild);
    this.renderChild = null;
  }

  async onOpen(): Promise<void> {
    await super.onOpen();
    this.unsubscribe = this.plugin.store.onChange(() => void this.render());
  }

  async onClose(): Promise<void> {
    this.unsubscribe?.();
    this.unsubscribe = null;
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
    const child = new Component();
    this.addChild(child);
    const root = createDiv({ cls: "csvd-dashboard" });

    try {
      const blocks = parseDashboard(stripFrontmatter(this.data ?? ""));
      if (blocks.length === 0) {
        const empty = root.createDiv({ cls: "csvd-dashboard-empty" });
        setIcon(empty.createDiv({ cls: "csvd-dashboard-empty-icon" }), "layout-dashboard");
        empty.createDiv({
          text: "This dashboard is empty. Open it as a note to add databases and widgets.",
        });
      }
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
    const scroll = this.contentEl.scrollTop;
    this.contentEl.empty();
    this.contentEl.appendChild(root);
    this.contentEl.scrollTop = scroll;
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
    const { file, db } = src;
    const mode = row.openAs ?? this.plugin.settings.defaultView;
    clickable(tile, `Open ${row.name}`, (evt) => this.openDatabase(file, mode, evt));

    setIcon(tile.createDiv({ cls: "csvd-db-tile-icon" }), row.icon || db.schema.icon || "table-2");
    const text = tile.createDiv({ cls: "csvd-db-tile-text" });
    text.createDiv({ cls: "csvd-db-tile-name", text: row.name });
    text.createDiv({
      cls: "csvd-db-tile-count",
      text: `${new Intl.NumberFormat(this.ctx().locale).format(db.size)} ${db.size === 1 ? "record" : "records"}`,
    });

    const actions = tile.createDiv({ cls: "csvd-db-tile-actions" });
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
      const src = await this.source(w.props.source, from);
      const title = w.title || src.name;
      const opts = await this.filterOptions(src);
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
        case "progress":
          this.renderProgress(card, w, title, src, opts);
          break;
      }
    } catch (e) {
      card.remove();
      this.errorCard(grid, e, w.title);
    }
  }

  private header(card: HTMLElement, title: string, icon?: string): HTMLElement {
    const head = card.createDiv({ cls: "csvd-widget-head" });
    if (icon) setIcon(head.createSpan({ cls: "csvd-widget-icon" }), icon);
    head.createSpan({ cls: "csvd-widget-title", text: title });
    return head;
  }

  /** Lets `where` filters name linked records (`Brand = Nonna Rosa Pasta`). */
  private async filterOptions(src: Source): Promise<AggregateOptions> {
    const titles = new Map<string, Map<string, string> | null>();
    for (const f of src.db.schema.fields)
      if (f.type === "relation") titles.set(f.key, await this.relationTitles(f, src));
    return { relationTitles: (f) => titles.get(f.key) };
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
    clickable(card, `Open ${src.name} as table`, (evt) =>
      this.openDatabase(src.file, "table", evt),
    );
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

    this.header(card, title, w.props.icon);
    const kind = (w.props.type ?? "bar").toLowerCase();
    clickable(card, `Open ${src.name} as table`, (evt) =>
      this.openDatabase(src.file, "table", evt),
    );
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
    const { db, file } = src;
    const res = topRecords(db, {
      ...opts,
      sort: w.props.sort,
      limit: Number(w.props.limit) || 5,
      show: w.props.show ?? w.props.columns,
      where: w.props.where,
    });
    const head = this.header(card, title, w.props.icon);
    const more = head.createEl("button", {
      cls: "clickable-icon csvd-widget-head-action",
      attr: { "aria-label": `Open ${src.name} as table` },
    });
    setIcon(more, "table");
    more.addEventListener("click", (evt) => this.openDatabase(file, "table", evt));

    if (res.rows.length === 0) {
      card.createDiv({ cls: "csvd-widget-caption", text: "No records" });
      return;
    }
    const columns = res.columns.map((key) => ({ key, field: db.field(key) }));
    const relations = new Map<string, Map<string, string> | null>();
    for (const c of columns)
      if (c.field) relations.set(c.key, await this.relationTitles(c.field, src));

    const list = card.createDiv({ cls: "csvd-list" });
    for (const row of res.rows) {
      const item = list.createDiv({ cls: "csvd-list-item" });
      const name = db.title(row, ctx);
      clickable(item, `Open ${name}`, (evt) => this.openDatabase(file, "card", evt, db.idOf(row)));
      item.createDiv({ cls: "csvd-list-title", text: name });
      const cells = item.createDiv({ cls: "csvd-list-cells" });
      for (const c of columns) {
        const raw = db.get(row, c.key);
        const titles = relations.get(c.key);
        const text = titles
          ? splitList(raw)
              .map((v) => titles.get(v) ?? v)
              .join(", ")
          : c.field
            ? displayValue(raw, c.field, ctx)
            : raw;
        if (!text) continue;
        cells.createSpan({
          cls: "csvd-list-cell",
          text,
          attr: { title: c.field ? fieldLabel(c.field) : c.key },
        });
      }
    }
    if (res.matched > res.rows.length) {
      card.createDiv({
        cls: "csvd-widget-caption",
        text: `${res.rows.length} of ${new Intl.NumberFormat(ctx.locale).format(res.matched)} ${src.name.toLowerCase()}`,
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
    clickable(card, `Open ${src.name} as table`, (evt) =>
      this.openDatabase(src.file, "table", evt),
    );
  }
}
