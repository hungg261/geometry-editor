import { describe, expect, it } from "vitest";
import { CanvasRenderer, Renderer, SvgRenderer, escapeXml } from "./renderer";
import { renderScene } from "./render";
import { parseInput } from "../input/parseInput";
import { DEFAULT_SETTINGS } from "../state/settings";
import { DEFAULT_VIEWPORT } from "./viewport";
import { emptyOverlay } from "../types";

const P = (x: number, y: number) => ({ x, y });

/* NOTE: a 2D context that records calls, and sets of properties */
function fakeCtx() {
  const calls: { name: string; args: unknown[] }[] = [];
  const props: Record<string, unknown> = {};
  const ctx = new Proxy(
    {},
    {
      get: (_t, name: string) => (...args: unknown[]) => {
        calls.push({ name, args });
      },
      set: (_t, name: string, value) => {
        props[name] = value;
        calls.push({ name: `set:${name}`, args: [value] });
        return true;
      },
    },
  ) as unknown as CanvasRenderingContext2D;
  return { ctx, calls, props };
}

describe("CanvasRenderer", () => {
  it("sets the font and fills the background", () => {
    const { ctx, calls, props } = fakeCtx();
    const r = new CanvasRenderer(ctx, 100, 50, 14);
    r.background("#abc");
    expect(String(props.font)).toContain("14px");
    expect(calls).toContainEqual({ name: "fillRect", args: [0, 0, 100, 50] });
  });

  it("a filled and stroked polygon is closed, filled with its alpha, then stroked", () => {
    const { ctx, calls } = fakeCtx();
    new CanvasRenderer(ctx, 100, 100, 12).polyline([P(0, 0), P(10, 0), P(0, 10)], true, {
      fill: "red",
      fillAlpha: 0.15,
      stroke: "blue",
      width: 3,
    });
    const names = calls.map((c) => c.name);
    expect(names.indexOf("closePath")).toBeLessThan(names.indexOf("fill"));
    expect(names.indexOf("fill")).toBeLessThan(names.indexOf("stroke"));
    // NOTE: the alpha is applied for the fill only and then put back
    expect(calls.filter((c) => c.name === "set:globalAlpha").map((c) => c.args[0])).toEqual([0.15, 1]);
  });

  it("an open path is not closed and a dash pattern is applied", () => {
    const { ctx, calls } = fakeCtx();
    new CanvasRenderer(ctx, 100, 100, 12).polyline([P(0, 0), P(5, 5)], false, {
      stroke: "red",
      dash: [6, 5],
    });
    expect(calls.some((c) => c.name === "closePath")).toBe(false);
    expect(calls).toContainEqual({ name: "setLineDash", args: [[6, 5]] });
  });

  it("without a dash the pattern is cleared, so dashes never leak", () => {
    const { ctx, calls } = fakeCtx();
    new CanvasRenderer(ctx, 100, 100, 12).circle(P(5, 5), 3, { stroke: "red" });
    expect(calls).toContainEqual({ name: "setLineDash", args: [[]] });
  });

  it("lines are one batch: one path, one stroke", () => {
    const { ctx, calls } = fakeCtx();
    new CanvasRenderer(ctx, 100, 100, 12).lines(
      [[P(0, 0), P(0, 9)], [P(1, 0), P(1, 9)], [P(2, 0), P(2, 9)]],
      { stroke: "gray" },
    );
    expect(calls.filter((c) => c.name === "beginPath")).toHaveLength(1);
    expect(calls.filter((c) => c.name === "stroke")).toHaveLength(1);
    expect(calls.filter((c) => c.name === "moveTo")).toHaveLength(3);
  });

  it("draws nothing for empty input", () => {
    const { ctx, calls } = fakeCtx();
    const r = new CanvasRenderer(ctx, 100, 100, 12);
    const before = calls.length;
    r.lines([], { stroke: "red" });
    r.polyline([], false, { stroke: "red" });
    expect(calls.length).toBe(before);
  });

  it("text uses the alignment", () => {
    const { ctx, calls } = fakeCtx();
    const r = new CanvasRenderer(ctx, 100, 100, 12);
    r.text("a", P(1, 2), { fill: "black", align: "center" });
    r.text("b", P(1, 2), { fill: "black" });
    expect(calls.filter((c) => c.name === "set:textAlign").map((c) => c.args[0])).toEqual(["center", "left"]);
    expect(calls).toContainEqual({ name: "fillText", args: ["a", 1, 2] });
  });
});

describe("SvgRenderer", () => {
  const svg = (f: (r: SvgRenderer) => void) => {
    const r = new SvgRenderer(200, 100, 12);
    f(r);
    return r.finish();
  };

  it("wraps everything in an svg element with the size and the font", () => {
    const s = svg(() => undefined);
    expect(s.startsWith('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"')).toBe(true);
    expect(s).toContain('viewBox="0 0 200 100"');
    expect(s).toContain('font-size="12"');
    expect(s.endsWith("</svg>")).toBe(true);
  });

  it("two points make a <line>, more make a <polyline>, closed makes a <polygon>", () => {
    const s = svg((r) => {
      r.polyline([P(0, 0), P(1, 1)], false, { stroke: "red" });
      r.polyline([P(0, 0), P(1, 1), P(2, 0)], false, { stroke: "red" });
      r.polyline([P(0, 0), P(1, 1), P(2, 0)], true, { stroke: "red" });
    });
    expect(s.match(/<line /g)).toHaveLength(1);
    expect(s.match(/<polyline /g)).toHaveLength(1);
    expect(s.match(/<polygon /g)).toHaveLength(1);
  });

  it("writes fill, stroke, width, dash and fill opacity", () => {
    const s = svg((r) =>
      r.circle(P(5, 5), 2, { fill: "red", fillAlpha: 0.5, stroke: "blue", width: 3, dash: [6, 5] }),
    );
    expect(s).toContain('fill="red"');
    expect(s).toContain('fill-opacity="0.5"');
    expect(s).toContain('stroke="blue"');
    expect(s).toContain('stroke-width="3"');
    expect(s).toContain('stroke-dasharray="6 5"');
  });

  it("an unfilled shape says fill none and a solid line has no dash attribute", () => {
    const s = svg((r) => r.circle(P(5, 5), 2, { stroke: "blue" }));
    expect(s).toContain('fill="none"');
    expect(s).not.toContain("stroke-dasharray");
    expect(s).not.toContain("fill-opacity");
  });

  it("lines are one <path>", () => {
    const s = svg((r) => r.lines([[P(0, 0), P(0, 9)], [P(1, 0), P(1, 9)]], { stroke: "gray" }));
    expect(s.match(/<path /g)).toHaveLength(1);
    expect(s).toContain('d="M0 0L0 9M1 0L1 9"');
  });

  it("rounds numbers to two decimals", () => {
    const s = svg((r) => r.circle(P(1.23456, 2.98765), 0.0049, { fill: "red" }));
    expect(s).toContain('cx="1.23" cy="2.99" r="0"');
  });

  it("text is real text, escaped, with the right anchor", () => {
    const s = svg((r) => {
      r.text('a<b & "c"', P(1, 2), { fill: "black" });
      r.text("mid", P(3, 4), { fill: "black", align: "center" });
    });
    expect(s).toContain("a&lt;b &amp; &quot;c&quot;");
    expect(s).toContain('text-anchor="start"');
    expect(s).toContain('text-anchor="middle"');
  });

  it("nothing is written for an empty path", () => {
    const s = svg((r) => {
      r.polyline([], false, { stroke: "red" });
      r.lines([], { stroke: "red" });
    });
    expect(s).not.toContain("<polyline");
    expect(s).not.toContain("<path");
  });

  it("escapeXml handles all four characters", () => {
    expect(escapeXml('&<>"')).toBe("&amp;&lt;&gt;&quot;");
  });
});

describe("renderScene through a recording Renderer", () => {
  function recording() {
    const ops: string[] = [];
    const r: Renderer = {
      background: () => ops.push("bg"),
      lines: (s) => ops.push(`lines:${s.length}`),
      polyline: (p, closed) => ops.push(`poly:${p.length}${closed ? "c" : ""}`),
      circle: (_c, _r, st) => ops.push(`circle:${st.fill ? "f" : ""}${st.stroke ? "s" : ""}`),
      text: (s) => ops.push(`text:${s}`),
    };
    return { r, ops };
  }
  const quiet = { ...DEFAULT_SETTINGS, showGrid: false, showAxes: false };

  it("paints in this order: background, shapes and labels, overlay, vertex dots", () => {
    const { r, ops } = recording();
    const o = emptyOverlay();
    o.polygons.push({ pts: [P(0, 0), P(1, 0), P(0, 1)], color: "accent" });
    o.circles.push({ c: P(0, 0), r: 1, color: "good" });
    o.segments.push({ a: P(0, 0), b: P(1, 1), color: "bad" });
    o.points.push({ p: P(1, 1), color: "bad", label: "ov" });
    renderScene(r, 800, 600, DEFAULT_VIEWPORT, parseInput("S 0 0 1 1 seg\nP 2 2 pt"), {
      settings: quiet,
      overlay: o,
    });
    const at = (s: string) => ops.indexOf(s);
    expect(ops[0]).toBe("bg");
    expect(at("text:seg")).toBeLessThan(at("poly:3c")); // labels come with their shape
    expect(at("poly:3c")).toBeLessThan(at("circle:s")); // overlay polygons, then circles
    expect(at("text:ov")).toBeGreaterThan(at("circle:s"));
    // the vertex dots (filled circles) are last
    const firstDot = ops.indexOf("circle:f");
    expect(firstDot).toBeGreaterThan(at("text:ov"));
    expect(ops.slice(firstDot).every((s) => s === "circle:f")).toBe(true);
    expect(ops.filter((s) => s === "circle:f")).toHaveLength(3); // 2 segment ends + 1 point
  });

  it("overlay circles are stroked, not filled", () => {
    const { r, ops } = recording();
    const o = emptyOverlay();
    o.circles.push({ c: P(0, 0), r: 2, color: "good", dashed: true });
    renderScene(r, 800, 600, DEFAULT_VIEWPORT, parseInput(""), { settings: quiet, overlay: o });
    expect(ops).toContain("circle:s");
    expect(ops).not.toContain("circle:f");
  });

  it("grid first, then the numbers, then the axes", () => {
    const { r, ops } = recording();
    renderScene(r, 800, 600, DEFAULT_VIEWPORT, parseInput(""), { settings: DEFAULT_SETTINGS });
    const grid = ops.findIndex((s) => s.startsWith("lines:"));
    const firstNumber = ops.findIndex((s) => s.startsWith("text:"));
    const axes = ops.lastIndexOf("lines:2");
    expect(grid).toBe(1);
    expect(firstNumber).toBeGreaterThan(grid);
    expect(axes).toBeGreaterThan(firstNumber);
  });

  it("a transparent picture has no background", () => {
    const { r, ops } = recording();
    renderScene(r, 800, 600, DEFAULT_VIEWPORT, parseInput(""), { settings: quiet, transparent: true });
    expect(ops).not.toContain("bg");
  });

  it("a hover ring is stroked and followed by its coordinates", () => {
    const { r, ops } = recording();
    renderScene(r, 800, 600, DEFAULT_VIEWPORT, parseInput("3 4"), {
      settings: quiet,
      hover: { shape: 0, vertex: 0 },
    });
    expect(ops.slice(-2)).toEqual(["circle:s", "text:(3, 4)"]);
  });

  it("the canvas and the SVG get the same drawing", () => {
    const scene = parseInput("1 1\nS 0 0 2 2 a\nC 0 0 2\nG 0 0 4 0 4 3\nL 0 0 1 1\nR 0 0 1 0");
    const { ctx, calls } = fakeCtx();
    renderScene(new CanvasRenderer(ctx, 800, 600, 12), 800, 600, DEFAULT_VIEWPORT, scene, {
      settings: DEFAULT_SETTINGS,
    });
    const svg = new SvgRenderer(800, 600, 12);
    renderScene(svg, 800, 600, DEFAULT_VIEWPORT, scene, { settings: DEFAULT_SETTINGS });
    const s = svg.finish();
    expect(s.match(/<circle /g)?.length).toBe(calls.filter((c) => c.name === "arc").length);
    expect(s.match(/<text /g)?.length).toBe(calls.filter((c) => c.name === "fillText").length);
    expect(s.match(/<rect /g)?.length).toBe(calls.filter((c) => c.name === "fillRect").length);
  });
});
