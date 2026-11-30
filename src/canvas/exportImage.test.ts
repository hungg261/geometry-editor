// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  DEFAULT_IMAGE_OPTIONS,
  imageViewport,
  toSvg,
} from "./exportImage";
import { parseInput } from "../input/parseInput";
import { DEFAULT_SETTINGS } from "../state/settings";
import { DEFAULT_VIEWPORT, toScreen } from "./viewport";
import { emptyOverlay } from "../types";

const W = 800;
const H = 600;

const svg = (text: string, overlay = undefined as ReturnType<typeof emptyOverlay> | undefined, opts = DEFAULT_IMAGE_OPTIONS, settings = DEFAULT_SETTINGS) =>
  toSvg(parseInput(text), DEFAULT_VIEWPORT, W, H, settings, overlay, opts);

const parse = (s: string) => new DOMParser().parseFromString(s, "image/svg+xml");

describe("toSvg", () => {
  it("is well-formed XML with the right size", () => {
    const doc = parse(svg("1 1\nS 0 0 2 2\nC 0 0 2\nG 0 0 4 0 4 3\nL 0 0 1 1\nR 0 0 1 0"));
    expect(doc.querySelector("parsererror")).toBeNull();
    const root = doc.documentElement;
    expect(root.getAttribute("width")).toBe("800");
    expect(root.getAttribute("viewBox")).toBe("0 0 800 600");
  });

  it("draws one element per shape kind", () => {
    const doc = parse(svg("S 0 0 2 2\nC 0 0 2\nG 0 0 4 0 4 3"));
    expect(doc.querySelectorAll("polygon")).toHaveLength(1);
    expect(doc.querySelectorAll("line").length).toBeGreaterThanOrEqual(1);
    // NOTE: circle shape + a dot for each of 2 + 1 + 3 vertices
    expect(doc.querySelectorAll("circle")).toHaveLength(1 + 2 + 1 + 3);
  });

  it("the circle has the right radius in pixels", () => {
    const doc = parse(svg("C 0 0 2"));
    const big = [...doc.querySelectorAll("circle")].find((c) => c.getAttribute("r") === "80");
    expect(big).toBeDefined();
  });

  it("uses y up: a higher point has a smaller y", () => {
    const doc = parse(svg("0 0\n0 3"));
    const ys = [...doc.querySelectorAll("circle")].map((c) => Number(c.getAttribute("cy")));
    expect(ys[1]).toBeLessThan(ys[0]);
    expect(ys[0]).toBe(toScreen(DEFAULT_VIEWPORT, W, H, { x: 0, y: 0 }).y);
  });

  it("keeps text as real <text> and escapes it", () => {
    const doc = parse(svg('P 1 1 a<b & "c"'));
    expect(doc.querySelector("parsererror")).toBeNull();
    const labels = [...doc.querySelectorAll("text")].map((t) => t.textContent);
    expect(labels).toContain('a<b & "c"');
  });

  it("transparent leaves the background rect out", () => {
    expect(parse(svg("1 1")).querySelector("rect")).not.toBeNull();
    const t = parse(svg("1 1", undefined, { drawings: true, transparent: true, fit: false }));
    expect(t.querySelector("rect")).toBeNull();
  });

  it("follows the theme", () => {
    const dark = svg("1 1", undefined, DEFAULT_IMAGE_OPTIONS, { ...DEFAULT_SETTINGS, theme: "dark" });
    expect(dark).toContain("#292929");
    expect(svg("1 1")).toContain("#f5f5f5");
  });

  it("draws overlays, dashed segments and labels", () => {
    const o = emptyOverlay();
    o.points.push({ p: { x: 1, y: 1 }, color: "good", label: "in" });
    o.segments.push({ a: { x: 0, y: 0 }, b: { x: 1, y: 1 }, color: "bad", dashed: true });
    o.polygons.push({ pts: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }], color: "accent", fill: true });
    const doc = parse(svg("", o));
    expect(doc.querySelector("parsererror")).toBeNull();
    expect(doc.querySelector("[stroke-dasharray]")).not.toBeNull();
    expect([...doc.querySelectorAll("text")].map((t) => t.textContent)).toContain("in");
    expect(doc.querySelectorAll("polygon")).toHaveLength(1);
  });

  it("an empty scene still gives a valid picture", () => {
    expect(parse(svg("")).querySelector("parsererror")).toBeNull();
  });

  it("the grid can be switched off", () => {
    const off = svg("", undefined, DEFAULT_IMAGE_OPTIONS, { ...DEFAULT_SETTINGS, showGrid: false, showAxes: false });
    expect(parse(off).querySelectorAll("path")).toHaveLength(0);
  });
});

describe("toSvg snapshot", () => {
  // NOTE: locks the exact SVG of a small picture, so an accidental change of
  // colours, order or numbers shows up as a diff to review
  it("a segment, a labelled point, a circle and an overlay", () => {
    const o = emptyOverlay();
    o.polygons.push({ pts: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }], color: "accent", fill: true });
    o.circles.push({ c: { x: 0, y: 0 }, r: 2, color: "good", dashed: true });
    o.points.push({ p: { x: 1, y: 1 }, color: "bad", label: "k=1" });
    const quiet = { ...DEFAULT_SETTINGS, showGrid: false, showAxes: false };
    expect(
      toSvg(parseInput("S 0 0 2 2 a\nP 1 1 pt\nC 0 0 1"), DEFAULT_VIEWPORT, 400, 300, quiet, o, DEFAULT_IMAGE_OPTIONS),
    ).toMatchSnapshot();
  });

  it("with grid and axes in the dark theme", () => {
    const dark = { ...DEFAULT_SETTINGS, theme: "dark" as const };
    expect(
      toSvg(parseInput("1 1"), { cx: 0, cy: 0, scale: 40 }, 200, 120, dark, undefined, DEFAULT_IMAGE_OPTIONS),
    ).toMatchSnapshot();
  });
});

describe("imageViewport", () => {
  it("uses the current view unless fit is chosen", () => {
    const scene = parseInput("100 100\n110 110");
    expect(imageViewport(scene, DEFAULT_VIEWPORT, W, H, DEFAULT_IMAGE_OPTIONS)).toBe(DEFAULT_VIEWPORT);
    const fit = imageViewport(scene, DEFAULT_VIEWPORT, W, H, { drawings: true, transparent: false, fit: true });
    expect(fit.cx).toBe(105);
    expect(fit.cy).toBe(105);
  });
});
