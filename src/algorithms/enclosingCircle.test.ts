import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { Point } from "../types";
import { Circle, inCircle, minEnclosingCircle } from "./enclosingCircle";
import { ALGOS, ALL_OFF, DEFAULT_ALGO_OPTIONS, runAlgos } from "./algoRegistry";
import { parseInput } from "../input/parseInput";

const pt = fc.record({ x: fc.integer({ min: -15, max: 15 }), y: fc.integer({ min: -15, max: 15 }) });

/* NOTE: oracle: every circle on two points (as a diameter) or three points
 * that contains all the points; the smallest is the answer */
function brute(a: Point[]): number {
  const cands: Circle[] = [];
  for (const p of a) cands.push({ c: p, r: 0 });
  for (const p of a)
    for (const q of a)
      cands.push({ c: { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, r: Math.hypot(p.x - q.x, p.y - q.y) / 2 });
  for (const p of a)
    for (const q of a)
      for (const s of a) {
        const d = 2 * (p.x * (q.y - s.y) + q.x * (s.y - p.y) + s.x * (p.y - q.y));
        if (d === 0) continue;
        const ux =
          ((p.x ** 2 + p.y ** 2) * (q.y - s.y) + (q.x ** 2 + q.y ** 2) * (s.y - p.y) + (s.x ** 2 + s.y ** 2) * (p.y - q.y)) / d;
        const uy =
          ((p.x ** 2 + p.y ** 2) * (s.x - q.x) + (q.x ** 2 + q.y ** 2) * (p.x - s.x) + (s.x ** 2 + s.y ** 2) * (q.x - p.x)) / d;
        cands.push({ c: { x: ux, y: uy }, r: Math.hypot(p.x - ux, p.y - uy) });
      }
  let best = Infinity;
  for (const k of cands) if (a.every((p) => inCircle(k, p))) best = Math.min(best, k.r);
  return best;
}

describe("minEnclosingCircle", () => {
  it("nothing gives null; one point gives radius 0", () => {
    expect(minEnclosingCircle([])).toBeNull();
    expect(minEnclosingCircle([{ x: 2, y: 3 }])).toEqual({ c: { x: 2, y: 3 }, r: 0 });
  });
  it("two points: the circle on them as a diameter", () => {
    const k = minEnclosingCircle([{ x: 0, y: 0 }, { x: 6, y: 8 }])!;
    expect(k.r).toBeCloseTo(5);
    expect(k.c).toEqual({ x: 3, y: 4 });
  });
  it("an obtuse triangle is enclosed by its longest side", () => {
    const k = minEnclosingCircle([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: 1 }])!;
    expect(k.r).toBeCloseTo(5);
  });
  it("an acute triangle uses the circumcircle", () => {
    const k = minEnclosingCircle([{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 2, y: 3 }])!;
    expect(k.r).toBeCloseTo(13 / 6);
  });
  it("points on one line", () => {
    const k = minEnclosingCircle([{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 4, y: 4 }, { x: 2, y: 2 }])!;
    expect(k.r).toBeCloseTo(Math.hypot(4, 4) / 2);
  });
  it("duplicates do not matter and the answer is the same every time", () => {
    const a = [{ x: 1, y: 1 }, { x: 1, y: 1 }, { x: 5, y: 2 }, { x: 3, y: 7 }];
    expect(minEnclosingCircle(a)).toEqual(minEnclosingCircle(a));
  });
  it("contains every point and matches the brute-force radius (property)", () => {
    fc.assert(
      fc.property(fc.array(pt, { minLength: 1, maxLength: 8 }), (a) => {
        const k = minEnclosingCircle(a)!;
        expect(a.every((p) => inCircle(k, p))).toBe(true);
        expect(Math.abs(k.r - brute(a))).toBeLessThan(1e-7);
      }),
    );
  });
});

describe("registry entry", () => {
  it("title, circle overlay and gate", () => {
    const text = ["0 0", "4 0", "2 3"].join(String.fromCharCode(10));
    const r = runAlgos(parseInput(text), { ...ALL_OFF, enclosing: true }, DEFAULT_ALGO_OPTIONS);
    expect(r.results.enclosing?.title).toBe("r=2.166667");
    expect(r.overlay.circles).toHaveLength(1);
    expect(ALGOS.find((a) => a.id === "enclosing")!.gate(parseInput(""))).toBeDefined();
  });
});
