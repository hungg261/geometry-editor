import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { parseInput } from "./parseInput";
import { formatNumber, setVertex, setVertices } from "./serializeInput";
import { shapeVertices } from "../geometry/shapes";

describe("formatNumber", () => {
  it("trims trailing zeros and rounds", () => {
    expect(formatNumber(3)).toBe("3");
    expect(formatNumber(1.5)).toBe("1.5");
    expect(formatNumber(1 / 3)).toBe("0.333333");
    expect(formatNumber(1 / 3, 2)).toBe("0.33");
  });

  it("never writes -0 or non-finite numbers", () => {
    expect(formatNumber(-0)).toBe("0");
    expect(formatNumber(-0.0000001)).toBe("0");
    expect(formatNumber(NaN)).toBe("0");
  });
});

describe("setVertex", () => {
  it("rewrites only the two tokens", () => {
    const text = "3 4";
    const v = parseInput(text).shapes[0];
    const ref = shapeVertices(v)[0].ref;
    expect(setVertex(text, ref, { x: 7, y: -1 })).toBe("7 -1");
  });

  it("keeps spacing, labels and other lines", () => {
    const text = "# note\n  P   1  2   my label\n5 5";
    const v = parseInput(text).shapes[0];
    const ref = shapeVertices(v)[0].ref;
    expect(setVertex(text, ref, { x: 10, y: 20 })).toBe(
      "# note\n  P   10  20   my label\n5 5",
    );
  });

  it("moves one end of a segment without touching the other", () => {
    const text = "S 0 0 4 4";
    const s = parseInput(text).shapes[0];
    const [a, b] = shapeVertices(s);
    expect(setVertex(text, b.ref, { x: 9, y: 9 })).toBe("S 0 0 9 9");
    expect(setVertex(text, a.ref, { x: 1, y: 1 })).toBe("S 1 1 4 4");
  });

  it("moves a point that lives in an n-block", () => {
    const text = "3\n0 0\n1 1\n2 0";
    const second = parseInput(text).shapes[1];
    expect(setVertex(text, shapeVertices(second)[0].ref, { x: 5, y: 5 })).toBe(
      "3\n0 0\n5 5\n2 0",
    );
  });

  it("keeps CRLF line endings", () => {
    const text = "1 2\r\n3 4\r\n";
    const second = parseInput(text).shapes[1];
    expect(setVertex(text, shapeVertices(second)[0].ref, { x: 9, y: 9 })).toBe(
      "1 2\r\n9 9\r\n",
    );
  });

  it("returns the text unchanged for a stale reference", () => {
    expect(setVertex("1 2", { line: 5, tok: 0 }, { x: 0, y: 0 })).toBe("1 2");
    expect(setVertex("1 2", { line: 0, tok: 5 }, { x: 0, y: 0 })).toBe("1 2");
  });

  it("setVertices moves several vertices", () => {
    const text = "G 0 0 4 0 4 3";
    const poly = parseInput(text).shapes[0];
    const vs = shapeVertices(poly);
    const out = setVertices(
      text,
      vs.map((v) => ({ ref: v.ref, p: { x: v.x + 1, y: v.y + 1 } })),
    );
    expect(out).toBe("G 1 1 5 1 5 4");
  });
});

describe("round trip", () => {
  it("moving every vertex to where it already is changes nothing", () => {
    const text = "# c\n4\n0 0\n1 2\n3 4\n5 6\nS 1 2 3 4 label\nC 1 1 2\nG 0 0 4 0 4 3";
    const scene = parseInput(text);
    const moves = scene.shapes.flatMap(shapeVertices).map((v) => ({
      ref: v.ref,
      p: { x: v.x, y: v.y },
    }));
    expect(setVertices(text, moves)).toBe(text);
  });

  it("a moved vertex is read back at its new place", () => {
    const coord = fc.integer({ min: -1e6, max: 1e6 });
    fc.assert(
      fc.property(coord, coord, coord, coord, (x, y, nx, ny) => {
        const text = `S ${x} ${y} 7 8`;
        const a = shapeVertices(parseInput(text).shapes[0])[0];
        const out = setVertex(text, a.ref, { x: nx, y: ny });
        const back = shapeVertices(parseInput(out).shapes[0])[0];
        expect([back.x, back.y]).toEqual([nx, ny]);
      }),
    );
  });
});
