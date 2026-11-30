import { describe, expect, it } from "vitest";
import { drawingsAt, noteAt, noteBox, noteLines } from "./drawingHit";
import { Viewport, toScreen } from "./viewport";
import { Drawings } from "../state/drawings";

const W = 800;
const H = 600;
const vp: Viewport = { cx: 0, cy: 0, scale: 40 };
const at = (x: number, y: number) => toScreen(vp, W, H, { x, y });

const d: Drawings = {
  strokes: [
    { id: 1, pts: [0, 0, 4, 0], color: "red", width: 4, alpha: 1 },
    { id: 2, pts: [0, 5, 0, 5], color: "blue", width: 6, alpha: 1 }, // a dot
  ],
  notes: [{ id: 3, x: 6, y: 6, text: "hello\nworld!", color: "red", size: 20, bold: false }],
};

describe("noteBox", () => {
  it("is as wide as its longest line and as high as its lines", () => {
    const b = noteBox(d.notes[0], vp, W, H);
    expect(b.w).toBeCloseTo(6 * 20 * 0.6);
    expect(b.h).toBeCloseTo(2 * 20 * 1.25);
    expect(b.x).toBeCloseTo(at(6, 6).x);
    expect(noteLines(d.notes[0])).toEqual(["hello", "world!"]);
  });
});

describe("drawingsAt", () => {
  it("finds a stroke the cursor is on, but not one that is far", () => {
    const s = at(2, 0);
    expect(drawingsAt(d, vp, W, H, s.x, s.y + 3, 6)).toEqual([1]);
    expect(drawingsAt(d, vp, W, H, s.x, s.y + 40, 6)).toEqual([]);
  });
  it("the wide pen counts: the reach is the radius plus half the width", () => {
    const s = at(2, 0);
    expect(drawingsAt(d, vp, W, H, s.x, s.y + 7, 6)).toEqual([1]);
    expect(drawingsAt(d, vp, W, H, s.x, s.y + 9, 6)).toEqual([]);
  });
  it("a dot is hit around its centre", () => {
    const s = at(0, 5);
    expect(drawingsAt(d, vp, W, H, s.x + 4, s.y, 3)).toEqual([2]);
    expect(drawingsAt(d, vp, W, H, s.x + 30, s.y, 3)).toEqual([]);
  });
  it("a note is hit anywhere in its box", () => {
    const b = noteBox(d.notes[0], vp, W, H);
    expect(drawingsAt(d, vp, W, H, b.x + b.w / 2, b.y + b.h / 2, 0)).toEqual([3]);
    expect(drawingsAt(d, vp, W, H, b.x + b.w + 40, b.y, 4)).toEqual([]);
  });
  it("one pass can hit several things", () => {
    const s = at(0, 0);
    const both: Drawings = { strokes: [d.strokes[0], { id: 9, pts: [0, 0, 0, 3], color: "red", width: 2, alpha: 1 }], notes: [] };
    expect(drawingsAt(both, vp, W, H, s.x, s.y, 6).sort()).toEqual([1, 9]);
  });
  it("empty drawings give nothing", () => {
    expect(drawingsAt({ strokes: [], notes: [] }, vp, W, H, 10, 10, 20)).toEqual([]);
  });
});

describe("noteAt", () => {
  it("finds the note under the cursor, newest first when they overlap", () => {
    const a = { ...d.notes[0], id: 10 };
    const b = { ...d.notes[0], id: 11 };
    const box = noteBox(a, vp, W, H);
    expect(noteAt([a, b], vp, W, H, box.x + 2, box.y + 2)?.id).toBe(11);
    expect(noteAt([a], vp, W, H, 1, 1)).toBeNull();
  });
});
