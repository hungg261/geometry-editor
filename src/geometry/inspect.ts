import { Overlay, Point, emptyOverlay } from "../types";
import { formatNumber } from "../input/serializeInput";
import { allInts, cross3, dist, dist2, onSegment, orient } from "./vec";
import { gcdNum, q, qAdd, qEq, qMul, qSign, qSub, qText, qToNumber, Q } from "./rational";
import { formLines, generalFormText, interpolate, lineForms } from "./curve";
import { circleCircle, circleLine } from "../algorithms/circleOps";
import { intersectSegments } from "../algorithms/segmentIntersections";
import { pointInPolygon } from "../algorithms/pointInPolygon";
import { polygonArea } from "../algorithms/polygonArea";
import { isConvexPolygon } from "../algorithms/polygonChecks";
import { perimeter } from "../algorithms/convexHull";

/* NOTE: <<- Summary ->>
 * What you can say about the few things the user has picked with Shift+click:
 * points, lines / rays / segments, circles and polygons. Pure: items in, text
 * lines and a faint overlay out. Whole-number input is decided exactly
 * (orientation, on / in / out, intersections as fractions); decimals use the
 * tolerance of geometry/vec.ts.
 */

export type StraightKind = "line" | "ray" | "segment";

export type Item =
  | { kind: "point"; p: Point }
  | { kind: "straight"; k: StraightKind; a: Point; b: Point }
  | { kind: "circle"; c: Point; r: number }
  | { kind: "polygon"; pts: Point[] };

export interface Inspection {
  title: string;
  lines: string[];
  overlay: Overlay;
}

const fmt = (v: number) => formatNumber(v, 6);
const pt = (p: Point) => `(${formatNumber(p.x, 4)}, ${formatNumber(p.y, 4)})`;
const deg = (rad: number) => `${formatNumber((rad * 180) / Math.PI, 4)}°`;
const ARC_STEPS = 12;

const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y;
const orientName = (o: -1 | 0 | 1) => (o > 0 ? "CCW" : o < 0 ? "CW" : "collinear");

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/* ------------------------------------------------------------------ title */

function titleOf(items: Item[]): string {
  const count = { point: 0, line: 0, ray: 0, segment: 0, circle: 0, polygon: 0 };
  for (const it of items) {
    if (it.kind === "straight") count[it.k]++;
    else count[it.kind]++;
  }
  return (Object.keys(count) as (keyof typeof count)[])
    .filter((k) => count[k] > 0)
    .map((k) => plural(count[k], k))
    .join(" + ");
}

/* ------------------------------------------------------------- the picks */

const numbered = (o: Overlay, items: Item[]): void => {
  items.forEach((it, i) => {
    const label = String(i + 1);
    if (it.kind === "point") o.points.push({ p: it.p, color: "accent", label });
    else if (it.kind === "straight") {
      o.segments.push({ a: it.a, b: it.b, color: "accent" });
      o.points.push({ p: mid(it.a, it.b), color: "accent", label, bare: true });
    } else if (it.kind === "circle") {
      o.circles.push({ c: it.c, r: it.r, color: "accent" });
      o.points.push({ p: it.c, color: "accent", label, bare: true });
    } else {
      o.polygons.push({ pts: it.pts, color: "accent" });
      o.points.push({ p: it.pts[0], color: "accent", label, bare: true });
    }
  });
};

const mid = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/* ----------------------------------------------------------------- facts */

/* NOTE: the exact value of the circumcircle: its centre and R², null when the
 * three points are on one line */
interface Circum {
  c: Point;
  text: string; // "centre (x, y), R = r"
  r2: number;
  exact?: { x: Q; y: Q; r2: Q };
}

export function circumcircle(a: Point, b: Point, c: Point): Circum | null {
  if (orient(a, b, c) === 0) return null;
  if (allInts([a, b, c])) {
    const [ax, ay, bx, by, cx, cy] = [a.x, a.y, b.x, b.y, c.x, c.y].map((v) => BigInt(v));
    const d = 2n * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
    if (d === 0n) return null;
    const a2 = ax * ax + ay * ay;
    const b2 = bx * bx + by * by;
    const c2 = cx * cx + cy * cy;
    const ux = q(a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by), d);
    const uy = q(a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax), d);
    const dx = qSub(q(ax), ux);
    const dy = qSub(q(ay), uy);
    const r2 = qAdd(qMul(dx, dx), qMul(dy, dy));
    const r = Math.sqrt(qToNumber(r2));
    return {
      c: { x: qToNumber(ux), y: qToNumber(uy) },
      r2: qToNumber(r2),
      text: `circumcircle: centre (${qText(ux)}, ${qText(uy)}), R² = ${qText(r2)}, R = ${fmt(r)}`,
      exact: { x: ux, y: uy, r2 },
    };
  }
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  const a2 = a.x * a.x + a.y * a.y;
  const b2 = b.x * b.x + b.y * b.y;
  const c2 = c.x * c.x + c.y * c.y;
  const ux = (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d;
  const uy = (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d;
  const r2 = (a.x - ux) ** 2 + (a.y - uy) ** 2;
  return {
    c: { x: ux, y: uy },
    r2,
    text: `circumcircle: centre ${pt({ x: ux, y: uy })}, R = ${fmt(Math.sqrt(r2))}`,
  };
}

/* NOTE: the angle at b between the arms ba and bc: dot, cross and degrees */
function angleLines(a: Point, b: Point, c: Point, o: Overlay): string[] {
  const u = { x: a.x - b.x, y: a.y - b.y };
  const v = { x: c.x - b.x, y: c.y - b.y };
  if ((u.x === 0 && u.y === 0) || (v.x === 0 && v.y === 0)) return ["angle: an arm has length 0"];
  const dotv = u.x * v.x + u.y * v.y;
  const crossv = u.x * v.y - u.y * v.x;
  const th = Math.atan2(Math.abs(crossv), dotv);
  o.segments.push({ a: b, b: a, color: "muted" }, { a: b, b: c, color: "muted" });
  // NOTE: a small arc between the arms, on the shorter way round
  const r = 0.25 * Math.min(Math.hypot(u.x, u.y), Math.hypot(v.x, v.y));
  const a1 = Math.atan2(u.y, u.x);
  const delta = crossv >= 0 ? th : -th;
  let prev = { x: b.x + r * Math.cos(a1), y: b.y + r * Math.sin(a1) };
  for (let i = 1; i <= ARC_STEPS; i++) {
    const ang = a1 + (delta * i) / ARC_STEPS;
    const next = { x: b.x + r * Math.cos(ang), y: b.y + r * Math.sin(ang) };
    o.segments.push({ a: prev, b: next, color: "accent" });
    prev = next;
  }
  return [`∠ABC = ${deg(th)} (${fmt(th)} rad), dot = ${fmt(dotv)}, cross = ${fmt(crossv)}`];
}

/* NOTE: area, orientation, convex? and simple? of the points read as a polygon */
function polygonLines(pts: Point[]): string[] {
  const info = polygonArea(pts);
  const out = [
    `${info.integer ? `2S = ${Math.abs(info.area2)}` : `S = ${fmt(Math.abs(info.area2) / 2)}`}, ${info.orientation.toUpperCase()}`,
    `perimeter = ${fmt(perimeter(pts))}`,
  ];
  const convex = isConvexPolygon(pts, true);
  out.push(`${convex.convex ? "convex" : "not convex"}: ${convex.why}`);
  out.push(info.simple === false ? "not simple: edges cross" : info.simple ? "simple" : "simple? not checked (too big)");
  return out;
}

/* NOTE: do all the points lie on one line, on one circle, or neither */
function fitLines(pts: Point[], o: Overlay): string[] {
  const first = pts[0];
  const second = pts.find((p) => !same(p, first));
  if (!second) return ["all the same point"];
  if (pts.every((p) => orient(first, second, p) === 0)) {
    const f = lineForms(first, second);
    o.lines = [...(o.lines ?? []), { a: first, b: second, color: "muted" }];
    const [first1, ...rest] = formLines(f);
    return [`all on one line: ${first1}`, ...rest];
  }
  const third = pts.find((p) => orient(first, second, p) !== 0)!;
  const cc = circumcircle(first, second, third)!;
  const exact = cc.exact;
  const onIt = pts.every((p) => {
    if (exact) {
      const dx = qSub(q(BigInt(p.x)), exact.x);
      const dy = qSub(q(BigInt(p.y)), exact.y);
      return qEq(qAdd(qMul(dx, dx), qMul(dy, dy)), exact.r2);
    }
    return Math.abs(dist2(p, cc.c) - cc.r2) <= 1e-9 * Math.max(1, cc.r2);
  });
  if (onIt) {
    o.circles.push({ c: cc.c, r: Math.sqrt(cc.r2), color: "muted", dashed: true });
    return ["all on one circle", cc.text.replace("circumcircle: ", "")];
  }
  return ["not all on one line or one circle"];
}

/* ------------------------------------------------------------- the cases */

function twoPoints(a: Point, b: Point, o: Overlay): string[] {
  if (same(a, b)) return ["the two points are the same"];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const ints = allInts([a, b]);
  const f = lineForms(a, b);
  o.lines = [...(o.lines ?? []), { a, b, color: "muted" }];
  o.segments.push({ a, b, color: "accent" });
  const lines = [...formLines(f), `Δ = (${fmt(dx)}, ${fmt(dy)}), d = ${fmt(Math.hypot(dx, dy))}`];
  if (ints) lines.push(`d² = ${dx * dx + dy * dy}`);
  lines.push(`direction ${deg(Math.atan2(dy, dx))}, midpoint ${pt(mid(a, b))}`);
  // NOTE: the perpendicular bisector: dx·x + dy·y = (dx·(ax+bx) + dy·(ay+by)) / 2
  lines.push(`bisector: ${generalFormText(2 * dx, 2 * dy, dx * (a.x + b.x) + dy * (a.y + b.y))}`);
  if (ints) lines.push(`lattice points on segment AB: ${gcdNum(dx, dy) + 1}`);
  return lines;
}

/* NOTE: the lowest-degree curve through 3 or 4 points, drawn faint */
function curveLines(pts: Point[], o: Overlay): string[] {
  const distinct = pts.filter((p, i) => pts.findIndex((r) => same(r, p)) === i);
  if (distinct.length < 2) return [];
  const poly = interpolate(distinct);
  if (!poly) return ["curve: no y = f(x), two picks share an x"];
  if (poly.degree <= 1) {
    o.lines = [...(o.lines ?? []), { a: distinct[0], b: distinct[1], color: "muted" }];
    return [`on one line: ${poly.text}`];
  }
  o.graphs = [...(o.graphs ?? []), { coeffs: poly.coeffs, color: "muted" }];
  return [`curve of degree ${poly.degree}: ${poly.text}`];
}

function threePoints(a: Point, b: Point, c: Point, o: Overlay): string[] {
  const cr = cross3(a, b, c);
  const lines = [`cross(AB, AC) = ${fmt(cr)}: ${orientName(orient(a, b, c))}`];
  lines.push(...angleLines(a, b, c, o));
  lines.push(
    allInts([a, b, c]) ? `triangle 2S = ${Math.abs(cr)}` : `triangle S = ${fmt(Math.abs(cr) / 2)}`,
    `AB = ${fmt(dist(a, b))}, BC = ${fmt(dist(b, c))}, CA = ${fmt(dist(c, a))}`,
  );
  const cc = circumcircle(a, b, c);
  if (cc) {
    lines.push(cc.text);
    o.circles.push({ c: cc.c, r: Math.sqrt(cc.r2), color: "muted", dashed: true });
    o.points.push({ p: cc.c, color: "muted", label: "O", bare: true });
  } else {
    lines.push("no circumcircle: collinear");
  }
  lines.push(...curveLines([a, b, c], o));
  return lines;
}

function manyPoints(pts: Point[], o: Overlay): string[] {
  o.polygons.push({ pts, color: "muted" });
  const lines = polygonLines(pts);
  if (pts.length <= 4) lines.push(...curveLines(pts, o));
  else lines.push(...fitLines(pts, o));
  return lines;
}

/* NOTE: a line, ray or segment on its own */
function oneStraight(s: Extract<Item, { kind: "straight" }>, o: Overlay): string[] {
  if (same(s.a, s.b)) return ["degenerate: both ends are the same point"];
  const f = lineForms(s.a, s.b);
  o.lines = [...(o.lines ?? []), { a: s.a, b: s.b, color: "muted" }];
  const dx = s.b.x - s.a.x;
  const dy = s.b.y - s.a.y;
  const lines = formLines(f);
  if (s.k === "segment") {
    lines.push(`length = ${fmt(Math.hypot(dx, dy))}${allInts([s.a, s.b]) ? `, d² = ${dx * dx + dy * dy}` : ""}`);
  }
  lines.push(`direction ${deg(Math.atan2(dy, dx))}${s.k === "ray" ? ", from the first end" : ""}`);
  return lines;
}

function oneCircle(c: Point, r: number): string[] {
  const part = (v: number, name: string) =>
    v === 0 ? name : `(${name} ${v < 0 ? "+" : "−"} ${formatNumber(Math.abs(v), 4)})`;
  const ints = allInts([c]) && Number.isInteger(r);
  return [
    `${part(c.x, "x")}² + ${part(c.y, "y")}² = ${ints ? r * r : fmt(r * r)}`,
    `r = ${fmt(r)}, area = ${fmt(Math.PI * r * r)}, circumference = ${fmt(2 * Math.PI * r)}`,
  ];
}

/* NOTE: two straight things: the angle between them and where they meet */
function twoStraights(
  s: Extract<Item, { kind: "straight" }>,
  t: Extract<Item, { kind: "straight" }>,
  o: Overlay,
): string[] {
  if (same(s.a, s.b) || same(t.a, t.b)) return ["one of them is a single point"];
  o.lines = [...(o.lines ?? []), { a: s.a, b: s.b, color: "muted" }, { a: t.a, b: t.b, color: "muted" }];
  const u = { x: s.b.x - s.a.x, y: s.b.y - s.a.y };
  const v = { x: t.b.x - t.a.x, y: t.b.y - t.a.y };
  const den = u.x * v.y - u.y * v.x;
  const th = Math.atan2(Math.abs(den), u.x * v.x + u.y * v.y);
  const lines: string[] = [];
  const bothLines = s.k === "line" && t.k === "line";
  lines.push(
    `angle between directions = ${deg(th)}${bothLines && th > Math.PI / 2 ? `, acute ${deg(Math.PI - th)}` : ""}`,
  );
  const parallel = allInts([s.a, s.b, t.a, t.b]) ? den === 0 : Math.abs(den) < 1e-12 * Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y);
  if (parallel) {
    if (orient(s.a, s.b, t.a) === 0) {
      if (s.k === "segment" && t.k === "segment") {
        const hit = intersectSegments(s.a, s.b, t.a, t.b);
        lines.push(
          hit.kind === "none"
            ? "same line, but the segments do not meet"
            : hit.kind === "point"
              ? `same line, they touch at ${pt(hit.p)}`
              : `same line, overlapping from ${pt(hit.a)} to ${pt(hit.b)}`,
        );
        if (hit.kind === "overlap") o.segments.push({ a: hit.a, b: hit.b, color: "bad" });
        if (hit.kind === "point") o.points.push({ p: hit.p, color: "bad" });
      } else lines.push("same line");
    } else lines.push("parallel, no intersection");
    return lines;
  }
  // NOTE: s.a + u·ts = t.a + v·tt
  const w = { x: t.a.x - s.a.x, y: t.a.y - s.a.y };
  let P: Point;
  let ptext: string;
  let sLow: boolean;
  let sHigh: boolean;
  let tLow: boolean;
  let tHigh: boolean;
  if (allInts([s.a, s.b, t.a, t.b])) {
    const [ux, uy, vx, vy, wx, wy] = [u.x, u.y, v.x, v.y, w.x, w.y].map((x) => BigInt(x));
    const d = ux * vy - uy * vx;
    const ts = q(wx * vy - wy * vx, d);
    const tt = q(wx * uy - wy * ux, d);
    const px = qAdd(q(BigInt(s.a.x)), qMul(q(ux), ts));
    const py = qAdd(q(BigInt(s.a.y)), qMul(q(uy), ts));
    P = { x: qToNumber(px), y: qToNumber(py) };
    ptext = `(${qText(px)}, ${qText(py)})`;
    const one = q(1);
    [sLow, sHigh, tLow, tHigh] = [qSign(ts) >= 0, qSign(qSub(ts, one)) <= 0, qSign(tt) >= 0, qSign(qSub(tt, one)) <= 0];
  } else {
    const ts = (w.x * v.y - w.y * v.x) / den;
    const tt = (w.x * u.y - w.y * u.x) / den;
    P = { x: s.a.x + u.x * ts, y: s.a.y + u.y * ts };
    ptext = pt(P);
    const e = 1e-9;
    [sLow, sHigh, tLow, tHigh] = [ts >= -e, ts <= 1 + e, tt >= -e, tt <= 1 + e];
  }
  const ok = (k: StraightKind, low: boolean, high: boolean) => k === "line" || (k === "ray" && low) || (low && high);
  const onS = ok(s.k, sLow, sHigh);
  const onT = ok(t.k, tLow, tHigh);
  if (onS && onT) {
    lines.push(`meet at ${ptext}`);
    o.points.push({ p: P, color: "bad" });
  } else {
    const where = !onS && !onT ? "both" : !onS ? "the 1st" : "the 2nd";
    lines.push(`the lines meet at ${ptext}, outside ${where}`);
    o.points.push({ p: P, color: "muted" });
  }
  return lines;
}

/* NOTE: distance and side of a point to a line, ray or segment */
function pointStraight(p: Point, s: Extract<Item, { kind: "straight" }>, o: Overlay): string[] {
  if (same(s.a, s.b)) return [`distance = ${fmt(dist(p, s.a))}`];
  const ux = s.b.x - s.a.x;
  const uy = s.b.y - s.a.y;
  const len2 = ux * ux + uy * uy;
  const c = cross3(s.a, s.b, p);
  const side = orient(s.a, s.b, p);
  const raw = ((p.x - s.a.x) * ux + (p.y - s.a.y) * uy) / len2;
  const perpendicular = s.k === "line" || (s.k === "ray" ? raw >= 0 : raw >= 0 && raw <= 1);
  const t = s.k === "line" ? raw : s.k === "ray" ? Math.max(0, raw) : Math.min(1, Math.max(0, raw));
  const foot = { x: s.a.x + ux * t, y: s.a.y + uy * t };
  const on = s.k === "line" ? side === 0 : s.k === "ray" ? side === 0 && raw >= 0 : onSegment(p, s.a, s.b);
  const lines = [
    on ? `on the ${s.k}` : `${side === 0 ? "on the line, off the " + s.k : side > 0 ? "left" : "right"} of the ${s.k} (first end to second)`,
  ];
  if (perpendicular) {
    lines.push(
      `distance = ${fmt(Math.abs(c) / Math.sqrt(len2))}${allInts([p, s.a, s.b]) ? ` (d² = ${qText(q(BigInt(c) * BigInt(c), BigInt(len2)))})` : ""}`,
    );
  } else {
    lines.push(`distance = ${fmt(dist(p, foot))} (to the nearest end)`);
  }
  lines.push(`closest point ${pt(foot)}`);
  o.segments.push({ a: p, b: foot, color: "accent", dashed: true });
  o.points.push({ p: foot, color: "accent", bare: true });
  return lines;
}

function pointCircle(p: Point, k: { c: Point; r: number }, o: Overlay): string[] {
  const d2 = dist2(p, k.c);
  const r2 = k.r * k.r;
  const exact = allInts([p, k.c]) && Number.isInteger(k.r);
  const eq = exact ? d2 === r2 : Math.abs(d2 - r2) <= 1e-9 * Math.max(1, r2);
  const where = eq ? "on" : d2 < r2 ? "in" : "out";
  o.segments.push({ a: k.c, b: p, color: "accent", dashed: true });
  return [
    `${where} the circle`,
    `distance to the centre = ${fmt(Math.sqrt(d2))}${exact ? ` (d² = ${d2}, r² = ${r2})` : ""}`,
    `distance to the circle = ${fmt(Math.abs(Math.sqrt(d2) - k.r))}`,
  ];
}

function pointPolygon(p: Point, pts: Point[], o: Overlay): string[] {
  const w = pointInPolygon(p, pts);
  let best = Infinity;
  let foot = pts[0];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const ux = b.x - a.x;
    const uy = b.y - a.y;
    const len2 = ux * ux + uy * uy;
    const t = len2 === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * ux + (p.y - a.y) * uy) / len2));
    const f = { x: a.x + ux * t, y: a.y + uy * t };
    const d = dist(p, f);
    if (d < best) {
      best = d;
      foot = f;
    }
  }
  o.segments.push({ a: p, b: foot, color: "accent", dashed: true });
  return [`${w === "in" ? "inside" : w === "on" ? "on the boundary of" : "outside"} the polygon`, `distance to the boundary = ${fmt(best)}`];
}

function straightCircle(s: Extract<Item, { kind: "straight" }>, k: { c: Point; r: number }, o: Overlay): string[] {
  const hit = circleLine({ c: k.c, r: k.r }, { kind: s.k, a: s.a, b: s.b });
  for (const p of hit.points) o.points.push({ p, color: hit.tangent ? "good" : "bad" });
  if (hit.points.length === 0) return [`the ${s.k} and the circle do not meet`];
  return [
    hit.tangent ? "tangent" : plural(hit.points.length, "intersection point"),
    ...hit.points.map((p) => pt(p)),
  ];
}

const RELATION: Record<string, string> = {
  same: "the same circle",
  apart: "apart (outside each other)",
  "touch-outside": "touch from outside",
  cross: "cross at two points",
  "touch-inside": "touch from inside",
  inside: "one inside the other",
};

function twoCircles(a: { c: Point; r: number }, b: { c: Point; r: number }, o: Overlay): string[] {
  const hit = circleCircle(a, b);
  for (const p of hit.points) o.points.push({ p, color: "bad" });
  return [
    RELATION[hit.relation],
    `distance between centres = ${fmt(dist(a.c, b.c))}`,
    ...hit.points.map((p) => pt(p)),
  ];
}

/* ------------------------------------------------------------------ main */

export function inspect(items: Item[]): Inspection | null {
  if (items.length === 0) return null;
  const overlay = emptyOverlay();
  const title = titleOf(items);
  const points = items.filter((i): i is Extract<Item, { kind: "point" }> => i.kind === "point").map((i) => i.p);
  const others = items.filter((i) => i.kind !== "point");
  const hint = (): Inspection => ({
    title,
    lines: ["pick 1 to 4+ points, or one or two shapes, or a point and a shape"],
    overlay,
  });
  let lines: string[];

  if (others.length === 0) {
    numbered(overlay, items);
    const n = points.length;
    if (n === 1) lines = [pt(points[0])];
    else if (n === 2) lines = twoPoints(points[0], points[1], overlay);
    else if (n === 3) lines = threePoints(points[0], points[1], points[2], overlay);
    else lines = manyPoints(points, overlay);
    return { title, lines, overlay };
  }

  numbered(overlay, items);
  const shape = others[0];
  if (others.length === 1 && points.length === 0) {
    if (shape.kind === "straight") lines = oneStraight(shape, overlay);
    else if (shape.kind === "circle") lines = oneCircle(shape.c, shape.r);
    else if (shape.kind === "polygon") lines = [`${shape.pts.length} ${shape.pts.length === 1 ? "vertex" : "vertices"}`, ...polygonLines(shape.pts)];
    else return hint();
  } else if (others.length === 1 && points.length === 1) {
    const p = points[0];
    if (shape.kind === "straight") lines = pointStraight(p, shape, overlay);
    else if (shape.kind === "circle") lines = pointCircle(p, shape, overlay);
    else if (shape.kind === "polygon") lines = pointPolygon(p, shape.pts, overlay);
    else return hint();
  } else if (others.length === 2 && points.length === 0) {
    const [s, t] = others;
    if (s.kind === "straight" && t.kind === "straight") lines = twoStraights(s, t, overlay);
    else if (s.kind === "straight" && t.kind === "circle") lines = straightCircle(s, t, overlay);
    else if (s.kind === "circle" && t.kind === "straight") lines = straightCircle(t, s, overlay);
    else if (s.kind === "circle" && t.kind === "circle") lines = twoCircles(s, t, overlay);
    else return hint();
  } else return hint();
  return { title, lines, overlay };
}
