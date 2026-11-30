import { describe, expect, it } from "vitest";
import {
  countOn,
  expandAllLabel,
  groupOnCount,
  matchesQuery,
  restoreOn,
  turnAllOff,
  visibleAlgos,
} from "./algoFilter";
import { ALGOS, ALL_OFF, AlgoOn } from "../algorithms/algoRegistry";

const on = (...ids: (keyof AlgoOn)[]): AlgoOn => ({
  ...ALL_OFF,
  ...Object.fromEntries(ids.map((i) => [i, true])),
});
const names = (xs: { name: string }[]) => xs.map((a) => a.name);

describe("matchesQuery", () => {
  const hull = ALGOS.find((a) => a.id === "hull")!;

  it("an empty or blank query matches everything", () => {
    expect(matchesQuery(hull, "")).toBe(true);
    expect(matchesQuery(hull, "   ")).toBe(true);
  });

  it("matches the name and the keywords, ignoring case and surrounding blanks", () => {
    expect(matchesQuery(hull, "CONVEX")).toBe(true);
    expect(matchesQuery(hull, " andrew ")).toBe(true);
    expect(matchesQuery(hull, "shoelace")).toBe(false);
  });
});

describe("visibleAlgos", () => {
  it("lists everything by default, in registry order", () => {
    expect(visibleAlgos("", false, ALL_OFF)).toEqual(ALGOS);
  });

  it("the search narrows it", () => {
    expect(names(visibleAlgos("area", false, ALL_OFF))).toEqual(["Polygon area", "Minimum-area rectangle"]);
    expect(visibleAlgos("zzzz", false, ALL_OFF)).toEqual([]);
  });

  it("On only keeps the algorithms that are on", () => {
    expect(names(visibleAlgos("", true, on("hull", "closest")))).toEqual([
      "Convex hull",
      "Closest pair",
    ]);
  });

  it("On only and the search combine", () => {
    expect(names(visibleAlgos("hull", true, on("hull", "closest")))).toEqual(["Convex hull"]);
    expect(visibleAlgos("area", true, on("hull"))).toEqual([]);
  });

  it("On only with nothing on lists nothing", () => {
    expect(visibleAlgos("", true, ALL_OFF)).toEqual([]);
  });
});

describe("counts", () => {
  it("countOn counts the algorithms that are on", () => {
    expect(countOn(ALL_OFF)).toBe(0);
    expect(countOn(on("hull", "area"))).toBe(2);
  });

  it("the group badge counts only algorithms that are on AND usable", () => {
    const state = on("hull", "area", "closest");
    const lockedArea = (a: { id: string }) => a.id === "area";
    expect(groupOnCount("hulls", state, lockedArea)).toBe(1); // hull; area is struck through
    expect(groupOnCount("pairs", state, lockedArea)).toBe(1); // closest
    expect(groupOnCount("hulls", ALL_OFF, () => false)).toBe(0);
  });
});

describe("Turn all off and Restore", () => {
  it("turns everything off and remembers exactly what was on", () => {
    const { next, restore } = turnAllOff(on("hull", "pip"));
    expect(next).toEqual(ALL_OFF);
    expect(restore.sort()).toEqual(["hull", "pip"]);
  });

  it("with nothing on there is nothing to restore", () => {
    expect(turnAllOff(ALL_OFF).restore).toEqual([]);
  });

  it("does not change the state it was given", () => {
    const before = on("hull");
    turnAllOff(before);
    expect(before.hull).toBe(true);
  });

  it("Restore turns exactly those back on", () => {
    const { next, restore } = turnAllOff(on("hull", "closest"));
    expect(restoreOn(next, restore)).toEqual(on("hull", "closest"));
  });

  it("Restore never switches anything off", () => {
    // NOTE: "area" was on before; "pip" is on now and was not in the old set
    const restored = restoreOn(on("pip"), ["area"]);
    expect(restored).toEqual(on("pip", "area"));
    expect(restoreOn(on("hull", "pip"), [])).toEqual(on("hull", "pip"));
  });
});

describe("expandAllLabel", () => {
  it("offers whichever applies", () => {
    expect(expandAllLabel(["hulls", "pairs"], () => true)).toBe("Collapse all");
    expect(expandAllLabel(["hulls", "pairs"], (g) => g === "hulls")).toBe("Expand all");
    expect(expandAllLabel(["hulls", "pairs"], () => false)).toBe("Expand all");
  });

  it("with no groups it offers Expand all", () => {
    expect(expandAllLabel([], () => true)).toBe("Expand all");
  });
});
