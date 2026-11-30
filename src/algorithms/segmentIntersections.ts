import { Point } from "../types";
import { cross, onSegment, orient, samePoint, sub } from "../geometry/vec";

export type Hit =
  | { kind: "none" }
  | { kind: "point"; p: Point }
  | { kind: "overlap"; a: Point; b: Point };

const NONE: Hit = { kind: "none" };

const lexLess = (u: Point, v: Point): boolean =>
  u.x < v.x || (u.x === v.x && u.y < v.y);

/* NOTE: how two closed segments meet: not at all, in one point, or along a
 * stretch (collinear and overlapping). Whether they meet is decided with exact
 * orientation tests; only the crossing point itself is computed in floats. */
export function intersectSegments(
  a: Point,
  b: Point,
  c: Point,
  d: Point,
): Hit {
  const aDot = samePoint(a, b);
  const cDot = samePoint(c, d);
  if (aDot && cDot) return samePoint(a, c) ? { kind: "point", p: a } : NONE;
  if (aDot) return onSegment(a, c, d) ? { kind: "point", p: a } : NONE;
  if (cDot) return onSegment(c, a, b) ? { kind: "point", p: c } : NONE;

  const d1 = orient(a, b, c);
  const d2 = orient(a, b, d);
  const d3 = orient(c, d, a);
  const d4 = orient(c, d, b);

  if (d1 === 0 && d2 === 0) {
    // NOTE: all four points are on one line; compare along it
    const [a1, b1] = lexLess(b, a) ? [b, a] : [a, b];
    const [c1, d1p] = lexLess(d, c) ? [d, c] : [c, d];
    const lo = lexLess(a1, c1) ? c1 : a1;
    const hi = lexLess(b1, d1p) ? b1 : d1p;
    if (lexLess(hi, lo)) return NONE;
    if (samePoint(lo, hi)) return { kind: "point", p: lo };
    return { kind: "overlap", a: lo, b: hi };
  }

  if (d1 * d2 > 0 || d3 * d4 > 0) return NONE;

  // NOTE: touching at an end is reported at exactly that end
  if (d1 === 0) return { kind: "point", p: c };
  if (d2 === 0) return { kind: "point", p: d };
  if (d3 === 0) return { kind: "point", p: a };
  if (d4 === 0) return { kind: "point", p: b };

  const r = sub(b, a);
  const s = sub(d, c);
  const t = cross(sub(c, a), s) / cross(r, s);
  return { kind: "point", p: { x: a.x + r.x * t, y: a.y + r.y * t } };
}

export interface Crossings {
  pairs: number; // pairs of segments that meet at all
  points: Point[]; // distinct meeting points (one per touching/crossing pair)
  overlaps: { a: Point; b: Point }[]; // collinear overlaps
  pairList: [number, number][]; // which two segments, by index
}

export const MAX_SEGMENTS = 2000;

/* NOTE: every pair, O(n^2); callers must respect MAX_SEGMENTS */
export function segmentCrossings(segs: { a: Point; b: Point }[]): Crossings {
  const out: Crossings = { pairs: 0, points: [], overlaps: [], pairList: [] };
  const seen = new Set<string>();
  for (let i = 0; i < segs.length; i++) {
    for (let j = i + 1; j < segs.length; j++) {
      const h = intersectSegments(segs[i].a, segs[i].b, segs[j].a, segs[j].b);
      if (h.kind === "none") continue;
      out.pairs++;
      out.pairList.push([i, j]);
      if (h.kind === "overlap") {
        out.overlaps.push({ a: h.a, b: h.b });
      } else {
        const key = `${h.p.x.toFixed(9)},${h.p.y.toFixed(9)}`;
        if (!seen.has(key)) {
          seen.add(key);
          out.points.push(h.p);
        }
      }
    }
  }
  return out;
}
