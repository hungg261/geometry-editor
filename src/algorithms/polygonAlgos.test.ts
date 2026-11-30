import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { Point } from "../types";
import { isConvexPolygon, polygonCentroid, fraction, firstCrossing } from "./polygonChecks";
import { triangulate } from "./triangulate";
import { isLatticePolygon, latticePointsIn, pick } from "./pick";
import { minkowskiSum } from "./minkowski";
import { convexHull, signedArea2 } from "./convexHull";
import { isSimplePolygon } from "./polygonArea";
import { pointInPolygon } from "./pointInPolygon";
import { ALGOS, ALL_OFF, DEFAULT_ALGO_OPTIONS, runAlgos } from "./algoRegistry";
import { parseInput } from "../input/parseInput";

const P = (...xs: number[]): Point[] => {
  const out: Point[] = [];
  for (let i = 0; i < xs.length; i += 2) out.push({ x: xs[i], y: xs[i + 1] });
  return out;
};
const SQUARE = P(0, 0, 4, 0, 4, 4, 0, 4);
const L_SHAPE = P(0, 0, 4, 0, 4, 2, 2, 2, 2, 4, 0, 4);
const BOWTIE = P(0, 0, 4, 4, 4, 0, 0, 4);
const STAR = P(0, 4, 2, -3, -3, 1, 3, 1, -2, -3); // pentagram order

describe("isConvexPolygon", () => {
  it("accepts a square in either direction", () => {
    expect(isConvexPolygon(SQUARE, false).convex).toBe(true);
    expect(isConvexPolygon([...SQUARE].reverse(), false).convex).toBe(true);
  });
  it("rejects an L shape, a bowtie and a pentagram", () => {
    expect(isConvexPolygon(L_SHAPE, false).convex).toBe(false);
    expect(isConvexPolygon(BOWTIE, false).convex).toBe(false);
    expect(isConvexPolygon(STAR, false).convex).toBe(false);
  });
  it("a collinear vertex is only accepted when allowed", () => {
    const flat = P(0, 0, 2, 0, 4, 0, 4, 4, 0, 4);
    expect(isConvexPolygon(flat, false).convex).toBe(false);
    expect(isConvexPolygon(flat, true).convex).toBe(true);
  });
  it("a degenerate polygon is not convex", () => {
    expect(isConvexPolygon(P(0, 0, 1, 1, 2, 2), true).convex).toBe(false);
  });
  it("agrees with the hull on random polygons (property)", () => {
    const pt = fc.record({ x: fc.integer({ min: -6, max: 6 }), y: fc.integer({ min: -6, max: 6 }) });
    fc.assert(
      fc.property(fc.array(pt, { minLength: 3, maxLength: 8 }), (pts) => {
        if (isConvexPolygon(pts, false).convex) {
          const hull = convexHull(pts);
          expect(hull.length).toBe(pts.length);
        }
      }),
    );
  });
});

describe("firstCrossing", () => {
  it("finds the bowtie crossing and nothing in a square", () => {
    expect(firstCrossing(BOWTIE)).toEqual([1, 3]);
    expect(firstCrossing(SQUARE)).toBeNull();
  });
});

describe("polygonCentroid", () => {
  it("a square's centre is exact", () => {
    const r = polygonCentroid(SQUARE)!;
    expect(r.c).toEqual({ x: 2, y: 2 });
    expect(fraction(r.exact!.nx, r.exact!.den)).toBe("2");
  });
  it("a triangle's centroid is a fraction", () => {
    const r = polygonCentroid(P(0, 0, 1, 0, 0, 1))!;
    expect(fraction(r.exact!.nx, r.exact!.den)).toBe("1/3");
    expect(r.c.x).toBeCloseTo(1 / 3);
  });
  it("does not depend on the direction", () => {
    const a = polygonCentroid(L_SHAPE)!.c;
    const b = polygonCentroid([...L_SHAPE].reverse())!.c;
    expect(a.x).toBeCloseTo(b.x);
    expect(a.y).toBeCloseTo(b.y);
  });
  it("area 0 has no centroid", () => {
    expect(polygonCentroid(P(0, 0, 1, 1, 2, 2))).toBeNull();
  });
  it("decimals work too", () => {
    const r = polygonCentroid(P(0, 0, 1.5, 0, 1.5, 1.5, 0, 1.5))!;
    expect(r.exact).toBeUndefined();
    expect(r.c.x).toBeCloseTo(0.75);
  });
});

describe("triangulate", () => {
  const area2Sum = (ts: Point[][]) => ts.reduce((s, t) => s + Math.abs(signedArea2(t)), 0);

  it("a square gives 2 triangles and 1 diagonal", () => {
    const t = triangulate(SQUARE)!;
    expect(t.triangles).toHaveLength(2);
    expect(t.diagonals).toHaveLength(1);
  });
  it("the L shape gives 4 triangles that add up to its area", () => {
    const t = triangulate(L_SHAPE)!;
    expect(t.triangles).toHaveLength(4);
    expect(area2Sum(t.triangles)).toBe(Math.abs(signedArea2(L_SHAPE)));
  });
  it("works for clockwise input", () => {
    expect(triangulate([...L_SHAPE].reverse())!.triangles).toHaveLength(4);
  });
  it("collinear vertices are skipped", () => {
    const t = triangulate(P(0, 0, 2, 0, 4, 0, 4, 4, 0, 4))!;
    expect(t.skipped).toBe(1);
    expect(t.triangles).toHaveLength(2);
  });
  it("random star-shaped polygons: n-2 triangles, area preserved (property)", () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 2, max: 40 }), { minLength: 3, maxLength: 12 }),
        (radii) => {
          const n = radii.length;
          // NOTE: one vertex per sorted angle around the origin is always simple
          const poly = radii.map((r, i) => {
            const a = (2 * Math.PI * i) / n;
            return { x: Math.round(r * Math.cos(a) * 10), y: Math.round(r * Math.sin(a) * 10) };
          });
          if (isSimplePolygon(poly) !== true) return;
          const t = triangulate(poly)!;
          expect(t).not.toBeNull();
          expect(t.triangles.length).toBe(n - t.skipped - 2);
          expect(area2Sum(t.triangles)).toBe(Math.abs(signedArea2(poly)));
          expect(t.diagonals.length).toBe(Math.max(0, t.triangles.length - 1));
        },
      ),
    );
  });
});

describe("pick", () => {
  it("a 4x4 square", () => {
    expect(pick(SQUARE)).toEqual({ area2: 32, boundary: 16, interior: 9, total: 25 });
  });
  it("a triangle with a slanted edge", () => {
    const r = pick(P(0, 0, 4, 2, 0, 2));
    expect(r.boundary).toBe(4 + 2 + 2); // gcd(4,2)=2, gcd(4,0)=4, gcd(0,2)=2
    expect(r.area2).toBe(8);
  });
  it("matches counting the points (property)", () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 2, max: 8 }), { minLength: 3, maxLength: 7 }),
        (radii) => {
          const n = radii.length;
          const poly = radii.map((r, i) => {
            const a = (2 * Math.PI * i) / n;
            return { x: Math.round(r * Math.cos(a)), y: Math.round(r * Math.sin(a)) };
          });
          if (isSimplePolygon(poly) !== true) return;
          const info = pick(poly);
          const pts = latticePointsIn(poly);
          expect(pts.length).toBe(info.total);
          const on = pts.filter((p) => pointInPolygon(p, poly) === "on").length;
          expect(on).toBe(info.boundary);
        },
      ),
    );
  });
  it("isLatticePolygon", () => {
    expect(isLatticePolygon(SQUARE)).toBe(true);
    expect(isLatticePolygon(P(0, 0, 1.5, 0, 0, 1))).toBe(false);
  });
});

describe("minkowskiSum", () => {
  it("two squares give a bigger square", () => {
    const sum = minkowskiSum(SQUARE, P(0, 0, 1, 0, 1, 1, 0, 1));
    expect(sum).toHaveLength(4);
    expect(Math.abs(signedArea2(sum))).toBe(2 * 25);
  });
  it("matches the hull of every pairwise sum (property)", () => {
    const pt = fc.record({ x: fc.integer({ min: -9, max: 9 }), y: fc.integer({ min: -9, max: 9 }) });
    fc.assert(
      fc.property(
        fc.array(pt, { minLength: 1, maxLength: 8 }),
        fc.array(pt, { minLength: 1, maxLength: 8 }),
        (a, b) => {
          const A = convexHull(a);
          const B = convexHull(b);
          const brute = convexHull(
            A.flatMap((p) => B.map((q) => ({ x: p.x + q.x, y: p.y + q.y }))),
          );
          const got = minkowskiSum(A, B);
          expect(got.length).toBe(brute.length);
          expect(Math.abs(signedArea2(got))).toBe(Math.abs(signedArea2(brute)));
        },
      ),
    );
  });
});

describe("registry entries", () => {
  const run = (text: string, id: keyof typeof ALL_OFF, allow = false) =>
    runAlgos(
      parseInput(text),
      { ...ALL_OFF, [id]: true },
      { ...DEFAULT_ALGO_OPTIONS, convexAllowCollinear: allow },
    );

  it("convexity titles", () => {
    expect(run("G 0 0 4 0 4 4 0 4", "convexity").results.convexity?.title).toBe("convex");
    expect(run("G 0 0 4 0 4 2 2 2 2 4 0 4", "convexity").results.convexity?.title).toBe("not convex");
    expect(run("G 0 0 4 0 4 4 0 4\nG 0 0 4 0 4 2 2 2 2 4 0 4", "convexity").results.convexity?.title).toBe(
      "1/2 convex",
    );
  });
  it("simplicity marks the crossing edges", () => {
    const r = run("G 0 0 4 4 4 0 0 4", "simplicity");
    expect(r.results.simplicity?.title).toBe("not simple");
    expect(r.overlay.segments).toHaveLength(2);
  });
  it("centroid title", () => {
    expect(run("G 0 0 4 0 4 4 0 4", "centroid").results.centroid?.title).toBe("(2, 2)");
  });
  it("triangulation is gated on a non-simple polygon", () => {
    expect(run("G 0 0 4 4 4 0 0 4", "triangulation").results.triangulation?.lines[0]).toMatch(/simple/);
    expect(run("G 0 0 4 0 4 2 2 2 2 4 0 4", "triangulation").results.triangulation?.title).toBe("4 triangles");
  });
  it("pick title", () => {
    expect(run("G 0 0 4 0 4 4 0 4", "pick").results.pick?.title).toBe("I=9 B=16");
  });
  it("pick refuses decimals, minkowski needs two convex polygons", () => {
    expect(run("G 0 0 1.5 0 0 1", "pick").results.pick?.lines[0]).toMatch(/whole-number/);
    expect(run("G 0 0 1 0 0 1", "minkowski").results.minkowski?.lines[0]).toMatch(/two polygons/);
    expect(run("G 0 0 4 0 4 2 2 2 2 4 0 4\nG 0 0 1 0 0 1", "minkowski").results.minkowski?.lines[0]).toMatch(
      /convex/,
    );
    expect(run("G 0 0 1 0 0 1\nG 0 0 1 0 0 1", "minkowski").results.minkowski?.title).toBe("3 vertices");
  });
});

describe("points read as a polygon", () => {
  const all = (text: string, id: keyof typeof ALL_OFF) =>
    runAlgos(parseInput(text), { ...ALL_OFF, [id]: true }, DEFAULT_ALGO_OPTIONS);
  const gate = (id: string, text: string) =>
    ALGOS.find((a) => a.id === id)!.gate(parseInput(text));
  const ring = "0 0\n4 0\n4 4\n0 4";

  it("3 or more points stand in for a missing polygon", () => {
    for (const id of ["area", "convexity", "simplicity", "centroid", "triangulation", "pick"]) {
      expect(gate(id, ring)).toBeUndefined();
      expect(gate(id, "0 0\n4 0")).toBeDefined();
    }
  });

  it("gives the same answer as the same list written as G, plus a note", () => {
    const viaPoints = all(ring, "pick").results.pick!;
    const viaG = all("G 0 0 4 0 4 4 0 4", "pick").results.pick!;
    expect(viaPoints.title).toBe(viaG.title);
    expect(viaPoints.lines[0]).toMatch(/points, in order/);
    expect(viaG.lines[0]).not.toMatch(/points, in order/);
  });

  it("a real polygon wins over the points", () => {
    const r = all("G 0 0 1 0 0 1\n0 0\n4 0\n4 4\n0 4", "area").results.area!;
    expect(r.lines.some((l) => /points, in order/.test(l))).toBe(false);
    expect(r.title).toBe("2S=1");
  });

  it("point in polygon and Minkowski still need real polygons", () => {
    expect(gate("pip", ring)).toBeDefined();
    expect(gate("minkowski", ring)).toBeDefined();
  });
});
