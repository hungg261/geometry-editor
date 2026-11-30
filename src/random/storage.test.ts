// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { loadRandom, sanitizeRandom, saveRandom } from "./storage";
import { DEFAULT_RANDOM } from "./generator";

beforeEach(() => localStorage.clear());

describe("sanitizeRandom", () => {
  it("garbage gives the defaults", () => {
    for (const bad of [null, undefined, "x", 5, []]) {
      expect(sanitizeRandom(bad)).toEqual(DEFAULT_RANDOM);
    }
  });
  it("keeps well-typed fields and drops the rest", () => {
    const c = sanitizeRandom({ count: 7, seed: 5, kind: "convex", layout: "lines", junk: 1, distinct: false });
    expect(c.count).toBe(7);
    expect("seed" in c).toBe(false); // NOTE: an old saved seed is simply ignored
    expect(c.kind).toBe("convex");
    expect(c.layout).toBe("lines");
    expect(c.distinct).toBe(false);
    expect("junk" in c).toBe(false);
  });
  it("an unknown kind or layout falls back; NaN and Infinity are not numbers", () => {
    expect(sanitizeRandom({ kind: "nope" }).kind).toBe(DEFAULT_RANDOM.kind);
    expect(sanitizeRandom({ layout: "x" }).layout).toBe(DEFAULT_RANDOM.layout);
    expect(sanitizeRandom({ count: Infinity }).count).toBe(DEFAULT_RANDOM.count);
  });
});

describe("loading and saving", () => {
  it("round-trips", () => {
    saveRandom({ ...DEFAULT_RANDOM, count: 42, kind: "segments" });
    expect(loadRandom().count).toBe(42);
    expect(loadRandom().kind).toBe("segments");
  });
  it("nothing saved and corrupt JSON both give the defaults", () => {
    expect(loadRandom()).toEqual(DEFAULT_RANDOM);
    localStorage.setItem("geometry-editor:random", "{oops");
    expect(loadRandom()).toEqual(DEFAULT_RANDOM);
  });
});
