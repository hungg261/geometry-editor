import { describe, expect, it } from "vitest";
import { parseInput } from "./parseInput";
import { Shape } from "../types";

const kinds = (shapes: Shape[]) => shapes.map((s) => s.kind);

describe("parseInput: plain numbers", () => {
  it("reads a point and a segment", () => {
    const { shapes, errors } = parseInput("1 2\n3 4 5 6");
    expect(errors).toEqual([]);
    expect(kinds(shapes)).toEqual(["point", "segment"]);
    expect(shapes[0]).toMatchObject({ p: { x: 1, y: 2 } });
    expect(shapes[1]).toMatchObject({ a: { x: 3, y: 4 }, b: { x: 5, y: 6 } });
  });

  it("accepts decimals, signs and exponents", () => {
    const { shapes, errors } = parseInput("-1.5 +2\n.5 1e2");
    expect(errors).toEqual([]);
    expect(shapes[0]).toMatchObject({ p: { x: -1.5, y: 2 } });
    expect(shapes[1]).toMatchObject({ p: { x: 0.5, y: 100 } });
  });

  it("n followed by n points", () => {
    const { shapes, errors } = parseInput("3\n0 0\n1 1\n2 0");
    expect(errors).toEqual([]);
    expect(kinds(shapes)).toEqual(["point", "point", "point"]);
    // NOTE: each point remembers its own line
    expect(shapes.map((s) => s.line)).toEqual([1, 2, 3]);
  });

  it("n = 0 is an empty header", () => {
    const { shapes, errors } = parseInput("0");
    expect(shapes).toEqual([]);
    expect(errors).toEqual([]);
  });

  it("skips blank lines and comments, also inside a point block", () => {
    const { shapes, errors } = parseInput("# hi\n\n2\n\n0 0\n# mid\n1 1\n");
    expect(errors).toEqual([]);
    expect(shapes).toHaveLength(2);
    expect(shapes[1].line).toBe(6);
  });

  it("handles CRLF input", () => {
    const { shapes, errors } = parseInput("1 2\r\n3 4\r\n");
    expect(errors).toEqual([]);
    expect(shapes).toHaveLength(2);
  });

  it("reports the wrong number of numbers on the right line", () => {
    const { shapes, errors } = parseInput("1 2\n1 2 3\n4 5");
    expect(shapes).toHaveLength(2);
    expect(errors).toHaveLength(1);
    expect(errors[0].line).toBe(1);
  });

  it("reports text that is not a number", () => {
    const { errors } = parseInput("1 a");
    expect(errors[0].line).toBe(0);
  });

  it("reports a count with too few points after it", () => {
    const { shapes, errors } = parseInput("3\n0 0\n1 1");
    expect(shapes).toHaveLength(2);
    expect(errors).toHaveLength(1);
    expect(errors[0].line).toBe(0);
  });

  it("a bad line inside a block stops it and is parsed normally", () => {
    const { shapes, errors } = parseInput("3\n0 0\n1 2 3\n4 5");
    expect(shapes).toHaveLength(2); // (0,0) and (4,5)
    expect(errors.map((e) => e.line).sort()).toEqual([0, 2]);
  });

  it("rejects a negative or fractional count", () => {
    expect(parseInput("-1").errors).toHaveLength(1);
    expect(parseInput("2.5").errors).toHaveLength(1);
  });
});

describe("parseInput: keywords", () => {
  it("point with a label, case-insensitive keyword", () => {
    const { shapes, errors } = parseInput("p 1 2 start here");
    expect(errors).toEqual([]);
    expect(shapes[0]).toMatchObject({ kind: "point", label: "start here" });
  });

  it("segment, line and ray", () => {
    const { shapes, errors } = parseInput("S 0 0 1 1\nL 0 0 1 0\nR 0 0 0 1 up");
    expect(errors).toEqual([]);
    expect(kinds(shapes)).toEqual(["segment", "line", "ray"]);
    expect(shapes[2].label).toBe("up");
  });

  it("allows a degenerate segment but not a degenerate line or ray", () => {
    expect(parseInput("S 1 1 1 1").errors).toEqual([]);
    expect(parseInput("L 1 1 1 1").errors).toHaveLength(1);
    expect(parseInput("R 1 1 1 1").errors).toHaveLength(1);
  });

  it("circle needs a positive radius", () => {
    const ok = parseInput("C 1 2 3");
    expect(ok.shapes[0]).toMatchObject({ kind: "circle", r: 3 });
    expect(parseInput("C 1 2 0").errors).toHaveLength(1);
    expect(parseInput("C 1 2 -1").errors).toHaveLength(1);
  });

  it("inline polygon", () => {
    const { shapes, errors } = parseInput("G 0 0 4 0 4 3");
    expect(errors).toEqual([]);
    expect(shapes[0]).toMatchObject({ kind: "polygon" });
    expect(shapes[0].kind === "polygon" && shapes[0].pts).toHaveLength(3);
  });

  it("polygon with a count and one vertex per line", () => {
    const { shapes, errors } = parseInput("G 4\n0 0\n2 0\n2 2\n0 2");
    expect(errors).toEqual([]);
    expect(shapes).toHaveLength(1);
    const poly = shapes[0];
    expect(poly.kind === "polygon" && poly.pts.map((p) => p.ref.line)).toEqual(
      [1, 2, 3, 4],
    );
  });

  it("polygon with fewer than 3 vertices is an error", () => {
    expect(parseInput("G 0 0 1 1").errors).toHaveLength(1);
    expect(parseInput("G 2\n0 0\n1 1").errors).toHaveLength(1);
  });

  it("polygon with an odd count of numbers is an error", () => {
    expect(parseInput("G 0 0 1 1 2").errors).toHaveLength(1);
  });

  it("unknown keywords are reported", () => {
    expect(parseInput("Z 1 2").errors).toHaveLength(1);
    expect(parseInput("point 1 2").errors).toHaveLength(1);
  });

  it("keeps good lines when others fail", () => {
    const { shapes, errors } = parseInput("1 2\nP x y\n3 4");
    expect(shapes).toHaveLength(2);
    expect(errors[0].line).toBe(1);
  });
});

describe("parseInput: refs", () => {
  it("records token positions of every vertex", () => {
    const { shapes } = parseInput("S 1 2 3 4");
    const s = shapes[0];
    expect(s.kind === "segment" && [s.a.ref, s.b.ref]).toEqual([
      { line: 0, tok: 1 },
      { line: 0, tok: 3 },
    ]);
  });

  it("ids are indexes", () => {
    const { shapes } = parseInput("1 1\n2 2\n3 3");
    expect(shapes.map((s) => s.id)).toEqual([0, 1, 2]);
  });
});
