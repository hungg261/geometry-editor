import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { parseInput } from "../input/parseInput";
import { ALGOS, DEFAULT_ALGO_OPTIONS } from "./algoRegistry";
import { signedArea2 } from "./convexHull";
import { isSimplePolygon } from "./polygonArea";
import { polygonsOf, pointsOf } from "./sceneQuery";
import { sortByAngle, counterClockwise } from "./transform";

const NL = String.fromCharCode(10);
const act = (id: string, label: string, text: string) =>
  ALGOS.find((a) => a.id === id)!.actions!.find((x) => x.label === label)!.apply(
    parseInput(text),
    DEFAULT_ALGO_OPTIONS,
  );
const lines = (...l: string[]) => l.join(NL);

describe("hull buttons", () => {
  const pts = lines("0 0", "4 0", "4 4", "0 4", "2 2", "1 3");
  it("Keep only hull points drops the inside points and keeps other shapes", () => {
    const out = act("hull", "Keep only hull points", lines(pts, "S 0 0 1 1 seg"));
    const scene = parseInput(out);
    expect(scene.errors).toEqual([]);
    expect(pointsOf(scene)).toHaveLength(4);
    expect(out).toContain("S 0 0 1 1 seg");
  });
  it("Hull as polygon turns the points into one polygon", () => {
    const scene = parseInput(act("hull", "Hull as polygon", pts));
    expect(pointsOf(scene)).toHaveLength(0);
    const polys = polygonsOf(scene);
    expect(polys).toHaveLength(1);
    expect(signedArea2(polys[0])).toBe(32);
  });
});

describe("polygon buttons", () => {
  it("Make counter-clockwise reverses only clockwise polygons", () => {
    const out = act("area", "Make counter-clockwise", lines("G 0 0 0 4 4 4 4 0", "G 0 0 4 0 0 4"));
    const [a, b] = polygonsOf(parseInput(out));
    expect(signedArea2(a)).toBeGreaterThan(0);
    expect(signedArea2(b)).toBeGreaterThan(0);
  });
  it("works on a plain point list too and keeps them points", () => {
    const out = act("area", "Make counter-clockwise", lines("0 0", "0 4", "4 4", "4 0"));
    expect(polygonsOf(parseInput(out))).toHaveLength(0);
    expect(signedArea2(pointsOf(parseInput(out)))).toBeGreaterThan(0);
  });
  it("Make it convex keeps the hull vertices of the polygon", () => {
    const out = act("convexity", "Make it convex", "G 0 0 4 0 4 2 2 2 2 4 0 4");
    expect(polygonsOf(parseInput(out))[0]).toHaveLength(5);
  });
  it("Reorder by angle untangles a bowtie", () => {
    const out = act("simplicity", "Reorder by angle", "G 0 0 4 4 4 0 0 4");
    expect(isSimplePolygon(polygonsOf(parseInput(out))[0])).toBe(true);
  });
  it("Replace with triangles writes n-2 triangles", () => {
    const out = act("triangulation", "Replace with triangles", "G 0 0 4 0 4 2 2 2 2 4 0 4");
    const polys = polygonsOf(parseInput(out));
    expect(polys).toHaveLength(4);
    expect(polys.every((p) => p.length === 3)).toBe(true);
  });
});

describe("pure helpers", () => {
  it("sortByAngle gives a simple polygon for distinct-angle points (property)", () => {
    const pt = fc.record({ x: fc.integer({ min: -20, max: 20 }), y: fc.integer({ min: -20, max: 20 }) });
    fc.assert(
      fc.property(fc.array(pt, { minLength: 3, maxLength: 9 }), (pts) => {
        const sorted = sortByAngle(pts);
        expect(sorted).toHaveLength(pts.length);
        const n = pts.length;
        const cx = pts.reduce((s, p) => s + p.x, 0) / n;
        const cy = pts.reduce((s, p) => s + p.y, 0) / n;
        const angles = sorted.map((p) => Math.atan2(p.y - cy, p.x - cx));
        for (let i = 1; i < n; i++) expect(angles[i]).toBeGreaterThanOrEqual(angles[i - 1]);
      }),
    );
  });
  it("counterClockwise leaves a CCW polygon alone", () => {
    const sq = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }];
    expect(counterClockwise(sq)).toBe(sq);
  });
});
