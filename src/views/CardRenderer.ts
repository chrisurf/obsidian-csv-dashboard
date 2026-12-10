/**
 * The card view: one record as a calm, read-only profile — image, title,
 * fields in the form's sections, media, and the records linking to it.
 */

import { setIcon } from "obsidian";
import { hasLookupValue, renderChip, renderLookup, renderValue } from "../ui/display";
import { renderMedia } from "../ui/media";
import { hiddenFieldKeys, sectionVisible } from "../schema/conditions";
import { displayValue, splitList } from "../schema/format";
import { FieldSchema, fieldLabel, MEDIA_TYPES } from "../schema/types";
import { ViewContext } from "./context";
import { linkExisting, unlink } from "./linkFromCard";
import { backlinkTitle } from "../data/linkRecords";
import { edgesFromLinks, layoutFlow, neighborhood } from "../data/flow";
import { renderFlow } from "../ui/flow";
import {
  buildGraph,
  GraphSource,
  layoutGraph,
  neighborhood as graphNeighborhood,
  nodeId,
} from "../data/graph";
import { renderGraph } from "../ui/graph";
import { GRAPH_COLORS } from "../dashboard/graphWidget";
import { FoldedGroups } from "../ui/folded";

export function renderCard(ctx: ViewContext, parent: HTMLElement, row: number): void {
  const { db } = ctx;
  const card = parent.createDiv({ cls: "csvd-card" });
  const schema = db.schema;
  const valueOf = (key: string) => db.get(row, key);
  // Fields in sections whose condition does not hold are not shown.
  const hidden = hiddenFieldKeys(schema, valueOf);

  // --- Header -----------------------------------------------------------------
  const hero = card.createDiv({ cls: "csvd-card-hero" });
  const title = db.title(row, ctx.fmt);
  const imageKey = schema.imageField;
  const imageField = imageKey ? db.field(imageKey) : undefined;
  if (imageField && imageField.visible.card) {
    const frame = hero.createDiv({ cls: "csvd-card-image" });
    renderMedia(ctx.app, frame, db.get(row, imageField.key), ctx.file.path, "image", {
      cls: "csvd-card-img",
      avatar: true,
      fallbackName: title,
    });
  } else if (!imageField) {
    renderMedia(
      ctx.app,
      hero.createDiv({ cls: "csvd-card-image is-avatar-only" }),
      "",
      ctx.file.path,
      "image",
      {
        cls: "csvd-card-img",
        avatar: true,
        fallbackName: title,
      },
    );
  }
  const head = hero.createDiv({ cls: "csvd-card-head" });
  head.createEl("h2", { cls: "csvd-card-title", text: title });
  const subKey = schema.subtitleField;
  const subField = subKey ? db.field(subKey) : undefined;
  if (subField) {
    const v = db.get(row, subField.key);
    const text =
      subField.type === "relation"
        ? linkedNames(ctx, subField, v)
        : displayValue(v, subField, ctx.fmt);
    if (v.trim() && text) head.createDiv({ cls: "csvd-card-subtitle", text });
  }
  // Choice fields as status chips under the title.
  const chips = head.createDiv({ cls: "csvd-chips csvd-card-chips" });
  for (const f of schema.fields) {
    // The subtitle already shows its value.
    if (f.type !== "select" || !f.visible.card || f.key === subKey || hidden.has(f.key)) continue;
    const v = db.get(row, f.key).trim();
    if (v)
      renderChip(chips, v, f.options?.find((o) => o.value === v)?.color).setAttr(
        "aria-label",
        fieldLabel(f),
      );
  }
  if (!chips.childElementCount) chips.remove();

  // --- Sections ------------------------------------------------------------------
  const skip = new Set(
    [schema.titleField, schema.subtitleField, schema.imageField].filter(Boolean),
  );
  for (const section of schema.layout.sections) {
    if (!sectionVisible(section, schema, valueOf)) continue;
    const items = section.items
      .map((it) => ({ it, f: db.field(it.key) }))
      .filter(({ f }) => f && f.visible.card && !skip.has(f.key) && f.type !== "select")
      .filter(({ f }) =>
        f!.type === "lookup"
          ? hasLookupValue(ctx, f!, db.rows[row] ?? [])
          : db.get(row, f!.key).trim() !== "" || f!.type === "boolean",
      );
    if (items.length === 0) continue;
    const sec = card.createDiv({ cls: "csvd-card-section" });
    if (section.title) sec.createDiv({ cls: "csvd-section-title", text: section.title });
    const grid = sec.createDiv({ cls: "csvd-grid" });
    for (const { it, f } of items) {
      const field = f!;
      const media = MEDIA_TYPES.includes(field.type) && field.type !== "file";
      const cell = grid.createDiv({ cls: `csvd-cell csvd-card-field${media ? " is-media" : ""}` });
      cell.dataset.span = String(media ? 12 : it.width);
      cell.setCssProps({ "--csvd-span": String(media ? 12 : it.width) });
      cell.createDiv({ cls: "csvd-label", text: fieldLabel(field) });
      const value = cell.createDiv({ cls: "csvd-value" });
      if (field.type === "lookup") renderLookup(ctx, value, field, db.rows[row] ?? []);
      else renderValue(ctx, value, field, db.get(row, field.key));
    }
  }

  // --- Flow along relations within this database ---------------------------------
  renderFlows(ctx, card, row);

  // --- Records linking here ------------------------------------------------------
  renderBacklinks(ctx, card, row);

  // --- Graph of everything linked, two links around ------------------------------
  renderLocalGraph(ctx, card, row);
}

/**
 * "Graph": the records linked to this one and the ones linked to those —
 * across every database loaded next to this one — as dots and lines, like
 * Obsidian's local graph. Shown when there are at least two links around.
 */
function renderLocalGraph(ctx: ViewContext, parent: HTMLElement, row: number): void {
  if (!ctx.db.schema.idField) return;
  const store = ctx.plugin.store;
  const dbs = [{ file: ctx.file, db: ctx.db }, ...ctx.relatedAll()];
  const sources: GraphSource[] = dbs.map(({ file, db }) => ({
    path: file.path,
    name: db.schema.name ?? file.basename,
    db,
    links: db.schema.fields.flatMap((f) => {
      const target = f.type === "relation" ? f.relation?.target : undefined;
      const to = target ? store.resolveRelation(file, target) : null;
      return to ? [{ key: f.key, label: fieldLabel(f), target: to.path }] : [];
    }),
  }));
  const start = nodeId(ctx.file.path, ctx.db.idOf(row).trim());
  const graph = graphNeighborhood(buildGraph(sources), start, 2, 80);
  if (graph.nodes.length < 3) return;

  const folded = new FoldedGroups(ctx.app, ctx.file.path);
  const id = "graph";
  const sec = parent.createDiv({ cls: "csvd-card-section csvd-card-flow csvd-card-graph" });
  const head = sec.createEl("button", {
    cls: "csvd-section-title csvd-card-flow-head",
    attr: { type: "button" },
  });
  const chevron = head.createSpan({ cls: "csvd-card-flow-chevron" });
  head.createSpan({ text: "Graph" });
  head.createSpan({ cls: "csvd-count", text: String(graph.nodes.length - 1) });
  const show = (open: boolean) => {
    sec.toggleClass("is-collapsed", !open);
    head.setAttr("aria-expanded", String(open));
    setIcon(chevron, open ? "chevron-down" : "chevron-right");
  };
  show(!folded.has(id));
  head.addEventListener("click", () => {
    folded.toggle(id);
    show(!folded.has(id));
  });

  const present = new Set(graph.nodes.map((n) => n.source));
  const legend = sources
    .filter((s) => present.has(s.path))
    .map((s, i) => ({
      source: s.path,
      name: s.name,
      color: GRAPH_COLORS[i % GRAPH_COLORS.length],
    }));
  const byPath = new Map(dbs.map((d) => [d.file.path, d]));
  renderGraph(sec, {
    graph,
    positions: layoutGraph(graph, start),
    legend,
    start,
    height: 340,
    dot: (x) => {
      const node = graph.nodes.find((n) => n.id === x);
      const d = node ? byPath.get(node.source) : undefined;
      return { label: d && node ? d.db.title(node.row, ctx.fmt) : x, source: node?.source ?? "" };
    },
    open: (x) => {
      const node = graph.nodes.find((n) => n.id === x);
      const d = node ? byPath.get(node.source) : undefined;
      if (d && node) ctx.openRecord(d.file, node.recordId, "card");
    },
  });
}

/**
 * "Flow": for each relation within this database (a lesson requires other
 * lessons), the records two steps before and after this one, when there
 * are any. Folded sections stay folded.
 */
function renderFlows(ctx: ViewContext, parent: HTMLElement, row: number): void {
  const { db } = ctx;
  if (!db.schema.idField) return;
  const myId = db.idOf(row);
  const ids = [...Array(db.size).keys()].map((r) => db.idOf(r));
  const color = db.schema.fields.find((f) => f.type === "select" && f.visible.card);
  const folded = new FoldedGroups(ctx.app, ctx.file.path);
  for (const field of db.schema.fields) {
    const target = field.type === "relation" ? field.relation?.target : undefined;
    if (!target || ctx.related(target)?.file.path !== ctx.file.path) continue;
    const edges = edgesFromLinks(ids, (id) => splitList(db.get(db.rowById(id), field.key)));
    const around = neighborhood(edges, myId, 2);
    if (around.size < 2) continue;
    const id = `flow\n${field.key}`;
    const sec = parent.createDiv({ cls: "csvd-card-section csvd-card-flow" });
    const head = sec.createEl("button", {
      cls: "csvd-section-title csvd-card-flow-head",
      attr: { type: "button" },
    });
    const chevron = head.createSpan({ cls: "csvd-card-flow-chevron" });
    head.createSpan({ text: `Flow · ${fieldLabel(field)}` });
    head.createSpan({ cls: "csvd-count", text: String(around.size) });
    const show = (open: boolean) => {
      sec.toggleClass("is-collapsed", !open);
      head.setAttr("aria-expanded", String(open));
      setIcon(chevron, open ? "chevron-down" : "chevron-right");
    };
    show(!folded.has(id));
    head.addEventListener("click", () => {
      folded.toggle(id);
      show(!folded.has(id));
    });
    renderFlow(sec, {
      layout: layoutFlow(
        ids.filter((x) => around.has(x)),
        edges,
      ),
      start: myId,
      maxHeight: 320,
      box: (x) => {
        const r = db.rowById(x);
        const value = color ? db.get(r, color.key).trim() : "";
        const c = color?.options?.find((o) => o.value === value)?.color;
        return {
          label: db.title(r, ctx.fmt),
          ...(value ? { sub: value } : {}),
          ...(c ? { color: c } : {}),
        };
      },
      open: (x) => ctx.openRecord(ctx.file, x, "card"),
    });
  }
}

function renderBacklinks(ctx: ViewContext, parent: HTMLElement, row: number): void {
  const myId = ctx.db.idOf(row);
  if (!ctx.db.schema.idField) return;
  const links = ctx.backlinks();
  for (const link of links) {
    const { db, field, file } = link;
    const self = file.path === ctx.file.path;
    const rows = [...Array(db.size).keys()].filter(
      (r) => !(self && r === row) && splitList(db.get(r, field.key)).includes(myId),
    );
    const sec = parent.createDiv({ cls: "csvd-card-section csvd-backlinks" });
    const head = sec.createDiv({ cls: "csvd-section-title csvd-backlinks-head" });
    setIcon(head.createSpan({ cls: "csvd-backlinks-icon" }), db.schema.icon ?? "link-2");
    const several = links.filter((l) => l.file.path === file.path).length > 1;
    head.createSpan({
      text: backlinkTitle(db.schema.name ?? file.basename, fieldLabel(field), {
        inverse: field.relation?.inverse,
        self,
        several,
      }),
    });
    head.createSpan({ cls: "csvd-count", text: String(rows.length) });
    const theirs = db.schema.recordName?.toLowerCase() ?? "record";
    const mine = ctx.db.schema.recordName?.toLowerCase() ?? "record";
    const tools = head.createDiv({ cls: "csvd-backlinks-tools" });
    const linkBtn = tools.createEl("button", {
      cls: "clickable-icon csvd-backlinks-link",
      attr: { "aria-label": `Link an existing ${theirs} to this ${mine}`, type: "button" },
    });
    setIcon(linkBtn, "link-2");
    linkBtn.addEventListener("click", () => linkExisting(ctx, link, row));
    const add = tools.createEl("button", {
      cls: "clickable-icon csvd-backlinks-add",
      attr: { "aria-label": `New ${theirs} for this ${mine}`, type: "button" },
    });
    setIcon(add, "plus");
    add.addEventListener("click", () => ctx.newLinkedRecord(file, { [field.key]: myId }));

    if (rows.length === 0) {
      sec.createDiv({ cls: "csvd-muted csvd-backlinks-empty", text: "Nothing linked yet." });
      continue;
    }
    const list = sec.createDiv({ cls: "csvd-backlinks-list" });
    const sub = db.schema.subtitleField ? db.field(db.schema.subtitleField) : undefined;
    const status = db.schema.fields.find(
      (f) => f.type === "select" && f.visible.card && f.key !== sub?.key,
    );
    const titleKey = db.schema.titleField;
    const date = db.schema.fields.find(
      (f) => (f.type === "date" || f.type === "datetime") && f.visible.card && f.key !== titleKey,
    );
    const amount = db.schema.fields.find(
      (f) => f.type === "currency" && f.visible.card && f.key !== titleKey,
    );
    for (const r of rows.slice(0, 50)) {
      const item = list.createDiv({ cls: "csvd-backlink" });
      const main = item.createDiv({ cls: "csvd-backlink-main" });
      main.createDiv({ cls: "csvd-backlink-title", text: db.title(r, ctx.fmt) });
      const meta: string[] = [];
      if (date) meta.push(displayValue(db.get(r, date.key), date, ctx.fmt));
      if (sub && sub.key !== titleKey && sub.type !== "relation")
        meta.push(displayValue(db.get(r, sub.key), sub, ctx.fmt));
      if (amount) meta.push(displayValue(db.get(r, amount.key), amount, ctx.fmt));
      const metaText = meta.filter(Boolean).join(" · ");
      if (metaText) main.createDiv({ cls: "csvd-backlink-meta", text: metaText });
      if (status) {
        const v = db.get(r, status.key).trim();
        if (v) renderChip(item, v, status.options?.find((o) => o.value === v)?.color);
      }
      const x = item.createEl("button", {
        cls: "clickable-icon csvd-backlink-unlink",
        attr: {
          "aria-label": `Unlink “${db.title(r, ctx.fmt)}” (keeps the ${theirs})`,
          type: "button",
        },
      });
      setIcon(x, "x");
      x.addEventListener("click", (e) => {
        e.stopPropagation();
        void unlink(ctx, link, r, row);
      });
      setIcon(item.createSpan({ cls: "csvd-backlink-go" }), "chevron-right");
      item.addEventListener("click", () => ctx.openRecord(file, db.idOf(r), "card"));
    }
  }
}

/** Shown when a database has no records yet. */
export function renderEmpty(parent: HTMLElement, recordName: string, onAdd: () => void): void {
  const el = parent.createDiv({ cls: "csvd-empty" });
  setIcon(el.createDiv({ cls: "csvd-empty-icon" }), "inbox");
  el.createDiv({ cls: "csvd-empty-title", text: "No records yet" });
  const b = el.createEl("button", { cls: "mod-cta", text: `Add ${recordName.toLowerCase()}` });
  b.addEventListener("click", onAdd);
}

/** Names of the records a relation value links to ("Sofia Lindgren"), when loaded. */
function linkedNames(ctx: ViewContext, field: FieldSchema, value: string): string {
  const target = field.relation?.target ? ctx.related(field.relation.target) : null;
  if (!target) return "";
  return splitList(value)
    .map((id) => target.db.rowById(id))
    .filter((r) => r >= 0)
    .map((r) => target.db.title(r, ctx.fmt, field.relation?.displayField))
    .join(", ");
}
