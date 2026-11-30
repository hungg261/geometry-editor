import { Point } from "../types";
import { Drawings, Stroke, TextNote } from "../state/drawings";
import { Viewport, toScreen } from "./viewport";
import { distToStretch } from "./hitTest";

/* NOTE: where strokes and notes are on the screen, for the Eraser and for
 * clicking on a note with the Text tool */

export const noteLines = (n: Pick<TextNote, "text">): string[] => n.text.split("\n");

/* NOTE: a monospace font is about 0.6 of its size wide; a line is 1.25 high */
export function noteBox(n: TextNote, vp: Viewport, w: number, h: number) {
  const at = toScreen(vp, w, h, { x: n.x, y: n.y });
  const lines = noteLines(n);
  const longest = Math.max(1, ...lines.map((l) => l.length));
  return { x: at.x, y: at.y, w: longest * n.size * 0.6, h: lines.length * n.size * 1.25 };
}

function strokeNear(s: Stroke, vp: Viewport, w: number, h: number, c: Point, r: number): boolean {
  const pts: Point[] = [];
  for (let i = 0; i + 1 < s.pts.length; i += 2) {
    pts.push(toScreen(vp, w, h, { x: s.pts[i], y: s.pts[i + 1] }));
  }
  const reach = r + s.width / 2;
  if (pts.length === 1) return Math.hypot(pts[0].x - c.x, pts[0].y - c.y) <= reach;
  for (let i = 0; i + 1 < pts.length; i++) {
    if (distToStretch(c, pts[i], pts[i + 1], "segment") <= reach) return true;
  }
  return false;
}

/* NOTE: the ids of every stroke whose line passes within `radiusPx` of the
 * cursor and every note that has the cursor inside (or within the radius of) its box */
export function drawingsAt(
  d: Drawings,
  vp: Viewport,
  w: number,
  h: number,
  sx: number,
  sy: number,
  radiusPx: number,
): number[] {
  const c = { x: sx, y: sy };
  const ids: number[] = [];
  for (const s of d.strokes) if (strokeNear(s, vp, w, h, c, radiusPx)) ids.push(s.id);
  for (const n of d.notes) {
    const b = noteBox(n, vp, w, h);
    if (sx >= b.x - radiusPx && sx <= b.x + b.w + radiusPx && sy >= b.y - radiusPx && sy <= b.y + b.h + radiusPx) {
      ids.push(n.id);
    }
  }
  return ids;
}

/* NOTE: the note under the cursor, the newest first */
export function noteAt(
  notes: TextNote[],
  vp: Viewport,
  w: number,
  h: number,
  sx: number,
  sy: number,
): TextNote | null {
  for (let i = notes.length - 1; i >= 0; i--) {
    const b = noteBox(notes[i], vp, w, h);
    if (sx >= b.x - 3 && sx <= b.x + b.w + 3 && sy >= b.y - 3 && sy <= b.y + b.h + 3) return notes[i];
  }
  return null;
}
