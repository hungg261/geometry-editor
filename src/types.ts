/* NOTE: <<- Summary ->>
 * The input text is the single source of truth. A Scene is always parsed from
 * it; every vertex remembers where its two numbers sit in the text (`ref`) so
 * that dragging can rewrite exactly those two tokens.
 */

import type { ColorName } from "./state/colors";

export interface Point {
  x: number;
  y: number;
}

// NOTE: 0-based line, and the index of the x token on that line (y is tok + 1)
export interface SrcRef {
  line: number;
  tok: number;
}

export interface Vertex extends Point {
  ref: SrcRef;
}

interface ShapeBase {
  id: number; // index in Scene.shapes
  line: number; // 0-based line where the shape starts
  label?: string;
  color?: ColorName; // `@name` at the end of its line
}

export interface PointShape extends ShapeBase {
  kind: "point";
  p: Vertex;
}

export interface SegmentShape extends ShapeBase {
  kind: "segment";
  a: Vertex;
  b: Vertex;
}

export interface LineShape extends ShapeBase {
  kind: "line";
  a: Vertex;
  b: Vertex;
}

export interface RayShape extends ShapeBase {
  kind: "ray";
  a: Vertex;
  b: Vertex;
}

export interface PolygonShape extends ShapeBase {
  kind: "polygon";
  pts: Vertex[];
}

export interface CircleShape extends ShapeBase {
  kind: "circle";
  c: Vertex;
  r: number;
}

export type Shape =
  | PointShape
  | SegmentShape
  | LineShape
  | RayShape
  | PolygonShape
  | CircleShape;

export type ShapeKind = Shape["kind"];

/* NOTE: what an algorithm draws on top of the scene; plain data so that the
 * renderer, the SVG export and the tests all read the same thing */
export type OverlayColor = "accent" | "good" | "bad" | "muted";

export interface Overlay {
  // NOTE: `bare` draws only the label, without the ring around the point
  points: {
    p: Point;
    color: OverlayColor;
    label?: string;
    bare?: boolean;
  }[];
  segments: { a: Point; b: Point; color: OverlayColor; dashed?: boolean }[];
  polygons: { pts: Point[]; color: OverlayColor; fill?: boolean }[];
  circles: { c: Point; r: number; color: OverlayColor; dashed?: boolean }[];
  // NOTE: drawn faint: whole lines through a and b, and curves y = poly(x)
  lines?: { a: Point; b: Point; color: OverlayColor }[];
  graphs?: { coeffs: number[]; color: OverlayColor }[]; // coeffs[k] is the factor of x^k
}

export const emptyOverlay = (): Overlay => ({
  points: [],
  segments: [],
  polygons: [],
  circles: [],
});

/* NOTE: several overlays drawn together */
export const mergeOverlays = (...list: (Overlay | undefined)[]): Overlay => {
  const out = emptyOverlay();
  for (const o of list) {
    if (!o) continue;
    out.points.push(...o.points);
    out.segments.push(...o.segments);
    out.polygons.push(...o.polygons);
    out.circles.push(...o.circles);
    if (o.lines?.length) (out.lines ??= []).push(...o.lines);
    if (o.graphs?.length) (out.graphs ??= []).push(...o.graphs);
  }
  return out;
};

export interface ParseError {
  line: number; // 0-based
  message: string;
}

export interface Scene {
  shapes: Shape[];
  errors: ParseError[];
}
