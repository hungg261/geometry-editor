import { ColorName, isColorName } from "./colors";

/* NOTE: <<- Summary ->>
 * Hand-made notes on top of the plane: pen strokes and text notes. They are
 * kept in world coordinates (so they stay on the same spot when you zoom or
 * move), as plain immutable data, in the Workspace (one layer for all tabs), so
 * Undo / Redo and Share carry them like everything else. They are not part of
 * the input text and no algorithm sees them.
 */

export interface Stroke {
  id: number;
  pts: number[]; // x0, y0, x1, y1, ... in world units
  color: ColorName;
  width: number; // pixels on screen, whatever the zoom
  alpha: number; // 0.1 .. 1
}

export interface TextNote {
  id: number;
  x: number; // top-left corner, world units
  y: number;
  text: string; // may have several lines
  color: ColorName;
  size: number; // font size in pixels on screen
  bold: boolean;
}

export interface Drawings {
  strokes: Stroke[];
  notes: TextNote[];
}

export const NO_DRAWINGS: Drawings = { strokes: [], notes: [] };

export const MAX_STROKES = 500;
export const MAX_POINTS = 50_000; // in all strokes together (x, y pairs)
export const MAX_NOTES = 200;
export const MAX_NOTE_CHARS = 5000;
export const WIDTHS = { min: 1, max: 24 } as const;
export const ALPHAS = { min: 0.1, max: 1 } as const;
export const SIZES = { min: 8, max: 64 } as const;

let counter = 0;
export const nextDrawingId = (): number => ++counter;

export const isEmptyDrawings = (d: Drawings): boolean =>
  d.strokes.length === 0 && d.notes.length === 0;

export const pointCount = (d: Drawings): number =>
  d.strokes.reduce((n, s) => n + s.pts.length / 2, 0);

/* NOTE: a stroke is refused when it would pass a limit (the list stays valid) */
export function addStroke(d: Drawings, s: Omit<Stroke, "id">): Drawings {
  if (d.strokes.length >= MAX_STROKES || pointCount(d) + s.pts.length / 2 > MAX_POINTS) return d;
  if (s.pts.length < 2) return d;
  return { ...d, strokes: [...d.strokes, { ...s, id: nextDrawingId() }] };
}

export function addNote(d: Drawings, n: Omit<TextNote, "id">): Drawings {
  const text = n.text.slice(0, MAX_NOTE_CHARS);
  if (d.notes.length >= MAX_NOTES || text.trim() === "") return d;
  return { ...d, notes: [...d.notes, { ...n, text, id: nextDrawingId() }] };
}

/* NOTE: new text for a note; empty text deletes it */
export function editNote(d: Drawings, id: number, text: string): Drawings {
  const clipped = text.slice(0, MAX_NOTE_CHARS);
  if (clipped.trim() === "") return removeIds(d, [id]);
  return { ...d, notes: d.notes.map((n) => (n.id === id ? { ...n, text: clipped } : n)) };
}

export function removeIds(d: Drawings, ids: readonly number[]): Drawings {
  if (ids.length === 0) return d;
  const gone = new Set(ids);
  const strokes = d.strokes.filter((s) => !gone.has(s.id));
  const notes = d.notes.filter((n) => !gone.has(n.id));
  return strokes.length === d.strokes.length && notes.length === d.notes.length
    ? d
    : { strokes, notes };
}

/* NOTE: Ramer-Douglas-Peucker on a flat x, y list: points that are within
 * `tol` of the straight line between their neighbours are dropped. The first
 * and last point always stay. */
export function simplify(pts: number[], tol: number): number[] {
  const n = pts.length / 2;
  if (n <= 2) return pts.slice();
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  const stack: [number, number][] = [[0, n - 1]];
  while (stack.length > 0) {
    const [a, b] = stack.pop()!;
    let far = -1;
    let best = tol;
    const ax = pts[2 * a];
    const ay = pts[2 * a + 1];
    const dx = pts[2 * b] - ax;
    const dy = pts[2 * b + 1] - ay;
    const len = Math.hypot(dx, dy);
    for (let i = a + 1; i < b; i++) {
      const px = pts[2 * i] - ax;
      const py = pts[2 * i + 1] - ay;
      // NOTE: distance to the segment (not the whole line), so a stroke that
      // goes out and comes back keeps its tip
      const t = len === 0 ? 0 : Math.max(0, Math.min(1, (px * dx + py * dy) / (len * len)));
      const d = Math.hypot(px - t * dx, py - t * dy);
      if (d > best) {
        best = d;
        far = i;
      }
    }
    if (far >= 0) {
      keep[far] = 1;
      stack.push([a, far], [far, b]);
    }
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(pts[2 * i], pts[2 * i + 1]);
  return out;
}

export const roundCoords = (pts: number[], digits = 6): number[] => {
  const f = 10 ** digits;
  return pts.map((v) => Math.round(v * f) / f);
};

/* ----------------------------------------------------------------- sharing */

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const fin = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/* NOTE: drawings from a share link come from anyone: only known, well-typed
 * fields survive, numbers are finite and in range, the lists are capped, and
 * ids are given anew. undefined when nothing usable is left. */
export function sanitizeDrawings(raw: unknown): Drawings | undefined {
  if (!isObj(raw)) return undefined;
  const strokes: Stroke[] = [];
  let points = 0;
  if (Array.isArray(raw.strokes)) {
    for (const s of raw.strokes) {
      if (strokes.length >= MAX_STROKES) break;
      if (!isObj(s) || !Array.isArray(s.pts) || s.pts.length < 2 || s.pts.length % 2 !== 0) continue;
      if (!s.pts.every(fin)) continue;
      if (points + s.pts.length / 2 > MAX_POINTS) continue;
      if (typeof s.color !== "string" || !isColorName(s.color)) continue;
      points += s.pts.length / 2;
      strokes.push({
        id: nextDrawingId(),
        pts: s.pts as number[],
        color: s.color,
        width: fin(s.width) ? clamp(s.width, WIDTHS.min, WIDTHS.max) : 3,
        alpha: fin(s.alpha) ? clamp(s.alpha, ALPHAS.min, ALPHAS.max) : 1,
      });
    }
  }
  const notes: TextNote[] = [];
  if (Array.isArray(raw.notes)) {
    for (const n of raw.notes) {
      if (notes.length >= MAX_NOTES) break;
      if (!isObj(n) || !fin(n.x) || !fin(n.y) || typeof n.text !== "string") continue;
      if (n.text.trim() === "" || typeof n.color !== "string" || !isColorName(n.color)) continue;
      notes.push({
        id: nextDrawingId(),
        x: n.x,
        y: n.y,
        text: n.text.slice(0, MAX_NOTE_CHARS),
        color: n.color,
        size: fin(n.size) ? clamp(n.size, SIZES.min, SIZES.max) : 16,
        bold: n.bold === true,
      });
    }
  }
  return strokes.length === 0 && notes.length === 0 ? undefined : { strokes, notes };
}

/* NOTE: the same data without ids, as it goes into a link */
export function drawingsForShare(d: Drawings): unknown {
  return {
    strokes: d.strokes.map(({ pts, color, width, alpha }) => ({ pts, color, width, alpha })),
    notes: d.notes.map(({ x, y, text, color, size, bold }) => ({ x, y, text, color, size, bold })),
  };
}
