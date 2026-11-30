import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TextDoc } from "./textDoc";
import { resetHistory } from "./history";

let seen: string[];
let doc: TextDoc;

beforeEach(() => {
  vi.useFakeTimers();
  resetHistory();
  seen = [];
  doc = new TextDoc("a", (t) => seen.push(t), 600);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("TextDoc typing", () => {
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

describe("TextDoc set / reset", () => {
  it("set is its own step even right after typing", () => {
    doc.edit("ab");
    doc.set("zzz");
    doc.undo();
    expect(doc.text).toBe("ab");
    doc.undo();
    expect(doc.text).toBe("a");
  });

  it("reset sets the text without recording a step", () => {
    doc.reset("fresh");
    expect(doc.text).toBe("fresh");
    expect(doc.pending).toBe(false);
    expect(doc.canUndo).toBe(false);
  });
});

describe("TextDoc dragging", () => {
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
