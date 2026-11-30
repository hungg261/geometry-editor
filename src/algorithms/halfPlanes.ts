import { Point } from "../types";
import { signedArea2 } from "./convexHull";

/* NOTE: <<- Summary ->>
 * Half-plane intersection by sorting the half-planes by angle and keeping a
 * deque (O(n log n)). A half-plane is "the left of the directed line p -> p+d".
 *
 * Every yes / no decision ("is the meeting point of lines i and j inside half-
 * plane k?") is a sign of a rational expression. For whole-number input it is
 * evaluated with BigInt, so it is exact and never confuses a point on the
 * boundary with a point just inside. Only the coordinates of the resulting
 * vertices are floating point.
 *
 * The deque keeps only half-planes that contribute an edge of positive length,
 * so a result with no interior (empty, one point, one segment) comes out as
 * "nothing"; for few half-planes those degenerate results are then told apart
 * by looking at every meeting point (exactly again).
 */

export interface HalfPlane {
  p: Point;
  d: Point; // direction, not zero; the allowed side is the left
}

export type HalfPlaneResult =
  | { kind: "empty" }
  | { kind: "point"; pts: [Point] }
  | { kind: "segment"; pts: [Point, Point] }
  | { kind: "polygon"; pts: Point[]; unbounded: boolean };

/* NOTE: the half-planes of a polygon given counter-clockwise: the inside is on
 * the left of every edge */
export function edgesOf(pts: Point[]): HalfPlane[] {
  const ccw = signedArea2(pts) < 0 ? pts.slice().reverse() : pts;
  return ccw.map((a, i) => {
    const b = ccw[(i + 1) % ccw.length];
    return { p: a, d: { x: b.x - a.x, y: b.y - a.y } };
  });
}

const isInt = (v: number) => Number.isInteger(v);
const allInt = (hs: HalfPlane[]) =>
  hs.every((h) => isInt(h.p.x) && isInt(h.p.y) && isInt(h.d.x) && isInt(h.d.y));

const sgn = (v: number, eps = 0): -1 | 0 | 1 => (v > eps ? 1 : v < -eps ? -1 : 0);
const sgnB = (v: bigint): -1 | 0 | 1 => (v > 0n ? 1 : v < 0n ? -1 : 0);

const cr = (a: Point, b: Point) => a.x * b.y - a.y * b.x;

/* NOTE: sign of the angle order: -1 when a points "before" b (0..2pi from the
 * +x axis), 0 when they have the same direction */
function angleCmp(a: Point, b: Point): number {
  const half = (v: Point) => (v.y > 0 || (v.y === 0 && v.x > 0) ? 0 : 1);
  const ha = half(a);
  const hb = half(b);
  if (ha !== hb) return ha - hb;
  return -sgn(cr(a, b), 0);
}

class Maths {
  constructor(private readonly exact: boolean) {}

  /* NOTE: where the lines of i and j meet: p_i + t d_i with t = tn / td; td = 0
   * when they are parallel */
  private parts(i: HalfPlane, j: HalfPlane) {
    if (this.exact) {
      const B = BigInt;
      const td = B(i.d.x) * B(j.d.y) - B(i.d.y) * B(j.d.x);
      const tn =
        (B(j.p.x) - B(i.p.x)) * B(j.d.y) - (B(j.p.y) - B(i.p.y)) * B(j.d.x);
      return { td, tn };
    }
    const td = cr(i.d, j.d);
    const tn = cr({ x: j.p.x - i.p.x, y: j.p.y - i.p.y }, j.d);
    return { td, tn };
  }

  parallel(i: HalfPlane, j: HalfPlane): boolean {
    const { td } = this.parts(i, j);
    return this.exact ? td === 0n : Math.abs(td as number) < 1e-12;
  }

  /* NOTE: +1 if the meeting point of i and j is strictly inside k, 0 if it is
   * on its boundary, -1 if outside */
  side(i: HalfPlane, j: HalfPlane, k: HalfPlane): -1 | 0 | 1 {
    const { td, tn } = this.parts(i, j);
    if (this.exact) {
      const B = BigInt;
      const a =
        B(k.d.x) * (B(i.p.y) - B(k.p.y)) - B(k.d.y) * (B(i.p.x) - B(k.p.x));
      const c = B(k.d.x) * B(i.d.y) - B(k.d.y) * B(i.d.x);
      const s = sgnB(a * (td as bigint) + (tn as bigint) * c);
      return (s * sgnB(td as bigint)) as -1 | 0 | 1;
    }
    const dn = td as number;
    const tt = tn as number;
    const a = k.d.x * (i.p.y - k.p.y) - k.d.y * (i.p.x - k.p.x);
    const c = k.d.x * i.d.y - k.d.y * i.d.x;
    const v = a * dn + tt * c;
    const scale = Math.abs(a * dn) + Math.abs(tt * c) + 1e-300;
    const s = Math.abs(v) <= 1e-12 * scale ? 0 : v > 0 ? 1 : -1;
    return (s * (dn > 0 ? 1 : -1)) as -1 | 0 | 1;
  }

  meet(i: HalfPlane, j: HalfPlane): Point {
    const { td, tn } = this.parts(i, j);
    const t = Number(tn) / Number(td);
    return { x: i.p.x + i.d.x * t, y: i.p.y + i.d.y * t };
  }
}

const MAX_DEGENERATE = 60;

/* NOTE: the frame is a square of half-width `frame` around the origin that is
 * added so an unbounded region still has an end; `unbounded` says it touches */
export function halfPlaneIntersection(input: HalfPlane[], frame: number): HalfPlaneResult {
  const real = input.filter((h) => h.d.x !== 0 || h.d.y !== 0);
  const box: HalfPlane[] = [
    { p: { x: -frame, y: -frame }, d: { x: 1, y: 0 } },
    { p: { x: frame, y: -frame }, d: { x: 0, y: 1 } },
    { p: { x: frame, y: frame }, d: { x: -1, y: 0 } },
    { p: { x: -frame, y: frame }, d: { x: 0, y: -1 } },
  ];
  const all = [...real, ...box];
  const m = new Maths(allInt(all));
  const frameFrom = real.length;

  const strict = deque(all, m);
  if (strict) {
    const pts = strict.map((e) => e.pt);
    const unbounded = strict.some((e) => e.a >= frameFrom || e.b >= frameFrom);
    return { kind: "polygon", pts, unbounded };
  }
  return degenerate(all, m);
}

interface Corner {
  pt: Point;
  a: number; // the two half-planes that make this corner (indices into `all`)
  b: number;
}

/* NOTE: the polygon of positive area, or null when there is none */
function deque(all: HalfPlane[], m: Maths): Corner[] | null {
  const order = all.map((_, i) => i).sort((x, y) => angleCmp(all[x].d, all[y].d));
  // NOTE: of half-planes with the same direction only the innermost matters
  const uniq: number[] = [];
  for (const i of order) {
    const last = uniq[uniq.length - 1];
    if (last !== undefined && angleCmp(all[last].d, all[i].d) === 0) {
      // i is inside `last` when its point is strictly on the left of last
      const v = cr(all[last].d, {
        x: all[i].p.x - all[last].p.x,
        y: all[i].p.y - all[last].p.y,
      });
      if (v > 0) uniq[uniq.length - 1] = i;
    } else uniq.push(i);
  }

  const dq: number[] = [];
  const H = (i: number) => all[i];
  for (const i of uniq) {
    while (dq.length >= 2) {
      if (m.parallel(H(dq[dq.length - 2]), H(dq[dq.length - 1]))) return null;
      if (m.side(H(dq[dq.length - 2]), H(dq[dq.length - 1]), H(i)) > 0) break;
      dq.pop();
    }
    while (dq.length >= 2) {
      if (m.parallel(H(dq[0]), H(dq[1]))) return null;
      if (m.side(H(dq[0]), H(dq[1]), H(i)) > 0) break;
      dq.shift();
    }
    // NOTE: an opposite half-plane that leaves no room means no interior
    const last = dq[dq.length - 1];
    if (last !== undefined && m.parallel(H(last), H(i))) {
      const v = cr(H(last).d, { x: H(i).p.x - H(last).p.x, y: H(i).p.y - H(last).p.y });
      if (v <= 0) return null;
    }
    dq.push(i);
  }
  while (dq.length >= 3) {
    if (m.parallel(H(dq[dq.length - 2]), H(dq[dq.length - 1]))) return null;
    if (m.side(H(dq[dq.length - 2]), H(dq[dq.length - 1]), H(dq[0])) > 0) break;
    dq.pop();
  }
  while (dq.length >= 3) {
    if (m.parallel(H(dq[0]), H(dq[1]))) return null;
    if (m.side(H(dq[0]), H(dq[1]), H(dq[dq.length - 1])) > 0) break;
    dq.shift();
  }
  if (dq.length < 3) return null;
  const out: Corner[] = [];
  for (let k = 0; k < dq.length; k++) {
    const a = dq[k];
    const b = dq[(k + 1) % dq.length];
    if (m.parallel(H(a), H(b))) return null;
    out.push({ pt: m.meet(H(a), H(b)), a, b });
  }
  return out;
}

/* NOTE: no interior: is it empty, one point or one segment? Every meeting point
 * of two lines that is inside all the half-planes is a candidate. Done only for
 * a few half-planes (it tries all pairs); more of them are called empty. */
function degenerate(all: HalfPlane[], m: Maths): HalfPlaneResult {
  if (all.length > MAX_DEGENERATE + 4) return { kind: "empty" };
  const found: Point[] = [];
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      if (m.parallel(all[i], all[j])) continue;
      let ok = true;
      for (let k = 0; k < all.length && ok; k++) {
        if (k === i || k === j) continue;
        if (m.side(all[i], all[j], all[k]) < 0) ok = false;
      }
      if (!ok) continue;
      const p = m.meet(all[i], all[j]);
      if (!found.some((q) => Math.hypot(q.x - p.x, q.y - p.y) <= 1e-9 * Math.max(1, Math.hypot(p.x, p.y)))) {
        found.push(p);
      }
    }
  }
  if (found.length === 0) return { kind: "empty" };
  if (found.length === 1) return { kind: "point", pts: [found[0]] };
  // NOTE: all collinear: the segment between the two farthest apart
  let best: [Point, Point] = [found[0], found[1]];
  let bd = -1;
  for (const a of found) {
    for (const b of found) {
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d > bd) {
        bd = d;
        best = [a, b];
      }
    }
  }
  return { kind: "segment", pts: best };
}

/* NOTE: cut a convex polygon by the line through a -> b: the part on the left
 * and the part on the right (each may be empty). Exact side tests, floating
 * point crossing points. */
export function cutConvex(
  poly: Point[],
  a: Point,
  b: Point,
): { left: Point[]; right: Point[] } {
  const d = { x: b.x - a.x, y: b.y - a.y };
  const side = (p: Point) => sgn(cr(d, { x: p.x - a.x, y: p.y - a.y }), 0);
  const left: Point[] = [];
  const right: Point[] = [];
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % n];
    const sp = side(p);
    const sq = side(q);
    if (sp >= 0) left.push(p);
    if (sp <= 0) right.push(p);
    if (sp * sq < 0) {
      const tp = cr(d, { x: p.x - a.x, y: p.y - a.y });
      const tq = cr(d, { x: q.x - a.x, y: q.y - a.y });
      const t = tp / (tp - tq);
      const x = { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
      left.push(x);
      right.push(x);
    }
  }
  const clean = (v: Point[]) => (v.length >= 3 && Math.abs(signedArea2(v)) > 0 ? v : []);
  return { left: clean(left), right: clean(right) };
}
