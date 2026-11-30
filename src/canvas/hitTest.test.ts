import { describe, expect, it } from "vitest";
import { hitGhost, hitVertex } from "./hitTest";
import { parseInput } from "../input/parseInput";
import { Viewport, toScreen } from "./viewport";

const W = 800;
const H = 600;
const vp: Viewport = { cx: 0, cy: 0, scale: 40 };

describe("hitVertex", () => {
  it("finds a point under the cursor", () => {
    const scene = parseInput("1 1\n5 5");
    const s = toScreen(vp, W, H, { x: 5, y: 5 });
    expect(hitVertex(scene, vp, W, H, s.x + 3, s.y - 2)).toEqual({
      shape: 1,
      vertex: 0,
    });
  });

  it("returns null when nothing is close", () => {
    const scene = parseInput("1 1");
    expect(hitVertex(scene, vp, W, H, 0, 0)).toBeNull();
  });

  it("finds the end of a segment and a polygon corner", () => {
    const scene = parseInput("S 0 0 2 0\nG 0 3 2 3 1 5");
    const end = toScreen(vp, W, H, { x: 2, y: 0 });
    expect(hitVertex(scene, vp, W, H, end.x, end.y)).toEqual({
      shape: 0,
      vertex: 1,
    });
    const corner = toScreen(vp, W, H, { x: 1, y: 5 });
    expect(hitVertex(scene, vp, W, H, corner.x, corner.y)).toEqual({
      shape: 1,
      vertex: 2,
    });
  });

  it("picks the closest of two near vertices", () => {
    const scene = parseInput("0 0\n0.2 0");
    const a = toScreen(vp, W, H, { x: 0, y: 0 });
    expect(hitVertex(scene, vp, W, H, a.x + 1, a.y)?.shape).toBe(0);
    expect(hitVertex(scene, vp, W, H, a.x + 7, a.y)?.shape).toBe(1);
  });

  it("the shape drawn last wins when vertices coincide", () => {
    const scene = parseInput("3 3\n3 3");
    const s = toScreen(vp, W, H, { x: 3, y: 3 });
    expect(hitVertex(scene, vp, W, H, s.x, s.y)?.shape).toBe(1);
  });

  it("respects the radius", () => {
    const scene = parseInput("0 0");
    const s = toScreen(vp, W, H, { x: 0, y: 0 });
    expect(hitVertex(scene, vp, W, H, s.x + 9, s.y, 5)).toBeNull();
    expect(hitVertex(scene, vp, W, H, s.x + 9, s.y, 12)).not.toBeNull();
  });
});

describe("hitGhost", () => {
  const a = { id: 7, scene: parseInput("1 1") };
  const b = { id: 9, scene: parseInput("1 1\n4 4") };
  it("finds the tab whose vertex is under the cursor", () => {
    const s = toScreen(vp, W, H, { x: 4, y: 4 });
    expect(hitGhost([a, b], vp, W, H, s.x, s.y)).toBe(9);
  });
  it("on a tie the tab listed last (drawn on top) wins", () => {
    const s = toScreen(vp, W, H, { x: 1, y: 1 });
    expect(hitGhost([a, b], vp, W, H, s.x, s.y)).toBe(9);
  });
  it("null when nothing is near", () => {
    expect(hitGhost([a, b], vp, W, H, 0, 0)).toBeNull();
    expect(hitGhost([], vp, W, H, 0, 0)).toBeNull();
  });
});
