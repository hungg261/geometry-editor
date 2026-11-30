import { describe, expect, it } from "vitest";
import { Item, circumcircle, inspect } from "./inspect";

const P = (x: number, y: number): Item => ({ kind: "point", p: { x, y } });
const L = (k: "line" | "ray" | "segment", a: [number, number], b: [number, number]): Item => ({
  kind: "straight",
  k,
  a: { x: a[0], y: a[1] },
  b: { x: b[0], y: b[1] },
});
const C = (x: number, y: number, r: number): Item => ({ kind: "circle", c: { x, y }, r });
const G = (...pts: [number, number][]): Item => ({ kind: "polygon", pts: pts.map(([x, y]) => ({ x, y })) });

const text = (items: Item[]) => inspect(items)!.lines.join("\n");

describe("inspect: points", () => {
  it("nothing picked gives nothing", () => {
    expect(inspect([])).toBeNull();
  });

  it("one point", () => {
    const r = inspect([P(3, 4)])!;
    expect(r.title).toBe("1 point");
    expect(r.lines).toEqual(["(3, 4)"]);
  });

  it("two points: the line through them, distance, bisector, lattice points", () => {
    const r = inspect([P(0, 0), P(2, 4)])!;
    expect(r.title).toBe("2 points");
    const t = r.lines.join("\n");
    expect(t).toContain("y = 2x");
    expect(t).toContain("2x − y = 0");
    expect(t).toContain("d² = 20");
    expect(t).toContain("bisector: x + 2y = 5");
    expect(t).toContain("lattice points on segment AB: 3");
    expect(r.overlay.lines).toHaveLength(1);
  });

  it("a horizontal or vertical line is written once", () => {
    const h = inspect([P(0, 0), P(4, 0)])!.lines.filter((l) => l === "y = 0");
    expect(h).toHaveLength(1);
    const v = inspect([L("line", [3, -3], [3, 3])])!.lines.filter((l) => l === "x = 3");
    expect(v).toHaveLength(1);
    expect(text([L("line", [0, 0], [1, 2])])).toContain("2x − y = 0");
  });

  it("two equal points have no line", () => {
    expect(text([P(1, 1), P(1, 1)])).toBe("the two points are the same");
  });

  it("three points: CCW, the right angle at B, 2S, the circumcircle", () => {
    const r = inspect([P(0, 0), P(4, 0), P(4, 4)])!;
    const t = r.lines.join("\n");
    expect(t).toContain("cross(AB, AC) = 16: CCW");
    expect(t).toContain("∠ABC = 90°");
    expect(t).toContain("triangle 2S = 16");
    expect(t).toContain("centre (2, 2), R² = 8");
    expect(t).toContain("two picks share an x");
    expect(r.overlay.circles).toHaveLength(1);
  });

  it("three points clockwise and collinear", () => {
    expect(text([P(0, 0), P(4, 4), P(4, 0)])).toContain("CW");
    const t = text([P(0, 0), P(1, 1), P(2, 2)]);
    expect(t).toContain("collinear");
    expect(t).toContain("no circumcircle");
    expect(t).toContain("on one line: y = x");
  });

  it("three points get a faint parabola", () => {
    const r = inspect([P(0, 0), P(2, 4), P(4, 0)])!;
    expect(r.lines.join("\n")).toContain("curve of degree 2: y = −x² + 4x");
    expect(r.overlay.graphs).toEqual([{ coeffs: [0, 4, -1], color: "muted" }]);
  });

  it("four points: polygon facts and a cubic", () => {
    const sq = text([P(0, 0), P(4, 0), P(4, 4), P(0, 4)]);
    expect(sq).toContain("2S = 32, CCW");
    expect(sq).toContain("convex");
    expect(text([P(0, 0), P(1, 1), P(2, 8), P(3, 27)])).toContain("y = x³");
  });

  it("five or more points: the fit check", () => {
    expect(text([P(5, 0), P(0, 5), P(-5, 0), P(0, -5), P(3, 4)])).toContain("all on one circle");
    expect(text([P(0, 0), P(1, 1), P(2, 2), P(3, 3), P(4, 4)])).toContain("all on one line");
    expect(text([P(0, 0), P(1, 0), P(0, 1), P(2, 2), P(5, 1)])).toContain("not all on one line or one circle");
  });

  it("decimals are read with a tolerance", () => {
    expect(text([P(0, 0), P(0.1, 0.1), P(0.2, 0.2)])).toContain("collinear");
  });
});

describe("circumcircle", () => {
  it("is exact for whole numbers and null for collinear points", () => {
    const c = circumcircle({ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 0, y: 8 })!;
    expect(c.c).toEqual({ x: 3, y: 4 });
    expect(c.r2).toBe(25);
    expect(circumcircle({ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 })).toBeNull();
  });
});

describe("inspect: one shape", () => {
  it("a line, a segment, a ray", () => {
    expect(text([L("line", [0, 0], [1, 1])])).toContain("y = x");
    const seg = text([L("segment", [0, 0], [3, 4])]);
    expect(seg).toContain("length = 5");
    expect(seg).toContain("d² = 25");
    expect(text([L("ray", [0, 0], [1, 0])])).toContain("from the first end");
  });

  it("a circle", () => {
    expect(text([C(1, 2, 5)])).toContain("(x − 1)² + (y − 2)² = 25");
    expect(text([C(0, 0, 2)])).toContain("x² + y² = 4");
  });

  it("a polygon", () => {
    const t = text([G([0, 0], [4, 0], [4, 4], [0, 4])]);
    expect(t).toContain("4 vertices");
    expect(t).toContain("2S = 32");
  });
});

describe("inspect: two things", () => {
  it("two lines meeting at one point, exactly", () => {
    const t = text([L("line", [0, 0], [1, 1]), L("ray", [0, 4], [1, 3])]);
    expect(t).toContain("angle between directions = 90°");
    expect(t).toContain("meet at (2, 2)");
    expect(text([L("line", [0, 0], [3, 1]), L("line", [0, 1], [1, 0])])).toContain("meet at (3/4, 1/4)");
  });

  it("the lines meet outside a segment", () => {
    const t = text([L("segment", [0, 0], [1, 1]), L("segment", [0, 4], [1, 3])]);
    expect(t).toContain("the lines meet at (2, 2), outside both");
  });

  it("parallel, same line, overlapping segments", () => {
    expect(text([L("line", [0, 0], [1, 1]), L("line", [0, 1], [1, 2])])).toContain("parallel, no intersection");
    expect(text([L("line", [0, 0], [1, 1]), L("ray", [5, 5], [6, 6])])).toContain("same line");
    expect(text([L("segment", [0, 0], [4, 0]), L("segment", [2, 0], [6, 0])])).toContain("overlapping from (2, 0) to (4, 0)");
    expect(text([L("segment", [0, 0], [1, 0]), L("segment", [2, 0], [3, 0])])).toContain("do not meet");
  });

  it("a point and a segment: side, distance, closest point", () => {
    const t = text([P(0, 3), L("segment", [0, 0], [4, 0])]);
    expect(t).toContain("left of the segment");
    expect(t).toContain("distance = 3");
    expect(t).toContain("closest point (0, 0)");
    expect(text([P(2, -3), L("segment", [0, 0], [4, 0])])).toContain("right of");
    expect(text([P(2, 0), L("segment", [0, 0], [4, 0])])).toContain("on the segment");
    expect(text([P(6, 3), L("segment", [0, 0], [4, 0])])).toContain("to the nearest end");
  });

  it("a point and a ray or a line", () => {
    expect(text([P(-1, 0), L("ray", [0, 0], [4, 0])])).toContain("off the ray");
    expect(text([P(-1, 0), L("line", [0, 0], [4, 0])])).toContain("on the line");
  });

  it("a point and a circle: in, on, out", () => {
    expect(text([P(3, 4), C(0, 0, 5)])).toContain("on the circle");
    expect(text([P(1, 1), C(0, 0, 5)])).toContain("in the circle");
    expect(text([P(6, 0), C(0, 0, 5)])).toContain("out the circle");
  });

  it("a point and a polygon", () => {
    const sq = G([0, 0], [4, 0], [4, 4], [0, 4]);
    expect(text([P(2, 1), sq])).toContain("inside the polygon");
    expect(text([P(2, 1), sq])).toContain("distance to the boundary = 1");
    expect(text([P(4, 2), sq])).toContain("on the boundary");
    expect(text([P(9, 9), sq])).toContain("outside");
  });

  it("a line and a circle, two circles", () => {
    expect(text([L("line", [-9, 0], [9, 0]), C(0, 0, 5)])).toContain("2 intersection points");
    expect(text([C(0, 0, 5), L("line", [-9, 5], [9, 5])])).toContain("tangent");
    expect(text([C(0, 0, 5), C(8, 0, 5)])).toContain("cross at two points");
    expect(text([C(0, 0, 1), C(9, 0, 1)])).toContain("apart");
  });

  it("a combination without a rule gives a hint", () => {
    expect(text([P(0, 0), P(1, 1), C(0, 0, 1)])).toContain("pick 1 to 4+ points");
    expect(text([C(0, 0, 1), G([0, 0], [1, 0], [0, 1])])).toContain("pick 1 to 4+ points");
  });

  it("the picks are numbered on the picture", () => {
    const r = inspect([P(0, 0), P(1, 0)])!;
    expect(r.overlay.points.map((p) => p.label).slice(0, 2)).toEqual(["1", "2"]);
  });
});
