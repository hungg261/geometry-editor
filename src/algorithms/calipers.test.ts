import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { Point } from "../types";
import { diameter, minAreaRectangle, width } from "./calipers";
import { convexHull } from "./convexHull";
import { dist2 } from "../geometry/vec";
import { ALGOS, ALL_OFF, DEFAULT_ALGO_OPTIONS, runAlgos } from "./algoRegistry";
import { parseInput } from "../input/parseInput";

const P = (...xs: number[]): Point[] => {
  const out: Point[] = [];
  for (let i = 0; i < xs.length; i += 2) out.push({ x: xs[i], y: xs[i + 1] });
  return out;
};
const pts = fc.array(
  fc.record({ x: fc.integer({ min: -12, max: 12 }), y: fc.integer({ min: -12, max: 12 }) }),
  { minLength: 1, maxLength: 14 },
);

/* NOTE: oracles that look at everything */
const bruteDiameter = (a: Point[]) => {
  let best = 0;
  for (const p of a) for (const q of a) best = Math.max(best, dist2(p, q));
  return best;
};
// width: for each direction defined by a pair of points, the extent across it
const bruteWidth2 = (a: Point[]) => {
  let best = Infinity;
  for (const p of a) {
    for (const q of a) {
      const ex = q.x - p.x;
      const ey = q.y - p.y;
      if (ex === 0 && ey === 0) continue;
      let lo = Infinity;
      let hi = -Infinity;
      for (const r of a) {
        const c = ex * (r.y - p.y) - ey * (r.x - p.x);
        lo = Math.min(lo, c);
        hi = Math.max(hi, c);
      }
      best = Math.min(best, ((hi - lo) * (hi - lo)) / (ex * ex + ey * ey));
    }
  }
  return best === Infinity ? 0 : best;
};
const bruteRect = (a: Point[]) => {
  let best = Infinity;
  for (const p of a) {
    for (const q of a) {
      const ex = q.x - p.x;
      const ey = q.y - p.y;
      if (ex === 0 && ey === 0) continue;
      let lo = Infinity;
      let hi = -Infinity;
      let clo = Infinity;
      let chi = -Infinity;
      for (const r of a) {
        const d = ex * (r.x - p.x) + ey * (r.y - p.y);
        const c = ex * (r.y - p.y) - ey * (r.x - p.x);
        lo = Math.min(lo, d);
        hi = Math.max(hi, d);
        clo = Math.min(clo, c);
        chi = Math.max(chi, c);
      }
      best = Math.min(best, ((hi - lo) * (chi - clo)) / (ex * ex + ey * ey));
    }
  }
  return best === Infinity ? 0 : best;
};

describe("diameter", () => {
  it("a square's diameter is its diagonal", () => {
    expect(diameter(P(0, 0, 4, 0, 4, 4, 0, 4, 2, 2))!.d2).toBe(32);
  });
  it("one point, two points, and points on a line", () => {
    expect(diameter(P(3, 3))!.d2).toBe(0);
    expect(diameter(P(0, 0, 3, 4))!.d2).toBe(25);
    expect(diameter(P(0, 0, 1, 1, 5, 5, 2, 2))!.d2).toBe(50);
  });
  it("nothing gives null", () => {
    expect(diameter([])).toBeNull();
  });
  it("matches the all-pairs maximum (property)", () => {
    fc.assert(
      fc.property(pts, (a) => {
        expect(diameter(a)!.d2).toBe(bruteDiameter(a));
      }),
    );
  });
});

describe("width", () => {
  it("a 4 x 2 rectangle has width 2", () => {
    const w = width(P(0, 0, 4, 0, 4, 2, 0, 2))!;
    expect(w.width).toBeCloseTo(2);
    expect(w.w2num / w.w2den).toBeCloseTo(4);
  });
  it("collinear points have width 0", () => {
    expect(width(P(0, 0, 1, 1, 2, 2))!.width).toBe(0);
    expect(width(P(5, 5))!.width).toBe(0);
  });
  it("matches the all-directions minimum (property)", () => {
    fc.assert(
      fc.property(pts, (a) => {
        const w = width(a)!;
        expect(w.width * w.width).toBeCloseTo(bruteWidth2(a), 6);
      }),
    );
  });
});

describe("minAreaRectangle", () => {
  it("an axis-aligned box is its own rectangle", () => {
    expect(minAreaRectangle(P(0, 0, 4, 0, 4, 2, 0, 2, 1, 1))!.area).toBeCloseTo(8);
  });
  it("a tilted square is found, not its bigger bounding box", () => {
    const r = minAreaRectangle(P(2, 0, 4, 2, 2, 4, 0, 2))!;
    expect(r.area).toBeCloseTo(8);
  });
  it("collinear points give area 0", () => {
    expect(minAreaRectangle(P(0, 0, 1, 1, 3, 3))!.area).toBe(0);
  });
  it("encloses every point (property)", () => {
    fc.assert(
      fc.property(pts, (a) => {
        const r = minAreaRectangle(a)!;
        if (r.corners.length < 4) return;
        const [c0, c1, , c3] = r.corners;
        const u = { x: c1.x - c0.x, y: c1.y - c0.y };
        const v = { x: c3.x - c0.x, y: c3.y - c0.y };
        for (const p of a) {
          const dx = p.x - c0.x;
          const dy = p.y - c0.y;
          const s = (dx * u.x + dy * u.y) / (u.x * u.x + u.y * u.y);
          const t = (dx * v.x + dy * v.y) / (v.x * v.x + v.y * v.y);
          expect(s).toBeGreaterThan(-1e-9);
          expect(s).toBeLessThan(1 + 1e-9);
          expect(t).toBeGreaterThan(-1e-9);
          expect(t).toBeLessThan(1 + 1e-9);
        }
      }),
    );
  });
  it("matches the every-direction minimum (property)", () => {
    fc.assert(
      fc.property(pts, (a) => {
        if (convexHull(a).length < 3) return;
        expect(minAreaRectangle(a)!.area).toBeCloseTo(bruteRect(a), 6);
      }),
    );
  });
});

describe("registry entries", () => {
  const run = (text: string, id: keyof typeof ALL_OFF) =>
    runAlgos(parseInput(text), { ...ALL_OFF, [id]: true }, DEFAULT_ALGO_OPTIONS).results[id]!;
  const ring = [0, 0, 4, 0, 4, 2, 0, 2].reduce<string[]>(
    (o, v, i) => (i % 2 ? ((o[o.length - 1] += " " + v), o) : [...o, String(v)]),
    [],
  );
  const text = ring.join(String.fromCharCode(10));

  it("titles", () => {
    expect(run(text, "diameter").title).toBe("d=4.472136");
    expect(run(text, "width").title).toBe("w=2");
    expect(run(text, "minrect").title).toBe("S=8");
  });
  it("are struck through with fewer than 2 points", () => {
    for (const id of ["diameter", "width", "minrect"]) {
      expect(ALGOS.find((a) => a.id === id)!.gate(parseInput("1 1"))).toBeDefined();
    }
  });
});
