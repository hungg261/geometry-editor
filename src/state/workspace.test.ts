import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { NO_DRAWINGS, addStroke } from "./drawings";
import {
  MAX_TABS,
  Workspace,
  activeIndex,
  activeTab,
  addTab,
  duplicateTab,
  makeWorkspace,
  removeTab,
  sameContent,
  selectTab,
  setActiveText,
  texts,
} from "./workspace";

describe("makeWorkspace", () => {
  it("always has at least one tab and clamps the active one", () => {
    expect(texts(makeWorkspace([]))).toEqual([""]);
    expect(activeIndex(makeWorkspace(["a", "b", "c"], 9))).toBe(2);
    expect(activeIndex(makeWorkspace(["a", "b"], -4))).toBe(0);
  });
  it("ids are unique, even across workspaces", () => {
    const a = makeWorkspace(["x", "y"]);
    const b = makeWorkspace(["x", "y"]);
    const ids = [...a.tabs, ...b.tabs].map((t) => t.id);
    expect(new Set(ids).size).toBe(4);
  });
  it("is capped at MAX_TABS", () => {
    expect(makeWorkspace(Array(MAX_TABS + 5).fill("x")).tabs).toHaveLength(MAX_TABS);
  });
});

describe("editing", () => {
  it("setActiveText changes only the active tab and does not mutate", () => {
    const ws = makeWorkspace(["a", "b"], 1);
    const next = setActiveText(ws, "z");
    expect(texts(next)).toEqual(["a", "z"]);
    expect(texts(ws)).toEqual(["a", "b"]);
  });
  it("selectTab ignores an unknown id", () => {
    const ws = makeWorkspace(["a"]);
    expect(selectTab(ws, 99999)).toBe(ws);
  });
});

describe("addTab / duplicateTab / removeTab", () => {
  it("addTab puts the new tab after the active one and activates it", () => {
    const ws = makeWorkspace(["a", "b", "c"], 0);
    const next = addTab(ws, "n");
    expect(texts(next)).toEqual(["a", "n", "b", "c"]);
    expect(activeTab(next).text).toBe("n");
  });
  it("does nothing at the limit", () => {
    const ws = makeWorkspace(Array(MAX_TABS).fill("x"));
    expect(addTab(ws)).toBe(ws);
    expect(duplicateTab(ws, ws.active)).toBe(ws);
  });
  it("the last tab cannot be removed", () => {
    const ws = makeWorkspace(["a"]);
    expect(removeTab(ws, ws.active)).toBe(ws);
  });
  it("removing the active tab activates its neighbour", () => {
    const ws = makeWorkspace(["a", "b", "c"], 1);
    expect(activeTab(removeTab(ws, ws.active)).text).toBe("c");
    const last = makeWorkspace(["a", "b"], 1);
    expect(activeTab(removeTab(last, last.active)).text).toBe("a");
  });
  it("removing another tab keeps the active one", () => {
    const ws = makeWorkspace(["a", "b", "c"], 2);
    expect(activeTab(removeTab(ws, ws.tabs[0].id)).text).toBe("c");
  });
  it("any sequence of operations keeps a valid workspace (property)", () => {
    const op = fc.oneof(
      fc.constant("add"),
      fc.constant("dup"),
      fc.constant("del"),
      fc.nat({ max: 5 }),
    );
    fc.assert(
      fc.property(fc.array(op, { maxLength: 40 }), (ops) => {
        let ws: Workspace = makeWorkspace(["a"]);
        for (const o of ops) {
          if (o === "add") ws = addTab(ws, "n");
          else if (o === "dup") ws = duplicateTab(ws, ws.active);
          else if (o === "del") ws = removeTab(ws, ws.active);
          else ws = selectTab(ws, ws.tabs[o % ws.tabs.length].id);
          expect(ws.tabs.length).toBeGreaterThanOrEqual(1);
          expect(ws.tabs.length).toBeLessThanOrEqual(MAX_TABS);
          expect(ws.tabs.some((t) => t.id === ws.active)).toBe(true);
          expect(new Set(ws.tabs.map((t) => t.id)).size).toBe(ws.tabs.length);
        }
      }),
    );
  });
});

describe("sameContent", () => {
  it("ignores which tab is active", () => {
    const ws = makeWorkspace(["a", "b"], 0);
    expect(sameContent(ws, selectTab(ws, ws.tabs[1].id))).toBe(true);
    expect(sameContent(ws, setActiveText(ws, "x"))).toBe(false);
    expect(sameContent(ws, addTab(ws))).toBe(false);
  });
});

describe("drawings in the workspace", () => {
  const d = addStroke(NO_DRAWINGS, { pts: [0, 0, 1, 1], color: "red", width: 2, alpha: 1 });
  it("a new workspace has none, or the ones given", () => {
    expect(makeWorkspace(["a"]).drawings).toBe(NO_DRAWINGS);
    expect(makeWorkspace(["a"], 0, d).drawings).toBe(d);
  });
  it("tab operations keep them", () => {
    const ws = makeWorkspace(["a", "b"], 0, d);
    expect(addTab(ws).drawings).toBe(d);
    expect(duplicateTab(ws, ws.active).drawings).toBe(d);
    expect(removeTab(ws, ws.tabs[1].id).drawings).toBe(d);
    expect(removeTab(ws, ws.active).drawings).toBe(d);
    expect(setActiveText(ws, "x").drawings).toBe(d);
    expect(selectTab(ws, ws.tabs[1].id).drawings).toBe(d);
  });
  it("sameContent notices a change of drawings", () => {
    const ws = makeWorkspace(["a"]);
    expect(sameContent(ws, { ...ws, drawings: d })).toBe(false);
    expect(sameContent({ ...ws, drawings: d }, { ...ws, drawings: d })).toBe(true);
  });
});

import { putTexts as putTextsFn } from "./workspace";
describe("putTexts", () => {
  it("first text into the active tab, the rest as new tabs after it", () => {
    const ws = makeWorkspace(["a", "b", "c"], 1);
    const out = putTextsFn(ws, ["x", "y", "z"]);
    expect(out.tabs.map((t) => t.text)).toEqual(["a", "x", "y", "z", "c"]);
    expect(out.active).toBe(ws.active);
    expect(new Set(out.tabs.map((t) => t.id)).size).toBe(5);
  });
  it("one text only replaces; an empty list changes nothing; the tab limit holds", () => {
    const ws = makeWorkspace(["a"]);
    expect(putTextsFn(ws, ["q"]).tabs.map((t) => t.text)).toEqual(["q"]);
    expect(putTextsFn(ws, [])).toBe(ws);
    const full = makeWorkspace(Array.from({ length: 50 }, () => "z"));
    expect(putTextsFn(full, ["1", "2"]).tabs).toHaveLength(50);
  });
});
