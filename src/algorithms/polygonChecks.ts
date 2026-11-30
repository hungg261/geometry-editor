import { Point } from "../types";
import { cross3, isInt } from "../geometry/vec";
import { isSimplePolygon } from "./polygonArea";
import { signedArea2 } from "./convexHull";

/* NOTE: yes/no questions about one polygon. All of them read the vertices in
 * the order given and use only orientation tests, so integer input is exact. */

export interface ConvexInfo {
  convex: boolean;
  why: string; // one short sentence for the result lines
}

/* NOTE: convex = every turn goes the same way and the outline does not wind
 * around twice (a pentagram turns left everywhere yet is not convex). A turn
 * of exactly 0 is a collinear vertex: allowed only with `allowCollinear`. */
export function isConvexPolygon(pts: Point[], allowCollinear: boolean): ConvexInfo {
  const n = pts.length;
  if (n < 3) return { convex: false, why: "fewer than 3 vertices" };
  let dir = 0;
  let flat = 0;
  for (let i = 0; i < n; i++) {
    const c = cross3(pts[i], pts[(i + 1) % n], pts[(i + 2) % n]);
    if (c === 0) {
      flat++;
      continue;
    }
    const s = c > 0 ? 1 : -1;
    if (dir === 0) dir = s;
    else if (s !== dir) return { convex: false, why: "turns both left and right" };
  }
  if (dir === 0) return { convex: false, why: "all vertices are on one line" };
  if (flat > 0 && !allowCollinear) {
    return { convex: false, why: `${flat} collinear ${flat === 1 ? "vertex" : "vertices"}` };
  }
  if (isSimplePolygon(pts) === false) {
    return { convex: false, why: "the outline crosses itself" };
  }
  return { convex: true, why: flat > 0 ? `${flat} collinear (allowed)` : "all turns agree" };
}

const within = (a: Point, b: Point, p: Point): boolean =>
  Math.min(a.x, b.x) <= p.x &&
  p.x <= Math.max(a.x, b.x) &&
  Math.min(a.y, b.y) <= p.y &&
  p.y <= Math.max(a.y, b.y);

/* NOTE: the first pair of edges that touch where they should not, as 1-based
 * vertex numbers of the start of each edge, or null when none do */
export function firstCrossing(pts: Point[]): [number, number] | null {
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (j === i + 1 || (i === 0 && j === n - 1)) continue;
      const a = pts[i];
      const b = pts[(i + 1) % n];
      const c = pts[j];
      const d = pts[(j + 1) % n];
      const o1 = Math.sign(cross3(a, b, c));
      const o2 = Math.sign(cross3(a, b, d));
      const o3 = Math.sign(cross3(c, d, a));
      const o4 = Math.sign(cross3(c, d, b));
      const proper = o1 * o2 < 0 && o3 * o4 < 0;
      const touch =
        (o1 === 0 && within(a, b, c)) ||
        (o2 === 0 && within(a, b, d)) ||
        (o3 === 0 && within(c, d, a)) ||
        (o4 === 0 && within(c, d, b));
      if (proper || touch) return [i + 1, j + 1];
    }
  }
  return null;
}

export interface CentroidInfo {
  c: Point;
  // NOTE: set when all coordinates are integers: c = (nx / den, ny / den)
  exact?: { nx: bigint; ny: bigint; den: bigint };
}

/* NOTE: centre of mass of the filled polygon (not the vertex average):
 * cx = sum (xi + xj) * cross_i / (3 * 2S). Integer input is summed with
 * BigInt, so the fraction is exact. null when the area is 0. */
export function polygonCentroid(pts: Point[]): CentroidInfo | null {
  const n = pts.length;
  if (n < 3) return null;
  if (pts.every((p) => isInt(p.x) && isInt(p.y))) {
    let a2 = 0n;
    let sx = 0n;
    let sy = 0n;
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const q = pts[(i + 1) % n];
      const cr = BigInt(p.x) * BigInt(q.y) - BigInt(q.x) * BigInt(p.y);
      a2 += cr;
      sx += (BigInt(p.x) + BigInt(q.x)) * cr;
      sy += (BigInt(p.y) + BigInt(q.y)) * cr;
    }
    if (a2 === 0n) return null;
    let den = 3n * a2;
    let nx = sx;
    let ny = sy;
    if (den < 0n) {
      den = -den;
      nx = -nx;
      ny = -ny;
    }
    return {
      c: { x: Number(nx) / Number(den), y: Number(ny) / Number(den) },
      exact: { nx, ny, den },
    };
  }
  const a2 = signedArea2(pts);
  if (a2 === 0) return null;
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    const cr = p.x * q.y - q.x * p.y;
    sx += (p.x + q.x) * cr;
    sy += (p.y + q.y) * cr;
  }
  return { c: { x: sx / (3 * a2), y: sy / (3 * a2) } };
}

const gcdBig = (a: bigint, b: bigint): bigint => {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b) [a, b] = [b, a % b];
  return a;
};

/* NOTE: "7/3" or "2" */
export function fraction(num: bigint, den: bigint): string {
  const g = gcdBig(num, den) || 1n;
  const n = num / g;
  const d = den / g;
  return d === 1n ? `${n}` : `${n}/${d}`;
}
