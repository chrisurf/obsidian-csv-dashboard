/** The part of the screen a floating bar at the bottom covers (pure). */

export interface BarRect {
  top: number;
  height: number;
  width: number;
}

/**
 * How many pixels at the bottom of the viewport the bar covers: none when
 * there is no bar or it is hidden (a hidden element measures 0 × 0 at the
 * top, as Obsidian's phone navigation bar does on a tablet), never more
 * than the bar's own height.
 */
export function coveredByBar(rect: BarRect | null, viewportHeight: number): number {
  if (!rect || rect.height <= 0 || rect.width <= 0) return 0;
  return Math.max(0, Math.min(rect.height, viewportHeight - rect.top));
}
