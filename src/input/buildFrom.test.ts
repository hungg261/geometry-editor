import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { BUILDS, BuildId, build, defaultParams, rotator } from "./buildFrom";
import { parseInput } from "./parseInput";
import { Scene } from "../types";
import { pointsOf, polygonsOf, circlesOf, segmentsOf, straightsOf } from "../algorithms/sceneQuery";
import { convexHull, signedArea2 } from "../algorithms/convexHull";

const NL = String.fromCharCode(10);
const sc = (...lines: string[]): Scene => parseInput(lines.join(NL));
const ok = (id: BuildId, scene: Scene, params?: Record<string, number>) => {
  const r = build(id, scene, params);
  if (!r.ok) throw new Error(r.error);
  return r;
};
const SQUARE = "G 0 0 4 0 4 4 0 4";

describe("every transformation", () => {
  it("has a unique id, a name, a hint", () => {
    expect(new Set(BUILDS.map((b) => b.id)).size).toBe(BUILDS.length);
    for (const b of BUILDS) {
      expect(b.name.length).toBeGreaterThan(3);
      expect(b.hint.length).toBeGreaterThan(5);
    }
  });
  it("refuses a tab with errors and an empty tab, for all of them", () => {
    for (const b of BUILDS) {
      expect(build(b.id, sc("1 2 3"))).toEqual({ ok: false, error: "Fix the errors in the input first." });
      expect(build(b.id, sc(""))).toEqual({ ok: false, error: "This tab is empty." });
    }
  });
  it("a number box that is not a number is an error, not NaN in the text", () => {
    const r = build("translate", sc("1 1"), { dx: NaN, dy: 0 });
    expect(r.ok).toBe(false);
  });
  it("the result always parses without errors (property)", () => {
    const pts = fc.array(fc.record({ x: fc.integer({ min: -9, max: 9 }), y: fc.integer({ min: -9, max: 9 }) }), { minLength: 3, maxLength: 8 });
    fc.assert(
      fc.property(pts, fc.constantFrom(...BUILDS.map((b) => b.id)), (ps, id) => {
        const scene = sc(`G ${ps.map((p) => `${p.x} ${p.y}`).join(" ")}`, "C 1 1 2", "S 0 0 3 3", "5 5");
        const r = build(id, scene);
        if (r.ok) expect(parseInput(r.text).errors).toEqual([]);
      }),
    );
  });
});

describe("hull, triangles, centroid, enclosing, rectangle", () => {
  it("hull makes one polygon of the hull of every vertex", () => {
    const r = ok("hull", sc("0 0", "4 0", "2 1", "4 4", "0 4", "S 9 9 10 10"));
    const poly = polygonsOf(parseInput(r.text));
    expect(poly).toHaveLength(1);
    expect(poly[0]).toHaveLength(convexHull([{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 4 }, { x: 0, y: 4 }, { x: 9, y: 9 }, { x: 10, y: 10 }]).length);
  });
  it("hull of points on one line is refused", () => {
    expect(build("hull", sc("0 0", "1 1", "2 2")).ok).toBe(false);
  });
  it("triangles: n-2 of them, same total area", () => {
    const r = ok("triangles", sc("G 0 0 8 0 8 3 4 3 4 6 8 6 8 9 0 9"));
    const tris = polygonsOf(parseInput(r.text));
    expect(tris).toHaveLength(6);
    expect(tris.reduce((s, t) => s + Math.abs(signedArea2(t)), 0)).toBe(Math.abs(signedArea2(polygonsOf(sc("G 0 0 8 0 8 3 4 3 4 6 8 6 8 9 0 9"))[0])));
  });
  it("triangles need a simple polygon", () => {
    expect(build("triangles", sc("G 0 0 4 4 4 0 0 4")).ok).toBe(false);
    expect(build("triangles", sc("1 1")).ok).toBe(false);
  });
  it("centroid of a square", () => {
    const pts = pointsOf(parseInput(ok("centroid", sc(SQUARE)).text));
    expect(pts).toEqual([{ x: 2, y: 2 }]);
  });
  it("enclosing circle and rectangle", () => {
    const c = circlesOf(parseInput(ok("enclosing", sc("0 0", "6 8")).text));
    expect(c[0].r).toBeCloseTo(5);
    const rect = polygonsOf(parseInput(ok("minrect", sc("0 0", "4 0", "4 2", "0 2")).text));
    expect(Math.abs(signedArea2(rect[0])) / 2).toBeCloseTo(8);
    expect(build("minrect", sc("0 0", "1 1")).ok).toBe(false);
  });
});

describe("two polygons", () => {
  it("Minkowski sum of two squares", () => {
    const r = ok("minkowski", sc(SQUARE, "G 0 0 1 0 1 1 0 1"));
    expect(Math.abs(signedArea2(polygonsOf(parseInput(r.text))[0])) / 2).toBe(25);
  });
  it("overlap of two squares and the no-area case", () => {
    const r = ok("overlap", sc(SQUARE, "G 2 2 6 2 6 6 2 6"));
    expect(Math.abs(signedArea2(polygonsOf(parseInput(r.text))[0])) / 2).toBeCloseTo(4);
    expect(build("overlap", sc(SQUARE, "G 9 9 10 9 10 10 9 10")).ok).toBe(false);
    expect(build("overlap", sc(SQUARE, "G 4 0 8 0 8 4 4 4")).ok).toBe(false);
  });
  it("both need two convex polygons", () => {
    expect(build("minkowski", sc(SQUARE)).ok).toBe(false);
    expect(build("overlap", sc(SQUARE, "G 0 0 4 0 4 2 2 2 2 4 0 4")).ok).toBe(false);
  });
});

describe("moving everything", () => {
  const mixed = sc("P 1 2 A", "S 0 0 3 1", "L 0 0 1 1", "R 1 1 2 3", "C 2 3 4", SQUARE);
  const norm = (s: Scene) => ({
    p: pointsOf(s),
    s: segmentsOf(s).map(({ a, b }) => ({ a, b })),
    l: straightsOf(s).map(({ kind, a, b }) => ({ kind, a, b })),
    c: circlesOf(s).map(({ c, r }) => ({ c, r })),
    g: polygonsOf(s),
  });

  it("translate moves every kind of shape, and keeps labels and radii", () => {
    const r = ok("translate", mixed, { dx: 10, dy: -5 });
    const out = parseInput(r.text);
    expect(pointsOf(out)).toEqual([{ x: 11, y: -3 }]);
    expect(out.shapes.find((s) => s.kind === "point")?.label).toBe("A");
    expect(circlesOf(out)[0]).toMatchObject({ c: { x: 12, y: -2 }, r: 4 });
    expect(segmentsOf(out)[0].b).toEqual({ x: 13, y: -4 });
  });
  it("translate there and back is the identity (property)", () => {
    fc.assert(
      fc.property(fc.integer({ min: -50, max: 50 }), fc.integer({ min: -50, max: 50 }), (dx, dy) => {
        const there = parseInput(ok("translate", mixed, { dx, dy }).text);
        const back = parseInput(ok("translate", there, { dx: -dx, dy: -dy }).text);
        expect(norm(back)).toEqual(norm(mixed));
      }),
    );
  });
  it("rotating by 90 four times is the identity and stays whole", () => {
    let s = mixed;
    for (let i = 0; i < 4; i++) s = parseInput(ok("rotate", s, { deg: 90 }).text);
    expect(norm(s)).toEqual(norm(mixed));
    expect(ok("rotate", mixed, { deg: 90 }).text).not.toMatch(/\./);
  });
  it("rotation keeps every distance from the origin (property)", () => {
    fc.assert(
      fc.property(fc.integer({ min: -720, max: 720 }), fc.integer({ min: -9, max: 9 }), fc.integer({ min: -9, max: 9 }), (deg, x, y) => {
        const q = rotator(deg)({ x, y });
        expect(Math.hypot(q.x, q.y)).toBeCloseTo(Math.hypot(x, y), 9);
      }),
    );
  });
  it("rotation by 90 is (x, y) to (-y, x), also with negative angles", () => {
    expect(rotator(90)({ x: 3, y: 1 })).toEqual({ x: -1, y: 3 });
    expect(rotator(-90)({ x: 3, y: 1 })).toEqual({ x: 1, y: -3 });
    expect(rotator(450)({ x: 3, y: 1 })).toEqual({ x: -1, y: 3 });
  });
  it("scale multiplies coordinates and radii; area grows by the square of the factor", () => {
    const out = parseInput(ok("scale", mixed, { k: 3 }).text);
    expect(circlesOf(out)[0]).toMatchObject({ c: { x: 6, y: 9 }, r: 12 });
    expect(Math.abs(signedArea2(polygonsOf(out)[0]))).toBe(9 * Math.abs(signedArea2(polygonsOf(mixed)[0])));
  });
  it("a negative factor keeps radii positive; zero is refused", () => {
    expect(circlesOf(parseInput(ok("scale", mixed, { k: -2 }).text))[0].r).toBe(8);
    expect(build("scale", mixed, { k: 0 }).ok).toBe(false);
  });
  it("each reflection applied twice is the identity, and they do what they say", () => {
    for (const id of ["mirrorX", "mirrorY", "mirrorDiag", "mirrorAnti"] as BuildId[]) {
      const once = parseInput(ok(id, mixed).text);
      expect(norm(parseInput(ok(id, once).text))).toEqual(norm(mixed));
    }
    expect(pointsOf(parseInput(ok("mirrorX", sc("3 5")).text))).toEqual([{ x: 3, y: -5 }]);
    expect(pointsOf(parseInput(ok("mirrorY", sc("3 5")).text))).toEqual([{ x: -3, y: 5 }]);
    expect(pointsOf(parseInput(ok("mirrorDiag", sc("3 5")).text))).toEqual([{ x: 5, y: 3 }]);
    expect(pointsOf(parseInput(ok("mirrorAnti", sc("3 5")).text))).toEqual([{ x: -5, y: -3 }]);
  });
  it("default parameters exist for the ones that need them", () => {
    expect(defaultParams("translate")).toEqual({ dx: 1, dy: 1 });
    expect(defaultParams("hull")).toEqual({});
  });
});
