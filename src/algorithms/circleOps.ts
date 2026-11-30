import { Point } from "../types";

/* NOTE: <<- Summary ->>
 * Circle with line / circle intersections and tangents. Whole-number input is
 * decided exactly (squared distances compared with squared radii, a
 * discriminant compared with 0), so a tangent is reported as a tangent and
 * never as "two points very close"; only the coordinates of the resulting
 * points are floating point. Decimals use a relative tolerance.
 */

export interface Circle {
  c: Point;
  r: number;
}

const REL = 1e-9;
const same = (a: number, b: number): boolean =>
  Math.abs(a - b) <= REL * Math.max(1, Math.abs(a), Math.abs(b));
const isInt = (v: number) => Number.isInteger(v);
const intCircle = (k: Circle) => isInt(k.c.x) && isInt(k.c.y) && isInt(k.r);

/* ----------------------------------------------------------- circle & line */

export type LineKind = "line" | "ray" | "segment";

export interface LineLike {
  kind: LineKind;
  a: Point;
  b: Point;
}

export interface LineHit {
  points: Point[]; // 0, 1 (tangent or only one end inside) or 2
  tangent: boolean;
}

/* NOTE: where the line through a, b meets the circle, kept only where the
 * shape exists: a ray from a through b (t >= 0), a segment (0 <= t <= 1) */
export function circleLine(k: Circle, l: LineLike): LineHit {
  const dx = l.b.x - l.a.x;
  const dy = l.b.y - l.a.y;
  const fx = l.a.x - k.c.x;
  const fy = l.a.y - k.c.y;
  const A = dx * dx + dy * dy;
  const B = dx * fx + dy * fy;
  const C = fx * fx + fy * fy - k.r * k.r;
  if (A === 0) return { points: [], tangent: false };
  const disc = B * B - A * C;
  const exact = intCircle(k) && [l.a.x, l.a.y, l.b.x, l.b.y].every(isInt);
  const zero = exact ? disc === 0 : Math.abs(disc) <= REL * Math.max(1, B * B, Math.abs(A * C));
  if (disc < 0 && !zero) return { points: [], tangent: false };
  const root = zero ? 0 : Math.sqrt(disc);
  const ts = zero ? [-B / A] : [(-B - root) / A, (-B + root) / A];
  const eps = exact ? 0 : 1e-12;
  const keep = (t: number) =>
    l.kind === "line" || (l.kind === "ray" ? t >= -eps : t >= -eps && t <= 1 + eps);
  const points = ts
    .filter(keep)
    .map((t) => ({ x: l.a.x + t * dx, y: l.a.y + t * dy }));
  return { points, tangent: zero };
}

/* ---------------------------------------------------------- circle & circle */

export type CircleRelation =
  | "same"
  | "apart"
  | "touch-outside"
  | "cross"
  | "touch-inside"
  | "inside";

export interface CircleHit {
  relation: CircleRelation;
  points: Point[];
}

export function circleCircle(p: Circle, q: Circle): CircleHit {
  const dx = q.c.x - p.c.x;
  const dy = q.c.y - p.c.y;
  const d2 = dx * dx + dy * dy;
  const sum2 = (p.r + q.r) ** 2;
  const diff2 = (p.r - q.r) ** 2;
  const exact = intCircle(p) && intCircle(q);
  const eq = (a: number, b: number) => (exact ? a === b : same(a, b));
  if (eq(d2, 0) && eq(p.r, q.r)) return { relation: "same", points: [] };
  if (!eq(d2, sum2) && d2 > sum2) return { relation: "apart", points: [] };
  if (!eq(d2, diff2) && d2 < diff2) return { relation: "inside", points: [] };
  const d = Math.sqrt(d2);
  if (d === 0) return { relation: "inside", points: [] };
  const ux = dx / d;
  const uy = dy / d;
  const a = (d2 + p.r * p.r - q.r * q.r) / (2 * d);
  const base = { x: p.c.x + a * ux, y: p.c.y + a * uy };
  if (eq(d2, sum2) || eq(d2, diff2)) {
    return { relation: eq(d2, sum2) ? "touch-outside" : "touch-inside", points: [base] };
  }
  const h = Math.sqrt(Math.max(0, p.r * p.r - a * a));
  return {
    relation: "cross",
    points: [
      { x: base.x - h * uy, y: base.y + h * ux },
      { x: base.x + h * uy, y: base.y - h * ux },
    ],
  };
}

/* ---------------------------------------------------------------- tangents */

export interface Tangent {
  from: Point; // the point on the first shape (the outside point, or the first circle)
  to: Point; // the tangent point on the circle (the second circle)
}

/* NOTE: the tangents from a point to a circle, as segments from the point to
 * the touching point: none from inside, one from the circle itself, else two */
export function tangentsFromPoint(pt: Point, k: Circle): Tangent[] {
  const vx = pt.x - k.c.x;
  const vy = pt.y - k.c.y;
  const d2 = vx * vx + vy * vy;
  const r2 = k.r * k.r;
  const exact = intCircle(k) && isInt(pt.x) && isInt(pt.y);
  const eq = exact ? d2 === r2 : same(d2, r2);
  if (eq) return [{ from: pt, to: pt }];
  if (d2 < r2) return [];
  const len = Math.sqrt(d2 - r2);
  const f = r2 / d2;
  const g = (k.r * len) / d2;
  const bx = k.c.x + f * vx;
  const by = k.c.y + f * vy;
  return [
    { from: pt, to: { x: bx - g * vy, y: by + g * vx } },
    { from: pt, to: { x: bx + g * vy, y: by - g * vx } },
  ];
}

/* NOTE: the common tangents of two circles: 4 when they are apart, 3 when they
 * touch outside, 2 when they cross, 1 when they touch inside, 0 otherwise
 * (one inside the other, or the same centre). Found as the lines n.p = k that
 * are at distance r1 from c1 and (signed by s) r2 from c2. */
export function commonTangents(p: Circle, q: Circle): Tangent[] {
  const vx = q.c.x - p.c.x;
  const vy = q.c.y - p.c.y;
  const d2 = vx * vx + vy * vy;
  if (d2 === 0) return [];
  const d = Math.sqrt(d2);
  const ux = vx / d;
  const uy = vy / d;
  const exact = intCircle(p) && intCircle(q);
  const out: Tangent[] = [];
  for (const s of [1, -1]) {
    const m = s * q.r - p.r; // n . v = m
    const m2 = m * m;
    const eq = exact ? m2 === d2 : same(m2, d2);
    if (!eq && m2 > d2) continue;
    const along = m / d;
    const across = eq ? 0 : Math.sqrt(Math.max(0, 1 - along * along));
    for (const side of eq ? [0] : [1, -1]) {
      const nx = along * ux - side * across * uy;
      const ny = along * uy + side * across * ux;
      out.push({
        from: { x: p.c.x - p.r * nx, y: p.c.y - p.r * ny },
        to: { x: q.c.x - s * q.r * nx, y: q.c.y - s * q.r * ny },
      });
    }
  }
  return out;
}
