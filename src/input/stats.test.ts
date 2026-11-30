import { describe, expect, it } from "vitest";
import { parseInput } from "./parseInput";
import { statsLine, tabStats } from "./stats";

const st = (t: string) => tabStats(t, parseInput(t));

describe("tabStats", () => {
  it("empty text", () => {
    expect(statsLine(st(""))).toBe("empty");
    expect(statsLine(st("  \n"))).toBe("empty");
  });
  it("counts, box, integers, duplicates", () => {
    const s = st("0 0\n5 9\n0 0\nS -5 0 8 1\nG 0 0 4 0 4 4\nC 1 1 2");
    expect(s).toMatchObject({ points: 3, segments: 1, polygons: 1, circles: 1, duplicates: 1, integer: true, errors: 0 });
    expect(s.box).toEqual({ x0: -5, x1: 8, y0: -1, y1: 9 });
    expect(statsLine(s)).toBe("3 pts · 1 seg · 1 poly · 1 circ · x∈[-5, 8] y∈[-1, 9] · int · 1 dup");
  });
  it("decimals and errors", () => {
    expect(statsLine(st("0.5 1\nfoo"))).toBe("1 pts · x∈[0.5, 0.5] y∈[1, 1] · dec · 1 err");
  });
  it("lines and rays count", () => {
    expect(statsLine(st("L 0 0 1 1\nR 0 0 2 2"))).toContain("1 line · 1 ray");
  });
  it("flags coordinates above 4.7e7", () => {
    expect(st("47000000 0").tooBig).toBe(false);
    expect(st("47000001 0").tooBig).toBe(true);
    expect(st("C 0 0 100000000").tooBig).toBe(true);
  });
});
