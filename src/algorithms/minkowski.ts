import { Point } from "../types";
import { convexHull } from "./convexHull";

/* NOTE: Minkowski sum of two convex polygons: walk both outlines from their
 * lowest-leftmost vertex and always take the edge with the smaller polar angle
 * (equal angles take both). Exact for any input, O(n + m). The result is
 * counter-clockwise with no collinear vertices. */
export function minkowskiSum(a: Point[], b: Point[]): Point[] {
  const A = convexHull(a);
  const B = convexHull(b);
  if (A.length === 0 || B.length === 0) return [];
  if (A.length === 1) return B.map((p) => ({ x: p.x + A[0].x, y: p.y + A[0].y }));
  if (B.length === 1) return A.map((p) => ({ x: p.x + B[0].x, y: p.y + B[0].y }));
  const start = (P: Point[]) => {
    let k = 0;
    for (let i = 1; i < P.length; i++) {
      if (P[i].y < P[k].y || (P[i].y === P[k].y && P[i].x < P[k].x)) k = i;
    }
    return k;
  };
  const sa = start(A);
  const sb = start(B);
  const n = A.length;
  const m = B.length;
  const out: Point[] = [];
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    const p = A[(sa + i) % n];
    const q = B[(sb + j) % m];
    out.push({ x: p.x + q.x, y: p.y + q.y });
    if (i === n) {
      j++;
      continue;
    }
    if (j === m) {
      i++;
      continue;
    }
    const pn = A[(sa + i + 1) % n];
    const qn = B[(sb + j + 1) % m];
    const c = (pn.x - p.x) * (qn.y - q.y) - (pn.y - p.y) * (qn.x - q.x);
    if (c >= 0) i++;
    if (c <= 0) j++;
  }
  return convexHull(out); // NOTE: also drops repeated and flat vertices
}
