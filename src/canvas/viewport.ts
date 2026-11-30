import { Point } from "../types";
import { BBox } from "../geometry/shapes";

/* NOTE: <<- Summary ->>
 * The only place that converts between world and screen space. World has y
 * pointing UP, screen has y pointing DOWN. The viewport is the world point at
 * the middle of the canvas plus a scale in pixels per world unit.
 */

export interface Viewport {
  cx: number;
  cy: number;
  scale: number; // pixels per world unit
}

export const DEFAULT_VIEWPORT: Viewport = { cx: 0, cy: 0, scale: 40 };

export const MIN_SCALE = 1e-4;
export const MAX_SCALE = 1e6;

export const clampScale = (s: number): number =>
  Math.min(MAX_SCALE, Math.max(MIN_SCALE, s));

export function toScreen(
  vp: Viewport,
  w: number,
  h: number,
  p: Point,
): Point {
  return {
    x: w / 2 + (p.x - vp.cx) * vp.scale,
    y: h / 2 - (p.y - vp.cy) * vp.scale,
  };
}

export function toWorld(vp: Viewport, w: number, h: number, s: Point): Point {
  return {
    x: vp.cx + (s.x - w / 2) / vp.scale,
    y: vp.cy - (s.y - h / 2) / vp.scale,
  };
}

/* NOTE: zoom by `factor` while the world point under the cursor stays put */
export function zoomAt(
  vp: Viewport,
  w: number,
  h: number,
  cursor: Point,
  factor: number,
): Viewport {
  const scale = clampScale(vp.scale * factor);
  const before = toWorld(vp, w, h, cursor);
  const next = { ...vp, scale };
  const after = toWorld(next, w, h, cursor);
  return {
    scale,
    cx: vp.cx + (before.x - after.x),
    cy: vp.cy + (before.y - after.y),
  };
}

/* NOTE: drag the picture by (dx, dy) screen pixels */
export function panBy(vp: Viewport, dx: number, dy: number): Viewport {
  return { ...vp, cx: vp.cx - dx / vp.scale, cy: vp.cy + dy / vp.scale };
}

/* NOTE: show the whole box with a margin. An empty scene gets the default
 * view; a single point (a box with no size) is centred at the default scale. */
export function fitBBox(
  box: BBox | null,
  w: number,
  h: number,
  margin = 48,
): Viewport {
  if (box === null || w <= 0 || h <= 0) return DEFAULT_VIEWPORT;
  const cx = (box.minX + box.maxX) / 2;
  const cy = (box.minY + box.maxY) / 2;
  const bw = box.maxX - box.minX;
  const bh = box.maxY - box.minY;
  const availW = Math.max(1, w - 2 * margin);
  const availH = Math.max(1, h - 2 * margin);
  const sx = bw > 0 ? availW / bw : Infinity;
  const sy = bh > 0 ? availH / bh : Infinity;
  const s = Math.min(sx, sy);
  return { cx, cy, scale: Number.isFinite(s) ? clampScale(s) : 40 };
}

/* NOTE: grid step of the form 1, 2 or 5 times a power of ten that is at
 * least `minPx` pixels wide on screen */
export function niceStep(scale: number, minPx = 64): number {
  const raw = minPx / scale;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  for (const m of [1, 2, 5, 10]) {
    if (m * pow >= raw) return m * pow;
  }
  return 10 * pow;
}

/* NOTE: round to integers (or to a step); used when dragging with snap on */
export const snapPoint = (p: Point, step = 1): Point => ({
  x: Math.round(p.x / step) * step,
  y: Math.round(p.y / step) * step,
});

/* NOTE: when the canvas fits the view by itself: once the size is known, and
 * when the first shape appears (not when another tab is simply opened) */
export function shouldAutoFit(f: { fitted: boolean; had: boolean; has: boolean; tabChanged: boolean }): boolean {
  if (!f.fitted) return true;
  return f.has && !f.had && !f.tabChanged;
}
