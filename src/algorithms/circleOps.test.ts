import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { Point } from "../types";
import {
  Circle,
  LineLike,
  circleCircle,
  circleLine,
  commonTangents,
  tangentsFromPoint,
} from "./circleOps";
import { ALGOS, ALL_OFF, DEFAULT_ALGO_OPTIONS, runAlgos } from "./algoRegistry";
import { parseInput } from "../input/parseInput";

const C = (x: number, y: number, r: number): Circle => ({ c: { x, y }, r });
const L = (kind: LineLike["kind"], ax: number, ay: number, bx: number, by: number): LineLike => ({
  kind,
  a: { x: ax, y: ay },
  b: { x: bx, y: by },
});
const onCircle = (k: Circle, p: Point) =>
  Math.abs(Math.hypot(p.x - k.c.x, p.y - k.c.y) - k.r) < 1e-7 * Math.max(1, k.r);

const int = (lo: number, hi: number) => fc.integer({ min: lo, max: hi });
const circle = fc.record({
  c: fc.record({ x: int(-8, 8), y: int(-8, 8) }),
  r: int(1, 8),
});

describe("circleLine", () => {
  it("a line through the middle meets twice, one far away not at all", () => {
    expect(circleLine(C(0, 0, 5), L("line", -9, 0, 9, 0)).points).toHaveLength(2);
    expect(circleLine(C(0, 0, 5), L("line", -9, 7, 9, 7)).points).toHaveLength(0);
  });
  it("a tangent line is one point, flagged as tangent (exact)", () => {
    const h = circleLine(C(0, 0, 5), L("line", -9, 5, 9, 5));
    expect(h.tangent).toBe(true);
    expect(h.points).toHaveLength(1);
    expect(h.points[0].y).toBeCloseTo(5);
  });
  it("a segment that stops inside the circle has one point, one that stops short none", () => {
    expect(circleLine(C(0, 0, 5), L("segment", 0, 0, 9, 0)).points).toHaveLength(1);
    expect(circleLine(C(0, 0, 5), L("segment", 6, 0, 9, 0)).points).toHaveLength(0);
  });
  it("a ray only counts forwards", () => {
    expect(circleLine(C(0, 0, 5), L("ray", 0, 0, 1, 0)).points).toHaveLength(1);
    expect(circleLine(C(0, 0, 5), L("ray", 7, 0, 9, 0)).points).toHaveLength(0);
    expect(circleLine(C(0, 0, 5), L("ray", -9, 0, 9, 0)).points).toHaveLength(2);
  });
  it("a degenerate line meets nothing", () => {
    expect(circleLine(C(0, 0, 5), L("line", 1, 1, 1, 1)).points).toEqual([]);
  });
  it("every point is on the circle and on the line (property)", () => {
    fc.assert(
      fc.property(circle, int(-9, 9), int(-9, 9), int(-9, 9), int(-9, 9), (k, ax, ay, bx, by) => {
        const l = L("line", ax, ay, bx, by);
        for (const p of circleLine(k, l).points) {
          expect(onCircle(k, p)).toBe(true);
          const cross = (bx - ax) * (p.y - ay) - (by - ay) * (p.x - ax);
          expect(Math.abs(cross)).toBeLessThan(1e-6 * Math.max(1, Math.hypot(bx - ax, by - ay)));
        }
      }),
    );
  });
});

describe("circleCircle", () => {
  it("classifies every relation", () => {
    expect(circleCircle(C(0, 0, 2), C(10, 0, 2)).relation).toBe("apart");
    expect(circleCircle(C(0, 0, 2), C(4, 0, 2)).relation).toBe("touch-outside");
    expect(circleCircle(C(0, 0, 3), C(4, 0, 3)).relation).toBe("cross");
    expect(circleCircle(C(0, 0, 4), C(1, 0, 3)).relation).toBe("touch-inside");
    expect(circleCircle(C(0, 0, 9), C(1, 0, 2)).relation).toBe("inside");
    expect(circleCircle(C(1, 1, 3), C(1, 1, 3)).relation).toBe("same");
    expect(circleCircle(C(1, 1, 3), C(1, 1, 5)).relation).toBe("inside");
  });
  it("touching circles give exactly one point, crossing ones two", () => {
    expect(circleCircle(C(0, 0, 2), C(4, 0, 2)).points).toEqual([{ x: 2, y: 0 }]);
    expect(circleCircle(C(0, 0, 3), C(4, 0, 3)).points).toHaveLength(2);
  });
  it("points are on both circles and the relation is symmetric (property)", () => {
    fc.assert(
      fc.property(circle, circle, (p, q) => {
        const a = circleCircle(p, q);
        const b = circleCircle(q, p);
        expect(a.relation).toBe(b.relation);
        expect(a.points.length).toBe(b.points.length);
        for (const x of a.points) {
          expect(onCircle(p, x)).toBe(true);
          expect(onCircle(q, x)).toBe(true);
        }
        const want = { cross: 2, "touch-outside": 1, "touch-inside": 1, apart: 0, inside: 0, same: 0 };
        expect(a.points.length).toBe(want[a.relation]);
      }),
    );
  });
});

describe("tangentsFromPoint", () => {
  it("2 from outside, 1 on the circle, 0 inside", () => {
    expect(tangentsFromPoint({ x: 5, y: 0 }, C(0, 0, 3))).toHaveLength(2);
    expect(tangentsFromPoint({ x: 3, y: 0 }, C(0, 0, 3))).toHaveLength(1);
    expect(tangentsFromPoint({ x: 1, y: 0 }, C(0, 0, 3))).toHaveLength(0);
  });
  it("touching points are on the circle and the tangent is perpendicular to the radius (property)", () => {
    fc.assert(
      fc.property(circle, int(-12, 12), int(-12, 12), (k, x, y) => {
        for (const t of tangentsFromPoint({ x, y }, k)) {
          expect(onCircle(k, t.to)).toBe(true);
          const dot =
            (t.to.x - k.c.x) * (t.from.x - t.to.x) + (t.to.y - k.c.y) * (t.from.y - t.to.y);
          expect(Math.abs(dot)).toBeLessThan(1e-6 * Math.max(1, k.r * k.r));
        }
      }),
    );
  });
});

describe("commonTangents", () => {
  it("4 when apart, 3 touching outside, 2 crossing, 1 touching inside, 0 nested", () => {
    expect(commonTangents(C(0, 0, 2), C(10, 0, 3))).toHaveLength(4);
    expect(commonTangents(C(0, 0, 2), C(5, 0, 3))).toHaveLength(3);
    expect(commonTangents(C(0, 0, 3), C(4, 0, 3))).toHaveLength(2);
    expect(commonTangents(C(0, 0, 4), C(1, 0, 3))).toHaveLength(1);
    expect(commonTangents(C(0, 0, 9), C(1, 0, 2))).toHaveLength(0);
    expect(commonTangents(C(0, 0, 3), C(0, 0, 5))).toHaveLength(0);
  });
  it("every tangent touches both circles at right angles to the radii (property)", () => {
    fc.assert(
      fc.property(circle, circle, (p, q) => {
        for (const t of commonTangents(p, q)) {
          expect(onCircle(p, t.from)).toBe(true);
          expect(onCircle(q, t.to)).toBe(true);
          const dx = t.to.x - t.from.x;
          const dy = t.to.y - t.from.y;
          if (Math.hypot(dx, dy) < 1e-9) continue; // circles touch: both points coincide
          const a = (t.from.x - p.c.x) * dx + (t.from.y - p.c.y) * dy;
          const b = (t.to.x - q.c.x) * dx + (t.to.y - q.c.y) * dy;
          expect(Math.abs(a)).toBeLessThan(1e-6 * Math.max(1, p.r * Math.hypot(dx, dy)) * 10);
          expect(Math.abs(b)).toBeLessThan(1e-6 * Math.max(1, q.r * Math.hypot(dx, dy)) * 10);
        }
      }),
    );
  });
  it("the count follows the exact classification (property)", () => {
    const want = { apart: 4, "touch-outside": 3, cross: 2, "touch-inside": 1, inside: 0, same: 0 };
    fc.assert(
      fc.property(circle, circle, (p, q) => {
        const rel = circleCircle(p, q).relation;
        if (rel === "same") return;
        expect(commonTangents(p, q).length).toBe(want[rel]);
      }),
    );
  });
});

describe("registry entries", () => {
  const nl = String.fromCharCode(10);
  const run = (lines: string[], id: keyof typeof ALL_OFF) =>
    runAlgos(parseInput(lines.join(nl)), { ...ALL_OFF, [id]: true }, DEFAULT_ALGO_OPTIONS).results[id]!;
  const gate = (id: string, lines: string[]) =>
    ALGOS.find((a) => a.id === id)!.gate(parseInput(lines.join(nl)));

  it("circle & line", () => {
    expect(run(["C 0 0 5", "L -9 0 9 0"], "circleLine").title).toBe("2 pts");
    expect(gate("circleLine", ["C 0 0 5"])).toBeDefined();
    expect(gate("circleLine", ["L 0 0 1 1"])).toBeDefined();
  });
  it("circle & circle", () => {
    expect(run(["C 0 0 3", "C 4 0 3"], "circleCircle").title).toBe("2 pts");
    expect(gate("circleCircle", ["C 0 0 3"])).toBeDefined();
  });
  it("tangents from points use the first circle", () => {
    expect(run(["C 0 0 3", "5 0", "0 0"], "pointTangents").title).toBe("2 tangents");
    expect(gate("pointTangents", ["C 0 0 3"])).toBeDefined();
  });
  it("common tangents", () => {
    expect(run(["C 0 0 2", "C 10 0 3"], "commonTangents").title).toBe("4 tangents");
  });
});
