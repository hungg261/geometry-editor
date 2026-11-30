import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  allInts,
  cross,
  cross3,
  dist,
  dist2,
  dot,
  onSegment,
  orient,
  samePoint,
} from "./vec";

describe("vec", () => {
  it("dot and cross", () => {
    expect(dot({ x: 1, y: 2 }, { x: 3, y: 4 })).toBe(11);
    expect(cross({ x: 1, y: 0 }, { x: 0, y: 1 })).toBe(1);
    expect(cross({ x: 0, y: 1 }, { x: 1, y: 0 })).toBe(-1);
  });

  it("distances", () => {
    expect(dist2({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(25);
    expect(dist({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
  });

  it("orient: ccw, cw and collinear", () => {
    const o = { x: 0, y: 0 };
    expect(orient(o, { x: 1, y: 0 }, { x: 0, y: 1 })).toBe(1);
    expect(orient(o, { x: 0, y: 1 }, { x: 1, y: 0 })).toBe(-1);
    expect(orient(o, { x: 1, y: 1 }, { x: 2, y: 2 })).toBe(0);
    expect(cross3(o, { x: 1, y: 0 }, { x: 0, y: 1 })).toBe(1);
  });

  it("onSegment includes the endpoints, excludes the extension", () => {
    const a = { x: 0, y: 0 };
    const b = { x: 4, y: 4 };
    expect(onSegment({ x: 2, y: 2 }, a, b)).toBe(true);
    expect(onSegment(a, a, b)).toBe(true);
    expect(onSegment(b, a, b)).toBe(true);
    expect(onSegment({ x: 5, y: 5 }, a, b)).toBe(false);
    expect(onSegment({ x: 2, y: 3 }, a, b)).toBe(false);
  });

  it("samePoint and allInts", () => {
    expect(samePoint({ x: 1, y: 1 }, { x: 1, y: 1 })).toBe(true);
    expect(samePoint({ x: 1, y: 1 }, { x: 1, y: 2 })).toBe(false);
    expect(allInts([{ x: 1, y: 2 }])).toBe(true);
    expect(allInts([{ x: 1.5, y: 2 }])).toBe(false);
  });

  it("orient is antisymmetric on integer points", () => {
    const pt = fc.record({
      x: fc.integer({ min: -1000, max: 1000 }),
      y: fc.integer({ min: -1000, max: 1000 }),
    });
    fc.assert(
      fc.property(pt, pt, pt, (a, b, c) => {
        // NOTE: a sum, because toBe(-0) would not equal 0 for collinear points
        expect(orient(a, b, c) + orient(a, c, b)).toBe(0);
      }),
    );
  });
});
