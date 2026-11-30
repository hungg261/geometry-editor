import { Point, Scene, Shape } from "../types";
import { shapeVertices } from "../geometry/shapes";
import { Viewport, toScreen } from "./viewport";

export interface VertexHit {
  shape: number; // index in scene.shapes
  vertex: number; // index in shapeVertices(shape)
}

/* NOTE: the vertex closest to the cursor (screen pixels) within `radiusPx`.
 * On equal distance the one drawn last (on top) wins. */
export function hitVertex(
  scene: Scene,
  vp: Viewport,
  w: number,
  h: number,
  sx: number,
  sy: number,
  radiusPx = 10,
): VertexHit | null {
  let best: VertexHit | null = null;
  let bestD2 = radiusPx * radiusPx;
  scene.shapes.forEach((shape, si) => {
    shapeVertices(shape).forEach((v, vi) => {
      const s = toScreen(vp, w, h, v);
      const d2 = (s.x - sx) ** 2 + (s.y - sy) ** 2;
      if (d2 <= bestD2) {
        bestD2 = d2;
        best = { shape: si, vertex: vi };
      }
    });
  });
  return best;
}

/* NOTE: the first other tab that has a vertex under the cursor; clicking it
 * only activates that tab */
export function hitGhost(
  ghosts: { id: number; scene: Scene }[],
  vp: Viewport,
  w: number,
  h: number,
  sx: number,
  sy: number,
  radiusPx = 10,
): number | null {
  for (let i = ghosts.length - 1; i >= 0; i--) {
    if (hitVertex(ghosts[i].scene, vp, w, h, sx, sy, radiusPx)) return ghosts[i].id;
  }
  return null;
}

/* ---------------------------------------------------------------- shapes */

/* NOTE: distance from p to the segment ab, or to the whole line / the ray from
 * a (screen pixels) */
export function distToStretch(p: Point, a: Point, b: Point, kind: "segment" | "line" | "ray"): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  if (kind === "segment") t = Math.min(1, Math.max(0, t));
  else if (kind === "ray") t = Math.max(0, t);
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function insidePolygon(p: Point, pts: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i];
    const b = pts[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

/* NOTE: is the cursor on this shape: near its outline, or inside a polygon or
 * circle */
function onShape(shape: Shape, vp: Viewport, w: number, h: number, c: Point, r: number): boolean {
  const px = (p: Point) => toScreen(vp, w, h, p);
  switch (shape.kind) {
    case "point":
      return Math.hypot(px(shape.p).x - c.x, px(shape.p).y - c.y) <= r + 2;
    case "segment":
    case "line":
    case "ray":
      return distToStretch(c, px(shape.a), px(shape.b), shape.kind) <= r;
    case "polygon": {
      const pts = shape.pts.map(px);
      for (let i = 0; i < pts.length; i++) {
        if (distToStretch(c, pts[i], pts[(i + 1) % pts.length], "segment") <= r) return true;
      }
      return insidePolygon(c, pts);
    }
    case "circle": {
      const o = px(shape.c);
      const d = Math.hypot(o.x - c.x, o.y - c.y);
      return d <= shape.r * vp.scale + r;
    }
  }
}

/* NOTE: the shape under the cursor, the one drawn last (on top) when several
 * are; null for empty space */
export function hitShape(
  scene: Scene,
  vp: Viewport,
  w: number,
  h: number,
  sx: number,
  sy: number,
  radiusPx = 8,
): number | null {
  const c = { x: sx, y: sy };
  for (let i = scene.shapes.length - 1; i >= 0; i--) {
    if (onShape(scene.shapes[i], vp, w, h, c, radiusPx)) return i;
  }
  return null;
}
