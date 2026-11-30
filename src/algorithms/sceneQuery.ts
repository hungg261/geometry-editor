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

/* NOTE: the polygons of the scene, or, when there is none and at least 3
 * points, those points in the order written, as one polygon. The polygon
 * algorithms use this, so a plain list of points can be checked too. */
export const polygonsOrPoints = (scene: Scene): Point[][] => {
  const polys = polygonsOf(scene);
  if (polys.length > 0) return polys;
  const pts = pointsOf(scene);
  return pts.length >= 3 ? [pts] : [];
};

export const pointsActAsPolygon = (scene: Scene): boolean =>
  polygonsOf(scene).length === 0 && pointsOf(scene).length >= 3;

export interface CircleRef {
  c: Point;
  r: number;
  line: number;
}

export const circlesOf = (scene: Scene): CircleRef[] =>
  scene.shapes.flatMap((s) =>
    s.kind === "circle" ? [{ c: { x: s.c.x, y: s.c.y }, r: s.r, line: s.line }] : [],
  );

export interface LineRef {
  kind: "line" | "ray" | "segment";
  a: Point;
  b: Point;
  line: number;
}

/* NOTE: lines, rays and segments: everything that is a straight stretch */
export const straightsOf = (scene: Scene): LineRef[] =>
  scene.shapes.flatMap((s) =>
    s.kind === "line" || s.kind === "ray" || s.kind === "segment"
      ? [
          {
            kind: s.kind,
            a: { x: s.a.x, y: s.a.y },
            b: { x: s.b.x, y: s.b.y },
            line: s.line,
          },
        ]
      : [],
  );
