import { Point } from "../types";
import { allInts } from "../geometry/vec";
import { intersectSegments } from "./segmentIntersections";
import { signedArea2 } from "./convexHull";

export interface AreaInfo {
  area2: number; // twice the signed area, > 0 when counter-clockwise
  orientation: "ccw" | "cw" | "degenerate";
  integer: boolean; // all coordinates are integers, so area2 is exact
  simple: boolean | null; // null when it was not checked (too many vertices)
  centroid: Point; // plain vertex average, only used to place a label
}

const SIMPLE_CHECK_LIMIT = 2000;

/* NOTE: a polygon is simple when no two edges touch except neighbours at
 * their shared vertex. O(n^2), skipped above SIMPLE_CHECK_LIMIT vertices. */
export function isSimplePolygon(pts: Point[]): boolean | null {
  const n = pts.length;
  if (n > SIMPLE_CHECK_LIMIT) return null;
  if (n < 3) return false;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    for (let j = i + 1; j < n; j++) {
      const c = pts[j];
      const d = pts[(j + 1) % n];
      const adjacent = j === i + 1 || (i === 0 && j === n - 1);
      const hit = intersectSegments(a, b, c, d);
      if (hit.kind === "none") continue;
      if (hit.kind === "overlap") return false;
      if (!adjacent) return false;
      // NOTE: neighbours may share only their common vertex
      const shared = j === i + 1 ? b : a;
      if (hit.p.x !== shared.x || hit.p.y !== shared.y) return false;
    }
  }
  return true;
}

export function polygonArea(pts: Point[]): AreaInfo {
  const area2 = signedArea2(pts);
  const sum = pts.reduce((s, p) => ({ x: s.x + p.x, y: s.y + p.y }), { x: 0, y: 0 });
  return {
    area2,
    orientation: area2 > 0 ? "ccw" : area2 < 0 ? "cw" : "degenerate",
    integer: allInts(pts),
    simple: isSimplePolygon(pts),
    centroid: { x: sum.x / pts.length, y: sum.y / pts.length },
  };
}
