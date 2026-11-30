import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  MAX_NOTES,
  MAX_NOTE_CHARS,
  MAX_POINTS,
  MAX_STROKES,
  NO_DRAWINGS,
  addNote,
  addStroke,
  drawingsForShare,
  editNote,
  isEmptyDrawings,
  pointCount,
  removeIds,
  roundCoords,
  sanitizeDrawings,
  simplify,
} from "./drawings";

const stroke = (pts: number[]) => ({ pts, color: "red" as const, width: 3, alpha: 1 });
const note = (text: string) => ({ x: 1, y: 2, text, color: "blue" as const, size: 16, bold: false });

describe("adding", () => {
  it("a stroke gets an id and the lists do not change in place", () => {
    const d = addStroke(NO_DRAWINGS, stroke([0, 0, 1, 1]));
    expect(d.strokes).toHaveLength(1);
    expect(NO_DRAWINGS.strokes).toHaveLength(0);
    expect(typeof d.strokes[0].id).toBe("number");
  });
  it("ids are different", () => {
    const d = addStroke(addStroke(NO_DRAWINGS, stroke([0, 0])), stroke([1, 1]));
    expect(d.strokes[0].id).not.toBe(d.strokes[1].id);
  });
  it("an empty stroke is not added; a single point is", () => {
    expect(addStroke(NO_DRAWINGS, stroke([]))).toBe(NO_DRAWINGS);
    expect(addStroke(NO_DRAWINGS, stroke([3, 4])).strokes).toHaveLength(1);
  });
  it("the stroke and point limits are kept", () => {
    let d = NO_DRAWINGS;
    for (let i = 0; i < MAX_STROKES + 5; i++) d = addStroke(d, stroke([0, 0, 1, 1]));
    expect(d.strokes).toHaveLength(MAX_STROKES);
    const big = addStroke(NO_DRAWINGS, stroke(Array(2 * MAX_POINTS).fill(0)));
    expect(pointCount(big)).toBe(MAX_POINTS);
    expect(addStroke(big, stroke([0, 0]))).toBe(big);
  });
  it("a note needs text, is clipped, and the limit is kept", () => {
    expect(addNote(NO_DRAWINGS, note("  "))).toBe(NO_DRAWINGS);
    expect(addNote(NO_DRAWINGS, note("x".repeat(MAX_NOTE_CHARS + 50))).notes[0].text).toHaveLength(MAX_NOTE_CHARS);
    let d = NO_DRAWINGS;
    for (let i = 0; i < MAX_NOTES + 5; i++) d = addNote(d, note("hi"));
    expect(d.notes).toHaveLength(MAX_NOTES);
  });
});

describe("editing and removing", () => {
  it("editNote changes the text; empty text deletes the note", () => {
    const d = addNote(NO_DRAWINGS, note("old"));
    const id = d.notes[0].id;
    expect(editNote(d, id, "new").notes[0].text).toBe("new");
    expect(editNote(d, id, "   ").notes).toHaveLength(0);
    expect(editNote(d, 9999, "x").notes[0].text).toBe("old");
  });
  it("removeIds removes strokes and notes together, and returns the same object when nothing goes", () => {
    let d = addStroke(NO_DRAWINGS, stroke([0, 0, 1, 1]));
    d = addNote(d, note("a"));
    const ids = [d.strokes[0].id, d.notes[0].id];
    expect(isEmptyDrawings(removeIds(d, ids))).toBe(true);
    expect(removeIds(d, [])).toBe(d);
    expect(removeIds(d, [424242])).toBe(d);
    expect(removeIds(d, [ids[0]]).notes).toHaveLength(1);
  });
});

describe("simplify", () => {
  it("keeps the ends and drops points on a straight line", () => {
    expect(simplify([0, 0, 1, 0, 2, 0, 3, 0], 0.01)).toEqual([0, 0, 3, 0]);
  });
  it("keeps a corner", () => {
    expect(simplify([0, 0, 5, 0, 5, 5], 0.1)).toEqual([0, 0, 5, 0, 5, 5]);
  });
  it("short lists are left alone, and the input is not changed", () => {
    expect(simplify([1, 2], 1)).toEqual([1, 2]);
    expect(simplify([1, 2, 3, 4], 1)).toEqual([1, 2, 3, 4]);
    const a = [0, 0, 1, 0, 2, 0];
    simplify(a, 0.5);
    expect(a).toEqual([0, 0, 1, 0, 2, 0]);
  });
  it("a closed loop (same start and end) still keeps its shape", () => {
    const out = simplify([0, 0, 4, 0, 4, 4, 0, 4, 0, 0], 0.1);
    expect(out).toEqual([0, 0, 4, 0, 4, 4, 0, 4, 0, 0]);
  });
  it("never moves a point by more than the tolerance (property)", () => {
    const pts = fc.array(fc.integer({ min: -50, max: 50 }), { minLength: 4, maxLength: 80 }).map((a) => a.slice(0, a.length - (a.length % 2)));
    fc.assert(
      fc.property(pts, fc.double({ min: 0.1, max: 5, noNaN: true }), (a, tol) => {
        const out = simplify(a, tol);
        expect(out.length).toBeLessThanOrEqual(a.length);
        expect(out.slice(0, 2)).toEqual(a.slice(0, 2));
        expect(out.slice(-2)).toEqual(a.slice(-2));
        // every original point is within tol of the simplified polyline
        for (let i = 0; i < a.length; i += 2) {
          let best = Infinity;
          for (let j = 0; j + 3 < out.length || j + 2 < out.length; j += 2) {
            const ax = out[j];
            const ay = out[j + 1];
            const bx = out[j + 2] ?? ax;
            const by = out[j + 3] ?? ay;
            const dx = bx - ax;
            const dy = by - ay;
            const len2 = dx * dx + dy * dy;
            const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((a[i] - ax) * dx + (a[i + 1] - ay) * dy) / len2));
            best = Math.min(best, Math.hypot(a[i] - (ax + t * dx), a[i + 1] - (ay + t * dy)));
          }
          expect(best).toBeLessThanOrEqual(tol + 1e-9);
        }
      }),
    );
  });
});

describe("roundCoords", () => {
  it("rounds to 6 digits by default", () => {
    expect(roundCoords([1.23456789, -0.0000004])).toEqual([1.234568, -0]);
  });
});

describe("sanitizeDrawings", () => {
  const good = {
    strokes: [{ pts: [0, 0, 1, 1], color: "red", width: 3, alpha: 0.5 }],
    notes: [{ x: 1, y: 2, text: "hi", color: "blue", size: 16, bold: true }],
  };
  it("keeps good data and gives new ids", () => {
    const d = sanitizeDrawings(good)!;
    expect(d.strokes[0]).toMatchObject({ pts: [0, 0, 1, 1], color: "red", width: 3, alpha: 0.5 });
    expect(d.notes[0]).toMatchObject({ x: 1, y: 2, text: "hi", color: "blue", size: 16, bold: true });
    expect(typeof d.strokes[0].id).toBe("number");
  });
  it("nothing usable gives undefined", () => {
    for (const bad of [null, undefined, 5, "x", [], {}, { strokes: [], notes: [] }, { strokes: "no" }]) {
      expect(sanitizeDrawings(bad)).toBeUndefined();
    }
  });
  it("bad strokes are dropped one by one", () => {
    const d = sanitizeDrawings({
      strokes: [
        { pts: [0, 0, 1], color: "red" }, // odd length
        { pts: [0, 0, NaN, 1], color: "red" },
        { pts: [0, 0, "1", 1], color: "red" },
        { pts: [0, 0, 1, 1], color: "magenta" },
        { pts: [0, 0, 1, 1] },
        { pts: [], color: "red" },
        { pts: [5, 5, 6, 6], color: "green" },
      ],
    })!;
    expect(d.strokes).toHaveLength(1);
    expect(d.strokes[0].pts).toEqual([5, 5, 6, 6]);
  });
  it("width, alpha and size are clamped; missing ones get defaults; unknown fields vanish", () => {
    const d = sanitizeDrawings({
      strokes: [{ pts: [0, 0], color: "red", width: 999, alpha: -3, evil: "x" }, { pts: [1, 1], color: "red" }],
      notes: [{ x: 0, y: 0, text: "t", color: "red", size: 1, junk: 1 }],
    })!;
    expect(d.strokes[0].width).toBe(24);
    expect(d.strokes[0].alpha).toBe(0.1);
    expect(d.strokes[1]).toMatchObject({ width: 3, alpha: 1 });
    expect("evil" in d.strokes[0]).toBe(false);
    expect(d.notes[0].size).toBe(8);
    expect(d.notes[0].bold).toBe(false);
    expect("junk" in d.notes[0]).toBe(false);
  });
  it("bad notes are dropped; long text is clipped", () => {
    const d = sanitizeDrawings({
      notes: [
        { x: 0, y: 0, text: "   ", color: "red", size: 10 },
        { x: Infinity, y: 0, text: "a", color: "red" },
        { x: 0, y: 0, text: 5, color: "red" },
        { x: 0, y: 0, text: "a", color: "nope" },
        { x: 0, y: 0, text: "x".repeat(MAX_NOTE_CHARS + 10), color: "red" },
      ],
    })!;
    expect(d.notes).toHaveLength(1);
    expect(d.notes[0].text).toHaveLength(MAX_NOTE_CHARS);
  });
  it("the caps hold: strokes, points, notes", () => {
    const many = Array.from({ length: MAX_STROKES + 20 }, () => ({ pts: [0, 0, 1, 1], color: "red" }));
    expect(sanitizeDrawings({ strokes: many })!.strokes).toHaveLength(MAX_STROKES);
    const huge = [{ pts: Array(2 * (MAX_POINTS + 1)).fill(0), color: "red" }, { pts: [0, 0], color: "red" }];
    expect(sanitizeDrawings({ strokes: huge })!.strokes).toHaveLength(1);
    const notes = Array.from({ length: MAX_NOTES + 20 }, () => ({ x: 0, y: 0, text: "a", color: "red" }));
    expect(sanitizeDrawings({ notes })!.notes).toHaveLength(MAX_NOTES);
  });
  it("drawingsForShare leaves ids out and sanitizing it gives the same drawings back", () => {
    let d = addStroke(NO_DRAWINGS, stroke([0, 0, 2, 3]));
    d = addNote(d, note("hello"));
    const wire = drawingsForShare(d) as { strokes: object[]; notes: object[] };
    expect("id" in wire.strokes[0]).toBe(false);
    expect("id" in wire.notes[0]).toBe(false);
    const back = sanitizeDrawings(JSON.parse(JSON.stringify(wire)))!;
    expect(back.strokes.map(({ id, ...rest }) => (void id, rest))).toEqual(d.strokes.map(({ id, ...rest }) => (void id, rest)));
    expect(back.notes.map(({ id, ...rest }) => (void id, rest))).toEqual(d.notes.map(({ id, ...rest }) => (void id, rest)));
  });
});
