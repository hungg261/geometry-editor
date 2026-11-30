import { describe, expect, it } from "vitest";
import { formLines, generalFormText, interpolate, lineForms } from "./curve";

const P = (x: number, y: number) => ({ x, y });

describe("lineForms", () => {
  it("slope form and reduced general form", () => {
    expect(lineForms(P(0, 0), P(2, 4))).toEqual({ slope: "y = 2x", general: "2x − y = 0" });
    expect(lineForms(P(0, 1), P(2, 2))).toEqual({ slope: "y = 1/2x + 1", general: "x − 2y = −2" });
  });
  it("a vertical and a horizontal line", () => {
    expect(lineForms(P(3, 0), P(3, 5))).toEqual({ slope: "x = 3", general: "x = 3" });
    expect(lineForms(P(0, 2), P(5, 2))).toEqual({ slope: "y = 2", general: "y = 2" });
  });
  it("the sign of a is positive whichever way it is given", () => {
    expect(lineForms(P(2, 4), P(0, 0)).general).toBe("2x − y = 0");
  });
  it("decimals", () => {
    expect(lineForms(P(0, 0), P(0.5, 1)).slope).toBe("y = 2x");
  });
});

describe("generalFormText", () => {
  it("divides by the gcd", () => {
    expect(generalFormText(4, -6, 8)).toBe("2x − 3y = 4");
  });
});

describe("interpolate", () => {
  it("a parabola through three whole points is exact", () => {
    const p = interpolate([P(0, 0), P(2, 4), P(4, 0)])!;
    expect(p.text).toBe("y = −x² + 4x");
    expect(p.degree).toBe(2);
    expect(p.coeffs).toEqual([0, 4, -1]);
  });
  it("fractions stay exact", () => {
    expect(interpolate([P(0, 4), P(2, 0), P(4, 6)])!.text).toBe("y = 5/4x² − 9/2x + 4");
  });
  it("a cubic through four points", () => {
    const p = interpolate([P(0, 0), P(1, 1), P(2, 8), P(3, 27)])!;
    expect(p.text).toBe("y = x³");
    expect(p.degree).toBe(3);
  });
  it("collinear points drop to degree 1", () => {
    const p = interpolate([P(0, 1), P(1, 3), P(2, 5)])!;
    expect(p.degree).toBe(1);
    expect(p.text).toBe("y = 2x + 1");
  });
  it("refuses two points with the same x", () => {
    expect(interpolate([P(1, 0), P(1, 5), P(2, 1)])).toBeNull();
  });
  it("decimals use floats", () => {
    const p = interpolate([P(0, 0), P(0.5, 0.25), P(1, 1)])!;
    expect(p.degree).toBe(2);
    expect(p.coeffs[2]).toBeCloseTo(1);
  });
});

describe("formLines", () => {
  it("one line when both forms read the same, else both", () => {
    expect(formLines(lineForms(P(0, 0), P(4, 0)))).toEqual(["y = 0"]);
    expect(formLines(lineForms(P(3, -3), P(3, 3)))).toEqual(["x = 3"]);
    expect(formLines(lineForms(P(0, 0), P(2, 4)))).toEqual(["y = 2x", "2x − y = 0"]);
  });
});
