import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  DEFAULT_RANDOM,
  KINDS,
  RandConfig,
  RandKind,
  generateRandom,
  summarize,
  validateRandom,
  warnings,
} from "./generator";
import { mulberry32 } from "./prng";
import { parseInput } from "../input/parseInput";
import { convexHull } from "../algorithms/convexHull";
import { isSimplePolygon } from "../algorithms/polygonArea";
import { intersectSegments } from "../algorithms/segmentIntersections";
import { pointsOf, polygonsOf, segmentsOf, circlesOf } from "../algorithms/sceneQuery";

const cfg = (over: Partial<RandConfig>): RandConfig => ({ ...DEFAULT_RANDOM, ...over });
const make = (c: RandConfig, seed = 1) => {
  const r = generateRandom(c, mulberry32(seed));
  if (!r.ok) throw new Error(r.error.message);
  return r.text;
};

describe("Math.random is the default", () => {
  it("two calls differ and both are valid", () => {
    const a = generateRandom(cfg({ count: 30, maxX: 1000, maxY: 1000 }));
    const b = generateRandom(cfg({ count: 30, maxX: 1000, maxY: 1000 }));
    expect(a.ok && b.ok).toBe(true);
    if (a.ok && b.ok) expect(a.text).not.toBe(b.text);
  });
});

describe("mulberry32", () => {
  it("the same seed gives the same sequence, another seed another one", () => {
    const a = mulberry32(5);
    const b = mulberry32(5);
    const c = mulberry32(6);
    const xs = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(xs);
    expect([c(), c(), c()]).not.toEqual(xs);
    expect(xs.every((v) => v >= 0 && v < 1)).toBe(true);
  });
});

describe("determinism", () => {
  it("the same configuration and the same generator give the same text, for every kind", () => {
    for (const k of KINDS) {
      const c = cfg({ kind: k.id, count: Math.max(k.min, 6), maxX: 50, maxY: 50 });
      expect(make(c)).toBe(make(c));
    }
  });
  it("another generator gives another text", () => {
    expect(make(cfg({ count: 20, maxX: 100, maxY: 100 }), 1)).not.toBe(
      make(cfg({ count: 20, maxX: 100, maxY: 100 }), 2),
    );
  });
});

describe("points", () => {
  it("the right number, inside the box, all different", () => {
    const text = make(cfg({ count: 30, minX: -5, maxX: 5, minY: 0, maxY: 20 }));
    const scene = parseInput(text);
    expect(scene.errors).toEqual([]);
    const pts = pointsOf(scene);
    expect(pts).toHaveLength(30);
    expect(new Set(pts.map((p) => `${p.x},${p.y}`)).size).toBe(30);
    for (const p of pts) {
      expect(p.x).toBeGreaterThanOrEqual(-5);
      expect(p.x).toBeLessThanOrEqual(5);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(20);
    }
  });
  it("can repeat points when distinct is off", () => {
    const text = make(cfg({ count: 50, maxX: 1, maxY: 1, distinct: false }));
    expect(pointsOf(parseInput(text))).toHaveLength(50);
  });
  it("block layout starts with the count, lines layout does not", () => {
    expect(make(cfg({ count: 3 })).split("\n")[0]).toBe("3");
    expect(make(cfg({ count: 3, layout: "lines" })).split("\n")).toHaveLength(3);
  });
  it("decimals appear when asked for", () => {
    const text = make(cfg({ count: 20, decimals: 3, maxX: 1, maxY: 1, layout: "lines" }));
    expect(text).toMatch(/\.\d/);
    for (const l of text.split("\n")) for (const t of l.split(" ")) expect(t.split(".")[1]?.length ?? 0).toBeLessThanOrEqual(3);
  });
});

describe("convex polygon", () => {
  it("has exactly k corners and is convex (property)", () => {
    fc.assert(
      fc.property(fc.integer({ min: 3, max: 12 }), fc.integer({ min: 0, max: 5000 }), (k, seed) => {
        const r = generateRandom(cfg({ kind: "convex", count: k, minX: 0, maxX: 100, minY: 0, maxY: 100 }), mulberry32(seed));
        expect(r.ok).toBe(true);
        if (!r.ok) return;
        const scene = parseInput(r.text);
        expect(scene.errors).toEqual([]);
        const poly = polygonsOf(scene)[0];
        expect(poly).toHaveLength(k);
        expect(convexHull(poly)).toHaveLength(k);
      }),
    );
  });
  it("an impossible request is an error, not a wrong answer", () => {
    const r = generateRandom(cfg({ kind: "convex", count: 40, maxX: 3, maxY: 3 }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe("fail");
  });
  it("the lines layout writes one G line", () => {
    const text = make(cfg({ kind: "convex", count: 5, maxX: 50, maxY: 50, layout: "lines" }));
    expect(text.split("\n")).toHaveLength(1);
    expect(text.startsWith("G ")).toBe(true);
  });
});

describe("simple polygon", () => {
  it("is simple (property)", () => {
    fc.assert(
      fc.property(fc.integer({ min: 3, max: 30 }), fc.integer({ min: 0, max: 5000 }), (k, seed) => {
        const r = generateRandom(cfg({ kind: "simple", count: k, minX: 0, maxX: 40, minY: 0, maxY: 40 }), mulberry32(seed));
        expect(r.ok).toBe(true);
        if (!r.ok) return;
        const poly = polygonsOf(parseInput(r.text))[0];
        expect(poly).toHaveLength(k);
        expect(isSimplePolygon(poly)).toBe(true);
      }),
    );
  });
});

describe("segments", () => {
  it("none meets another when noCross is on (property)", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 12 }), fc.integer({ min: 0, max: 5000 }), (n, seed) => {
        const r = generateRandom(cfg({ kind: "segments", count: n, maxX: 60, maxY: 60, noCross: true }), mulberry32(seed));
        expect(r.ok).toBe(true);
        if (!r.ok) return;
        const segs = segmentsOf(parseInput(r.text));
        expect(segs).toHaveLength(n);
        for (let i = 0; i < n; i++) {
          for (let j = i + 1; j < n; j++) {
            expect(intersectSegments(segs[i].a, segs[i].b, segs[j].a, segs[j].b).kind).toBe("none");
          }
        }
      }),
    );
  });
  it("every segment has two different ends", () => {
    const segs = segmentsOf(parseInput(make(cfg({ kind: "segments", count: 100, maxX: 2, maxY: 2 }))));
    expect(segs).toHaveLength(100);
    for (const s of segs) expect(s.a.x !== s.b.x || s.a.y !== s.b.y).toBe(true);
  });
  it("a crowded box is an error when they must not cross", () => {
    const r = generateRandom(cfg({ kind: "segments", count: 200, maxX: 3, maxY: 3, noCross: true }));
    expect(r.ok).toBe(false);
  });
});

describe("circles", () => {
  it("radius within the range and above 0", () => {
    const cs = circlesOf(parseInput(make(cfg({ kind: "circles", count: 40, minR: 2, maxR: 5, maxX: 30, maxY: 30 }))));
    expect(cs).toHaveLength(40);
    for (const c of cs) {
      expect(c.r).toBeGreaterThanOrEqual(2);
      expect(c.r).toBeLessThanOrEqual(5);
    }
  });
});

describe("special sets", () => {
  it("collinear points are all on one line and different", () => {
    const pts = pointsOf(parseInput(make(cfg({ kind: "collinear", count: 8, maxX: 20, maxY: 20 }), 3)));
    expect(pts).toHaveLength(8);
    expect(new Set(pts.map((p) => `${p.x},${p.y}`)).size).toBe(8);
    const [a, b] = [pts[0], pts[1]];
    for (const p of pts) {
      expect((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)).toBe(0);
    }
  });
  it("a grid has whole-number points", () => {
    const pts = pointsOf(parseInput(make(cfg({ kind: "grid", count: 9, maxX: 12, maxY: 12 }))));
    expect(pts).toHaveLength(9);
    expect(new Set(pts.map((p) => p.x)).size).toBe(3);
  });
  it("clusters and duplicates give the number asked for", () => {
    expect(pointsOf(parseInput(make(cfg({ kind: "clusters", count: 40, maxX: 100, maxY: 100 }))))).toHaveLength(40);
    const dup = pointsOf(parseInput(make(cfg({ kind: "duplicates", count: 30, maxX: 100, maxY: 100 }))));
    expect(dup).toHaveLength(30);
    expect(new Set(dup.map((p) => `${p.x},${p.y}`)).size).toBeLessThan(30);
  });
});

describe("validation", () => {
  const code = (over: Partial<RandConfig>) => validateRandom(cfg(over))?.code;
  it("accepts the default", () => {
    expect(validateRandom(DEFAULT_RANDOM)).toBeNull();
  });
  it("count out of range or not whole", () => {
    expect(code({ count: 0 })).toBe("count");
    expect(code({ count: 2, kind: "convex" })).toBe("count");
    expect(code({ count: 10001 })).toBe("count");
    expect(code({ count: 2.5 })).toBe("count");
  });
  it("range, decimals, magnitude, numbers", () => {
    expect(code({ minX: 5, maxX: 1 })).toBe("range");
    expect(code({ decimals: 7 })).toBe("decimals");
    expect(code({ maxX: 2e9 })).toBe("magnitude");
    expect(code({ count: NaN })).toBe("number");
    expect(code({ kind: "convex", minX: 3, maxX: 3 })).toBe("range");
  });
  it("not enough different whole points", () => {
    expect(code({ count: 50, maxX: 3, maxY: 3 })).toBe("distinct");
    expect(code({ count: 50, maxX: 3, maxY: 3, distinct: false })).toBeUndefined();
  });
  it("radius", () => {
    expect(code({ kind: "circles", minR: 0 })).toBe("radius");
    expect(code({ kind: "circles", minR: 5, maxR: 2 })).toBe("radius");
  });
  it("no whole number in a decimal-only range", () => {
    expect(code({ minX: 0.2, maxX: 0.8 })).toBe("range");
    expect(code({ minX: 0.2, maxX: 0.8, decimals: 2 })).toBeUndefined();
  });
  it("generateRandom returns the validation error without generating", () => {
    const r = generateRandom(cfg({ count: 0 }));
    expect(r.ok).toBe(false);
  });
  it("warns above 4.7e7", () => {
    expect(warnings(cfg({ maxX: 1e8 }))).toHaveLength(1);
    expect(warnings(cfg({}))).toHaveLength(0);
    const r = generateRandom(cfg({ maxX: 1e8, count: 3 }));
    expect(r.ok && r.warnings.length).toBe(1);
  });
});

describe("any valid configuration gives parseable input of the right size (property)", () => {
  const kinds: RandKind[] = ["points", "segments", "circles", "grid", "clusters", "duplicates"];
  it("parses with no errors", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...kinds),
        fc.integer({ min: 1, max: 40 }),
        fc.integer({ min: 0, max: 3 }),
        fc.integer({ min: 0, max: 99999 }),
        fc.constantFrom("block" as const, "lines" as const),
        (kind, count, decimals, seed, layout) => {
          const r = generateRandom(cfg({ kind, count, decimals, layout, minX: -50, maxX: 50, minY: -50, maxY: 50 }), mulberry32(seed));
          expect(r.ok).toBe(true);
          if (!r.ok) return;
          const scene = parseInput(r.text);
          expect(scene.errors).toEqual([]);
          expect(scene.shapes).toHaveLength(count);
        },
      ),
    );
  });
});

describe("summarize", () => {
  it("names the kind and the box", () => {
    expect(summarize(cfg({ count: 5 }))).toBe("5 points in x 0..10, y 0..10");
    expect(summarize(cfg({ kind: "convex", count: 6 }))).toContain("6-corner polygon");
  });
});
