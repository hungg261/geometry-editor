import { Point } from "../types";
import { isInt } from "../geometry/vec";
import { pointInPolygon } from "./pointInPolygon";

export interface PickInfo {
  area2: number; // 2S, exact
  boundary: number; // B: lattice points on the outline
  interior: number; // I = (2S - B + 2) / 2
  total: number; // I + B
}

const gcd = (a: number, b: number): number => {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
};

export const isLatticePolygon = (pts: Point[]): boolean =>
  pts.every((p) => isInt(p.x) && isInt(p.y));

/* NOTE: Pick's theorem, S = I + B/2 - 1, for a simple polygon with integer
 * vertices: B = sum of gcd(|dx|, |dy|) over the edges, I = (2S - B + 2) / 2 */
export function pick(pts: Point[]): PickInfo {
  const n = pts.length;
  let a2 = 0;
  let boundary = 0;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    a2 += p.x * q.y - q.x * p.y;
    boundary += gcd(q.x - p.x, q.y - p.y);
  }
  a2 = Math.abs(a2);
  const interior = (a2 - boundary + 2) / 2;
  return { area2: a2, boundary, interior, total: interior + boundary };
}

/* NOTE: the lattice points inside or on the polygon, by testing every point of
 * the bounding box; the caller bounds the size of that box */
export function latticePointsIn(pts: Point[]): Point[] {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const out: Point[] = [];
  for (let x = Math.min(...xs); x <= Math.max(...xs); x++) {
    for (let y = Math.min(...ys); y <= Math.max(...ys); y++) {
      if (pointInPolygon({ x, y }, pts) !== "out") out.push({ x, y });
    }
  }
  return out;
}
