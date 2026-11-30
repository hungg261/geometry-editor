import { Point } from "../types";
import { uniqueSorted } from "./convexHull";

export interface Circle {
  c: Point;
  r: number;
}

/* NOTE: small seeded generator, so the shuffle below (and with it the picture)
 * is the same on every draw */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const d2 = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

const through2 = (a: Point, b: Point): Circle => ({
  c: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
  r: Math.sqrt(d2(a, b)) / 2,
});

/* NOTE: circle through three points; three points on a line have none, so the
 * circle on the two farthest apart is used (it contains the third) */
function through3(a: Point, b: Point, c: Point): Circle {
  const bx = b.x - a.x;
  const by = b.y - a.y;
  const cx = c.x - a.x;
  const cy = c.y - a.y;
  const d = 2 * (bx * cy - by * cx);
  if (d === 0) {
    const pairs: [Point, Point][] = [
      [a, b],
      [a, c],
      [b, c],
    ];
    pairs.sort((p, q) => d2(q[0], q[1]) - d2(p[0], p[1]));
    return through2(pairs[0][0], pairs[0][1]);
  }
  const b2 = bx * bx + by * by;
  const c2 = cx * cx + cy * cy;
  const ux = (cy * b2 - by * c2) / d;
  const uy = (bx * c2 - cx * b2) / d;
  return { c: { x: a.x + ux, y: a.y + uy }, r: Math.hypot(ux, uy) };
}

const TOL = 1e-9;
export const inCircle = (k: Circle, p: Point): boolean =>
  Math.hypot(p.x - k.c.x, p.y - k.c.y) <= k.r * (1 + TOL) + TOL;

/* NOTE: smallest circle that contains every point (Welzl's algorithm in its
 * iterative form), expected O(n) after the shuffle. Floating point with a tiny
 * relative tolerance on "is inside". null for no points. */
export function minEnclosingCircle(points: Point[]): Circle | null {
  const pts = uniqueSorted(points);
  if (pts.length === 0) return null;
  const rnd = mulberry32(12345);
  for (let i = pts.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [pts[i], pts[j]] = [pts[j], pts[i]];
  }
  let k: Circle = { c: pts[0], r: 0 };
  for (let i = 1; i < pts.length; i++) {
    if (inCircle(k, pts[i])) continue;
    k = { c: pts[i], r: 0 };
    for (let j = 0; j < i; j++) {
      if (inCircle(k, pts[j])) continue;
      k = through2(pts[i], pts[j]);
      for (let m = 0; m < j; m++) {
        if (!inCircle(k, pts[m])) k = through3(pts[i], pts[j], pts[m]);
      }
    }
  }
  return k;
}
