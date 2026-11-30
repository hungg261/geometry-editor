import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  DEFAULT_VIEWPORT,
  MAX_SCALE,
  MIN_SCALE,
  Viewport,
  fitBBox,
  niceStep,
  panBy,
  shouldAutoFit,
  snapPoint,
  toScreen,
  toWorld,
  zoomAt,
} from "./viewport";

const W = 800;
const H = 600;
const vpArb = fc.record({
  cx: fc.double({ min: -1e4, max: 1e4, noNaN: true }),
  cy: fc.double({ min: -1e4, max: 1e4, noNaN: true }),
  scale: fc.double({ min: 0.01, max: 1e4, noNaN: true }),
});

describe("toScreen / toWorld", () => {
  it("the viewport centre is the middle of the canvas", () => {
    const vp: Viewport = { cx: 3, cy: -2, scale: 10 };
    expect(toScreen(vp, W, H, { x: 3, y: -2 })).toEqual({ x: 400, y: 300 });
  });

  it("y points up in the world and down on screen", () => {
    const vp = DEFAULT_VIEWPORT;
    const up = toScreen(vp, W, H, { x: 0, y: 1 });
    const origin = toScreen(vp, W, H, { x: 0, y: 0 });
    expect(up.y).toBeLessThan(origin.y);
    const right = toScreen(vp, W, H, { x: 1, y: 0 });
    expect(right.x).toBeGreaterThan(origin.x);
  });

  it("are inverses of each other", () => {
    const pt = fc.record({
      x: fc.double({ min: -1e3, max: 1e3, noNaN: true }),
      y: fc.double({ min: -1e3, max: 1e3, noNaN: true }),
    });
    fc.assert(
      fc.property(vpArb, pt, (vp, p) => {
        const back = toWorld(vp, W, H, toScreen(vp, W, H, p));
        expect(back.x).toBeCloseTo(p.x, 6);
        expect(back.y).toBeCloseTo(p.y, 6);
      }),
    );
  });
});

describe("zoomAt", () => {
  it("keeps the world point under the cursor fixed", () => {
    const cursor = { x: 123, y: 456 };
    fc.assert(
      fc.property(
        vpArb,
        fc.double({ min: 0.5, max: 2, noNaN: true }),
        (vp, f) => {
          const before = toWorld(vp, W, H, cursor);
          const next = zoomAt(vp, W, H, cursor, f);
          const after = toWorld(next, W, H, cursor);
          expect(after.x).toBeCloseTo(before.x, 6);
          expect(after.y).toBeCloseTo(before.y, 6);
        },
      ),
    );
  });

  it("clamps the scale", () => {
    expect(zoomAt(DEFAULT_VIEWPORT, W, H, { x: 0, y: 0 }, 1e12).scale).toBe(
      MAX_SCALE,
    );
    expect(zoomAt(DEFAULT_VIEWPORT, W, H, { x: 0, y: 0 }, 1e-12).scale).toBe(
      MIN_SCALE,
    );
  });
});

describe("panBy", () => {
  it("dragging right moves the picture right (the centre moves left)", () => {
    const vp = panBy({ cx: 0, cy: 0, scale: 10 }, 20, 0);
    expect(vp.cx).toBe(-2);
  });

  it("dragging down moves the picture down (the centre moves up)", () => {
    const vp = panBy({ cx: 0, cy: 0, scale: 10 }, 0, 20);
    expect(vp.cy).toBe(2);
  });

  it("a point follows the cursor", () => {
    const vp: Viewport = { cx: 5, cy: 5, scale: 7 };
    const p = { x: 1, y: 2 };
    const s0 = toScreen(vp, W, H, p);
    const s1 = toScreen(panBy(vp, 13, -9), W, H, p);
    expect(s1.x - s0.x).toBeCloseTo(13);
    expect(s1.y - s0.y).toBeCloseTo(-9);
  });
});

describe("fitBBox", () => {
  it("returns the default view for nothing", () => {
    expect(fitBBox(null, W, H)).toEqual(DEFAULT_VIEWPORT);
  });

  it("centres a single point at a sane scale", () => {
    const vp = fitBBox({ minX: 5, minY: 7, maxX: 5, maxY: 7 }, W, H);
    expect(vp).toEqual({ cx: 5, cy: 7, scale: 40 });
  });

  it("puts every corner inside the canvas", () => {
    const box = { minX: -10, minY: -3, maxX: 50, maxY: 20 };
    const vp = fitBBox(box, W, H, 48);
    for (const p of [
      { x: box.minX, y: box.minY },
      { x: box.maxX, y: box.maxY },
      { x: box.minX, y: box.maxY },
      { x: box.maxX, y: box.minY },
    ]) {
      const s = toScreen(vp, W, H, p);
      expect(s.x).toBeGreaterThanOrEqual(47.9);
      expect(s.x).toBeLessThanOrEqual(W - 47.9);
      expect(s.y).toBeGreaterThanOrEqual(47.9);
      expect(s.y).toBeLessThanOrEqual(H - 47.9);
    }
  });

  it("a flat box (all points on a line) still fits", () => {
    const vp = fitBBox({ minX: 0, minY: 0, maxX: 10, maxY: 0 }, W, H);
    expect(vp.scale).toBeCloseTo((W - 96) / 10);
    expect(vp.cy).toBe(0);
  });
});

describe("niceStep", () => {
  it("is 1, 2 or 5 times a power of ten", () => {
    fc.assert(
      fc.property(fc.double({ min: 1e-3, max: 1e5, noNaN: true }), (scale) => {
        const step = niceStep(scale);
        const mantissa = step / Math.pow(10, Math.floor(Math.log10(step)));
        expect([1, 2, 5]).toContain(Math.round(mantissa));
      }),
    );
  });

  it("is at least minPx wide on screen, but not more than ~2.5x", () => {
    fc.assert(
      fc.property(fc.double({ min: 1e-3, max: 1e5, noNaN: true }), (scale) => {
        const px = niceStep(scale, 64) * scale;
        expect(px).toBeGreaterThanOrEqual(64 - 1e-6);
        expect(px).toBeLessThanOrEqual(64 * 2.5 + 1e-6);
      }),
    );
  });

  it("gives round numbers at the default zoom", () => {
    expect(niceStep(40)).toBe(2);
  });
});

describe("snapPoint", () => {
  it("rounds to integers by default", () => {
    expect(snapPoint({ x: 1.4, y: -2.6 })).toEqual({ x: 1, y: -3 });
  });

  it("rounds to a step", () => {
    expect(snapPoint({ x: 7.2, y: 12.6 }, 5)).toEqual({ x: 5, y: 15 });
  });
});

describe("shouldAutoFit", () => {
  const base = { fitted: true, had: false, has: true, tabChanged: false };
  it("fits when the size is first known", () => {
    expect(shouldAutoFit({ ...base, fitted: false })).toBe(true);
  });
  it("fits when the first shape appears", () => {
    expect(shouldAutoFit(base)).toBe(true);
  });
  it("keeps the view when another tab is opened", () => {
    expect(shouldAutoFit({ ...base, tabChanged: true })).toBe(false);
  });
  it("does nothing otherwise", () => {
    expect(shouldAutoFit({ ...base, had: true })).toBe(false);
    expect(shouldAutoFit({ ...base, has: false })).toBe(false);
  });
});
