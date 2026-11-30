import { Point } from "../types";

/* NOTE: <<- Summary ->>
 * Basic 2D vector maths. With integer coordinates every product here is exact
 * (as long as |coordinates| stay below ~9e7, so that products fit in 2^53), so
 * orientation tests never lie. EPS only matters for non-integer input.
 */

export const EPS = 1e-9;

export const add = (a: Point, b: Point): Point => ({
  x: a.x + b.x,
  y: a.y + b.y,
});
export const sub = (a: Point, b: Point): Point => ({
  x: a.x - b.x,
  y: a.y - b.y,
});
export const scale = (a: Point, k: number): Point => ({
  x: a.x * k,
  y: a.y * k,
});
export const dot = (a: Point, b: Point): number => a.x * b.x + a.y * b.y;
export const cross = (a: Point, b: Point): number => a.x * b.y - a.y * b.x;

export const dist2 = (a: Point, b: Point): number => {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
};
export const dist = (a: Point, b: Point): number => Math.sqrt(dist2(a, b));

export const sign = (v: number): -1 | 0 | 1 =>
  v > EPS ? 1 : v < -EPS ? -1 : 0;

// NOTE: cross of (a - o) and (b - o)
export const cross3 = (o: Point, a: Point, b: Point): number =>
  (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

// NOTE: 1 = counter-clockwise, -1 = clockwise, 0 = collinear
export const orient = (a: Point, b: Point, c: Point): -1 | 0 | 1 =>
  sign(cross3(a, b, c));

export const samePoint = (a: Point, b: Point): boolean =>
  Math.abs(a.x - b.x) <= EPS && Math.abs(a.y - b.y) <= EPS;

// NOTE: p lies on the closed segment ab
export function onSegment(p: Point, a: Point, b: Point): boolean {
  if (orient(a, b, p) !== 0) return false;
  return (
    p.x >= Math.min(a.x, b.x) - EPS &&
    p.x <= Math.max(a.x, b.x) + EPS &&
    p.y >= Math.min(a.y, b.y) - EPS &&
    p.y <= Math.max(a.y, b.y) + EPS
  );
}

export const isInt = (v: number): boolean => Number.isInteger(v);

export const allInts = (pts: Point[]): boolean =>
  pts.every((p) => isInt(p.x) && isInt(p.y));
