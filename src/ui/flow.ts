/**
 * Draws a flow (see `data/flow.ts`): boxes in steps from left to right,
 * arrows from each record to the ones that require it. Drag to move it,
 * zoom with the buttons, Ctrl/Cmd + wheel or two fingers; a click on a box
 * opens its record. Used by the `[!flow]` widget and the card's "Flow".
 */

import { setIcon } from "obsidian";
import type { FlowLayout } from "../data/flow";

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
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2;
const SVG_NS = "http://www.w3.org/2000/svg";

let markers = 0;

function svg<K extends keyof SVGElementTagNameMap>(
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

  const root = svg(viewport, "svg", { class: "csvd-flow-svg", role: "img" });
  root.setAttribute("aria-label", `Flow of ${layout.nodes.length} records`);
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

  let moved = false;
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
    g.setAttribute("aria-label", `Open ${box.label}${n.cycle ? " (in a cycle)" : ""}`);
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
      if (!moved) o.open(n.id, evt);
    });
    g.addEventListener("keydown", (evt) => {
      if (evt.key === "Enter" || evt.key === " ") {
        evt.preventDefault();
        o.open(n.id, evt);
      }
    });
  }

  // --- Zoom and move -------------------------------------------------------
  let k = 1;
  let tx = 0;
  let ty = 0;
  /** The user zoomed or moved the drawing: it no longer fits itself. */
  let touched = false;
  const apply = () => scene.setAttribute("transform", `translate(${tx} ${ty}) scale(${k})`);
  const size = () => ({ w: viewport.clientWidth || width, h: viewport.clientHeight || viewHeight });
  const zoomAt = (factor: number, cx: number, cy: number) => {
    touched = true;
    const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, k * factor));
    tx = cx - ((cx - tx) * next) / k;
    ty = cy - ((cy - ty) * next) / k;
    k = next;
    apply();
  };
  const fitAll = () => {
    const { w, h } = size();
    k = Math.min(1, Math.max(MIN_ZOOM, Math.min(w / width, h / height)));
    // Centered when it fits; else the start (or the top left) in view.
    tx = width * k < w ? (w - width * k) / 2 : 0;
    ty = height * k < h ? (h - height * k) / 2 : 0;
    const s = o.start ? pos.get(o.start) : undefined;
    if (s && width * k >= w) tx = Math.min(0, w / 2 - (s.x + W / 2) * k);
    if (s && height * k >= h) ty = Math.min(0, h / 2 - (s.y + H / 2) * k);
    apply();
  };
  fitAll();
  // The drawing is often built before it is on screen (no size yet): fit it
  // once it has one, and again when the pane resizes — until the user zooms
  // or moves it.
  const observer = new ResizeObserver(() => {
    if (touched) observer.disconnect();
    else if (viewport.clientWidth > 0) fitAll();
  });
  observer.observe(viewport);

  const tools = wrap.createDiv({ cls: "csvd-flow-tools" });
  const tool = (icon: string, label: string, run: () => void) => {
    const b = tools.createEl("button", {
      cls: "clickable-icon csvd-flow-tool",
      attr: { type: "button", "aria-label": label },
    });
    setIcon(b, icon);
    b.addEventListener("click", run);
  };
  tool("zoom-in", "Zoom in", () => zoomAt(1.25, size().w / 2, size().h / 2));
  tool("zoom-out", "Zoom out", () => zoomAt(0.8, size().w / 2, size().h / 2));
  tool("maximize", "Fit to view", fitAll);

  viewport.addEventListener(
    "wheel",
    (evt) => {
      // Ctrl/Cmd + wheel (and a trackpad pinch) zooms; a plain wheel scrolls the page.
      if (!evt.ctrlKey && !evt.metaKey) return;
      evt.preventDefault();
      const r = viewport.getBoundingClientRect();
      zoomAt(evt.deltaY < 0 ? 1.1 : 1 / 1.1, evt.clientX - r.left, evt.clientY - r.top);
    },
    { passive: false },
  );

  const pointers = new Map<number, { x: number; y: number }>();
  let pinch = 0;
  let startAt = { x: 0, y: 0 };
  viewport.addEventListener("pointerdown", (evt) => {
    pointers.set(evt.pointerId, { x: evt.clientX, y: evt.clientY });
    if (pointers.size === 1) {
      moved = false;
      startAt = { x: evt.clientX, y: evt.clientY };
    }
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = Math.hypot(a.x - b.x, a.y - b.y);
    }
  });
  viewport.addEventListener("pointermove", (evt) => {
    const last = pointers.get(evt.pointerId);
    if (!last) return;
    const now = { x: evt.clientX, y: evt.clientY };
    pointers.set(evt.pointerId, now);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch > 0) {
        const r = viewport.getBoundingClientRect();
        zoomAt(dist / pinch, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
      }
      pinch = dist;
      moved = true;
      return;
    }
    if (!moved && Math.hypot(now.x - startAt.x, now.y - startAt.y) < 5) return;
    if (!moved) viewport.setPointerCapture(evt.pointerId);
    moved = true;
    touched = true;
    tx += now.x - last.x;
    ty += now.y - last.y;
    apply();
  });
  const end = (evt: PointerEvent) => {
    pointers.delete(evt.pointerId);
    if (pointers.size < 2) pinch = 0;
    // Let the click after a drag pass without opening a record.
    if (moved) window.setTimeout(() => (moved = false), 0);
  };
  viewport.addEventListener("pointerup", end);
  viewport.addEventListener("pointercancel", end);
}
