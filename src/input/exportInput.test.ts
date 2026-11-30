import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { countFor, exportScene, exportTabs } from "./exportInput";
import { parseInput } from "./parseInput";

const scene = parseInput(
  "1 2\n3.5 4\nS 0 0 5 5\nS 1 1 2 2\nG 0 0 4 0 4 3\nC 0 0 1",
);

describe("exportScene", () => {
  it("points: count then one line per point, other shapes left out", () => {
    expect(exportScene(scene, "points")).toBe("2\n1 2\n3.5 4");
  });

  it("segments", () => {
    expect(exportScene(scene, "segments")).toBe("2\n0 0 5 5\n1 1 2 2");
  });

  it("polygons: count, then each polygon's size and vertices", () => {
    expect(exportScene(scene, "polygons")).toBe("1\n3\n0 0\n4 0\n4 3");
  });

  it("an empty kind is just a zero", () => {
    expect(exportScene(parseInput(""), "points")).toBe("0");
    expect(exportScene(parseInput("S 0 0 1 1"), "polygons")).toBe("0");
  });

  it("rounds to the chosen decimals and trims zeros", () => {
    const s = parseInput("1.23456789 2.5");
    expect(exportScene(s, "points", 2)).toBe("1\n1.23 2.5");
    expect(exportScene(s, "points", 0)).toBe("1\n1 3");
    expect(exportScene(s, "points", 9)).toBe("1\n1.23456789 2.5");
  });

  it("clamps silly decimals", () => {
    const s = parseInput("1.1234567891 0");
    expect(exportScene(s, "points", 50)).toBe("1\n1.123456789 0");
    expect(exportScene(s, "points", -3)).toBe("1\n1 0");
  });

  it("countFor matches what is exported", () => {
    expect(countFor(scene, "points")).toBe(2);
    expect(countFor(scene, "segments")).toBe(2);
    expect(countFor(scene, "polygons")).toBe(1);
  });

  it("points survive export then parse (property)", () => {
    const c = fc.integer({ min: -1000, max: 1000 });
    fc.assert(
      fc.property(fc.array(fc.record({ x: c, y: c }), { maxLength: 30 }), (pts) => {
        const text = exportScene(parseInput(pts.map((p) => `${p.x} ${p.y}`).join("\n")), "points");
        const back = parseInput(text);
        expect(back.errors).toEqual([]);
        expect(back.shapes.map((s) => (s.kind === "point" ? { x: s.p.x, y: s.p.y } : null))).toEqual(pts);
      }),
    );
  });
});

describe("exportTabs", () => {
  it("writes t, then every tab in the same format", () => {
    const a = parseInput("1 1");
    const b = parseInput("2 2\n3 3");
    expect(exportTabs([a, b], "points")).toBe("2\n1\n1 1\n2\n2 2\n3 3");
  });
  it("one tab still gets its t", () => {
    expect(exportTabs([parseInput("")], "points")).toBe("1\n0");
  });
});
