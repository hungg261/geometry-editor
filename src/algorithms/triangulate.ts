import { Point } from "../types";
import { cross3 } from "../geometry/vec";
import { signedArea2 } from "./convexHull";

export const MAX_TRIANGULATE = 500;

export interface Triangulation {
  triangles: [Point, Point, Point][];
  diagonals: [Point, Point][];
  skipped: number; // collinear vertices that were dropped first
}

const inClosedTriangle = (a: Point, b: Point, c: Point, p: Point): boolean =>
  cross3(a, b, p) >= 0 && cross3(b, c, p) >= 0 && cross3(c, a, p) >= 0;

/* NOTE: ear clipping of a SIMPLE polygon, O(n^2) for typical input. Collinear
 * vertices are dropped first (they carry no corner), so a polygon with k of
 * them gives n - k - 2 triangles and n - k - 3 diagonals. Returns null if no
 * ear can be found, which only happens when the polygon is not simple. */
export function triangulate(input: Point[]): Triangulation | null {
  let pts = input.slice();
  if (signedArea2(pts) < 0) pts.reverse();
  const before = pts.length;
  for (let changed = true; changed && pts.length >= 3; ) {
    changed = false;
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      if (cross3(pts[(i + n - 1) % n], pts[i], pts[(i + 1) % n]) === 0) {
        pts = pts.filter((_, k) => k !== i);
        changed = true;
        break;
      }
    }
  }
  const skipped = before - pts.length;
  if (pts.length < 3) return { triangles: [], diagonals: [], skipped };

  const ring = pts.slice();
  const triangles: [Point, Point, Point][] = [];
  const diagonals: [Point, Point][] = [];
  while (ring.length > 3) {
    const m = ring.length;
    let clipped = false;
    for (let k = 0; k < m; k++) {
      const a = ring[(k + m - 1) % m];
      const b = ring[k];
      const c = ring[(k + 1) % m];
      if (cross3(a, b, c) <= 0) continue; // reflex corner
      let empty = true;
      for (let t = 0; t < m; t++) {
        if (t === k || t === (k + m - 1) % m || t === (k + 1) % m) continue;
        if (inClosedTriangle(a, b, c, ring[t])) {
          empty = false;
          break;
        }
      }
      if (!empty) continue;
      triangles.push([a, b, c]);
      // NOTE: with 4 or more corners left, a and c are never neighbours in the
      // original polygon, so the base of every ear but the last is a diagonal
      diagonals.push([a, c]);
      ring.splice(k, 1);
      clipped = true;
      break;
    }
    if (!clipped) return null;
  }
  triangles.push([ring[0], ring[1], ring[2]]);
  return { triangles, diagonals, skipped };
}
