import { describe, expect, it } from "vitest";
import { MAX_PICKS, Pick, resolvePicks, togglePick } from "./picks";
import { parseInput } from "../input/parseInput";

const scene = parseInput("1 2\nS 0 0 4 0\nC 1 1 3\nG 0 0 4 0 4 4");

describe("togglePick", () => {
  const a: Pick = { shape: 0, kind: "point", vertex: 0 };
  const b: Pick = { shape: 1, kind: "segment" };
  it("adds in order and lets go of a pick that is picked again", () => {
    expect(togglePick(togglePick([], a), b)).toEqual([a, b]);
    expect(togglePick([a, b], a)).toEqual([b]);
  });
  it("a vertex and the whole shape are different picks", () => {
    const whole: Pick = { shape: 1, kind: "segment" };
    const end: Pick = { shape: 1, kind: "segment", vertex: 0 };
    expect(togglePick([whole], end)).toEqual([whole, end]);
  });
  it("stops at the limit", () => {
    const many = Array.from({ length: MAX_PICKS }, (_, i) => ({ shape: i, kind: "point" as const, vertex: 0 }));
    expect(togglePick(many, { shape: 999, kind: "point", vertex: 0 })).toHaveLength(MAX_PICKS);
  });
});

describe("resolvePicks", () => {
  it("turns picks into items", () => {
    const { items } = resolvePicks(scene, [
      { shape: 0, kind: "point", vertex: 0 },
      { shape: 1, kind: "segment" },
      { shape: 2, kind: "circle" },
      { shape: 3, kind: "polygon" },
      { shape: 1, kind: "segment", vertex: 1 },
    ]);
    expect(items.map((i) => i.kind)).toEqual(["point", "straight", "circle", "polygon", "point"]);
    expect(items[4]).toEqual({ kind: "point", p: { x: 4, y: 0 } });
  });
  it("drops a pick whose shape is gone or became another kind", () => {
    const r = resolvePicks(scene, [
      { shape: 9, kind: "point", vertex: 0 },
      { shape: 1, kind: "circle" },
      { shape: 0, kind: "point", vertex: 5 },
      { shape: 2, kind: "circle" },
    ]);
    expect(r.items).toHaveLength(1);
    expect(r.picks).toEqual([{ shape: 2, kind: "circle" }]);
  });
});
