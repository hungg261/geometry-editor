import { Point } from "../types";
import { cross3, dist2 } from "../geometry/vec";
import { convexHull } from "./convexHull";

/* NOTE: <<- Summary ->>
 * Rotating calipers on the convex hull (counter-clockwise, no collinear
 * vertices): for every hull edge the farthest vertex in some direction is
 * found by a pointer that only moves forward, so each answer is O(h) after the
 * hull. Whole-number input stays exact: every compared quantity is an integer
 * (a squared length or a cross product), only the final width and rectangle
 * corners are divided.
 */

const sub = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y });
const dot = (a: Point, b: Point): number => a.x * b.x + a.y * b.y;
const crs = (a: Point, b: Point): number => a.x * b.y - a.y * b.x;

export interface Diameter {
  a: Point;
  b: Point;
  d2: number; // exact for whole-number input
}

/* NOTE: farthest pair of points: always two hull vertices, found as the
 * antipodal pairs of the hull. */
export function diameter(points: Point[]): Diameter | null {
  const h = convexHull(points);
  if (h.length === 0) return null;
  if (h.length === 1) return { a: h[0], b: h[0], d2: 0 };
  if (h.length === 2) return { a: h[0], b: h[1], d2: dist2(h[0], h[1]) };
  const n = h.length;
  let best: Diameter = { a: h[0], b: h[1], d2: dist2(h[0], h[1]) };
  let j = 1;
  for (let i = 0; i < n; i++) {
    const a = h[i];
    const b = h[(i + 1) % n];
    // the vertex farthest from the line ab does not move backwards
    while (
      cross3(a, b, h[(j + 1) % n]) > cross3(a, b, h[j % n])
    ) {
      j++;
    }
    for (const v of [h[j % n], h[(j + 1) % n]]) {
      for (const u of [a, b]) {
        const d2 = dist2(u, v);
        if (d2 > best.d2) best = { a: u, b: v, d2 };
      }
    }
  }
  return best;
}

export interface Width {
  edgeA: Point; // the hull edge the width is measured from
  edgeB: Point;
  apex: Point; // the vertex farthest from that edge
  foot: Point; // where the perpendicular from apex meets the edge's line
  w2num: number; // width^2 = w2num / w2den, exact for whole numbers
  w2den: number;
  width: number;
}

/* NOTE: the smallest distance between two parallel lines that enclose all the
 * points. It is attained with one line on a hull edge. 0 when the points are
 * on one line. */
export function width(points: Point[]): Width | null {
  const h = convexHull(points);
  if (h.length === 0) return null;
  if (h.length < 3) {
    const a = h[0];
    const b = h[h.length - 1];
    return { edgeA: a, edgeB: b, apex: b, foot: b, w2num: 0, w2den: 1, width: 0 };
  }
  const n = h.length;
  let best: Width | null = null;
  let j = 1;
  for (let i = 0; i < n; i++) {
    const a = h[i];
    const b = h[(i + 1) % n];
    while (cross3(a, b, h[(j + 1) % n]) > cross3(a, b, h[j % n])) j++;
    const apex = h[j % n];
    const c = cross3(a, b, apex);
    const e2 = dist2(a, b);
    const w2 = (c * c) / e2;
    if (best === null || w2 < best.w2num / best.w2den) {
      const t = dot(sub(apex, a), sub(b, a)) / e2;
      best = {
        edgeA: a,
        edgeB: b,
        apex,
        foot: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t },
        w2num: c * c,
        w2den: e2,
        width: Math.sqrt(w2),
      };
    }
  }
  return best;
}

export interface Rectangle {
  corners: Point[]; // counter-clockwise; collapsed to a segment or a point when flat
  area: number;
  // NOTE: 2 * area = twice2 / den (exact for whole numbers)
  areaNum: number;
  areaDen: number;
  edgeA: Point; // the hull edge one side lies on
  edgeB: Point;
}

/* NOTE: the enclosing rectangle of the smallest area. One of its sides lies on
 * a hull edge, so each edge is tried with the extreme vertices along it
 * (right, top, left), each found by a pointer that only moves forward. */
export function minAreaRectangle(points: Point[]): Rectangle | null {
  const h = convexHull(points);
  if (h.length === 0) return null;
  if (h.length < 3) {
    const a = h[0];
    const b = h[h.length - 1];
    return { corners: h.length === 1 ? [a] : [a, b], area: 0, areaNum: 0, areaDen: 1, edgeA: a, edgeB: b };
  }
  const n = h.length;
  const argmax = (f: (p: Point) => number) => {
    let k = 0;
    for (let i = 1; i < n; i++) if (f(h[i]) > f(h[k])) k = i;
    return k;
  };
  let best: Rectangle | null = null;
  let right = 0;
  let top = 0;
  let left = 0;
  for (let i = 0; i < n; i++) {
    const a = h[i];
    const e = sub(h[(i + 1) % n], a);
    const fr = (p: Point) => dot(e, sub(p, a)); // along the edge
    const ft = (p: Point) => crs(e, sub(p, a)); // away from the edge
    const fl = (p: Point) => -dot(e, sub(p, a));
    if (i === 0) {
      right = argmax(fr);
      top = argmax(ft);
      left = argmax(fl);
    } else {
      for (let s = 0; s < n && fr(h[(right + 1) % n]) > fr(h[right]); s++) right = (right + 1) % n;
      for (let s = 0; s < n && ft(h[(top + 1) % n]) > ft(h[top]); s++) top = (top + 1) % n;
      for (let s = 0; s < n && fl(h[(left + 1) % n]) > fl(h[left]); s++) left = (left + 1) % n;
    }
    const e2 = dot(e, e);
    const wNum = fr(h[right]) + fl(h[left]); // length along the edge, times |e|
    const hNum = ft(h[top]); // height, times |e|
    const areaNum = wNum * hNum;
    if (best === null || areaNum / e2 < best.areaNum / best.areaDen) {
      const len = Math.sqrt(e2);
      const u = { x: e.x / len, y: e.y / len };
      const nrm = { x: -u.y, y: u.x };
      const t0 = -fl(h[left]) / len;
      const t1 = fr(h[right]) / len;
      const s1 = hNum / len;
      const at = (t: number, s: number): Point => ({
        x: a.x + u.x * t + nrm.x * s,
        y: a.y + u.y * t + nrm.y * s,
      });
      best = {
        corners: [at(t0, 0), at(t1, 0), at(t1, s1), at(t0, s1)],
        area: areaNum / e2,
        areaNum,
        areaDen: e2,
        edgeA: a,
        edgeB: h[(i + 1) % n],
      };
    }
  }
  return best;
}
