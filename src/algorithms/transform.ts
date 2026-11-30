import { Point, Scene, Shape } from "../types";
import { ColorName } from "../state/colors";
import { formatNumber } from "../input/serializeInput";
import { convexHull, signedArea2 } from "./convexHull";
import { triangulate } from "./triangulate";

/* NOTE: <<- Summary ->>
 * "Do it to the input": the buttons under an algorithm's result rewrite the
 * whole input text (one undo step). Unlike dragging, this writes every shape
 * again in keyword form, so comments and blank lines are lost; that is why
 * the buttons are offered only while the input has no errors, and Undo brings
 * the old text back. A polygon or the points are replaced by the new vertices;
 * every other shape is written unchanged.
 */

/* NOTE: what can be written: the shapes of a scene, or new ones that never had
 * a place in the text (plain coordinates, no source reference) */
export type Out =
  | Shape
  | { kind: "points"; pts: Point[] }
  | { kind: "polygon-out"; pts: Point[]; color?: ColorName }
  | { kind: "pt"; p: Point; label?: string; color?: ColorName }
  | { kind: "seg" | "ln" | "ry"; a: Point; b: Point; label?: string; color?: ColorName }
  | { kind: "circ"; c: Point; r: number; label?: string; color?: ColorName };

const f = (v: number) => formatNumber(v, 6);
const xy = (p: Point) => `${f(p.x)} ${f(p.y)}`;
const tail = (label?: string) => (label ? ` ${label}` : "");

export function write(items: Out[]): string {
  const lines: string[] = [];
  for (const it of items) {
    const before = lines.length;
    switch (it.kind) {
      case "points":
        for (const p of it.pts) lines.push(xy(p));
        break;
      case "polygon-out":
        lines.push(`G ${it.pts.map(xy).join(" ")}`);
        break;
      case "pt":
        lines.push(it.label ? `P ${xy(it.p)}${tail(it.label)}` : xy(it.p));
        break;
      case "seg":
        lines.push(`S ${xy(it.a)} ${xy(it.b)}${tail(it.label)}`);
        break;
      case "ln":
        lines.push(`L ${xy(it.a)} ${xy(it.b)}${tail(it.label)}`);
        break;
      case "ry":
        lines.push(`R ${xy(it.a)} ${xy(it.b)}${tail(it.label)}`);
        break;
      case "circ":
        lines.push(`C ${xy(it.c)} ${f(it.r)}${tail(it.label)}`);
        break;
      case "point":
        lines.push(it.label ? `P ${xy(it.p)}${tail(it.label)}` : xy(it.p));
        break;
      case "segment":
        lines.push(`S ${xy(it.a)} ${xy(it.b)}${tail(it.label)}`);
        break;
      case "line":
        lines.push(`L ${xy(it.a)} ${xy(it.b)}${tail(it.label)}`);
        break;
      case "ray":
        lines.push(`R ${xy(it.a)} ${xy(it.b)}${tail(it.label)}`);
        break;
      case "circle":
        lines.push(`C ${xy(it.c)} ${f(it.r)}${tail(it.label)}`);
        break;
      case "polygon":
        lines.push(`G ${it.pts.map(xy).join(" ")}`);
        break;
    }
    // NOTE: the colour goes back at the end of the one line the shape made
    if ("color" in it && it.color && lines.length === before + 1) lines[before] += ` @${it.color}`;
  }
  return lines.join("\n");
}

const plain = (p: Point): Point => ({ x: p.x, y: p.y });

/* NOTE: the points are replaced, at the place of the first one, by `repl` */
export function replacePoints(scene: Scene, repl: Out[]): string {
  const out: Out[] = [];
  let put = false;
  for (const s of scene.shapes) {
    if (s.kind === "point") {
      if (!put) out.push(...repl);
      put = true;
    } else out.push(s);
  }
  return write(out);
}

export const hullAsPoints = (scene: Scene, pts: Point[], keepCollinear: boolean): string =>
  replacePoints(scene, [{ kind: "points", pts: convexHull(pts, keepCollinear) }]);

export const hullAsPolygon = (scene: Scene, pts: Point[], keepCollinear: boolean): string =>
  replacePoints(scene, [{ kind: "polygon-out", pts: convexHull(pts, keepCollinear) }]);

/* NOTE: applies `fn` to the vertices of every polygon, or, when the input has
 * no polygon, to all the points read as one polygon (which stay points) */
export function mapPolygons(
  scene: Scene,
  fn: (pts: Point[]) => Point[],
  mode: "all" | "first" = "all",
): string {
  const hasPolygon = scene.shapes.some((s) => s.kind === "polygon");
  if (!hasPolygon) {
    const pts = scene.shapes.flatMap((s) => (s.kind === "point" ? [plain(s.p)] : []));
    return replacePoints(scene, [{ kind: "points", pts: fn(pts) }]);
  }
  let done = false;
  const out: Out[] = scene.shapes.map((s) => {
    if (s.kind !== "polygon" || (mode === "first" && done)) return s;
    done = true;
    return { kind: "polygon-out", pts: fn(s.pts.map(plain)) };
  });
  return write(out);
}

/* NOTE: the first polygon (or the points read as one) replaced by the given
 * polygons */
export function splitPolygon(scene: Scene, parts: (pts: Point[]) => Point[][]): string {
  const first = scene.shapes.find((s) => s.kind === "polygon");
  if (!first) {
    const pts = scene.shapes.flatMap((s) => (s.kind === "point" ? [plain(s.p)] : []));
    return replacePoints(
      scene,
      parts(pts).map((p) => ({ kind: "polygon-out" as const, pts: p })),
    );
  }
  const out: Out[] = [];
  for (const s of scene.shapes) {
    if (s === first && s.kind === "polygon") {
      for (const p of parts(s.pts.map(plain))) out.push({ kind: "polygon-out", pts: p });
    } else out.push(s);
  }
  return write(out);
}

/* NOTE: the pure vertex functions the buttons use */

export const counterClockwise = (pts: Point[]): Point[] =>
  signedArea2(pts) < 0 ? pts.slice().reverse() : pts;

/* NOTE: sorting the vertices by angle around their average, nearest first on a
 * tie, always gives a star-shaped (so simple) polygon when no two vertices
 * share a ray; it is the usual way to untangle a random point list */
export function sortByAngle(pts: Point[]): Point[] {
  const n = pts.length;
  if (n < 3) return pts;
  const c = { x: pts.reduce((s, p) => s + p.x, 0) / n, y: pts.reduce((s, p) => s + p.y, 0) / n };
  const ang = (p: Point) => Math.atan2(p.y - c.y, p.x - c.x);
  const d2 = (p: Point) => (p.x - c.x) ** 2 + (p.y - c.y) ** 2;
  return pts.slice().sort((a, b) => ang(a) - ang(b) || d2(a) - d2(b));
}

export const hullOf = (pts: Point[]): Point[] => convexHull(pts);

export const trianglesOf = (pts: Point[]): Point[][] => {
  const t = triangulate(pts);
  return t ? t.triangles.map((x) => [...x]) : [pts];
};
