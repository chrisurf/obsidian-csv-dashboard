/**
 * Draws a flow (see `data/flow.ts`): boxes in steps from left to right,
 * arrows from each record to the ones that require it. Drag to move it,
 * zoom with the buttons, Ctrl/Cmd + wheel or two fingers; a click on a box
 * opens its record. Used by the `[!flow]` widget and the card's "Flow".
 */

import type { FlowLayout } from "../data/flow";
import { panZoom } from "./panZoom";

export interface FlowBox {
  label: string;
  /** A second line, e.g. the status. */
  sub?: string;
  /** Choice color name (see CHOICE_COLORS). */
  color?: string;
  /** Doesn't pass the dashboard's clickable filters (shown faint). */
  dimmed?: boolean;
}

export interface FlowViewOptions {
  layout: FlowLayout;
  box(id: string): FlowBox;
  /** The record the flow starts from, outlined. */
  start?: string;
  open(id: string, evt: MouseEvent | KeyboardEvent): void;
  /** Highest the drawing may be before it scrolls inside, in pixels. */
  maxHeight?: number;
}

const W = 176;
const H = 46;
const GAP_X = 64;
const GAP_Y = 14;
const PAD = 16;
const SVG_NS = "http://www.w3.org/2000/svg";

let markers = 0;

export function svg<K extends keyof SVGElementTagNameMap>(
  parent: Element,
  tag: K,
  attrs: Record<string, string | number> = {},
): SVGElementTagNameMap[K] {
  const el = parent.ownerDocument.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  parent.appendChild(el);
  return el;
}

/** Text cut to fit a box, with an ellipsis. */
function fit(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

export function renderFlow(parent: HTMLElement, o: FlowViewOptions): void {
  const { layout } = o;
  const wrap = parent.createDiv({ cls: "csvd-flow" });
  if (layout.nodes.length === 0) {
    wrap.createDiv({ cls: "csvd-widget-caption", text: "No records" });
    return;
  }
  const width = PAD * 2 + layout.layers * W + Math.max(0, layout.layers - 1) * GAP_X;
  const height = PAD * 2 + layout.height * H + Math.max(0, layout.height - 1) * GAP_Y;
  const viewHeight = Math.max(120, Math.min(height, o.maxHeight ?? 420));
  const viewport = wrap.createDiv({ cls: "csvd-flow-viewport" });
  viewport.setCssProps({ "--csvd-flow-height": `${viewHeight}px` });

  // SVG elements are named with <title>, not aria-label: Obsidian's tooltips
  // (shown for aria-label) don't work on SVG elements.
  const root = svg(viewport, "svg", { class: "csvd-flow-svg", role: "group" });
  svg(root, "title").textContent = `Flow of ${layout.nodes.length} records`;
  const id = `csvd-flow-arrow-${++markers}`;
  const defs = svg(root, "defs");
  for (const [suffix, cls] of [
    ["", "csvd-flow-arrow"],
    ["-cycle", "csvd-flow-arrow is-cycle"],
  ]) {
    const marker = svg(defs, "marker", {
      id: id + suffix,
      viewBox: "0 0 10 10",
      refX: 9,
      refY: 5,
      markerWidth: 7,
      markerHeight: 7,
      orient: "auto-start-reverse",
    });
    svg(marker, "path", { d: "M 0 0 L 10 5 L 0 10 z", class: cls });
  }
  const scene = svg(root, "g");

  const pos = new Map<string, { x: number; y: number }>();
  for (const n of layout.nodes)
    pos.set(n.id, { x: PAD + n.layer * (W + GAP_X), y: PAD + n.order * (H + GAP_Y) });

  // Arrows first, so the boxes sit on top.
  const lines = svg(scene, "g", { class: "csvd-flow-edges" });
  for (const e of layout.edges) {
    const a = pos.get(e.from);
    const b = pos.get(e.to);
    if (!a || !b) continue;
    let d: string;
    if (b.x > a.x) {
      const x1 = a.x + W;
      const y1 = a.y + H / 2;
      const x2 = b.x;
      const y2 = b.y + H / 2;
      const dx = Math.max(24, (x2 - x1) / 2);
      d = `M ${x1} ${y1} C ${x1 + dx} ${y1} ${x2 - dx} ${y2} ${x2} ${y2}`;
    } else {
      // Within a step (a cycle): a loop on the right-hand side.
      const x1 = a.x + W;
      const y1 = a.y + H / 2;
      const x2 = b.x + W;
      const y2 = b.y + H / 2;
      const bend = x1 + GAP_X / 2 + (a === b ? 8 : 0);
      d =
        a === b
          ? `M ${x1} ${y1 - 8} C ${bend} ${y1 - 24} ${bend} ${y2 + 24} ${x2} ${y2 + 8}`
          : `M ${x1} ${y1} C ${bend} ${y1} ${bend} ${y2} ${x2} ${y2}`;
    }
    const dimmed = o.box(e.from).dimmed || o.box(e.to).dimmed;
    const path = svg(lines, "path", {
      d,
      class: `csvd-flow-edge${e.cycle ? " is-cycle" : ""}${dimmed ? " is-dimmed" : ""}`,
      "marker-end": `url(#${id}${e.cycle ? "-cycle" : ""})`,
    });
    path.setAttribute("aria-hidden", "true");
  }

  let dragged = () => false;
  for (const n of layout.nodes) {
    const p = pos.get(n.id);
    if (!p) continue;
    const box = o.box(n.id);
    const g = svg(scene, "g", {
      class: [
        "csvd-flow-node",
        n.cycle ? "is-cycle" : "",
        n.id === o.start ? "is-start" : "",
        box.dimmed ? "is-dimmed" : "",
      ]
        .filter(Boolean)
        .join(" "),
      transform: `translate(${p.x} ${p.y})`,
      tabindex: 0,
      role: "button",
    });
    g.dataset.label = box.label;
    if (box.color) g.setAttribute("data-color", box.color);
    svg(g, "title").textContent = [box.label, box.sub, n.cycle ? "Part of a cycle" : ""]
      .filter(Boolean)
      .join(" · ");
    svg(g, "rect", { class: "csvd-flow-box", width: W, height: H, rx: 6 });
    if (box.color) svg(g, "rect", { class: "csvd-flow-stripe", width: 4, height: H, rx: 2 });
    const label = svg(g, "text", { class: "csvd-flow-label", x: 12, y: box.sub ? 19 : 28 });
    label.textContent = fit(box.label, n.cycle ? 21 : 24);
    if (box.sub) {
      const sub = svg(g, "text", { class: "csvd-flow-sub", x: 12, y: 35 });
      sub.textContent = fit(box.sub, 28);
    }
    if (n.cycle) {
      const mark = svg(g, "text", { class: "csvd-flow-cycle-mark", x: W - 10, y: 18 });
      mark.setAttribute("text-anchor", "end");
      mark.textContent = "⟳";
    }
    g.addEventListener("click", (evt) => {
      if (!dragged()) o.open(n.id, evt);
    });
    g.addEventListener("keydown", (evt) => {
      if (evt.key === "Enter" || evt.key === " ") {
        evt.preventDefault();
        o.open(n.id, evt);
      }
    });
  }

  // --- Zoom and move -------------------------------------------------------
  const tools = wrap.createDiv({ cls: "csvd-flow-tools" });
  const view = panZoom({
    viewport,
    scene,
    tools,
    bounds: () => ({ x: 0, y: 0, w: width, h: height }),
    focus: () => {
      const s = o.start ? pos.get(o.start) : undefined;
      return s ? { x: s.x + W / 2, y: s.y + H / 2 } : undefined;
    },
  });
  dragged = () => view.dragged();
}
