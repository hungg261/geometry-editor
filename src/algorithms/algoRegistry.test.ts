import { describe, expect, it } from "vitest";
import { ALGOS, ALL_OFF, DEFAULT_ALGO_OPTIONS, GROUPS, runAlgos } from "./algoRegistry";
import { algoInfo } from "./algoInfo";
import { parseInput } from "../input/parseInput";

const run = (text: string, ids: (keyof typeof ALL_OFF)[], keep = false) =>
  runAlgos(
    parseInput(text),
    { ...ALL_OFF, ...Object.fromEntries(ids.map((i) => [i, true])) },
    { ...DEFAULT_ALGO_OPTIONS, hullKeepCollinear: keep },
  );

describe("registry shape", () => {
  it("every algorithm has help text, a unique id and keywords", () => {
    const ids = new Set(ALGOS.map((a) => a.id));
    expect(ids.size).toBe(ALGOS.length);
    for (const a of ALGOS) {
      expect(algoInfo[a.id].length).toBeGreaterThan(20);
      expect(a.keywords.length).toBeGreaterThan(0);
    }
  });

  it("ALL_OFF lists every algorithm, all off", () => {
    expect(Object.keys(ALL_OFF).sort()).toEqual(ALGOS.map((a) => a.id).sort());
    expect(Object.values(ALL_OFF).every((v) => v === false)).toBe(true);
  });

  it("every algorithm belongs to a known group", () => {
    const groups = new Set(GROUPS.map((g) => g.id));
    for (const a of ALGOS) expect(groups.has(a.group)).toBe(true);
  });
});

describe("gates", () => {
  const gate = (id: string, text: string) =>
    ALGOS.find((a) => a.id === id)!.gate(parseInput(text));

  it("hull needs a point", () => {
    expect(gate("hull", "")).toBeDefined();
    expect(gate("hull", "1 1")).toBeUndefined();
  });
  it("closest pair needs two points", () => {
    expect(gate("closest", "1 1")).toBeDefined();
    expect(gate("closest", "1 1\n2 2")).toBeUndefined();
  });
  it("area needs a polygon", () => {
    expect(gate("area", "1 1")).toBeDefined();
    expect(gate("area", "G 0 0 1 0 0 1")).toBeUndefined();
  });
  it("point in polygon needs both", () => {
    expect(gate("pip", "G 0 0 1 0 0 1")).toBeDefined();
    expect(gate("pip", "1 1")).toBeDefined();
    expect(gate("pip", "G 0 0 1 0 0 1\n1 1")).toBeUndefined();
  });
  it("intersections need two segments (lines and points do not count)", () => {
    expect(gate("intersections", "S 0 0 1 1\nL 0 0 1 0\n5 5")).toBeDefined();
    expect(gate("intersections", "S 0 0 1 1\nS 0 1 1 0")).toBeUndefined();
  });
});

describe("runAlgos", () => {
  it("draws nothing when everything is off", () => {
    const r = run("1 1\n2 2\n3 5", []);
    expect(r.overlay.points).toEqual([]);
    expect(r.results).toEqual({});
  });

  it("convex hull: title, overlay and lines", () => {
    const r = run("5\n0 0\n4 0\n4 4\n0 4\n2 2", ["hull"]);
    expect(r.results.hull?.title).toBe("h=4");
    expect(r.overlay.polygons).toHaveLength(1);
    expect(r.overlay.polygons[0].pts).toHaveLength(4);
    expect(r.results.hull?.lines).toContain("perimeter = 16");
    expect(r.results.hull?.lines).toContain("2S = 32");
  });

  it("convex hull option keeps collinear points", () => {
    const text = "5\n0 0\n2 0\n4 0\n4 4\n0 4";
    expect(run(text, ["hull"]).results.hull?.title).toBe("h=4");
    expect(run(text, ["hull"], true).results.hull?.title).toBe("h=5");
  });

  it("hull of a single point and of collinear points", () => {
    expect(run("3 3", ["hull"]).results.hull?.title).toBe("h=1");
    expect(run("0 0\n1 1\n2 2", ["hull"]).results.hull?.title).toBe("h=2");
  });

  it("polygon area: integer coordinates give 2S", () => {
    const r = run("G 0 0 4 0 4 3", ["area"]);
    expect(r.results.area?.title).toBe("2S=12");
    expect(r.results.area?.lines[0]).toContain("CCW");
  });

  it("polygon area: decimals give S, several polygons are counted", () => {
    expect(run("G 0 0 1.5 0 0 2", ["area"]).results.area?.title).toBe("S=1.5");
    expect(
      run("G 0 0 1 0 0 1\nG 5 5 6 5 5 6", ["area"]).results.area?.title,
    ).toBe("2 polygons");
  });

  it("polygon area flags crossing edges", () => {
    const r = run("G 0 0 2 2 2 0 0 2", ["area"]);
    expect(r.results.area?.lines[0]).toContain("edges cross");
  });

  it("point in polygon counts in / on / out", () => {
    const r = run("G 0 0 4 0 4 4 0 4\n2 2\n4 2\n9 9\n1 1", ["pip"]);
    expect(r.results.pip?.title).toBe("in=2 on=1 out=1");
    expect(r.overlay.points.map((p) => p.label)).toEqual(["in", "on", "out", "in"]);
  });

  it("closest pair", () => {
    const r = run("0 0\n10 10\n10 13\n-4 8", ["closest"]);
    expect(r.results.closest?.title).toBe("d=3");
    expect(r.results.closest?.lines).toContain("d² = 9");
    expect(r.overlay.segments).toHaveLength(1);
  });

  it("segment intersections report line numbers", () => {
    const r = run("S 0 0 4 4\n# note\nS 0 4 4 0\nS 10 10 11 11", ["intersections"]);
    expect(r.results.intersections?.title).toBe("k=1");
    expect(r.results.intersections?.lines).toContain("line 1 × line 3");
    expect(r.overlay.points).toHaveLength(1);
  });

  it("an algorithm that is on but gated explains why and draws nothing", () => {
    const r = run("1 1", ["closest"]);
    expect(r.results.closest?.title).toBeUndefined();
    expect(r.results.closest?.lines[0]).toMatch(/at least 2 points/);
    expect(r.overlay.segments).toEqual([]);
  });

  it("merges the overlays of several algorithms", () => {
    const r = run("0 0\n4 0\n0 4\n4 4", ["hull", "closest"]);
    expect(r.overlay.polygons.length).toBe(1);
    expect(r.overlay.segments.length).toBe(1);
  });

  it("refuses too many segments instead of freezing", () => {
    const text = Array.from({ length: 2001 }, (_, i) => `S ${i} 0 ${i} 1`).join("\n");
    const r = run(text, ["intersections"]);
    expect(r.results.intersections?.title).toBe("too many");
  });
});
