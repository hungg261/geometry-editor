import { describe, expect, it } from "vitest";
import { MAX_PICKS, Pick, resolvePicks, togglePick } from "./picks";
import { parseInput } from "../input/parseInput";

const scene = parseInput("1 2\nS 0 0 4 0\nC 1 1 3\nG 0 0 4 0 4 4");

describe("togglePick", () => {
  const a: Pick = { shape: 0, kind: "point", n: 4, vertex: 0 };
  const b: Pick = { shape: 1, kind: "segment", n: 4 };
  it("adds in order and lets go of a pick that is picked again", () => {
    expect(togglePick(togglePick([], a), b)).toEqual([a, b]);
    expect(togglePick([a, b], a)).toEqual([b]);
  });
  it("a vertex and the whole shape are different picks", () => {
    const whole: Pick = { shape: 1, kind: "segment", n: 4 };
    const end: Pick = { shape: 1, kind: "segment", n: 4, vertex: 0 };
    expect(togglePick([whole], end)).toEqual([whole, end]);
  });
  it("stops at the limit", () => {
    const many = Array.from({ length: MAX_PICKS }, (_, i) => ({ shape: i, kind: "point" as const, n: 4, vertex: 0 }));
    expect(togglePick(many, { shape: 999, kind: "point", n: 4, vertex: 0 })).toHaveLength(MAX_PICKS);
  });
});

describe("resolvePicks", () => {
  it("turns picks into items", () => {
    const { items } = resolvePicks(scene, [
      { shape: 0, kind: "point", n: 4, vertex: 0 },
      { shape: 1, kind: "segment", n: 4 },
      { shape: 2, kind: "circle", n: 4 },
      { shape: 3, kind: "polygon", n: 4 },
      { shape: 1, kind: "segment", n: 4, vertex: 1 },
    ]);
    expect(items.map((i) => i.kind)).toEqual(["point", "straight", "circle", "polygon", "point"]);
    expect(items[4]).toEqual({ kind: "point", p: { x: 4, y: 0 } });
  });
  it("drops the picks when a shape was added or removed, since indexes moved", () => {
    const picks = [{ shape: 1, kind: "segment" as const, n: 4 }];
    expect(resolvePicks(scene, picks).items).toHaveLength(1);
    const added = parseInput("0 0\n1 2\nS 0 0 4 0\nC 1 1 3\nG 0 0 4 0 4 4");
    expect(resolvePicks(added, picks).items).toHaveLength(0);
    const removed = parseInput("S 0 0 4 0\nC 1 1 3\nG 0 0 4 0 4 4");
    expect(resolvePicks(removed, picks).items).toHaveLength(0);
  });
  it("drops a pick whose shape is gone or became another kind", () => {
    const r = resolvePicks(scene, [
      { shape: 9, kind: "point", n: 4, vertex: 0 },
      { shape: 1, kind: "circle", n: 4 },
      { shape: 0, kind: "point", n: 4, vertex: 5 },
      { shape: 2, kind: "circle", n: 4 },
    ]);
    expect(r.items).toHaveLength(1);
    expect(r.picks).toEqual([{ shape: 2, kind: "circle", n: 4 }]);
  });
});
