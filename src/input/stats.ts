import { Scene } from "../types";

/* NOTE: <<- Summary ->>
 * One line of facts about a tab: how many shapes of each kind, how far they
 * reach, whether every number is an integer, how many points repeat, how many
 * lines are wrong. Coordinates above 4.7e7 are flagged: cross products of
 * such numbers are no longer exact in a double.
 */

export const SAFE_LIMIT = 4.7e7;

export interface TabStats {
  empty: boolean;
  points: number;
  segments: number;
  lines: number;
  rays: number;
  polygons: number;
  circles: number;
  box: { x0: number; x1: number; y0: number; y1: number } | null;
  integer: boolean;
  duplicates: number; // point shapes that repeat an earlier point
  errors: number;
  maxAbs: number;
  tooBig: boolean;
}

export function tabStats(text: string, scene: Scene): TabStats {
  const s: TabStats = {
    empty: text.trim() === "",
    points: 0,
    segments: 0,
    lines: 0,
    rays: 0,
    polygons: 0,
    circles: 0,
    box: null,
    integer: true,
    duplicates: 0,
    errors: scene.errors.length,
    maxAbs: 0,
    tooBig: false,
  };
  const seen = new Set<string>();
  const see = (x: number, y: number, r = 0) => {
    s.box = s.box
      ? { x0: Math.min(s.box.x0, x - r), x1: Math.max(s.box.x1, x + r), y0: Math.min(s.box.y0, y - r), y1: Math.max(s.box.y1, y + r) }
      : { x0: x - r, x1: x + r, y0: y - r, y1: y + r };
    if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(r)) s.integer = false;
    s.maxAbs = Math.max(s.maxAbs, Math.abs(x), Math.abs(y), r);
  };
  for (const sh of scene.shapes) {
    switch (sh.kind) {
      case "point": {
        s.points++;
        see(sh.p.x, sh.p.y);
        const key = `${sh.p.x},${sh.p.y}`;
        if (seen.has(key)) s.duplicates++;
        else seen.add(key);
        break;
      }
      case "segment":
      case "line":
      case "ray":
        if (sh.kind === "segment") s.segments++;
        else if (sh.kind === "line") s.lines++;
        else s.rays++;
        see(sh.a.x, sh.a.y);
        see(sh.b.x, sh.b.y);
        break;
      case "polygon":
        s.polygons++;
        for (const p of sh.pts) see(p.x, p.y);
        break;
      case "circle":
        s.circles++;
        see(sh.c.x, sh.c.y, sh.r);
        break;
    }
  }
  s.tooBig = s.maxAbs > SAFE_LIMIT;
  return s;
}

const num = (v: number): string => (Number.isInteger(v) ? String(v) : String(Math.round(v * 1e4) / 1e4));

/* NOTE: `10 pts · 3 seg · x∈[-5, 8] y∈[0, 9] · int · 2 dup · 1 err` */
export function statsLine(s: TabStats): string {
  if (s.empty) return "empty";
  const parts: string[] = [];
  const count = (n: number, word: string) => {
    if (n > 0) parts.push(`${n} ${word}`);
  };
  count(s.points, "pts");
  count(s.segments, "seg");
  count(s.lines, "line");
  count(s.rays, "ray");
  count(s.polygons, "poly");
  count(s.circles, "circ");
  if (s.box) {
    parts.push(`x∈[${num(s.box.x0)}, ${num(s.box.x1)}] y∈[${num(s.box.y0)}, ${num(s.box.y1)}]`);
    parts.push(s.integer ? "int" : "dec");
  }
  if (s.duplicates > 0) parts.push(`${s.duplicates} dup`);
  if (s.errors > 0) parts.push(`${s.errors} err`);
  return parts.join(" · ") || "no shapes";
}
