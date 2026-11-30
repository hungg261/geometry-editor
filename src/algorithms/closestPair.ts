import { Point } from "../types";
import { dist2 } from "../geometry/vec";

export interface Pair {
  a: Point;
  b: Point;
  d2: number; // squared distance (exact for integer input)
}

/* NOTE: divide and conquer, O(n log n). Points are sorted by x once; every
 * level of the recursion merges its halves by y, so the strip near the
 * dividing line can be scanned in linear time. Duplicate points give d2 = 0. */
export function closestPair(pts: Point[]): Pair | null {
  const n = pts.length;
  if (n < 2) return null;
  const p = [...pts].sort((u, v) => u.x - v.x || u.y - v.y);
  const buf: Point[] = new Array(n);
  const strip: Point[] = new Array(n);
  let best: Pair = { a: p[0], b: p[1], d2: dist2(p[0], p[1]) };

  const consider = (u: Point, v: Point) => {
    const d2 = dist2(u, v);
    if (d2 < best.d2) best = { a: u, b: v, d2 };
  };

  const rec = (l: number, r: number): void => {
    if (r - l <= 3) {
      for (let i = l; i < r; i++) for (let j = i + 1; j < r; j++) consider(p[i], p[j]);
      const sub = p.slice(l, r).sort((u, v) => u.y - v.y);
      for (let k = 0; k < sub.length; k++) p[l + k] = sub[k];
      return;
    }
    const m = (l + r) >> 1;
    const midX = p[m].x;
    rec(l, m);
    rec(m, r);

    // NOTE: merge the two halves, each already sorted by y
    let i = l;
    let j = m;
    let k = l;
    while (i < m && j < r) buf[k++] = p[i].y <= p[j].y ? p[i++] : p[j++];
    while (i < m) buf[k++] = p[i++];
    while (j < r) buf[k++] = p[j++];
    for (let t = l; t < r; t++) p[t] = buf[t];

    let size = 0;
    for (let t = l; t < r; t++) {
      const dx = p[t].x - midX;
      if (dx * dx >= best.d2) continue;
      for (let s = size - 1; s >= 0; s--) {
        const dy = p[t].y - strip[s].y;
        if (dy * dy >= best.d2) break;
        consider(strip[s], p[t]);
      }
      strip[size++] = p[t];
    }
  };

  rec(0, n);
  return best;
}
