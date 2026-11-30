import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { Point } from "../types";
import {
  Delaunay,
  MAX_DELAUNAY_POINTS,
  circumcentre,
  delaunay,
  delaunayEdges,
  inCircle,
  voronoi,
} from "./delaunay";
import { convexHull, signedArea2, uniqueSorted } from "./convexHull";
import { ALGOS, ALL_OFF, DEFAULT_ALGO_OPTIONS, runAlgos } from "./algoRegistry";
import { parseInput } from "../input/parseInput";
import { build } from "../input/buildFrom";

const P = (x: number, y: number): Point => ({ x, y });
const int = (lo: number, hi: number) => fc.integer({ min: lo, max: hi });
const cloud = (max: number, lo = 3, hi = 14) =>
  fc.array(fc.record({ x: int(-max, max), y: int(-max, max) }), { minLength: lo, maxLength: hi });

const tri = (dt: Delaunay) => dt.tris.map(([a, b, c]) => [dt.pts[a], dt.pts[b], dt.pts[c]] as [Point, Point, Point]);
const area2 = (t: Point[]) => signedArea2(t);
const collinearAll = (pts: Point[]) => convexHull(pts, false).length < 3;

describe("inCircle", () => {
  const a = P(0, 0);
  const b = P(4, 0);
  const c = P(0, 4); // circle through them: centre (2,2), radius sqrt 8
  it("inside, on and outside (exact)", () => {
    expect(inCircle(a, b, c, P(2, 2))).toBe(1);
    expect(inCircle(a, b, c, P(4, 4))).toBe(0);
    expect(inCircle(a, b, c, P(5, 5))).toBe(-1);
  });
  it("cyclic order of the triangle does not change the answer", () => {
    expect(inCircle(b, c, a, P(2, 2))).toBe(1);
    expect(inCircle(c, a, b, P(5, 5))).toBe(-1);
  });
  it("decimals work too", () => {
    expect(inCircle(a, P(1, 0), P(0, 1), P(1, 1))).toBe(0);
    expect(inCircle(a, P(1, 0), P(0, 1), P(0.4, 0.4))).toBe(1);
    expect(inCircle(a, P(1, 0), P(0, 1), P(1.1, 1.1))).toBe(-1);
  });
  it("is exact for big whole numbers where floating point would not be", () => {
    const k = 3e7;
    expect(inCircle(P(0, 0), P(k, 0), P(0, k), P(k, k))).toBe(0);
    expect(inCircle(P(0, 0), P(k, 0), P(0, k), P(k, k - 1))).toBe(1);
  });
});

describe("delaunay", () => {
  it("fewer than 3 points, or all on a line, give no triangles", () => {
    expect(delaunay([]).tris).toEqual([]);
    expect(delaunay([P(0, 0), P(1, 1)]).tris).toEqual([]);
    expect(delaunay([P(0, 0), P(1, 1), P(2, 2), P(5, 5)]).tris).toEqual([]);
  });
  it("one triangle for three points", () => {
    expect(delaunay([P(0, 0), P(4, 0), P(0, 3)]).tris).toHaveLength(1);
  });
  it("duplicates are ignored", () => {
    expect(delaunay([P(0, 0), P(0, 0), P(4, 0), P(0, 3), P(4, 0)]).tris).toHaveLength(1);
  });
  it("a square with its centre makes 4 triangles", () => {
    expect(delaunay([P(0, 0), P(4, 0), P(4, 4), P(0, 4), P(2, 2)]).tris).toHaveLength(4);
  });
  it("cocircular points (a square, a grid) do not loop and still cover the hull", () => {
    const grid: Point[] = [];
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) grid.push(P(i, j));
    const dt = delaunay(grid);
    expect(dt.tris).toHaveLength(2 * 36 - 20 - 2);
    expect(tri(dt).reduce((s, t) => s + Math.abs(area2(t)), 0)).toBe(2 * 25);
  });
  it("a collinear run followed by a point off the line is triangulated", () => {
    // NOTE: every point is on the hull, so 2n - b - 2 = 3 triangles
    const dt = delaunay([P(0, 0), P(1, 0), P(2, 0), P(3, 0), P(1, 2)]);
    expect(dt.tris).toHaveLength(3);
    const dt2 = delaunay([P(0, 0), P(1, 0), P(2, 0), P(0.5, 2), P(2.5, -2)]);
    expect(dt2.tris).toHaveLength(4);
  });

  it("every triangle is counter-clockwise and has an empty circle (property)", () => {
    fc.assert(
      fc.property(cloud(8, 3, 16), (ps) => {
        const dt = delaunay(ps);
        for (const [a, b, c] of tri(dt)) {
          expect(area2([a, b, c])).toBeGreaterThan(0);
          for (const p of dt.pts) expect(inCircle(a, b, c, p)).toBeLessThanOrEqual(0);
        }
      }),
      { numRuns: 300 },
    );
  });

  it("the triangles tile the hull: count and area (property)", () => {
    fc.assert(
      fc.property(cloud(10, 3, 20), (ps) => {
        const uniq = uniqueSorted(ps);
        const dt = delaunay(ps);
        if (collinearAll(uniq)) {
          expect(dt.tris).toEqual([]);
          return;
        }
        const onHull = convexHull(uniq, true).length;
        expect(dt.tris).toHaveLength(2 * uniq.length - onHull - 2);
        const total = tri(dt).reduce((s, t) => s + Math.abs(area2(t)), 0);
        expect(total).toBe(Math.abs(signedArea2(convexHull(uniq))));
      }),
      { numRuns: 300 },
    );
  });

  it("no two triangles overlap: every edge is used at most twice, in opposite directions (property)", () => {
    fc.assert(
      fc.property(cloud(8, 3, 16), (ps) => {
        const dt = delaunay(ps);
        const seen = new Map<string, number>();
        for (const [a, b, c] of dt.tris) {
          for (const [u, v] of [[a, b], [b, c], [c, a]]) {
            const k = `${u}>${v}`;
            seen.set(k, (seen.get(k) ?? 0) + 1);
          }
        }
        for (const n of seen.values()) expect(n).toBe(1);
      }),
      { numRuns: 200 },
    );
  });

  it("delaunayEdges lists each edge once", () => {
    const dt = delaunay([P(0, 0), P(4, 0), P(4, 4), P(0, 4), P(2, 2)]);
    const e = delaunayEdges(dt);
    expect(e).toHaveLength(8); // 4 sides + 4 spokes
    expect(new Set(e.map(([a, b]) => `${a.x},${a.y}-${b.x},${b.y}`)).size).toBe(8);
  });

  it("handles a few hundred points quickly", () => {
    const pts: Point[] = [];
    let s = 7;
    const r = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let i = 0; i < 600; i++) pts.push(P(Math.floor(r() * 1000), Math.floor(r() * 1000)));
    const t0 = Date.now();
    const dt = delaunay(pts);
    expect(Date.now() - t0).toBeLessThan(3000);
    expect(dt.tris.length).toBeGreaterThan(500);
  });
});

describe("circumcentre", () => {
  it("is equally far from the three corners", () => {
    const c = circumcentre(P(0, 0), P(4, 0), P(0, 3));
    expect(c).toEqual({ x: 2, y: 1.5 });
  });
});

describe("voronoi", () => {
  it("one point or none: no edges", () => {
    expect(voronoi([]).edges).toEqual([]);
    expect(voronoi([P(1, 1)]).edges).toEqual([]);
  });
  it("two points: their bisector, unbounded", () => {
    const v = voronoi([P(0, 0), P(4, 0)]);
    expect(v.edges).toHaveLength(1);
    expect(v.edges[0].infinite).toBe(true);
    expect(v.edges[0].a.x).toBeCloseTo(2);
    expect(v.edges[0].b.x).toBeCloseTo(2);
  });
  it("points on a line: one bisector between each neighbouring pair", () => {
    const v = voronoi([P(0, 0), P(1, 1), P(2, 2), P(5, 5)]);
    expect(v.edges).toHaveLength(3);
    expect(v.edges.every((e) => e.infinite)).toBe(true);
  });
  it("three points make one vertex (the circumcentre) and three unbounded edges", () => {
    const v = voronoi([P(0, 0), P(4, 0), P(0, 3)]);
    expect(v.vertices).toEqual([{ x: 2, y: 1.5 }]);
    expect(v.edges).toHaveLength(3);
    expect(v.edges.every((e) => e.infinite)).toBe(true);
  });
  it("a square with its centre: 4 cells meet at the middle vertices, no zero-length edge", () => {
    const v = voronoi([P(0, 0), P(4, 0), P(4, 4), P(0, 4), P(2, 2)]);
    expect(v.sites).toHaveLength(5);
    for (const e of v.edges) expect(Math.hypot(e.a.x - e.b.x, e.a.y - e.b.y)).toBeGreaterThan(1e-9);
  });
  it("four cocircular points make no zero-length edge", () => {
    const v = voronoi([P(0, 0), P(4, 0), P(4, 4), P(0, 4)]);
    for (const e of v.edges) expect(Math.hypot(e.a.x - e.b.x, e.a.y - e.b.y)).toBeGreaterThan(1e-9);
  });

  it("every edge is halfway between its two sites, and no site is nearer (property)", () => {
    fc.assert(
      fc.property(cloud(9, 2, 14), (ps) => {
        const v = voronoi(ps);
        for (const e of v.edges) {
          // NOTE: a point a little way along the edge (not at the ends, where three sites tie)
          const m = { x: e.a.x + (e.b.x - e.a.x) * 0.5, y: e.a.y + (e.b.y - e.a.y) * 0.5 };
          const [p, q] = e.sites;
          const d1 = Math.hypot(m.x - p.x, m.y - p.y);
          const d2 = Math.hypot(m.x - q.x, m.y - q.y);
          const tol = 1e-7 * Math.max(1, d1);
          expect(Math.abs(d1 - d2)).toBeLessThan(tol);
          for (const s of v.sites) expect(Math.hypot(m.x - s.x, m.y - s.y)).toBeGreaterThan(d1 - tol);
        }
      }),
      { numRuns: 300 },
    );
  });

  it("a finite edge joins the circumcentres of the two triangles that share its sites (property)", () => {
    fc.assert(
      fc.property(cloud(9, 3, 14), (ps) => {
        const v = voronoi(ps);
        for (const e of v.edges.filter((x) => !x.infinite)) {
          for (const end of [e.a, e.b]) {
            const [p, q] = e.sites;
            const dp = Math.hypot(end.x - p.x, end.y - p.y);
            const dq = Math.hypot(end.x - q.x, end.y - q.y);
            expect(Math.abs(dp - dq)).toBeLessThan(1e-7 * Math.max(1, dp));
          }
        }
      }),
      { numRuns: 200 },
    );
  });
});

describe("registry entries and Build from", () => {
  const nl = String.fromCharCode(10);
  const run = (lines: string[], id: keyof typeof ALL_OFF) =>
    runAlgos(parseInput(lines.join(nl)), { ...ALL_OFF, [id]: true }, DEFAULT_ALGO_OPTIONS);
  const gate = (id: string, lines: string[]) => ALGOS.find((a) => a.id === id)!.gate(parseInput(lines.join(nl)));
  const square = ["0 0", "4 0", "4 4", "0 4", "2 2"];

  it("Delaunay title and overlay", () => {
    const r = run(square, "delaunay");
    expect(r.results.delaunay?.title).toBe("T=4");
    expect(r.overlay.segments).toHaveLength(8);
    expect(gate("delaunay", ["0 0", "1 1"])).toBeDefined();
  });
  it("collinear points say so instead of drawing", () => {
    const r = run(["0 0", "1 1", "2 2"], "delaunay");
    expect(r.results.delaunay?.title).toBe("no triangles");
    expect(r.overlay.segments).toEqual([]);
  });
  it("Voronoi title, dashed unbounded edges", () => {
    const r = run(square, "voronoi");
    expect(r.results.voronoi?.title).toBe("5 cells");
    expect(r.overlay.segments.some((s) => s.dashed)).toBe(true);
    expect(gate("voronoi", ["1 1"])).toBeDefined();
  });
  it("too many points are refused, not computed", () => {
    const many = Array.from({ length: MAX_DELAUNAY_POINTS + 1 }, (_, i) => `${i} ${i % 7}`);
    expect(run(many, "delaunay").results.delaunay?.title).toBe("too many");
    expect(run(many, "voronoi").results.voronoi?.title).toBe("too many");
  });
  it("Build from: Delaunay and Voronoi write segments that parse", () => {
    const d = build("delaunay", parseInput(square.join(nl)));
    expect(d.ok && parseInput(d.text).shapes.every((s) => s.kind === "segment")).toBe(true);
    expect(d.ok && parseInput(d.text).shapes).toHaveLength(8);
    const v = build("voronoi", parseInput(square.join(nl)));
    expect(v.ok && parseInput(v.text).errors).toEqual([]);
    expect(build("delaunay", parseInput("0 0" + nl + "1 1")).ok).toBe(false);
    expect(build("delaunay", parseInput(["0 0", "1 1", "2 2"].join(nl))).ok).toBe(false);
    expect(build("voronoi", parseInput("3 3")).ok).toBe(false);
  });
});
