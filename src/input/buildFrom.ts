import { Point, Scene } from "../types";
import { shapeVertices } from "../geometry/shapes";
import { formatNumber } from "./serializeInput";
import { convexHull } from "../algorithms/convexHull";
import { isSimplePolygon } from "../algorithms/polygonArea";
import { isConvexPolygon, polygonCentroid } from "../algorithms/polygonChecks";
import { MAX_TRIANGULATE, triangulate } from "../algorithms/triangulate";
import { minkowskiSum } from "../algorithms/minkowski";
import { edgesOf, halfPlaneIntersection } from "../algorithms/halfPlanes";
import { minEnclosingCircle } from "../algorithms/enclosingCircle";
import { minAreaRectangle } from "../algorithms/calipers";
import { polygonsOf } from "../algorithms/sceneQuery";
import { Out, write } from "../algorithms/transform";
import { MAX_DELAUNAY_POINTS, delaunay, delaunayEdges, voronoi } from "../algorithms/delaunay";
import { pointsOf } from "../algorithms/sceneQuery";

/* NOTE: <<- Summary ->>
 * "Build from…": make new input out of the current tab. Each transformation
 * takes the scene of the tab (and a few numbers) and gives the text of a new
 * case, or says why it cannot. The result stands alone: it is put into a new
 * tab, or in place of this one (Undo brings the old text back). Comments and
 * blank lines are not carried over, since the text is written again.
 */

export type BuildId =
  | "hull"
  | "triangles"
  | "minkowski"
  | "overlap"
  | "centroid"
  | "enclosing"
  | "minrect"
  | "delaunay"
  | "voronoi"
  | "translate"
  | "rotate"
  | "scale"
  | "mirrorX"
  | "mirrorY"
  | "mirrorDiag"
  | "mirrorAnti";

export interface BuildParam {
  key: string;
  label: string;
  default: number;
}

export interface BuildInfo {
  id: BuildId;
  name: string;
  hint: string;
  params?: BuildParam[];
}

export const BUILDS: BuildInfo[] = [
  { id: "hull", name: "Convex hull → polygon", hint: "One polygon through the hull of every vertex in this tab." },
  { id: "triangles", name: "Triangulation → triangles", hint: "The first polygon cut into triangles, one polygon each." },
  { id: "minkowski", name: "Minkowski sum → polygon", hint: "The sum of the first two polygons, which must be convex." },
  { id: "overlap", name: "Overlap of two polygons → polygon", hint: "The common part of the first two convex polygons." },
  { id: "centroid", name: "Centroid → point", hint: "The centre of mass of the first polygon." },
  { id: "enclosing", name: "Smallest enclosing circle → circle", hint: "The smallest circle around every vertex in this tab." },
  { id: "minrect", name: "Minimum-area rectangle → polygon", hint: "The smallest enclosing rectangle of every vertex (it may be turned)." },
  { id: "delaunay", name: "Delaunay triangulation → segments", hint: "Every edge of the Delaunay triangulation of the points, one segment each." },
  { id: "voronoi", name: "Voronoi diagram → segments", hint: "Every edge of the Voronoi diagram of the points, one segment each; edges that go on for ever are cut at a frame." },
  {
    id: "translate",
    name: "Translate",
    hint: "Moves every shape by (dx, dy).",
    params: [
      { key: "dx", label: "dx", default: 1 },
      { key: "dy", label: "dy", default: 1 },
    ],
  },
  {
    id: "rotate",
    name: "Rotate about the origin",
    hint: "Turns every shape counter-clockwise by an angle in degrees. Multiples of 90 stay exact.",
    params: [{ key: "deg", label: "Degrees", default: 90 }],
  },
  {
    id: "scale",
    name: "Scale from the origin",
    hint: "Multiplies every coordinate (and each radius) by a factor. A negative factor also turns the picture over.",
    params: [{ key: "k", label: "Factor", default: 2 }],
  },
  { id: "mirrorX", name: "Reflect over the x axis", hint: "(x, y) becomes (x, −y)." },
  { id: "mirrorY", name: "Reflect over the y axis", hint: "(x, y) becomes (−x, y)." },
  { id: "mirrorDiag", name: "Reflect over y = x", hint: "(x, y) becomes (y, x)." },
  { id: "mirrorAnti", name: "Reflect over y = −x", hint: "(x, y) becomes (−y, −x)." },
];

export type BuildResult =
  | { ok: true; text: string; notes: string[] }
  | { ok: false; error: string };

export const MAX_BUILD_SHAPES = 10000;

const fail = (error: string): BuildResult => ({ ok: false, error });
const fmt = (v: number) => formatNumber(v, 6);
const plain = (p: Point): Point => ({ x: p.x, y: p.y });

const vertices = (scene: Scene): Point[] =>
  scene.shapes.flatMap((s) => shapeVertices(s).map(plain));

/* NOTE: every shape moved point by point; `radius` says what happens to a circle's radius */
function mapScene(scene: Scene, f: (p: Point) => Point, radius: (r: number) => number): Out[] {
  return scene.shapes.map((s): Out => {
    switch (s.kind) {
      case "point":
        return { kind: "pt", p: f(s.p), label: s.label, color: s.color };
      case "segment":
        return { kind: "seg", a: f(s.a), b: f(s.b), label: s.label, color: s.color };
      case "line":
        return { kind: "ln", a: f(s.a), b: f(s.b), label: s.label, color: s.color };
      case "ray":
        return { kind: "ry", a: f(s.a), b: f(s.b), label: s.label, color: s.color };
      case "circle":
        return { kind: "circ", c: f(s.c), r: radius(s.r), label: s.label, color: s.color };
      case "polygon":
        return { kind: "polygon-out", pts: s.pts.map(f), color: s.color };
    }
  });
}

/* NOTE: a rotation by a multiple of 90 degrees is done with exact 0, 1, -1 so
 * whole numbers stay whole */
export function rotator(deg: number): (p: Point) => Point {
  const turns = deg / 90;
  if (Number.isInteger(turns)) {
    const q = ((turns % 4) + 4) % 4;
    return (p) =>
      q === 0 ? { x: p.x, y: p.y } : q === 1 ? { x: -p.y, y: p.x } : q === 2 ? { x: -p.x, y: -p.y } : { x: p.y, y: -p.x };
  }
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return (p) => ({ x: p.x * c - p.y * s, y: p.x * s + p.y * c });
}

const done = (items: Out[], notes: string[] = []): BuildResult => {
  if (items.length > MAX_BUILD_SHAPES) return fail(`The result would have ${items.length} shapes; the limit is ${MAX_BUILD_SHAPES}.`);
  return { ok: true, text: write(items), notes };
};

export function defaultParams(id: BuildId): Record<string, number> {
  const info = BUILDS.find((b) => b.id === id)!;
  return Object.fromEntries((info.params ?? []).map((p) => [p.key, p.default]));
}

export function build(id: BuildId, scene: Scene, params: Record<string, number> = defaultParams(id)): BuildResult {
  if (scene.errors.length > 0) return fail("Fix the errors in the input first.");
  if (scene.shapes.length === 0) return fail("This tab is empty.");
  const info = BUILDS.find((b) => b.id === id)!;
  for (const p of info.params ?? []) {
    if (!Number.isFinite(params[p.key])) return fail(`${p.label}: enter a number.`);
  }
  const polys = polygonsOf(scene);

  switch (id) {
    case "hull": {
      const hull = convexHull(vertices(scene));
      if (hull.length < 3) return fail("Needs at least 3 vertices that are not on one line.");
      return done([{ kind: "polygon-out", pts: hull }], [`${hull.length} vertices`]);
    }
    case "triangles": {
      if (polys.length < 1) return fail("Needs a polygon (G ...).");
      if (polys[0].length > MAX_TRIANGULATE) return fail(`The first polygon has more than ${MAX_TRIANGULATE} vertices.`);
      if (isSimplePolygon(polys[0]) === false) return fail("The first polygon must be simple (its edges cross).");
      const t = triangulate(polys[0]);
      if (!t || t.triangles.length === 0) return fail("Could not triangulate the first polygon.");
      return done(
        t.triangles.map((tri): Out => ({ kind: "polygon-out", pts: [...tri] })),
        [`${t.triangles.length} triangles`],
      );
    }
    case "minkowski": {
      if (polys.length < 2) return fail("Needs two polygons (G ...).");
      if (!isConvexPolygon(polys[0], true).convex || !isConvexPolygon(polys[1], true).convex) {
        return fail("The first two polygons must be convex.");
      }
      const sum = minkowskiSum(polys[0], polys[1]);
      return done([{ kind: "polygon-out", pts: sum }], [`${sum.length} vertices`]);
    }
    case "overlap": {
      if (polys.length < 2) return fail("Needs two polygons (G ...).");
      if (!isConvexPolygon(polys[0], true).convex || !isConvexPolygon(polys[1], true).convex) {
        return fail("The first two polygons must be convex.");
      }
      const reach = Math.max(1, ...[...polys[0], ...polys[1]].flatMap((p) => [Math.abs(p.x), Math.abs(p.y)]));
      const r = halfPlaneIntersection([...edgesOf(polys[0]), ...edgesOf(polys[1])], Math.max(1000, 100 * reach));
      if (r.kind !== "polygon") return fail("The two polygons share no area.");
      return done([{ kind: "polygon-out", pts: r.pts }], [`${r.pts.length} vertices`]);
    }
    case "centroid": {
      if (polys.length < 1) return fail("Needs a polygon (G ...).");
      const c = polygonCentroid(polys[0]);
      if (!c) return fail("The first polygon has area 0, so no centroid.");
      return done([{ kind: "pt", p: c.c }]);
    }
    case "enclosing": {
      const k = minEnclosingCircle(vertices(scene));
      if (!k) return fail("Nothing to enclose.");
      return done([{ kind: "circ", c: k.c, r: k.r }], [`radius ${fmt(k.r)}`]);
    }
    case "minrect": {
      const r = minAreaRectangle(vertices(scene));
      if (!r || r.corners.length < 4) return fail("The vertices are on one line: the rectangle is flat.");
      return done([{ kind: "polygon-out", pts: r.corners }], [`area ${fmt(r.area)}`]);
    }
    case "delaunay":
    case "voronoi": {
      const pts = pointsOf(scene);
      if (pts.length < (id === "delaunay" ? 3 : 2)) return fail(`Needs at least ${id === "delaunay" ? 3 : 2} points.`);
      if (pts.length > MAX_DELAUNAY_POINTS) return fail(`Too many points (the limit is ${MAX_DELAUNAY_POINTS}).`);
      if (id === "delaunay") {
        const edges = delaunayEdges(delaunay(pts));
        if (edges.length === 0) return fail("The points are on one line: no triangles.");
        return done(edges.map(([a, b]): Out => ({ kind: "seg", a, b })), [`${edges.length} edges`]);
      }
      const vd = voronoi(pts);
      if (vd.edges.length === 0) return fail("Needs at least 2 different points.");
      const open = vd.edges.filter((e) => e.infinite).length;
      return done(
        vd.edges.map((e): Out => ({ kind: "seg", a: e.a, b: e.b })),
        [`${vd.edges.length} edges`, ...(open > 0 ? [`${open} unbounded edges cut at a frame`] : [])],
      );
    }
    case "translate": {
      const { dx, dy } = params;
      return done(mapScene(scene, (p) => ({ x: p.x + dx, y: p.y + dy }), (r) => r));
    }
    case "rotate":
      return done(mapScene(scene, rotator(params.deg), (r) => r));
    case "scale": {
      const k = params.k;
      if (k === 0) return fail("The factor cannot be 0.");
      return done(mapScene(scene, (p) => ({ x: p.x * k, y: p.y * k }), (r) => r * Math.abs(k)));
    }
    case "mirrorX":
      return done(mapScene(scene, (p) => ({ x: p.x, y: -p.y }), (r) => r));
    case "mirrorY":
      return done(mapScene(scene, (p) => ({ x: -p.x, y: p.y }), (r) => r));
    case "mirrorDiag":
      return done(mapScene(scene, (p) => ({ x: p.y, y: p.x }), (r) => r));
    case "mirrorAnti":
      return done(mapScene(scene, (p) => ({ x: -p.y, y: -p.x }), (r) => r));
  }
}
