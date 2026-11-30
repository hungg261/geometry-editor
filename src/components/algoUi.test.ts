// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  isGroupOpen,
  loadGroupsOpen,
  sanitizeGroupsOpen,
  saveGroupsOpen,
  setAllGroups,
} from "./algoUi";

beforeEach(() => localStorage.clear());

describe("sanitizeGroupsOpen", () => {
  it("keeps only known groups with a true / false", () => {
    expect(
      sanitizeGroupsOpen({ hulls: false, pairs: true, nope: false, extra: 1 }),
    ).toEqual({ hulls: false, pairs: true });
    expect(sanitizeGroupsOpen({ hulls: "no", pairs: 0 })).toEqual({});
  });

  it("garbage gives nothing", () => {
    for (const bad of [null, undefined, "x", 5, []]) {
      expect(sanitizeGroupsOpen(bad)).toEqual({});
    }
  });
});

describe("isGroupOpen", () => {
  it("a group that was never touched is open", () => {
    expect(isGroupOpen({}, "hulls")).toBe(true);
    expect(isGroupOpen({ hulls: false }, "hulls")).toBe(false);
    expect(isGroupOpen({ hulls: false }, "pairs")).toBe(true);
  });
});

describe("loading and saving", () => {
  it("round-trips through localStorage", () => {
    saveGroupsOpen({ hulls: false });
    expect(loadGroupsOpen()).toEqual({ hulls: false });
  });

  it("nothing saved means everything open", () => {
    expect(loadGroupsOpen()).toEqual({});
  });

  it("corrupt JSON is ignored", () => {
    localStorage.setItem("geometry-editor:algoGroups", "{not json");
    expect(loadGroupsOpen()).toEqual({});
  });

  it("setAllGroups opens or folds every group", () => {
    expect(setAllGroups(false)).toEqual({ hulls: false, pairs: false, polygon: false, calipers: false, circles: false, clipping: false, delaunay: false });
    expect(setAllGroups(true)).toEqual({ hulls: true, pairs: true, polygon: true, calipers: true, circles: true, clipping: true, delaunay: true });
  });
});
