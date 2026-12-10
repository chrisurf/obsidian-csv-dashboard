/**
 * Move and zoom an SVG drawing: drag the background, zoom with the buttons,
 * Ctrl/Cmd + wheel (a trackpad pinch) or two fingers. Fits itself into the
 * viewport once that has a size (drawings are often built off-screen) and
 * again when the pane resizes — until the user moves or zooms it. Shared by
 * the flow and the graph.
 */

import { setIcon } from "obsidian";

const MIN_ZOOM = 0.2;
const MAX_ZOOM = 2.5;

export interface Bounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PanZoomOptions {
  viewport: HTMLElement;
  /** The group that is moved and scaled. */
  scene: SVGGElement;
  /** Where the zoom buttons go. */
  tools: HTMLElement;
  /** The area of the drawing to fit. */
  bounds(): Bounds;
  /** A point (in drawing units) to keep in view when the whole doesn't fit. */
  focus?(): { x: number; y: number } | undefined;
  /** Largest zoom when fitting (1: never enlarge). */
  maxFit?: number;
  /** False for pointer-downs the drawing handles itself (dragging a node). */
  canPan?(evt: PointerEvent): boolean;
  /** Called after every change of the zoom. */
  onZoom?(k: number): void;
}

export interface PanZoom {
  fit(): void;
  /** Whether the last pointer gesture moved the drawing (then a click doesn't open). */
  dragged(): boolean;
  /** A point on screen in drawing units. */
  toScene(clientX: number, clientY: number): { x: number; y: number };
  scale(): number;
}

export function panZoom(o: PanZoomOptions): PanZoom {
  const { viewport, scene } = o;
  let k = 1;
  let tx = 0;
  let ty = 0;
  /** The user zoomed or moved the drawing: it no longer fits itself. */
  let touched = false;
  let moved = false;

  const apply = () => {
    scene.setAttribute("transform", `translate(${tx} ${ty}) scale(${k})`);
    o.onZoom?.(k);
  };
  const size = () => ({ w: viewport.clientWidth, h: viewport.clientHeight });
  const zoomAt = (factor: number, cx: number, cy: number) => {
    touched = true;
    const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, k * factor));
    tx = cx - ((cx - tx) * next) / k;
    ty = cy - ((cy - ty) * next) / k;
    k = next;
    apply();
  };
  const fit = () => {
    const { w, h } = size();
    const b = o.bounds();
    if (!w || !h || !b.w || !b.h) {
      apply();
      return;
    }
    k = Math.min(o.maxFit ?? 1, Math.max(MIN_ZOOM, Math.min(w / b.w, h / b.h)));
    // Centered when it fits; else the focus (or the top left) in view.
    tx = b.w * k < w ? (w - b.w * k) / 2 - b.x * k : -b.x * k;
    ty = b.h * k < h ? (h - b.h * k) / 2 - b.y * k : -b.y * k;
    const f = o.focus?.();
    if (f && b.w * k >= w) tx = Math.min(-b.x * k, w / 2 - f.x * k);
    if (f && b.h * k >= h) ty = Math.min(-b.y * k, h / 2 - f.y * k);
    apply();
  };
  fit();
  const observer = new ResizeObserver(() => {
    if (touched) observer.disconnect();
    else if (viewport.clientWidth > 0) fit();
  });
  observer.observe(viewport);

  const tool = (icon: string, label: string, run: () => void) => {
    const b = o.tools.createEl("button", {
      cls: "clickable-icon csvd-flow-tool",
      attr: { type: "button", "aria-label": label },
    });
    setIcon(b, icon);
    b.addEventListener("click", run);
  };
  tool("zoom-in", "Zoom in", () => zoomAt(1.25, size().w / 2, size().h / 2));
  tool("zoom-out", "Zoom out", () => zoomAt(0.8, size().w / 2, size().h / 2));
  tool("maximize", "Fit to view", () => {
    touched = false;
    fit();
  });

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
  let panning = false;
  viewport.addEventListener("pointerdown", (evt) => {
    pointers.set(evt.pointerId, { x: evt.clientX, y: evt.clientY });
    if (pointers.size === 1) {
      moved = false;
      panning = o.canPan ? o.canPan(evt) : true;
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
    if (!panning) return;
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

  return {
    fit,
    dragged: () => moved,
    toScene: (cx, cy) => {
      const r = viewport.getBoundingClientRect();
      return { x: (cx - r.left - tx) / k, y: (cy - r.top - ty) / k };
    },
    scale: () => k,
  };
}
