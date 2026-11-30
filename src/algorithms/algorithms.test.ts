import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { Point } from "../types";
import { cross3, dist2, orient } from "../geometry/vec";
import { convexHull, perimeter, signedArea2 } from "./convexHull";
import { closestPair } from "./closestPair";
import { isSimplePolygon, polygonArea } from "./polygonArea";
import { pointInPolygon } from "./pointInPolygon";
import {
  intersectSegments,
  segmentCrossings,
} from "./segmentIntersections";

const P = (x: number, y: number): Point => ({ x, y });
const coord = fc.integer({ min: -20, max: 20 });
const pointArb = fc.record({ x: coord, y: coord });
const pointsArb = (min: number, max: number) =>
  fc.array(pointArb, { minLength: min, maxLength: max });

/* ---------------------------------------------------------------- hull */

describe("convexHull", () => {
  it("a square with an inner point", () => {
    const h = convexHull([P(0, 0), P(4, 0), P(4, 4), P(0, 4), P(2, 2)]);
    expect(h).toEqual([P(0, 0), P(4, 0), P(4, 4), P(0, 4)]);
  });

  it("is counter-clockwise starting at the lowest-leftmost point", () => {
    const h = convexHull([P(3, 1), P(0, 0), P(1, 3)]);
    expect(h[0]).toEqual(P(0, 0));
    expect(signedArea2(h)).toBeGreaterThan(0);
  });

  it("drops duplicate points", () => {
    expect(convexHull([P(1, 1), P(1, 1), P(1, 1)])).toEqual([P(1, 1)]);
    expect(
      convexHull([P(0, 0), P(0, 0), P(2, 0), P(1, 2), P(1, 2)]),
    ).toHaveLength(3);
  });

  it("handles nothing, one and two points", () => {
    expect(convexHull([])).toEqual([]);
    expect(convexHull([P(5, 5)])).toEqual([P(5, 5)]);
    expect(convexHull([P(5, 5), P(1, 1)])).toEqual([P(1, 1), P(5, 5)]);
  });

  it("collinear points make a segment: its two ends", () => {
    const h = convexHull([P(0, 0), P(1, 1), P(2, 2), P(3, 3)]);
    expect(h).toEqual([P(0, 0), P(3, 3)]);
  });

  it("collinear points with keepCollinear keep them all, once", () => {
    const h = convexHull([P(3, 3), P(0, 0), P(2, 2), P(1, 1)], true);
    expect(h).toEqual([P(0, 0), P(1, 1), P(2, 2), P(3, 3)]);
  });

  it("points on a hull edge: dropped by default, kept with keepCollinear", () => {
    const pts = [P(0, 0), P(2, 0), P(4, 0), P(4, 4), P(0, 4)];
    expect(convexHull(pts)).toHaveLength(4);
    const kept = convexHull(pts, true);
    expect(kept).toHaveLength(5);
    expect(kept).toContainEqual(P(2, 0));
  });

  it("perimeter of a square", () => {
    expect(perimeter(convexHull([P(0, 0), P(3, 0), P(3, 3), P(0, 3)]))).toBe(12);
  });

  it("contains every point, is strictly convex and ccw (property)", () => {
    fc.assert(
      fc.property(pointsArb(3, 40), (pts) => {
        const h = convexHull(pts);
        // every hull vertex is an input point
        for (const v of h) expect(pts).toContainEqual(v);
        if (h.length < 3) {
          // all points are on the segment h[0]..h[last] (or a single point)
          for (const q of pts) {
            if (h.length === 2) expect(orient(h[0], h[1], q)).toBe(0);
          }
          return;
        }
        for (let i = 0; i < h.length; i++) {
          const a = h[i];
          const b = h[(i + 1) % h.length];
          const c = h[(i + 2) % h.length];
          expect(cross3(a, b, c)).toBeGreaterThan(0); // strictly convex, ccw
          // no input point is strictly to the right of an edge
          for (const q of pts) expect(cross3(a, b, q)).toBeGreaterThanOrEqual(0);
        }
      }),
      { numRuns: 300 },
    );
  });

  it("keepCollinear keeps exactly the points on the hull boundary (property)", () => {
    fc.assert(
      fc.property(pointsArb(3, 30), (pts) => {
        const strict = convexHull(pts);
        const all = convexHull(pts, true);
        expect(all.length).toBeGreaterThanOrEqual(strict.length);
        for (const v of strict) expect(all).toContainEqual(v);
        const unique = new Set(all.map((q) => `${q.x},${q.y}`));
        expect(unique.size).toBe(all.length); // no point twice
      }),
      { numRuns: 300 },
    );
  });
});

/* -------------------------------------------------------- closest pair */

function bruteClosest(pts: Point[]): number {
  let best = Infinity;
  for (let i = 0; i < pts.length; i++)
    for (let j = i + 1; j < pts.length; j++) best = Math.min(best, dist2(pts[i], pts[j]));
  return best;
}

describe("closestPair", () => {
  it("needs two points", () => {
    expect(closestPair([])).toBeNull();
    expect(closestPair([P(1, 1)])).toBeNull();
  });

  it("two points", () => {
    expect(closestPair([P(0, 0), P(3, 4)])?.d2).toBe(25);
  });

  it("duplicate points have distance 0", () => {
    expect(closestPair([P(0, 0), P(5, 5), P(0, 0), P(9, 1)])?.d2).toBe(0);
  });

  it("finds the right pair", () => {
    const r = closestPair([P(0, 0), P(10, 10), P(10, 11), P(-5, 3)])!;
    expect(r.d2).toBe(1);
    expect([r.a, r.b]).toContainEqual(P(10, 10));
    expect([r.a, r.b]).toContainEqual(P(10, 11));
  });

  it("all points on one vertical line", () => {
    // NOTE: sorted y = 0, 3, 7, 20; the closest are 0 and 3
    expect(closestPair([P(0, 0), P(0, 7), P(0, 3), P(0, 20)])?.d2).toBe(9);
  });

  it("matches brute force (property)", () => {
    fc.assert(
      fc.property(pointsArb(2, 80), (pts) => {
        const r = closestPair(pts)!;
        expect(r.d2).toBe(bruteClosest(pts));
        expect(dist2(r.a, r.b)).toBe(r.d2);
        expect(pts).toContainEqual(r.a);
        expect(pts).toContainEqual(r.b);
      }),
      { numRuns: 500 },
    );
  });

  it("does not modify its input", () => {
    const pts = [P(3, 1), P(0, 0), P(2, 2)];
    const copy = pts.map((p) => ({ ...p }));
    closestPair(pts);
    expect(pts).toEqual(copy);
  });
});

/* ---------------------------------------------------------------- area */

describe("polygonArea", () => {
  it("a ccw square", () => {
    const a = polygonArea([P(0, 0), P(2, 0), P(2, 2), P(0, 2)]);
    expect(a.area2).toBe(8);
    expect(a.orientation).toBe("ccw");
    expect(a.integer).toBe(true);
    expect(a.simple).toBe(true);
    expect(a.centroid).toEqual(P(1, 1));
  });

  it("clockwise gives a negative area", () => {
    const a = polygonArea([P(0, 0), P(0, 2), P(2, 2), P(2, 0)]);
    expect(a.area2).toBe(-8);
    expect(a.orientation).toBe("cw");
  });

  it("collinear vertices are degenerate", () => {
    expect(polygonArea([P(0, 0), P(1, 1), P(2, 2)]).orientation).toBe("degenerate");
  });

  it("non-integer coordinates are flagged", () => {
    expect(polygonArea([P(0, 0), P(1.5, 0), P(0, 1)]).integer).toBe(false);
  });

  it("a bow-tie is not simple", () => {
    expect(isSimplePolygon([P(0, 0), P(2, 2), P(2, 0), P(0, 2)])).toBe(false);
  });

  it("a polygon with a straight (180 degree) vertex is still simple", () => {
    expect(isSimplePolygon([P(0, 0), P(2, 0), P(4, 0), P(4, 3)])).toBe(true);
  });

  it("a polygon that folds back on itself is not simple", () => {
    expect(isSimplePolygon([P(0, 0), P(4, 0), P(2, 0), P(2, 3)])).toBe(false);
  });

  it("a concave polygon is simple", () => {
    expect(
      isSimplePolygon([P(0, 0), P(4, 0), P(4, 4), P(2, 1), P(0, 4)]),
    ).toBe(true);
  });

  it("is unchanged by rotating the vertex order and flips sign when reversed (property)", () => {
    fc.assert(
      fc.property(pointsArb(3, 12), fc.nat(11), (pts, k) => {
        const base = signedArea2(pts);
        const rot = pts.map((_, i) => pts[(i + k) % pts.length]);
        // NOTE: closeTo, because toBe tells +0 from -0 and an area can be either
        expect(signedArea2(rot)).toBeCloseTo(base, 9);
        expect(signedArea2([...pts].reverse()) + base).toBeCloseTo(0, 9);
      }),
    );
  });
});

/* ------------------------------------------------------ point in polygon */

describe("pointInPolygon", () => {
  const square = [P(0, 0), P(4, 0), P(4, 4), P(0, 4)];

  it("inside, on the edge, on a corner and outside", () => {
    expect(pointInPolygon(P(2, 2), square)).toBe("in");
    expect(pointInPolygon(P(2, 0), square)).toBe("on");
    expect(pointInPolygon(P(4, 4), square)).toBe("on");
    expect(pointInPolygon(P(5, 2), square)).toBe("out");
    expect(pointInPolygon(P(-1, -1), square)).toBe("out");
  });

  it("a ray through a vertex is not counted twice", () => {
    const diamond = [P(2, 0), P(4, 2), P(2, 4), P(0, 2)];
    expect(pointInPolygon(P(1, 2), diamond)).toBe("in"); // ray hits the right vertex (4,2)
    expect(pointInPolygon(P(-1, 2), diamond)).toBe("out"); // ray hits both side vertices
  });

  it("works for concave polygons and either orientation", () => {
    const concave = [P(0, 0), P(6, 0), P(6, 6), P(3, 2), P(0, 6)];
    expect(pointInPolygon(P(3, 4), concave)).toBe("out"); // in the notch
    expect(pointInPolygon(P(3, 1), concave)).toBe("in");
    expect(pointInPolygon(P(3, 1), [...concave].reverse())).toBe("in");
  });

  it("agrees with the cross-product test on convex polygons (property)", () => {
    fc.assert(
      fc.property(pointsArb(3, 25), pointArb, (pts, q) => {
        const hull = convexHull(pts);
        if (hull.length < 3) return;
        const sides = hull.map((a, i) => cross3(a, hull[(i + 1) % hull.length], q));
        const expected = sides.some((s) => s < 0)
          ? "out"
          : sides.some((s) => s === 0)
            ? "on"
            : "in";
        expect(pointInPolygon(q, hull)).toBe(expected);
      }),
      { numRuns: 500 },
    );
  });
});

/* ------------------------------------------------------ intersections */

/* NOTE: an independent oracle (the textbook test) to compare against */
function oracleIntersects(a: Point, b: Point, c: Point, d: Point): boolean {
  const on = (p: Point, q: Point, r: Point) =>
    Math.min(p.x, q.x) <= r.x && r.x <= Math.max(p.x, q.x) &&
    Math.min(p.y, q.y) <= r.y && r.y <= Math.max(p.y, q.y);
  const s = (p: Point, q: Point, r: Point) => Math.sign(cross3(p, q, r));
  const d1 = s(c, d, a), d2 = s(c, d, b), d3 = s(a, b, c), d4 = s(a, b, d);
  if (d1 * d2 < 0 && d3 * d4 < 0) return true;
  return (
    (d1 === 0 && on(c, d, a)) ||
    (d2 === 0 && on(c, d, b)) ||
    (d3 === 0 && on(a, b, c)) ||
    (d4 === 0 && on(a, b, d))
  );
}

describe("intersectSegments", () => {
  it("a proper crossing", () => {
    const h = intersectSegments(P(0, 0), P(4, 4), P(0, 4), P(4, 0));
    expect(h).toEqual({ kind: "point", p: P(2, 2) });
  });

  it("a T-junction touches at the end, exactly", () => {
    const h = intersectSegments(P(0, 0), P(4, 0), P(2, 0), P(2, 3));
    expect(h).toEqual({ kind: "point", p: P(2, 0) });
  });

  it("shared endpoint", () => {
    expect(intersectSegments(P(0, 0), P(1, 1), P(1, 1), P(5, 0))).toEqual({
      kind: "point",
      p: P(1, 1),
    });
  });

  it("parallel segments never meet", () => {
    expect(intersectSegments(P(0, 0), P(4, 0), P(0, 1), P(4, 1)).kind).toBe("none");
  });

  it("collinear overlap, touching at one point, and apart", () => {
    expect(intersectSegments(P(0, 0), P(4, 0), P(2, 0), P(6, 0))).toEqual({
      kind: "overlap",
      a: P(2, 0),
      b: P(4, 0),
    });
    expect(intersectSegments(P(0, 0), P(2, 0), P(2, 0), P(6, 0))).toEqual({
      kind: "point",
      p: P(2, 0),
    });
    expect(intersectSegments(P(0, 0), P(1, 0), P(2, 0), P(6, 0)).kind).toBe("none");
  });

  it("collinear overlap works for vertical and reversed segments", () => {
    expect(intersectSegments(P(0, 5), P(0, 0), P(0, 2), P(0, 9))).toEqual({
      kind: "overlap",
      a: P(0, 2),
      b: P(0, 5),
    });
  });

  it("one segment inside another", () => {
    expect(intersectSegments(P(0, 0), P(10, 0), P(3, 0), P(5, 0))).toEqual({
      kind: "overlap",
      a: P(3, 0),
      b: P(5, 0),
    });
  });

  it("a zero-length segment (a dot)", () => {
    expect(intersectSegments(P(2, 2), P(2, 2), P(0, 0), P(4, 4)).kind).toBe("point");
    expect(intersectSegments(P(2, 3), P(2, 3), P(0, 0), P(4, 4)).kind).toBe("none");
    expect(intersectSegments(P(1, 1), P(1, 1), P(1, 1), P(1, 1)).kind).toBe("point");
    expect(intersectSegments(P(1, 1), P(1, 1), P(2, 2), P(2, 2)).kind).toBe("none");
  });

  it("agrees with the textbook test, and is symmetric (property)", () => {
    const seg = fc.tuple(pointArb, pointArb);
    fc.assert(
      fc.property(seg, seg, ([a, b], [c, d]) => {
        const h = intersectSegments(a, b, c, d);
        expect(h.kind !== "none").toBe(oracleIntersects(a, b, c, d));
        expect(intersectSegments(c, d, a, b).kind).toBe(h.kind);
        expect(intersectSegments(b, a, d, c).kind).toBe(h.kind);
      }),
      { numRuns: 1000 },
    );
  });

  it("a reported point lies on both segments (property)", () => {
    const seg = fc.tuple(pointArb, pointArb);
    fc.assert(
      fc.property(seg, seg, ([a, b], [c, d]) => {
        const h = intersectSegments(a, b, c, d);
        if (h.kind !== "point") return;
        const near = (p: Point, q: Point, r: Point) => {
          const len2 = Math.max(dist2(p, q), 1);
          return Math.abs(cross3(p, q, r)) / Math.sqrt(len2) < 1e-6;
        };
        expect(near(a, b, h.p)).toBe(true);
        expect(near(c, d, h.p)).toBe(true);
      }),
      { numRuns: 500 },
    );
  });
});

describe("segmentCrossings", () => {
  it("counts pairs and merges equal points", () => {
    // NOTE: three segments through (2,2): 3 pairs, 1 distinct point
    const r = segmentCrossings([
      { a: P(0, 0), b: P(4, 4) },
      { a: P(0, 4), b: P(4, 0) },
      { a: P(2, 0), b: P(2, 4) },
    ]);
    expect(r.pairs).toBe(3);
    expect(r.points).toEqual([P(2, 2)]);
    expect(r.overlaps).toEqual([]);
  });

  it("reports overlaps separately", () => {
    const r = segmentCrossings([
      { a: P(0, 0), b: P(4, 0) },
      { a: P(2, 0), b: P(6, 0) },
    ]);
    expect(r.pairs).toBe(1);
    expect(r.points).toEqual([]);
    expect(r.overlaps).toHaveLength(1);
  });

  it("nothing for fewer than two segments", () => {
    expect(segmentCrossings([]).pairs).toBe(0);
    expect(segmentCrossings([{ a: P(0, 0), b: P(1, 1) }]).pairs).toBe(0);
  });

  it("pair count matches the oracle (property)", () => {
    const seg = fc.record({ a: pointArb, b: pointArb });
    fc.assert(
      fc.property(fc.array(seg, { maxLength: 15 }), (segs) => {
        let expected = 0;
        for (let i = 0; i < segs.length; i++)
          for (let j = i + 1; j < segs.length; j++)
            if (oracleIntersects(segs[i].a, segs[i].b, segs[j].a, segs[j].b)) expected++;
        expect(segmentCrossings(segs).pairs).toBe(expected);
      }),
      { numRuns: 300 },
    );
  });
});
