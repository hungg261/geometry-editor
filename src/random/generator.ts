import { Point } from "../types";
import { formatNumber } from "../input/serializeInput";
import { convexHull } from "../algorithms/convexHull";
import { isSimplePolygon } from "../algorithms/polygonArea";
import { intersectSegments } from "../algorithms/segmentIntersections";
import { mulberry32 } from "./prng";

/* NOTE: <<- Summary ->>
 * Random test cases from a configuration and a seed: the same configuration and
 * seed always give the same text. `validateRandom` says what is wrong with a
 * configuration before anything is generated; `generateRandom` then returns the
 * text (it can still fail for hard cases, such as a convex polygon with too many
 * corners for the box). The output is ordinary input for the editor.
 */

export type RandKind =
  | "points"
  | "convex"
  | "simple"
  | "segments"
  | "circles"
  | "collinear"
  | "grid"
  | "clusters"
  | "duplicates";

export interface KindInfo {
  id: RandKind;
  name: string;
  hint: string;
  countLabel: string;
  min: number;
  max: number;
}

export const KINDS: KindInfo[] = [
  { id: "points", name: "Points", hint: "Random points in the box", countLabel: "Points", min: 1, max: 10000 },
  { id: "convex", name: "Convex polygon", hint: "A convex polygon with exactly this many corners", countLabel: "Corners", min: 3, max: 1000 },
  { id: "simple", name: "Simple polygon", hint: "A polygon whose edges never cross", countLabel: "Corners", min: 3, max: 2000 },
  { id: "segments", name: "Segments", hint: "Random segments", countLabel: "Segments", min: 1, max: 2000 },
  { id: "circles", name: "Circles", hint: "Random circles", countLabel: "Circles", min: 1, max: 2000 },
  { id: "collinear", name: "Collinear points", hint: "Distinct points on one line (whole numbers)", countLabel: "Points", min: 1, max: 10000 },
  { id: "grid", name: "Grid", hint: "Points on a regular lattice (whole numbers)", countLabel: "Points", min: 1, max: 10000 },
  { id: "clusters", name: "Clusters", hint: "Points in 3 tight groups", countLabel: "Points", min: 1, max: 10000 },
  { id: "duplicates", name: "Many duplicates", hint: "Points where about two thirds repeat", countLabel: "Points", min: 1, max: 10000 },
];

export type RandTarget = "this" | "new";

export interface RandConfig {
  kind: RandKind;
  count: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  decimals: number; // 0 = whole numbers
  seed: number;
  distinct: boolean; // points: no two equal
  noCross: boolean; // segments: none meets another
  minR: number; // circles
  maxR: number;
  layout: "block" | "lines"; // a count line first, or one shape per line
  target: RandTarget; // where the result goes: this tab or a new one
}

export const DEFAULT_RANDOM: RandConfig = {
  kind: "points",
  count: 10,
  minX: 0,
  maxX: 10,
  minY: 0,
  maxY: 10,
  decimals: 0,
  seed: 1,
  distinct: true,
  noCross: false,
  minR: 1,
  maxR: 4,
  layout: "block",
  target: "this",
};

export const MAX_ABS = 1e9;
export const WARN_ABS = 4.7e7; // beyond this the exact cross products overflow
export const MAX_DECIMALS = 6;

export type RandErrCode =
  | "count"
  | "range"
  | "decimals"
  | "magnitude"
  | "distinct"
  | "radius"
  | "number"
  | "fail";

export interface RandErr {
  code: RandErrCode;
  message: string;
}

const kindOf = (k: RandKind): KindInfo => KINDS.find((x) => x.id === k)!;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export function validateRandom(c: RandConfig): RandErr | null {
  const k = kindOf(c.kind);
  const nums = [c.count, c.minX, c.maxX, c.minY, c.maxY, c.decimals, c.seed, c.minR, c.maxR];
  if (!nums.every(finite)) return { code: "number", message: "Every field needs a number." };
  if (!Number.isInteger(c.count) || c.count < k.min || c.count > k.max) {
    return { code: "count", message: `${k.countLabel}: whole number from ${k.min} to ${k.max}.` };
  }
  if (!Number.isInteger(c.decimals) || c.decimals < 0 || c.decimals > MAX_DECIMALS) {
    return { code: "decimals", message: `Decimals: 0 to ${MAX_DECIMALS}.` };
  }
  if (c.minX > c.maxX || c.minY > c.maxY) {
    return { code: "range", message: "Each range needs its smallest value first." };
  }
  if ([c.minX, c.maxX, c.minY, c.maxY].some((v) => Math.abs(v) > MAX_ABS)) {
    return { code: "magnitude", message: `Coordinates must stay within ±${MAX_ABS.toExponential(0)}.` };
  }
  const w = c.maxX - c.minX;
  const h = c.maxY - c.minY;
  if ((c.kind === "convex" || c.kind === "simple") && (w <= 0 || h <= 0)) {
    return { code: "range", message: "A polygon needs a box with width and height above 0." };
  }
  if (c.decimals === 0) {
    const cols = Math.floor(c.maxX) - Math.ceil(c.minX) + 1;
    const rows = Math.floor(c.maxY) - Math.ceil(c.minY) + 1;
    if (cols < 1 || rows < 1) {
      return { code: "range", message: "No whole number fits in this range: raise Decimals or widen it." };
    }
    const needsDistinct =
      (c.kind === "points" && c.distinct) || c.kind === "simple" || c.kind === "collinear";
    if (needsDistinct && cols * rows < c.count) {
      return { code: "distinct", message: `Only ${cols * rows} different points fit in this box.` };
    }
  }
  if (c.kind === "circles") {
    if (!(c.minR > 0) || c.minR > c.maxR || c.maxR > MAX_ABS) {
      return { code: "radius", message: "Radius: above 0, smallest first." };
    }
  }
  return null;
}

/* NOTE: things that work but deserve a warning */
export function warnings(c: RandConfig): string[] {
  const out: string[] = [];
  const big = Math.max(Math.abs(c.minX), Math.abs(c.maxX), Math.abs(c.minY), Math.abs(c.maxY));
  if (big > WARN_ABS) {
    out.push("Coordinates above 4.7e7: exact arithmetic is no longer guaranteed in the algorithms.");
  }
  return out;
}

/* ------------------------------------------------------------------- draws */

type Rnd = () => number;

function value(rnd: Rnd, lo: number, hi: number, decimals: number): number {
  if (decimals === 0) {
    const a = Math.ceil(lo);
    const b = Math.floor(hi);
    return a + Math.floor(rnd() * (b - a + 1));
  }
  const f = 10 ** decimals;
  const v = Math.round((lo + rnd() * (hi - lo)) * f) / f;
  return Math.min(hi, Math.max(lo, v));
}

const key = (p: Point) => `${p.x},${p.y}`;

function randomPoints(c: RandConfig, rnd: Rnd, distinct: boolean): Point[] | null {
  const out: Point[] = [];
  const seen = new Set<string>();
  let tries = 0;
  const limit = c.count * 60 + 2000;
  while (out.length < c.count) {
    if (++tries > limit) return null;
    const p = { x: value(rnd, c.minX, c.maxX, c.decimals), y: value(rnd, c.minY, c.maxY, c.decimals) };
    if (distinct) {
      const k = key(p);
      if (seen.has(k)) continue;
      seen.add(k);
    }
    out.push(p);
  }
  return out;
}

function convexPolygon(c: RandConfig, rnd: Rnd): Point[] | null {
  const k = c.count;
  const cx = (c.minX + c.maxX) / 2;
  const cy = (c.minY + c.maxY) / 2;
  const rx = (c.maxX - c.minX) / 2;
  const ry = (c.maxY - c.minY) / 2;
  const f = 10 ** c.decimals;
  for (let attempt = 0; attempt < 300; attempt++) {
    // NOTE: one corner per slice of the full turn keeps them well spread
    const pts: Point[] = [];
    for (let i = 0; i < k; i++) {
      const a = (2 * Math.PI * (i + rnd())) / k;
      const x = Math.round((cx + rx * Math.cos(a)) * f) / f;
      const y = Math.round((cy + ry * Math.sin(a)) * f) / f;
      pts.push({
        x: Math.min(c.maxX, Math.max(c.minX, x)),
        y: Math.min(c.maxY, Math.max(c.minY, y)),
      });
    }
    const hull = convexHull(pts);
    if (hull.length === k) return pts; // NOTE: already counter-clockwise by angle
  }
  return null;
}

function simplePolygon(c: RandConfig, rnd: Rnd): Point[] | null {
  for (let attempt = 0; attempt < 100; attempt++) {
    const pts = randomPoints(c, rnd, true);
    if (!pts) return null;
    const mx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
    const my = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    const ang = (p: Point) => Math.atan2(p.y - my, p.x - mx);
    const d2 = (p: Point) => (p.x - mx) ** 2 + (p.y - my) ** 2;
    pts.sort((a, b) => ang(a) - ang(b) || d2(a) - d2(b));
    if (isSimplePolygon(pts) === true) return pts;
  }
  return null;
}

function segments(c: RandConfig, rnd: Rnd): [Point, Point][] | null {
  const out: [Point, Point][] = [];
  let tries = 0;
  while (out.length < c.count) {
    if (++tries > c.count * 400 + 2000) return null;
    const a = { x: value(rnd, c.minX, c.maxX, c.decimals), y: value(rnd, c.minY, c.maxY, c.decimals) };
    const b = { x: value(rnd, c.minX, c.maxX, c.decimals), y: value(rnd, c.minY, c.maxY, c.decimals) };
    if (a.x === b.x && a.y === b.y) continue;
    if (c.noCross && out.some(([p, q]) => intersectSegments(a, b, p, q).kind !== "none")) continue;
    out.push([a, b]);
  }
  return out;
}

function collinear(c: RandConfig, rnd: Rnd): Point[] | null {
  const lo = { x: Math.ceil(c.minX), y: Math.ceil(c.minY) };
  const hi = { x: Math.floor(c.maxX), y: Math.floor(c.maxY) };
  const dirs = [
    [1, 0],
    [0, 1],
    [1, 1],
    [1, -1],
  ];
  const [dx, dy] = dirs[Math.floor(rnd() * dirs.length)];
  const wx = hi.x - lo.x;
  const wy = hi.y - lo.y;
  const len = dx !== 0 && dy !== 0 ? Math.min(wx, wy) : dx !== 0 ? wx : wy;
  if (len + 1 < c.count) return collinear2(c, rnd, lo, hi);
  const sx = lo.x;
  const sy = dy === -1 ? hi.y : lo.y;
  const free = len + 1 - c.count;
  const shift = Math.floor(rnd() * (free + 1));
  const pts: Point[] = [];
  for (let i = 0; i < c.count; i++) {
    pts.push({ x: sx + dx * (shift + i), y: sy + dy * (shift + i) });
  }
  // NOTE: shuffled so the order is not a hint
  for (let i = pts.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [pts[i], pts[j]] = [pts[j], pts[i]];
  }
  return pts;
}

/* NOTE: a box too short for the chosen direction: a horizontal or vertical
 * line, whichever is longer, or give up */
function collinear2(c: RandConfig, rnd: Rnd, lo: Point, hi: Point): Point[] | null {
  const horizontal = hi.x - lo.x >= hi.y - lo.y;
  const len = horizontal ? hi.x - lo.x : hi.y - lo.y;
  if (len + 1 < c.count) return null;
  const free = len + 1 - c.count;
  const shift = Math.floor(rnd() * (free + 1));
  const pts: Point[] = [];
  for (let i = 0; i < c.count; i++) {
    pts.push(horizontal ? { x: lo.x + shift + i, y: lo.y } : { x: lo.x, y: lo.y + shift + i });
  }
  return pts;
}

function grid(c: RandConfig): Point[] {
  const lo = { x: Math.ceil(c.minX), y: Math.ceil(c.minY) };
  const hi = { x: Math.floor(c.maxX), y: Math.floor(c.maxY) };
  const cols = Math.max(1, Math.ceil(Math.sqrt(c.count)));
  const rows = Math.ceil(c.count / cols);
  const sx = cols > 1 ? Math.max(1, Math.floor((hi.x - lo.x) / (cols - 1))) : 1;
  const sy = rows > 1 ? Math.max(1, Math.floor((hi.y - lo.y) / (rows - 1))) : 1;
  const pts: Point[] = [];
  for (let j = 0; j < rows && pts.length < c.count; j++) {
    for (let i = 0; i < cols && pts.length < c.count; i++) {
      pts.push({ x: lo.x + i * sx, y: lo.y + j * sy });
    }
  }
  return pts;
}

function clusters(c: RandConfig, rnd: Rnd): Point[] {
  const centres = [0, 1, 2].map(() => ({
    x: value(rnd, c.minX, c.maxX, c.decimals),
    y: value(rnd, c.minY, c.maxY, c.decimals),
  }));
  const spreadX = (c.maxX - c.minX) / 10;
  const spreadY = (c.maxY - c.minY) / 10;
  const f = 10 ** c.decimals;
  const pts: Point[] = [];
  for (let i = 0; i < c.count; i++) {
    const m = centres[Math.floor(rnd() * 3)];
    const x = m.x + (rnd() + rnd() - 1) * spreadX;
    const y = m.y + (rnd() + rnd() - 1) * spreadY;
    pts.push({
      x: Math.min(c.maxX, Math.max(c.minX, Math.round(x * f) / f)),
      y: Math.min(c.maxY, Math.max(c.minY, Math.round(y * f) / f)),
    });
  }
  return pts;
}

function duplicates(c: RandConfig, rnd: Rnd): Point[] {
  const pool = randomPoints({ ...c, count: Math.max(1, Math.ceil(c.count / 3)) }, rnd, false)!;
  const pts: Point[] = [];
  for (let i = 0; i < c.count; i++) pts.push(pool[Math.floor(rnd() * pool.length)]);
  return pts;
}

function circles(c: RandConfig, rnd: Rnd): { c: Point; r: number }[] {
  const out: { c: Point; r: number }[] = [];
  for (let i = 0; i < c.count; i++) {
    let r = value(rnd, c.minR, c.maxR, c.decimals);
    if (!(r > 0)) r = c.decimals === 0 ? 1 : 10 ** -c.decimals;
    out.push({
      c: { x: value(rnd, c.minX, c.maxX, c.decimals), y: value(rnd, c.minY, c.maxY, c.decimals) },
      r,
    });
  }
  return out;
}

/* ------------------------------------------------------------------ output */

export type RandResult =
  | { ok: true; text: string; warnings: string[] }
  | { ok: false; error: RandErr };

const FAIL: Record<string, string> = {
  convex: "Could not make a convex polygon with that many corners in this box: use fewer corners, a bigger box, or more decimals.",
  simple: "Could not make a simple polygon in this box: widen it or use fewer corners.",
  segments: "Could not place that many segments without crossings: use fewer, or a bigger box.",
  points: "Could not find that many different points in this box.",
  collinear: "The box is too short to hold that many collinear points.",
};

export function generateRandom(c: RandConfig): RandResult {
  const bad = validateRandom(c);
  if (bad) return { ok: false, error: bad };
  const rnd = mulberry32(c.seed);
  const f = (v: number) => formatNumber(v, c.decimals);
  const xy = (p: Point) => `${f(p.x)} ${f(p.y)}`;
  const fail = (kind: string): RandResult => ({
    ok: false,
    error: { code: "fail", message: FAIL[kind] ?? "Could not generate this case." },
  });
  const lines: string[] = [];

  const points = (pts: Point[]) => {
    if (c.layout === "block") lines.push(String(pts.length));
    for (const p of pts) lines.push(xy(p));
  };

  switch (c.kind) {
    case "points": {
      const pts = randomPoints(c, rnd, c.distinct);
      if (!pts) return fail("points");
      points(pts);
      break;
    }
    case "convex":
    case "simple": {
      const pts = c.kind === "convex" ? convexPolygon(c, rnd) : simplePolygon(c, rnd);
      if (!pts) return fail(c.kind);
      if (c.layout === "block") {
        lines.push(`G ${pts.length}`);
        for (const p of pts) lines.push(xy(p));
      } else lines.push(`G ${pts.map(xy).join(" ")}`);
      break;
    }
    case "segments": {
      const segs = segments(c, rnd);
      if (!segs) return fail("segments");
      for (const [a, b] of segs) lines.push(`${xy(a)} ${xy(b)}`);
      break;
    }
    case "circles":
      for (const k of circles(c, rnd)) lines.push(`C ${xy(k.c)} ${f(k.r)}`);
      break;
    case "collinear": {
      const pts = collinear(c, rnd);
      if (!pts) return fail("collinear");
      points(pts);
      break;
    }
    case "grid":
      points(grid(c));
      break;
    case "clusters":
      points(clusters(c, rnd));
      break;
    case "duplicates":
      points(duplicates(c, rnd));
      break;
  }
  return { ok: true, text: lines.join("\n"), warnings: warnings(c) };
}

/* NOTE: one line for the dialog: what Generate will make */
export function summarize(c: RandConfig): string {
  const k = kindOf(c.kind);
  const num = (v: number) => formatNumber(v, MAX_DECIMALS);
  const what = c.kind === "convex" || c.kind === "simple" ? `${c.count}-corner polygon` : `${c.count} ${k.name.toLowerCase()}`;
  return `${what} in x ${num(c.minX)}..${num(c.maxX)}, y ${num(c.minY)}..${num(c.maxY)}, seed ${c.seed}`;
}
