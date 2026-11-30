import { Point, Scene, Shape, Vertex } from "../types";

/* NOTE: every vertex that can be dragged, in drawing order */
export function shapeVertices(s: Shape): Vertex[] {
  switch (s.kind) {
    case "point":
      return [s.p];
    case "segment":
    case "line":
    case "ray":
      return [s.a, s.b];
    case "polygon":
      return s.pts;
    case "circle":
      return [s.c];
  }
}

/* NOTE: dragging an end of a line or ray onto its other end would make an
 * invalid shape (the text would no longer parse); such a move is refused */
export function degenerateMove(s: Shape, vertex: number, p: Point): boolean {
  if (s.kind !== "line" && s.kind !== "ray") return false;
  const other = vertex === 0 ? s.b : s.a;
  return other.x === p.x && other.y === p.y;
}

export function allVertices(scene: Scene): Vertex[] {
  return scene.shapes.flatMap(shapeVertices);
}

export interface BBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/* NOTE: bounding box of everything that has a finite extent (a line or ray
 * only contributes its two defining points); null for an empty scene */
export function sceneBBox(scene: Scene): BBox | null {
  let box: BBox | null = null;
  const grow = (x: number, y: number) => {
    if (box === null) box = { minX: x, minY: y, maxX: x, maxY: y };
    else {
      box.minX = Math.min(box.minX, x);
      box.minY = Math.min(box.minY, y);
      box.maxX = Math.max(box.maxX, x);
      box.maxY = Math.max(box.maxY, y);
    }
  };
  for (const s of scene.shapes) {
    for (const v of shapeVertices(s)) grow(v.x, v.y);
    if (s.kind === "circle") {
      grow(s.c.x - s.r, s.c.y - s.r);
      grow(s.c.x + s.r, s.c.y + s.r);
    }
  }
  return box;
}

export const toPoint = (v: Point): Point => ({ x: v.x, y: v.y });
