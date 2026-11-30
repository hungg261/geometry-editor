/* NOTE: <<- Summary ->>
 * The input text is the single source of truth. A Scene is always parsed from
 * it; every vertex remembers where its two numbers sit in the text (`ref`) so
 * that dragging can rewrite exactly those two tokens.
 */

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

export interface ParseError {
  line: number; // 0-based
  message: string;
}

export interface Scene {
  shapes: Shape[];
  errors: ParseError[];
}
