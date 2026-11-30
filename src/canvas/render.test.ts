import { describe, expect, it } from "vitest";
import { PALETTES, blend, drawScene, renderScene } from "./render";
import { colorHex } from "../state/colors";
import { SvgRenderer } from "./renderer";
import { parseInput } from "../input/parseInput";
import { DEFAULT_SETTINGS } from "../state/settings";
import { DEFAULT_VIEWPORT } from "./viewport";
import { emptyOverlay } from "../types";

/* NOTE: a canvas context that records every call, so drawing can be checked
 * without a browser */
function recorder() {
  const calls: { name: string; args: unknown[] }[] = [];
  const ctx = new Proxy(
    {},
    {
      get: (_t, name: string) => (...args: unknown[]) => {
        calls.push({ name, args });
      },
      set: () => true,
    },
  ) as unknown as CanvasRenderingContext2D;
  return { ctx, calls, count: (n: string) => calls.filter((c) => c.name === n).length };
}

const PALETTES_SHAPE = PALETTES.light.shape;

const draw = (text: string, overlay = undefined as ReturnType<typeof emptyOverlay> | undefined) => {
  const r = recorder();
  drawScene(r.ctx, 800, 600, DEFAULT_VIEWPORT, parseInput(text), {
    settings: DEFAULT_SETTINGS,
    overlay,
  });
  return r;
};

describe("drawScene", () => {
  it("does not throw on an empty scene and still paints the background", () => {
    const r = draw("");
    expect(r.calls[0].name).toBe("save");
    expect(r.count("fillRect")).toBe(1);
  });

  it("draws every kind of shape", () => {
    const r = draw(
      "1 1\nS 0 0 1 1\nL 0 0 1 0\nR 0 0 0 1\nC 0 0 2\nG 0 0 4 0 4 3",
    );
    expect(r.count("stroke")).toBeGreaterThan(5);
    expect(r.count("arc")).toBeGreaterThan(0);
  });

  it("draws one dot per vertex", () => {
    const withShapes = draw("S 0 0 1 1").count("arc");
    const none = draw("").count("arc");
    expect(withShapes - none).toBe(2);
  });

  it("draws overlay points, segments and polygons", () => {
    const o = emptyOverlay();
    o.points.push({ p: { x: 1, y: 1 }, color: "good", label: "x" });
    o.segments.push({ a: { x: 0, y: 0 }, b: { x: 1, y: 1 }, color: "bad", dashed: true });
    o.polygons.push({ pts: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }], color: "accent", fill: true });
    const base = draw("");
    const withOverlay = draw("", o);
    expect(withOverlay.count("stroke")).toBeGreaterThan(base.count("stroke"));
    expect(withOverlay.calls.some((c) => c.name === "setLineDash" && Array.isArray(c.args[0]) && (c.args[0] as number[]).length > 0)).toBe(true);
  });

  it("a hovered vertex gets a ring and a coordinate tag", () => {
    const r = recorder();
    drawScene(r.ctx, 800, 600, DEFAULT_VIEWPORT, parseInput("3 4"), {
      settings: DEFAULT_SETTINGS,
      hover: { shape: 0, vertex: 0 },
    });
    expect(
      r.calls.some((c) => c.name === "fillText" && c.args[0] === "(3, 4)"),
    ).toBe(true);
  });

  it("ignores a stale hover index", () => {
    const r = recorder();
    expect(() =>
      drawScene(r.ctx, 800, 600, DEFAULT_VIEWPORT, parseInput("3 4"), {
        settings: DEFAULT_SETTINGS,
        hover: { shape: 9, vertex: 9 },
      }),
    ).not.toThrow();
  });

  it("skips the grid when it is off", () => {
    const r = recorder();
    drawScene(r.ctx, 800, 600, DEFAULT_VIEWPORT, parseInput(""), {
      settings: { ...DEFAULT_SETTINGS, showGrid: false, showAxes: false },
    });
    expect(r.count("stroke")).toBe(0);
  });

  it("copes with extreme zoom", () => {
    const r = recorder();
    for (const scale of [1e-4, 1e6]) {
      expect(() =>
        drawScene(r.ctx, 800, 600, { cx: 1e5, cy: -1e5, scale }, parseInput("1 1\nC 0 0 5"), {
          settings: DEFAULT_SETTINGS,
        }),
      ).not.toThrow();
    }
  });
});

describe("blend", () => {
  it("t = 0 gives the background, t = 1 the colour, half is between", () => {
    expect(blend("#ff0000", "#000000", 0)).toBe("#000000");
    expect(blend("#ff0000", "#000000", 1)).toBe("#ff0000");
    expect(blend("#ff0000", "#000000", 0.5)).toBe("#800000");
  });
});

describe("faded tabs (ghosts)", () => {
  const svg = (ghosts: { scene: ReturnType<typeof parseInput>; color: string }[], text = "") => {
    const r = new SvgRenderer(400, 300, 12);
    renderScene(r, 400, 300, DEFAULT_VIEWPORT, parseInput(text), {
      settings: { ...DEFAULT_SETTINGS, showGrid: false, showAxes: false },
      ghosts,
    });
    return r.finish();
  };

  it("are drawn in their own colour, blended into the background", () => {
    const out = svg([{ scene: parseInput("S 0 0 2 2"), color: "#e5484d" }]);
    expect(out).toContain(blend("#e5484d", "#f5f5f5", 0.45));
  });

  it("have no labels or coordinates, however the settings are", () => {
    const out = svg([{ scene: parseInput("P 1 1 secret"), color: "#0090ff" }]);
    expect(out).not.toContain("secret");
  });

  it("draw nothing extra for an empty tab", () => {
    expect(svg([{ scene: parseInput(""), color: "#0090ff" }])).toBe(svg([]));
  });

  it("are painted before the active tab, so the active one is on top", () => {
    const out = svg([{ scene: parseInput("S 0 0 2 2"), color: "#e5484d" }], "S 0 0 1 1");
    expect(out.indexOf(blend("#e5484d", "#f5f5f5", 0.45))).toBeLessThan(
      out.indexOf(PALETTES_SHAPE),
    );
  });
});

describe("shape colours", () => {
  const svg = (text: string, theme: "light" | "dark" = "light", ghosts: { scene: ReturnType<typeof parseInput>; color: string }[] = []) => {
    const r = new SvgRenderer(400, 300, 12);
    renderScene(r, 400, 300, DEFAULT_VIEWPORT, parseInput(text), {
      settings: { ...DEFAULT_SETTINGS, theme, showGrid: false, showAxes: false },
      ghosts,
    });
    return r.finish();
  };
  it("a coloured shape and its vertices use the colour, a plain one the default", () => {
    const out = svg("S 0 0 4 4 @red");
    expect(out).toContain(colorHex("red", "light"));
    expect(out).not.toContain(PALETTES.light.shape);
    expect(svg("S 0 0 4 4")).toContain(PALETTES.light.shape);
  });
  it("a coloured point has a coloured dot", () => {
    const out = svg("1 1 @green");
    expect(out).toContain(colorHex("green", "light"));
    expect(out).not.toContain(PALETTES.light.point);
  });
  it("the shade follows the theme", () => {
    expect(svg("1 1 @green", "dark")).toContain(colorHex("green", "dark"));
    expect(svg("1 1 @green", "dark")).not.toContain(colorHex("green", "light"));
  });
  it("a polygon is filled with a faint version of its colour", () => {
    expect(svg("G 0 0 4 0 0 4 @blue")).toContain("rgba(5,80,174,0.22)");
  });
  it("a faded tab ignores its own colours", () => {
    const out = svg("", "light", [{ scene: parseInput("S 0 0 4 4 @red"), color: "#0090ff" }]);
    expect(out).not.toContain(colorHex("red", "light"));
  });
});
