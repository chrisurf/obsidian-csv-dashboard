/**
 * Draws a graph of records (see `data/graph.ts`) like Obsidian's graph view:
 * dots for records, colored by database, lines for links. Point at a dot to
 * see its neighbours, drag it to move it, drag the background to move the
 * whole, zoom with the buttons, Ctrl/Cmd + wheel or two fingers. A click on
 * a dot opens the record; the legend shows or hides a database.
 */

import type { Graph, Point } from "../data/graph";
import { svg } from "./flow";
import { panZoom } from "./panZoom";

export interface GraphDot {
  label: string;
  /** Path of the record's database (for the legend). */
  source: string;
  /** Doesn't pass the dashboard's clickable filters (shown faint). */
  dimmed?: boolean;
}

export interface GraphLegendEntry {
  source: string;
  name: string;
  /** Choice color name. */
  color: string;
}

export interface GraphViewOptions {
  graph: Graph;
  positions: Map<string, Point>;
  dot(id: string): GraphDot;
  legend: GraphLegendEntry[];
  /** The record the graph is drawn around, in the middle. */
  start?: string;
  open(id: string, evt: MouseEvent | KeyboardEvent): void;
  /** Labels under the dots: always, never, or (auto) when there is room. */
  labels?: "auto" | "always" | "never";
  /** Highest the drawing may be, in pixels. */
  height?: number;
}

const PAD = 60;

/** Text cut to fit, with an ellipsis. */
function fit(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

export function renderGraph(parent: HTMLElement, o: GraphViewOptions): void {
  const { graph } = o;
  const wrap = parent.createDiv({ cls: "csvd-graph" });
  if (graph.nodes.length === 0) {
    wrap.createDiv({ cls: "csvd-widget-caption", text: "No records" });
    return;
  }
  const viewport = wrap.createDiv({ cls: "csvd-flow-viewport csvd-graph-viewport" });
  viewport.setCssProps({ "--csvd-flow-height": `${o.height ?? 420}px` });
  // SVG elements are named with <title>, not aria-label: Obsidian's tooltips
  // (shown for aria-label) don't work on SVG elements.
  const root = svg(viewport, "svg", { class: "csvd-flow-svg csvd-graph-svg", role: "group" });
  svg(root, "title").textContent =
    `Graph of ${graph.nodes.length} records and ${graph.edges.length} links`;
  const scene = svg(root, "g");
  const colorOf = new Map(o.legend.map((l) => [l.source, l.color]));
  const pos = new Map([...o.positions].map(([id, p]) => [id, { ...p }]));

  // Lines first, so the dots sit on top.
  const lineLayer = svg(scene, "g", { class: "csvd-graph-edges" });
  const lines = graph.edges.map((e) => {
    const a = pos.get(e.a) ?? { x: 0, y: 0 };
    const b = pos.get(e.b) ?? { x: 0, y: 0 };
    const dim = o.dot(e.a).dimmed || o.dot(e.b).dimmed;
    const line = svg(lineLayer, "line", {
      x1: a.x,
      y1: a.y,
      x2: b.x,
      y2: b.y,
      class: `csvd-graph-edge${dim ? " is-dimmed" : ""}`,
      "stroke-width": 1 + Math.min(3, e.count - 1) * 0.8,
    });
    svg(line, "title").textContent = `${e.label}${e.count > 1 ? ` · ${e.count}` : ""}`;
    return { e, line };
  });

  const near = new Map<string, Set<string>>();
  for (const { e } of lines) {
    (near.get(e.a) ?? near.set(e.a, new Set()).get(e.a))?.add(e.b);
    (near.get(e.b) ?? near.set(e.b, new Set()).get(e.b))?.add(e.a);
  }

  const dotLayer = svg(scene, "g", { class: "csvd-graph-nodes" });
  const groups = new Map<string, SVGGElement>();
  let draggingNode: { id: string; moved: boolean; pointer: number } | null = null;
  for (const n of graph.nodes) {
    const p = pos.get(n.id) ?? { x: 0, y: 0 };
    const dot = o.dot(n.id);
    const start = n.id === o.start;
    const r = (start ? 10 : 6) + Math.min(9, Math.sqrt(n.degree) * 2.2);
    const g = svg(dotLayer, "g", {
      class: ["csvd-graph-node", start ? "is-start" : "", dot.dimmed ? "is-dimmed" : ""]
        .filter(Boolean)
        .join(" "),
      transform: `translate(${p.x} ${p.y})`,
      tabindex: 0,
      role: "button",
    });
    g.dataset.id = n.id;
    g.dataset.source = n.source;
    g.dataset.label = dot.label;
    const color = colorOf.get(n.source);
    if (color) g.setAttribute("data-color", color);
    svg(g, "title").textContent = dot.label;
    svg(g, "circle", { class: "csvd-graph-dot", r });
    const label = svg(g, "text", { class: "csvd-graph-label", y: r, dy: "1.15em" });
    label.setAttribute("text-anchor", "middle");
    label.textContent = fit(dot.label, 28);
    groups.set(n.id, g);

    // Point at a dot: it, its neighbours and their lines stand out.
    g.addEventListener("pointerenter", () => {
      if (draggingNode) return;
      wrap.addClass("is-focusing");
      const around = near.get(n.id) ?? new Set();
      for (const [id, el] of groups) el.toggleClass("is-near", id === n.id || around.has(id));
      for (const { e, line } of lines) line.toggleClass("is-near", e.a === n.id || e.b === n.id);
    });
    g.addEventListener("pointerleave", () => {
      if (draggingNode) return;
      wrap.removeClass("is-focusing");
    });
    g.addEventListener("pointerdown", (evt) => {
      draggingNode = { id: n.id, moved: false, pointer: evt.pointerId };
    });
    g.addEventListener("click", (evt) => {
      if (view.dragged() || nodeMoved) return;
      o.open(n.id, evt);
    });
    g.addEventListener("keydown", (evt) => {
      if (evt.key === "Enter" || evt.key === " ") {
        evt.preventDefault();
        o.open(n.id, evt);
      }
    });
  }

  // Dragging a dot moves it and its lines.
  let nodeMoved = false;
  viewport.addEventListener("pointermove", (evt) => {
    const d = draggingNode;
    if (!d || d.pointer !== evt.pointerId) return;
    const p = view.toScene(evt.clientX, evt.clientY);
    const old = pos.get(d.id);
    if (!old) return;
    if (!d.moved && Math.hypot(p.x - old.x, p.y - old.y) * view.scale() < 4) return;
    if (!d.moved) viewport.setPointerCapture(evt.pointerId);
    d.moved = true;
    pos.set(d.id, p);
    groups.get(d.id)?.setAttribute("transform", `translate(${p.x} ${p.y})`);
    for (const { e, line } of lines) {
      if (e.a === d.id) {
        line.setAttribute("x1", String(p.x));
        line.setAttribute("y1", String(p.y));
      }
      if (e.b === d.id) {
        line.setAttribute("x2", String(p.x));
        line.setAttribute("y2", String(p.y));
      }
    }
  });
  const endDrag = () => {
    if (draggingNode?.moved) {
      nodeMoved = true;
      window.setTimeout(() => (nodeMoved = false), 0);
    }
    draggingNode = null;
  };
  viewport.addEventListener("pointerup", endDrag);
  viewport.addEventListener("pointercancel", endDrag);

  // --- Legend, zoom and labels -----------------------------------------------
  const foot = wrap.createDiv({ cls: "csvd-graph-foot" });
  const legend = foot.createDiv({ cls: "csvd-graph-legend" });
  const hidden = new Set<string>();
  for (const l of o.legend) {
    const count = graph.nodes.filter((n) => n.source === l.source).length;
    if (count === 0) continue;
    const item = legend.createEl("button", {
      cls: "csvd-graph-legend-item",
      attr: { type: "button", "aria-pressed": "true", "data-color": l.color },
    });
    item.createSpan({ cls: "csvd-graph-legend-dot" });
    item.createSpan({ text: l.name });
    item.createSpan({ cls: "csvd-count", text: String(count) });
    if (o.legend.length > 1)
      item.addEventListener("click", () => {
        if (hidden.has(l.source)) hidden.delete(l.source);
        else hidden.add(l.source);
        item.setAttr("aria-pressed", String(!hidden.has(l.source)));
        item.toggleClass("is-off", hidden.has(l.source));
        for (const [id, el] of groups)
          el.toggleClass("is-hidden", hidden.has(el.dataset.source ?? id));
        for (const { e, line } of lines) {
          const off = (id: string) => hidden.has(groups.get(id)?.dataset.source ?? "");
          line.toggleClass("is-hidden", off(e.a) || off(e.b));
        }
      });
  }
  const tools = foot.createDiv({ cls: "csvd-flow-tools" });

  const labels = o.labels ?? "auto";
  const xs = [...pos.values()].map((p) => p.x);
  const ys = [...pos.values()].map((p) => p.y);
  const minX = Math.min(...xs) - PAD;
  const minY = Math.min(...ys) - PAD;
  const view = panZoom({
    viewport,
    scene,
    tools,
    bounds: () => ({
      x: minX,
      y: minY,
      w: Math.max(...xs) + PAD - minX,
      h: Math.max(...ys) + PAD - minY,
    }),
    focus: () => (o.start ? pos.get(o.start) : undefined),
    canPan: (evt) => !(evt.target as Element | null)?.closest?.(".csvd-graph-node"),
    // Labels show when there is room: few dots, or zoomed in far enough.
    onZoom: (k) => {
      wrap.toggleClass(
        "show-labels",
        labels === "always" || (labels === "auto" && (graph.nodes.length <= 40 || k >= 0.9)),
      );
      // Labels keep a readable size on screen, however far you zoom out.
      wrap.setCssProps({ "--csvd-graph-text": `${Math.min(26, 11 / k).toFixed(1)}px` });
    },
  });
}
