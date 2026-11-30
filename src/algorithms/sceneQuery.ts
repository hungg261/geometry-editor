import { Point, Scene } from "../types";

/* NOTE: the parts of a scene that algorithms read, as plain points (the
 * source references are dropped so results compare and print cleanly) */

export const pointsOf = (scene: Scene): Point[] =>
  scene.shapes.flatMap((s) => (s.kind === "point" ? [{ x: s.p.x, y: s.p.y }] : []));

export const polygonsOf = (scene: Scene): Point[][] =>
  scene.shapes.flatMap((s) =>
    s.kind === "polygon" ? [s.pts.map((p) => ({ x: p.x, y: p.y }))] : [],
  );

export interface SegmentRef {
  a: Point;
  b: Point;
  line: number; // 0-based source line, to tell the user which one
}

export const segmentsOf = (scene: Scene): SegmentRef[] =>
  scene.shapes.flatMap((s) =>
    s.kind === "segment"
      ? [{ a: { x: s.a.x, y: s.a.y }, b: { x: s.b.x, y: s.b.y }, line: s.line }]
      : [],
  );
