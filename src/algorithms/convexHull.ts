import { Point } from "../types";
import { dist, orient, samePoint } from "../geometry/vec";

/* NOTE: sorted by x then y, exact duplicates removed */
export function uniqueSorted(pts: Point[]): Point[] {
  const sorted = [...pts].sort((a, b) => a.x - b.x || a.y - b.y);
  return sorted.filter((p, i) => i === 0 || !samePoint(p, sorted[i - 1]));
}

/* NOTE: Andrew's monotone chain, O(n log n). Returns the hull counter-clockwise,
 * starting from the lowest-leftmost point. Duplicates are ignored.
 *
 * By default only the real corners are kept; with `keepCollinear` the points
 * lying on a hull edge are kept too. If everything is on one line the "hull"
 * is that line: its two ends (or, with keepCollinear, every point in order). */
export function convexHull(pts: Point[], keepCollinear = false): Point[] {
  const p = uniqueSorted(pts);
  const n = p.length;
  if (n <= 2) return p;

  if (p.every((q) => orient(p[0], p[n - 1], q) === 0)) {
    return keepCollinear ? p : [p[0], p[n - 1]];
  }

  const bad = (a: Point, b: Point, c: Point): boolean =>
    keepCollinear ? orient(a, b, c) < 0 : orient(a, b, c) <= 0;

  const lower: Point[] = [];
  for (const q of p) {
    while (lower.length >= 2 && bad(lower[lower.length - 2], lower[lower.length - 1], q))
      lower.pop();
    lower.push(q);
  }
  const upper: Point[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const q = p[i];
    while (upper.length >= 2 && bad(upper[upper.length - 2], upper[upper.length - 1], q))
      upper.pop();
    upper.push(q);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

/* NOTE: length of the closed walk through the points (two points make a
 * segment that is walked there and back) */
export function perimeter(pts: Point[]): number {
  if (pts.length < 2) return 0;
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    sum += dist(pts[i], pts[(i + 1) % pts.length]);
  }
  return sum;
}

/* NOTE: twice the signed area of a polygon (shoelace); > 0 when counter-clockwise */
export function signedArea2(pts: Point[]): number {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    s += a.x * b.y - a.y * b.x;
  }
  return s;
}
