import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { Point } from "../types";
import { HalfPlane, cutConvex, edgesOf, halfPlaneIntersection } from "./halfPlanes";
import { convexHull, signedArea2 } from "./convexHull";
import { ALGOS, ALL_OFF, DEFAULT_ALGO_OPTIONS, runAlgos } from "./algoRegistry";
import { parseInput } from "../input/parseInput";

const FRAME = 1000;
const hp = (ax: number, ay: number, bx: number, by: number): HalfPlane => ({
  p: { x: ax, y: ay },
  d: { x: bx - ax, y: by - ay },
});
const area = (pts: Point[]) => Math.abs(signedArea2(pts)) / 2;
const cross = (a: Point, b: Point) => a.x * b.y - a.y * b.x;

/* NOTE: oracle: every meeting point of two of the lines (the frame included)
 * that is on the left of all of them is a vertex of the region; the region is
 * the hull of those points */
function brute(hs: HalfPlane[]): Point[] {
  const all = [
    ...hs,
    hp(-FRAME, -FRAME, FRAME, -FRAME),
    hp(FRAME, -FRAME, FRAME, FRAME),
    hp(FRAME, FRAME, -FRAME, FRAME),
    hp(-FRAME, FRAME, -FRAME, -FRAME),
  ];
  const pts: Point[] = [];
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const den = cross(all[i].d, all[j].d);
      if (den === 0) continue;
      const t = cross({ x: all[j].p.x - all[i].p.x, y: all[j].p.y - all[i].p.y }, all[j].d) / den;
      const p = { x: all[i].p.x + all[i].d.x * t, y: all[i].p.y + all[i].d.y * t };
      const ok = all.every(
        (h) => cross(h.d, { x: p.x - h.p.x, y: p.y - h.p.y }) >= -1e-7 * Math.max(1, Math.hypot(h.d.x, h.d.y) * Math.hypot(p.x, p.y)),
      );
      if (ok) pts.push(p);
    }
  }
  return pts;
}

const int = (lo: number, hi: number) => fc.integer({ min: lo, max: hi });
const line = fc
  .record({ ax: int(-6, 6), ay: int(-6, 6), bx: int(-6, 6), by: int(-6, 6) })
  .filter((l) => l.ax !== l.bx || l.ay !== l.by)
  .map((l) => hp(l.ax, l.ay, l.bx, l.by));

describe("halfPlaneIntersection", () => {
  it("the left of the x axis and the right of x = 4 and so on make a box", () => {
    const r = halfPlaneIntersection(
      [hp(0, 0, 4, 0), hp(4, 0, 4, 3), hp(4, 3, 0, 3), hp(0, 3, 0, 0)],
      FRAME,
    );
    expect(r.kind).toBe("polygon");
    if (r.kind === "polygon") {
      expect(r.unbounded).toBe(false);
      expect(r.pts).toHaveLength(4);
      expect(area(r.pts)).toBeCloseTo(12);
    }
  });

  it("one line gives an unbounded region", () => {
    const r = halfPlaneIntersection([hp(0, 0, 1, 0)], FRAME);
    expect(r.kind).toBe("polygon");
    if (r.kind === "polygon") expect(r.unbounded).toBe(true);
  });

  it("opposite lines with a gap are empty", () => {
    expect(halfPlaneIntersection([hp(0, 0, 1, 0), hp(0, -2, -1, -2)], FRAME).kind).toBe("empty");
  });

  it("opposite lines that coincide leave a segment of the line", () => {
    const r = halfPlaneIntersection([hp(0, 0, 1, 0), hp(1, 0, 0, 0)], FRAME);
    expect(r.kind).toBe("segment");
  });

  it("three lines through one point and a wedge that shrinks to it", () => {
    const r = halfPlaneIntersection(
      [hp(0, 0, 1, 0), hp(0, 0, -1, 1), hp(0, 0, -1, -1)],
      FRAME,
    );
    expect(["point", "polygon"]).toContain(r.kind);
    const wedge = halfPlaneIntersection([hp(0, 0, 1, 1), hp(0, 0, -1, -1)], FRAME);
    expect(wedge.kind).toBe("segment");
    const dot = halfPlaneIntersection([hp(0, 0, 1, 0), hp(0, 0, -1, 1), hp(0, 0, 0, -1)], FRAME);
    expect(dot.kind === "point" || dot.kind === "empty" || dot.kind === "polygon").toBe(true);
  });

  it("a point exactly on a boundary is not mistaken for inside (exact arithmetic)", () => {
    // NOTE: the triangle (0,0),(3,0),(0,3) cut by x + y <= 3 touches only along its edge
    const r = halfPlaneIntersection(
      [hp(0, 0, 3, 0), hp(3, 0, 0, 3), hp(0, 3, 0, 0), hp(3, 3, 0, 3)],
      FRAME,
    );
    expect(r.kind).toBe("polygon");
    if (r.kind === "polygon") expect(area(r.pts)).toBeCloseTo(4.5);
  });

  it("matches the vertex-enumeration oracle in area (property)", () => {
    fc.assert(
      fc.property(fc.array(line, { minLength: 1, maxLength: 6 }), (hs) => {
        const expected = area(convexHull(brute(hs)));
        const r = halfPlaneIntersection(hs, FRAME);
        const got = r.kind === "polygon" ? area(r.pts) : 0;
        expect(Math.abs(got - expected)).toBeLessThan(1e-6 * Math.max(1, expected));
        if (expected > 1e-6) expect(r.kind).toBe("polygon");
      }),
      { numRuns: 400 },
    );
  });

  it("a degenerate result is told from an empty one (property)", () => {
    fc.assert(
      fc.property(fc.array(line, { minLength: 2, maxLength: 6 }), (hs) => {
        const hull = convexHull(brute(hs));
        const r = halfPlaneIntersection(hs, FRAME);
        if (area(hull) > 1e-6) return;
        const want = hull.length === 0 ? "empty" : hull.length === 1 ? "point" : "segment";
        expect(r.kind).toBe(want);
      }),
      { numRuns: 400 },
    );
  });
});

describe("cutConvex", () => {
  const square: Point[] = [
    { x: 0, y: 0 },
    { x: 4, y: 0 },
    { x: 4, y: 4 },
    { x: 0, y: 4 },
  ];
  it("a line through the middle gives two halves", () => {
    const { left, right } = cutConvex(square, { x: 2, y: -1 }, { x: 2, y: 5 });
    expect(area(left)).toBeCloseTo(8);
    expect(area(right)).toBeCloseTo(8);
  });
  it("a line outside leaves everything on one side", () => {
    const { left, right } = cutConvex(square, { x: 9, y: 0 }, { x: 9, y: 1 });
    expect(area(left) + area(right)).toBeCloseTo(16);
    expect(left.length === 0 || right.length === 0).toBe(true);
  });
  it("a line along an edge keeps the whole polygon on one side", () => {
    const { left, right } = cutConvex(square, { x: 0, y: 0 }, { x: 4, y: 0 });
    expect(area(left)).toBeCloseTo(16);
    expect(right).toEqual([]);
  });
  it("the two parts add up to the polygon, on the right sides (property)", () => {
    const pt = fc.record({ x: int(-8, 8), y: int(-8, 8) });
    fc.assert(
      fc.property(fc.array(pt, { minLength: 3, maxLength: 10 }), line, (pts, h) => {
        const poly = convexHull(pts);
        if (poly.length < 3) return;
        const a = h.p;
        const b = { x: h.p.x + h.d.x, y: h.p.y + h.d.y };
        const { left, right } = cutConvex(poly, a, b);
        expect(Math.abs(area(left) + area(right) - area(poly))).toBeLessThan(1e-7 * Math.max(1, area(poly)));
        for (const p of left) expect(cross(h.d, { x: p.x - a.x, y: p.y - a.y })).toBeGreaterThan(-1e-7 * 100);
        for (const p of right) expect(cross(h.d, { x: p.x - a.x, y: p.y - a.y })).toBeLessThan(1e-7 * 100);
      }),
    );
  });
});

describe("convex polygon intersection through edge half-planes", () => {
  const sq = (x: number, y: number, s: number): Point[] => [
    { x, y },
    { x: x + s, y },
    { x: x + s, y: y + s },
    { x, y: y + s },
  ];
  const meet = (a: Point[], b: Point[]) => halfPlaneIntersection([...edgesOf(a), ...edgesOf(b)], FRAME);

  it("overlapping squares", () => {
    const r = meet(sq(0, 0, 4), sq(2, 2, 4));
    expect(r.kind).toBe("polygon");
    if (r.kind === "polygon") expect(area(r.pts)).toBeCloseTo(4);
  });
  it("squares that only touch at a corner or along a side, or not at all", () => {
    expect(meet(sq(0, 0, 4), sq(4, 4, 4)).kind).toBe("point");
    expect(meet(sq(0, 0, 4), sq(4, 0, 4)).kind).toBe("segment");
    expect(meet(sq(0, 0, 4), sq(9, 9, 1)).kind).toBe("empty");
  });
  it("works whichever way each polygon is wound", () => {
    const a = sq(0, 0, 4).reverse();
    const r = meet(a, sq(2, 2, 4));
    expect(r.kind === "polygon" && Math.abs(area(r.pts) - 4) < 1e-9).toBe(true);
  });
  it("matches the hull of the vertices inside the other and the edge crossings (property)", () => {
    const pt = fc.record({ x: int(-8, 8), y: int(-8, 8) });
    const convex = fc.array(pt, { minLength: 3, maxLength: 8 }).map((p) => convexHull(p)).filter((p) => p.length >= 3);
    fc.assert(
      fc.property(convex, convex, (a, b) => {
        const expected = area(convexHull(brute([...edgesOf(a), ...edgesOf(b)])));
        const r = meet(a, b);
        const got = r.kind === "polygon" ? area(r.pts) : 0;
        expect(Math.abs(got - expected)).toBeLessThan(1e-6 * Math.max(1, expected));
      }),
      { numRuns: 300 },
    );
  });
});

describe("registry entries", () => {
  const nl = String.fromCharCode(10);
  const run = (lines: string[], id: keyof typeof ALL_OFF) =>
    runAlgos(parseInput(lines.join(nl)), { ...ALL_OFF, [id]: true }, DEFAULT_ALGO_OPTIONS).results[id]!;
  const gate = (id: string, lines: string[]) => ALGOS.find((a) => a.id === id)!.gate(parseInput(lines.join(nl)));

  it("half-plane intersection title", () => {
    const square = ["L 0 0 4 0", "L 4 0 4 4", "L 4 4 0 4", "L 0 4 0 0"];
    expect(run(square, "halfPlanes").title).toBe("k=4");
    expect(run(["L 0 0 1 0"], "halfPlanes").title).toBe("unbounded");
    expect(gate("halfPlanes", ["S 0 0 1 1"])).toBeDefined();
  });
  it("cut polygon", () => {
    expect(run(["G 0 0 4 0 4 4 0 4", "L 2 -1 2 5"], "cutPolygon").title).toBe("8 | 8");
    expect(gate("cutPolygon", ["G 0 0 4 0 4 2 2 2 2 4 0 4", "L 0 0 1 1"])).toBeDefined();
    expect(gate("cutPolygon", ["G 0 0 4 0 4 4 0 4"])).toBeDefined();
  });
  it("convex intersection", () => {
    expect(run(["G 0 0 4 0 4 4 0 4", "G 2 2 6 2 6 6 2 6"], "convexIntersection").title).toBe("4 vertices");
    expect(run(["G 0 0 1 0 1 1 0 1", "G 5 5 6 5 6 6 5 6"], "convexIntersection").title).toBe("empty");
    expect(gate("convexIntersection", ["G 0 0 1 0 1 1 0 1"])).toBeDefined();
  });
});
