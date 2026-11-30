import { Point } from "../types";
import { orient } from "../geometry/vec";
import { uniqueSorted } from "./convexHull";

/* NOTE: <<- Summary ->>
 * Delaunay triangulation and its dual, the Voronoi diagram.
 *
 * Delaunay: the points are sorted and added one by one to the hull (each new
 * point is outside it), which gives some triangulation; then edges that are not
 * locally Delaunay are flipped (Lawson) until none is. The two predicates are
 * exact for whole-number input ("is d inside the circle through a, b, c" is the
 * sign of a 3 x 3 determinant, done with BigInt), so cocircular points never
 * make it loop or flip back and forth. O(n h) to build, flips usually O(n).
 *
 * Voronoi: one vertex per triangle (its circumcentre); an edge for every
 * Delaunay edge: between the two circumcentres, or, for a hull edge, a ray that
 * leaves the hull (drawn up to a frame).
 */

export const MAX_DELAUNAY_POINTS = 2000;

export type Tri = [number, number, number]; // indices into `pts`, counter-clockwise

export interface Delaunay {
  pts: Point[]; // the distinct points, sorted by x then y
  tris: Tri[];
}

const isInt = (v: number) => Number.isInteger(v);

/* NOTE: > 0 when d is strictly inside the circle through a, b, c (counter-
 * clockwise), 0 when on it, < 0 outside */
export function inCircle(a: Point, b: Point, c: Point, d: Point): -1 | 0 | 1 {
  if ([a, b, c, d].every((p) => isInt(p.x) && isInt(p.y))) {
    const B = BigInt;
    const adx = B(a.x) - B(d.x);
    const ady = B(a.y) - B(d.y);
    const bdx = B(b.x) - B(d.x);
    const bdy = B(b.y) - B(d.y);
    const cdx = B(c.x) - B(d.x);
    const cdy = B(c.y) - B(d.y);
    const ad = adx * adx + ady * ady;
    const bd = bdx * bdx + bdy * bdy;
    const cd = cdx * cdx + cdy * cdy;
    const det =
      adx * (bdy * cd - bd * cdy) - ady * (bdx * cd - bd * cdx) + ad * (bdx * cdy - bdy * cdx);
    return det > 0n ? 1 : det < 0n ? -1 : 0;
  }
  const adx = a.x - d.x;
  const ady = a.y - d.y;
  const bdx = b.x - d.x;
  const bdy = b.y - d.y;
  const cdx = c.x - d.x;
  const cdy = c.y - d.y;
  const ad = adx * adx + ady * ady;
  const bd = bdx * bdx + bdy * bdy;
  const cd = cdx * cdx + cdy * cdy;
  const t1 = adx * (bdy * cd - bd * cdy);
  const t2 = ady * (bdx * cd - bd * cdx);
  const t3 = ad * (bdx * cdy - bdy * cdx);
  const det = t1 - t2 + t3;
  const scale = Math.abs(t1) + Math.abs(t2) + Math.abs(t3);
  return Math.abs(det) <= 1e-12 * scale ? 0 : det > 0 ? 1 : -1;
}

export function delaunay(points: Point[]): Delaunay {
  const pts = uniqueSorted(points);
  const n = pts.length;
  const empty: Delaunay = { pts, tris: [] };
  if (n < 3) return empty;

  // NOTE: the sorted prefix that lies on one line, then the first point off it
  let k = 2;
  while (k < n && orient(pts[0], pts[1], pts[k]) === 0) k++;
  if (k === n) return empty;

  const tris: Tri[] = [];
  for (let i = 0; i + 1 < k; i++) {
    tris.push(
      orient(pts[i], pts[i + 1], pts[k]) > 0 ? [i, i + 1, k] : [i + 1, i, k],
    );
  }
  // the hull so far, counter-clockwise, with every point of the line on it
  let hull: number[] = Array.from({ length: k + 1 }, (_, i) => i);
  if (orient(pts[0], pts[k - 1], pts[k]) < 0) hull.reverse();

  for (let i = k + 1; i < n; i++) {
    const m = hull.length;
    const visible = (j: number) => orient(pts[hull[j]], pts[hull[(j + 1) % m]], pts[i]) < 0;
    let start = -1;
    for (let j = 0; j < m; j++) {
      if (visible(j) && !visible((j + m - 1) % m)) {
        start = j;
        break;
      }
    }
    if (start < 0) return empty; // cannot happen: the new point is outside the hull
    let len = 0;
    while (len < m && visible((start + len) % m)) len++;
    for (let t = 0; t < len; t++) {
      const u = hull[(start + t) % m];
      const v = hull[(start + t + 1) % m];
      tris.push([v, u, i]);
    }
    // NOTE: the visible chain start..start+len is replaced by the new point
    const next: number[] = [];
    for (let j = 0; j < m - len + 1; j++) next.push(hull[(start + len + j) % m]);
    // next = [end of chain, ..., start of chain]: close the polygon through i
    next.push(i);
    hull = next;
  }

  flip(pts, tris);
  return { pts, tris };
}

/* Lawson flips until every edge is locally Delaunay */
function flip(pts: Point[], tris: Tri[]): void {
  const n = pts.length;
  const key = (a: number, b: number) => a * n + b;
  const owner = new Map<number, number>();
  const register = (t: number) => {
    const [a, b, c] = tris[t];
    owner.set(key(a, b), t);
    owner.set(key(b, c), t);
    owner.set(key(c, a), t);
  };
  tris.forEach((_, t) => register(t));
  const stack: [number, number][] = [];
  for (const [a, b, c] of tris) stack.push([a, b], [b, c], [c, a]);

  // NOTE: with exact predicates this always ends; the cap only guards decimals
  let budget = 60 * n * n + 1000;
  while (stack.length > 0 && budget-- > 0) {
    const [a, b] = stack.pop()!;
    const t1 = owner.get(key(a, b));
    const t2 = owner.get(key(b, a));
    if (t1 === undefined || t2 === undefined) continue; // a hull edge
    const c = tris[t1].find((v) => v !== a && v !== b)!;
    const d = tris[t2].find((v) => v !== a && v !== b)!;
    if (inCircle(pts[a], pts[b], pts[c], pts[d]) <= 0) continue;
    // NOTE: the quadrilateral a, d, b, c must be convex for the flip to be possible
    if (orient(pts[a], pts[d], pts[c]) <= 0 || orient(pts[d], pts[b], pts[c]) <= 0) continue;
    for (const t of [t1, t2]) {
      const [p, q, r] = tris[t];
      owner.delete(key(p, q));
      owner.delete(key(q, r));
      owner.delete(key(r, p));
    }
    tris[t1] = [a, d, c];
    tris[t2] = [d, b, c];
    register(t1);
    register(t2);
    stack.push([a, d], [c, a], [d, b], [b, c]);
  }
}

/* ------------------------------------------------------------------ Voronoi */

export interface VoronoiEdge {
  a: Point;
  b: Point;
  sites: [Point, Point]; // the two points this edge is halfway between
  infinite: boolean; // it really goes on for ever; b is where it was cut
}

export interface VoronoiDiagram {
  sites: Point[];
  vertices: Point[]; // circumcentres of the Delaunay triangles
  edges: VoronoiEdge[];
}

export function circumcentre(a: Point, b: Point, c: Point): Point {
  const bx = b.x - a.x;
  const by = b.y - a.y;
  const cx = c.x - a.x;
  const cy = c.y - a.y;
  const d = 2 * (bx * cy - by * cx);
  const b2 = bx * bx + by * by;
  const c2 = cx * cx + cy * cy;
  return { x: a.x + (cy * b2 - by * c2) / d, y: a.y + (bx * c2 - cx * b2) / d };
}

export function voronoi(points: Point[]): VoronoiDiagram {
  const dt = delaunay(points);
  const { pts, tris } = dt;
  const out: VoronoiDiagram = { sites: pts, vertices: [], edges: [] };
  if (pts.length < 2) return out;

  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const centre = {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2,
  };
  const extent = Math.max(1, Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  const tiny = 1e-9 * extent;

  // NOTE: no triangle: every point on one line, the edges are the bisectors of
  // neighbours, as lines that leave the picture on both sides
  if (tris.length === 0) {
    for (let i = 0; i + 1 < pts.length; i++) {
      const p = pts[i];
      const q = pts[i + 1];
      const mx = (p.x + q.x) / 2;
      const my = (p.y + q.y) / 2;
      const len = Math.hypot(q.x - p.x, q.y - p.y);
      const nx = -(q.y - p.y) / len;
      const ny = (q.x - p.x) / len;
      const reach = 3 * extent;
      out.edges.push({
        a: { x: mx - nx * reach, y: my - ny * reach },
        b: { x: mx + nx * reach, y: my + ny * reach },
        sites: [p, q],
        infinite: true,
      });
    }
    return out;
  }

  const cc = tris.map(([a, b, c]) => circumcentre(pts[a], pts[b], pts[c]));
  out.vertices = cc;
  const n = pts.length;
  const owner = new Map<number, number>();
  tris.forEach(([a, b, c], t) => {
    owner.set(a * n + b, t);
    owner.set(b * n + c, t);
    owner.set(c * n + a, t);
  });
  for (let t = 0; t < tris.length; t++) {
    const [a, b, c] = tris[t];
    for (const [u, v] of [[a, b], [b, c], [c, a]] as const) {
      const other = owner.get(v * n + u);
      if (other === undefined) {
        // NOTE: a hull edge u -> v with the triangle on its left: the edge goes out to the right
        const dx = pts[v].x - pts[u].x;
        const dy = pts[v].y - pts[u].y;
        const len = Math.hypot(dx, dy);
        const nx = dy / len;
        const ny = -dx / len;
        const reach = 3 * extent + 2 * Math.hypot(cc[t].x - centre.x, cc[t].y - centre.y);
        out.edges.push({
          a: cc[t],
          b: { x: cc[t].x + nx * reach, y: cc[t].y + ny * reach },
          sites: [pts[u], pts[v]],
          infinite: true,
        });
      } else if (t < other) {
        const p = cc[t];
        const q = cc[other];
        // NOTE: cocircular points give triangles with the same circumcentre: no edge
        if (Math.hypot(p.x - q.x, p.y - q.y) <= tiny) continue;
        out.edges.push({ a: p, b: q, sites: [pts[u], pts[v]], infinite: false });
      }
    }
  }
  return out;
}

/* NOTE: every Delaunay edge once, as a pair of points */
export function delaunayEdges(dt: Delaunay): [Point, Point][] {
  const n = dt.pts.length;
  const seen = new Set<number>();
  const out: [Point, Point][] = [];
  for (const [a, b, c] of dt.tris) {
    for (const [u, v] of [[a, b], [b, c], [c, a]] as const) {
      const lo = Math.min(u, v);
      const hi = Math.max(u, v);
      if (seen.has(lo * n + hi)) continue;
      seen.add(lo * n + hi);
      out.push([dt.pts[lo], dt.pts[hi]]);
    }
  }
  return out;
}
