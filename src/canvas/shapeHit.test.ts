import { describe, expect, it } from "vitest";
import { hitShape } from "./hitTest";
import { parseInput } from "../input/parseInput";
import { Viewport, toScreen } from "./viewport";

const W = 800;
const H = 600;
const vp: Viewport = { cx: 0, cy: 0, scale: 40 };
const at = (x: number, y: number) => toScreen(vp, W, H, { x, y });
const hit = (text: string, x: number, y: number, dx = 0, dy = 0) => {
  const s = at(x, y);
  return hitShape(parseInput(text), vp, W, H, s.x + dx, s.y + dy);
};

describe("hitShape", () => {
  it("a point, near and far", () => {
    expect(hit("2 2", 2, 2, 4, 3)).toBe(0);
    expect(hit("2 2", 2, 2, 30, 0)).toBeNull();
  });
  it("a segment is hit along its length, not beyond its end", () => {
    expect(hit("S 0 0 4 0", 2, 0, 0, 5)).toBe(0);
    expect(hit("S 0 0 4 0", 6, 0)).toBeNull();
  });
  it("a line is hit far from its two points; a ray only on its side", () => {
    expect(hit("L 0 0 1 0", 9, 0)).toBe(0);
    expect(hit("R 0 0 1 0", 9, 0)).toBe(0);
    expect(hit("R 0 0 1 0", -5, 0)).toBeNull();
  });
  it("a polygon is hit inside as well as on its edge", () => {
    expect(hit("G 0 0 4 0 4 4 0 4", 2, 2)).toBe(0);
    expect(hit("G 0 0 4 0 4 4 0 4", 4, 2, 3, 0)).toBe(0);
    expect(hit("G 0 0 4 0 4 4 0 4", 6, 6)).toBeNull();
  });
  it("a concave polygon is not hit in its notch", () => {
    expect(hit("G 0 0 8 0 8 3 4 3 4 6 8 6 8 9 0 9", 6, 4.5)).toBeNull();
    expect(hit("G 0 0 8 0 8 3 4 3 4 6 8 6 8 9 0 9", 2, 4.5)).toBe(0);
  });
  it("a circle is hit inside and on the rim", () => {
    expect(hit("C 0 0 3", 0, 0)).toBe(0);
    expect(hit("C 0 0 3", 3, 0, 4, 0)).toBe(0);
    expect(hit("C 0 0 3", 5, 5)).toBeNull();
  });
  it("the shape drawn last wins where they overlap; empty space is null", () => {
    expect(hit("G 0 0 4 0 4 4 0 4\nC 2 2 1", 2, 2)).toBe(1);
    expect(hit("1 1", 9, 9)).toBeNull();
  });
});
