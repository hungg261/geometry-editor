import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WorkspaceDoc } from "./workspaceDoc";
import { activeTab, makeWorkspace, addTab, removeTab, duplicateTab, texts } from "./workspace";
import { NO_DRAWINGS, addStroke } from "./drawings";
import { resetHistory } from "./history";

let seen: string[];
let doc: WorkspaceDoc;

beforeEach(() => {
  vi.useFakeTimers();
  resetHistory();
  seen = [];
  doc = new WorkspaceDoc(makeWorkspace(["a"]), (ws) => seen.push(activeTab(ws).text), 600);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("WorkspaceDoc typing", () => {
  it("groups quick edits into one undo step", () => {
    doc.edit("ab");
    doc.edit("abc");
    vi.advanceTimersByTime(700);
    expect(doc.text).toBe("abc");
    doc.undo();
    expect(doc.text).toBe("a");
    doc.redo();
    expect(doc.text).toBe("abc");
  });

  it("a pause splits typing into separate steps", () => {
    doc.edit("ab");
    vi.advanceTimersByTime(700);
    doc.edit("abc");
    vi.advanceTimersByTime(700);
    doc.undo();
    expect(doc.text).toBe("ab");
    doc.undo();
    expect(doc.text).toBe("a");
  });

  it("undo right after typing commits the pending text first", () => {
    doc.edit("ab");
    expect(doc.pending).toBe(true);
    expect(doc.canUndo).toBe(true);
    doc.undo();
    expect(doc.text).toBe("a");
    expect(doc.pending).toBe(false);
    doc.redo();
    expect(doc.text).toBe("ab");
  });

  it("ignores an edit that changes nothing", () => {
    doc.edit("a");
    expect(doc.canUndo).toBe(false);
    expect(seen).toEqual([]);
  });

  it("a new edit after undo clears redo", () => {
    doc.edit("ab");
    doc.undo();
    expect(doc.canRedo).toBe(true);
    doc.edit("ax");
    doc.commit();
    expect(doc.canRedo).toBe(false);
  });
});

describe("WorkspaceDoc set / reset", () => {
  it("set is its own step even right after typing", () => {
    doc.edit("ab");
    doc.set("zzz");
    doc.undo();
    expect(doc.text).toBe("ab");
    doc.undo();
    expect(doc.text).toBe("a");
  });

  it("reset sets the text without recording a step", () => {
    doc.reset(makeWorkspace(["fresh"]));
    expect(doc.text).toBe("fresh");
    expect(doc.pending).toBe(false);
    expect(doc.canUndo).toBe(false);
  });
});

describe("WorkspaceDoc dragging", () => {
  it("a whole drag is one undo step", () => {
    doc.dragStart();
    doc.dragMove("b");
    doc.dragMove("c");
    doc.dragMove("d");
    doc.dragEnd();
    expect(doc.text).toBe("d");
    doc.undo();
    expect(doc.text).toBe("a");
    doc.redo();
    expect(doc.text).toBe("d");
  });

  it("a drag that ends where it began leaves no step", () => {
    doc.dragStart();
    doc.dragMove("b");
    doc.dragMove("a");
    doc.dragEnd();
    expect(doc.canUndo).toBe(false);
  });

  it("typed text before a drag is its own step", () => {
    doc.edit("ab");
    doc.dragStart();
    doc.dragMove("abc");
    doc.dragEnd();
    doc.undo();
    expect(doc.text).toBe("ab");
    doc.undo();
    expect(doc.text).toBe("a");
  });

  it("ignores dragMove without dragStart", () => {
    doc.dragMove("zzz");
    expect(doc.text).toBe("a");
  });
});

describe("WorkspaceDoc tabs", () => {
  it("adding a tab is one undoable step that also restores the active tab", () => {
    doc.replace(addTab(doc.workspace, "second"));
    expect(texts(doc.workspace)).toEqual(["a", "second"]);
    expect(doc.text).toBe("second");
    doc.undo();
    expect(texts(doc.workspace)).toEqual(["a"]);
    expect(doc.text).toBe("a");
    doc.redo();
    expect(texts(doc.workspace)).toEqual(["a", "second"]);
    expect(doc.text).toBe("second");
  });

  it("selecting a tab is not an undo step", () => {
    doc.replace(addTab(doc.workspace, "b"));
    const first = doc.workspace.tabs[0].id;
    const before = doc.canUndo;
    doc.select(first);
    expect(doc.text).toBe("a");
    doc.undo(); // undoes the add, not the switch
    expect(texts(doc.workspace)).toEqual(["a"]);
    expect(before).toBe(true);
  });

  it("an edit in the second tab is undone in that tab even after switching away", () => {
    doc.replace(addTab(doc.workspace, "b"));
    const [t1, t2] = doc.workspace.tabs.map((t) => t.id);
    doc.edit("b2");
    doc.select(t1);
    doc.undo(); // the edit of tab 2
    expect(texts(doc.workspace)).toEqual(["a", "b"]);
    expect(doc.workspace.active).toBe(t2);
  });

  it("deleting a tab is undoable", () => {
    doc.replace(addTab(doc.workspace, "b"));
    doc.replace(removeTab(doc.workspace, doc.workspace.active));
    expect(texts(doc.workspace)).toEqual(["a"]);
    doc.undo();
    expect(texts(doc.workspace)).toEqual(["a", "b"]);
  });

  it("typing and dragging only touch the active tab", () => {
    doc.replace(addTab(doc.workspace, "b"));
    doc.dragStart();
    doc.dragMove("b!");
    doc.dragEnd();
    expect(texts(doc.workspace)).toEqual(["a", "b!"]);
    doc.undo();
    expect(texts(doc.workspace)).toEqual(["a", "b"]);
  });

  it("duplicate copies the text right after the source", () => {
    doc.replace(duplicateTab(doc.workspace, doc.workspace.active));
    expect(texts(doc.workspace)).toEqual(["a", "a"]);
  });
});

describe("WorkspaceDoc drawings", () => {
  const stroke = { pts: [0, 0, 1, 1], color: "red" as const, width: 3, alpha: 1 };

  it("drawing is one undoable step; undo and redo restore it", () => {
    doc.setDrawings(addStroke(doc.workspace.drawings, stroke));
    expect(doc.workspace.drawings.strokes).toHaveLength(1);
    doc.undo();
    expect(doc.workspace.drawings.strokes).toHaveLength(0);
    doc.redo();
    expect(doc.workspace.drawings.strokes).toHaveLength(1);
  });

  it("drawings are shared by every tab and survive adding, typing, switching", () => {
    doc.setDrawings(addStroke(doc.workspace.drawings, stroke));
    doc.replace(addTab(doc.workspace, "b"));
    expect(doc.workspace.drawings.strokes).toHaveLength(1);
    doc.edit("b2");
    doc.select(doc.workspace.tabs[0].id);
    expect(doc.workspace.drawings.strokes).toHaveLength(1);
  });

  it("undoing the text does not lose the drawing and the other way round", () => {
    doc.edit("typed");
    doc.commit();
    doc.setDrawings(addStroke(doc.workspace.drawings, stroke));
    doc.undo();
    expect(doc.text).toBe("typed");
    expect(doc.workspace.drawings.strokes).toHaveLength(0);
    doc.undo();
    expect(doc.text).toBe("a");
  });

  it("clearing and an unchanged drawings object are handled", () => {
    doc.setDrawings(addStroke(doc.workspace.drawings, stroke));
    doc.setDrawings(NO_DRAWINGS);
    expect(doc.workspace.drawings.strokes).toHaveLength(0);
    doc.undo();
    expect(doc.workspace.drawings.strokes).toHaveLength(1);
    const before = doc.canUndo;
    doc.setDrawings(doc.workspace.drawings);
    expect(doc.canUndo).toBe(before);
  });
});
