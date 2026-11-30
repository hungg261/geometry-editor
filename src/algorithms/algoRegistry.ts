import { Overlay, Point, Scene, emptyOverlay } from "../types";
import { formatNumber } from "../input/serializeInput";
import { allInts, dist } from "../geometry/vec";
import { convexHull, perimeter, signedArea2 } from "./convexHull";
import { isSimplePolygon, polygonArea } from "./polygonArea";
import { firstCrossing, fraction, isConvexPolygon, polygonCentroid } from "./polygonChecks";
import { MAX_TRIANGULATE, triangulate } from "./triangulate";
import { isLatticePolygon, latticePointsIn, pick } from "./pick";
import { minkowskiSum } from "./minkowski";
import { diameter, minAreaRectangle, width } from "./calipers";
import { inCircle, minEnclosingCircle } from "./enclosingCircle";
import { cutConvex, edgesOf, halfPlaneIntersection } from "./halfPlanes";
import { MAX_DELAUNAY_POINTS, delaunay, delaunayEdges, voronoi } from "./delaunay";
import { circleCircle, circleLine, commonTangents, tangentsFromPoint } from "./circleOps";
import {
  counterClockwise,
  hullAsPoints,
  hullAsPolygon,
  hullOf,
  mapPolygons,
  sortByAngle,
  splitPolygon,
  trianglesOf,
} from "./transform";
import { pointInPolygon } from "./pointInPolygon";
import { closestPair } from "./closestPair";
import { MAX_SEGMENTS, segmentCrossings } from "./segmentIntersections";
import {
  circlesOf,
  pointsActAsPolygon,
  pointsOf,
  polygonsOf,
  polygonsOrPoints,
  segmentsOf,
  straightsOf,
} from "./sceneQuery";

/* NOTE: <<- Summary ->>
 * Every algorithm of the "Algos" tab described as data, so the panel can group,
 * search and strike them through, and the canvas can draw their overlays. An
 * algorithm that would show nothing for the current scene has a `gate` that
 * says why; the panel strikes it through instead of silently doing nothing.
 */

export type AlgoId =
  | "hull"
  | "area"
  | "pip"
  | "closest"
  | "intersections"
  | "convexity"
  | "simplicity"
  | "centroid"
  | "triangulation"
  | "pick"
  | "minkowski"
  | "diameter"
  | "width"
  | "minrect"
  | "enclosing"
  | "circleLine"
  | "circleCircle"
  | "pointTangents"
  | "commonTangents"
  | "halfPlanes"
  | "cutPolygon"
  | "convexIntersection"
  | "delaunay"
  | "voronoi";
export type GroupId = "hulls" | "pairs" | "polygon" | "calipers" | "circles" | "clipping" | "delaunay";

export const GROUPS: { id: GroupId; name: string }[] = [
  { id: "hulls", name: "Hulls & polygons" },
  { id: "pairs", name: "Pairs & intersections" },
  { id: "polygon", name: "Polygon checks" },
  { id: "calipers", name: "Rotating calipers" },
  { id: "circles", name: "Circles" },
  { id: "clipping", name: "Half-planes & clipping" },
  { id: "delaunay", name: "Delaunay & Voronoi" },
];

export interface AlgoOptions {
  hullKeepCollinear: boolean;
  convexAllowCollinear: boolean;
}

export const DEFAULT_ALGO_OPTIONS: AlgoOptions = {
  hullKeepCollinear: false,
  convexAllowCollinear: false,
};

export interface AlgoResult {
  overlay: Overlay;
  title?: string; // short result written next to the name, e.g. "h=5"
  lines: string[]; // longer explanation under the toggle
}

/* NOTE: a button under the result that rewrites the input (see transform.ts) */
export interface AlgoAction {
  label: string;
  hint: string;
  apply: (scene: Scene, options: AlgoOptions) => string;
}

export interface AlgoEntry {
  id: AlgoId;
  group: GroupId;
  name: string;
  keywords: string[];
  // NOTE: undefined = usable; otherwise the reason it cannot show anything
  gate: (scene: Scene) => string | undefined;
  option?: { key: keyof AlgoOptions; label: string };
  // NOTE: reads the points as a polygon when there is no polygon (see sceneQuery)
  pointsAsPolygon?: boolean;
  actions?: AlgoAction[];
  run: (scene: Scene, options: AlgoOptions) => AlgoResult;
}

const fmt = (v: number) => formatNumber(v, 6);
const pt = (p: Point) => `(${formatNumber(p.x, 4)}, ${formatNumber(p.y, 4)})`;
const MAX_LISTED = 30;
const MAX_CIRCLES = 300; // all pairs are tried
const MAX_CIRCLE_PAIRS = 20000;
const NEEDS_POLY = "Needs a polygon (G ...) or at least 3 points";
const POINTS_NOTE = "no polygon in the input: the points, in order, are read as one polygon";

export const ALGOS: AlgoEntry[] = [
  {
    id: "hull",
    group: "hulls",
    actions: [
      {
        label: "Keep only hull points",
        hint: "Replace the points by the hull points, counter-clockwise",
        apply: (sc, o) => hullAsPoints(sc, pointsOf(sc), o.hullKeepCollinear),
      },
      {
        label: "Hull as polygon",
        hint: "Replace the points by one polygon (G) through the hull",
        apply: (sc, o) => hullAsPolygon(sc, pointsOf(sc), o.hullKeepCollinear),
      },
    ],
    name: "Convex hull",
    keywords: ["hull", "convex", "andrew", "graham", "monotone", "boundary"],
    gate: (s) => (pointsOf(s).length < 1 ? "Needs at least one point" : undefined),
    option: { key: "hullKeepCollinear", label: "Keep collinear points" },
    run: (scene, opts) => {
      const hull = convexHull(pointsOf(scene), opts.hullKeepCollinear);
      const overlay = emptyOverlay();
      overlay.polygons.push({ pts: hull, color: "accent", fill: true });
      for (const p of hull) overlay.points.push({ p, color: "accent" });
      const lines = [`${hull.length} ${hull.length === 1 ? "vertex" : "vertices"} on the hull`];
      if (hull.length === 2) lines.push(`length = ${fmt(dist(hull[0], hull[1]))}`);
      if (hull.length >= 3) {
        const a2 = Math.abs(signedArea2(hull));
        lines.push(`perimeter = ${fmt(perimeter(hull))}`);
        lines.push(allInts(hull) ? `2S = ${a2}` : `S = ${fmt(a2 / 2)}`);
      }
      return { overlay, title: `h=${hull.length}`, lines };
    },
  },
  {
    id: "area",
    group: "hulls",
    actions: [
      {
        label: "Make counter-clockwise",
        hint: "Reverse every clockwise polygon (or the point list)",
        apply: (sc) => mapPolygons(sc, counterClockwise),
      },
    ],
    pointsAsPolygon: true,
    name: "Polygon area",
    keywords: ["area", "polygon", "shoelace", "orientation", "cw", "ccw", "simple"],
    gate: (s) => (polygonsOrPoints(s).length < 1 ? NEEDS_POLY : undefined),
    run: (scene) => {
      const polys = polygonsOrPoints(scene);
      const overlay = emptyOverlay();
      const lines: string[] = [];
      let title = "";
      polys.forEach((pts, i) => {
        const info = polygonArea(pts);
        const value = info.integer
          ? `2S=${Math.abs(info.area2)}`
          : `S=${fmt(Math.abs(info.area2) / 2)}`;
        overlay.polygons.push({ pts, color: "accent" });
        overlay.points.push({ p: info.centroid, color: "accent", label: value, bare: true });
        const notes = [info.orientation.toUpperCase()];
        if (info.simple === false) notes.push("edges cross: signed sum");
        lines.push(`#${i + 1}: ${value}, ${notes.join(", ")}`);
        if (i === 0) title = value;
      });
      return {
        overlay,
        title: polys.length === 1 ? title : `${polys.length} polygons`,
        lines: lines.slice(0, MAX_LISTED),
      };
    },
  },
  {
    id: "pip",
    group: "hulls",
    name: "Point in polygon",
    keywords: ["inside", "outside", "contains", "winding", "ray", "boundary"],
    gate: (s) =>
      polygonsOf(s).length < 1
        ? "Needs a polygon (G ...)"
        : pointsOf(s).length < 1
          ? "Needs at least one point"
          : undefined,
    run: (scene) => {
      const poly = polygonsOf(scene)[0];
      const overlay = emptyOverlay();
      const count = { in: 0, on: 0, out: 0 };
      const lines: string[] = [`against the first polygon (${poly.length} vertices)`];
      const color = { in: "good", on: "accent", out: "bad" } as const;
      for (const p of pointsOf(scene)) {
        const w = pointInPolygon(p, poly);
        count[w]++;
        overlay.points.push({ p, color: color[w], label: w });
        if (lines.length <= MAX_LISTED) lines.push(`${pt(p)}: ${w}`);
      }
      return {
        overlay,
        title: `in=${count.in} on=${count.on} out=${count.out}`,
        lines,
      };
    },
  },
  {
    id: "closest",
    group: "pairs",
    name: "Closest pair",
    keywords: ["closest", "nearest", "distance", "divide", "conquer"],
    gate: (s) => (pointsOf(s).length < 2 ? "Needs at least 2 points" : undefined),
    run: (scene) => {
      const r = closestPair(pointsOf(scene))!;
      const overlay = emptyOverlay();
      overlay.segments.push({ a: r.a, b: r.b, color: "good" });
      overlay.points.push({ p: r.a, color: "good" }, { p: r.b, color: "good" });
      const d = Math.sqrt(r.d2);
      const lines = [`d = ${fmt(d)}`];
      if (allInts([r.a, r.b])) lines.push(`d² = ${r.d2}`);
      lines.push(`between ${pt(r.a)} and ${pt(r.b)}`);
      return { overlay, title: `d=${fmt(d)}`, lines };
    },
  },
  {
    id: "intersections",
    group: "pairs",
    name: "Segment intersections",
    keywords: ["intersect", "cross", "segments", "touch", "overlap", "sweep"],
    gate: (s) => (segmentsOf(s).length < 2 ? "Needs at least 2 segments (S ...)" : undefined),
    run: (scene) => {
      const segs = segmentsOf(scene);
      if (segs.length > MAX_SEGMENTS) {
        return {
          overlay: emptyOverlay(),
          title: "too many",
          lines: [`${segs.length} segments; the limit is ${MAX_SEGMENTS}`],
        };
      }
      const r = segmentCrossings(segs);
      const overlay = emptyOverlay();
      for (const p of r.points) overlay.points.push({ p, color: "bad" });
      for (const o of r.overlaps) overlay.segments.push({ a: o.a, b: o.b, color: "bad" });
      const lines = [
        `${r.pairs} ${r.pairs === 1 ? "pair meets" : "pairs meet"}`,
        `${r.points.length} distinct ${r.points.length === 1 ? "point" : "points"}`,
      ];
      if (r.overlaps.length > 0) lines.push(`${r.overlaps.length} overlapping`);
      for (const [i, j] of r.pairList.slice(0, MAX_LISTED)) {
        lines.push(`line ${segs[i].line + 1} × line ${segs[j].line + 1}`);
      }
      return { overlay, title: `k=${r.pairs}`, lines };
    },
  },
  {
    id: "convexity",
    group: "polygon",
    actions: [
      {
        label: "Make it convex",
        hint: "Keep only the vertices on the hull, counter-clockwise",
        apply: (sc) => mapPolygons(sc, hullOf),
      },
    ],
    pointsAsPolygon: true,
    name: "Is it convex?",
    keywords: ["convex", "concave", "reflex", "turn", "polygon", "check"],
    gate: (s) => (polygonsOrPoints(s).length < 1 ? NEEDS_POLY : undefined),
    option: { key: "convexAllowCollinear", label: "Allow collinear vertices" },
    run: (scene, opts) => {
      const polys = polygonsOrPoints(scene);
      const overlay = emptyOverlay();
      const lines: string[] = [];
      let yes = 0;
      polys.forEach((pts, i) => {
        const r = isConvexPolygon(pts, opts.convexAllowCollinear);
        if (r.convex) yes++;
        overlay.polygons.push({ pts, color: r.convex ? "good" : "bad" });
        if (i < MAX_LISTED) {
          lines.push(`#${i + 1}: ${r.convex ? "convex" : "not convex"} (${r.why})`);
        }
      });
      const title =
        polys.length === 1 ? (yes ? "convex" : "not convex") : `${yes}/${polys.length} convex`;
      return { overlay, title, lines };
    },
  },
  {
    id: "simplicity",
    group: "polygon",
    actions: [
      {
        label: "Reorder by angle",
        hint: "Sort the vertices by angle around their average; the result is simple",
        apply: (sc) => mapPolygons(sc, sortByAngle),
      },
    ],
    pointsAsPolygon: true,
    name: "Is it simple?",
    keywords: ["simple", "self", "intersect", "crossing", "polygon", "check"],
    gate: (s) => (polygonsOrPoints(s).length < 1 ? NEEDS_POLY : undefined),
    run: (scene) => {
      const polys = polygonsOrPoints(scene);
      const overlay = emptyOverlay();
      const lines: string[] = [];
      let yes = 0;
      polys.forEach((pts, i) => {
        const simple = isSimplePolygon(pts);
        if (simple === null) {
          lines.push(`#${i + 1}: too many vertices to check (${pts.length})`);
          return;
        }
        if (simple) yes++;
        overlay.polygons.push({ pts, color: simple ? "good" : "bad" });
        let note = "simple";
        if (!simple) {
          const hit = firstCrossing(pts);
          note = hit ? `edges from vertex ${hit[0]} and ${hit[1]} meet` : "not simple";
          if (hit) {
            const n = pts.length;
            for (const k of hit) {
              overlay.segments.push({ a: pts[k - 1], b: pts[k % n], color: "bad" });
            }
          }
        }
        if (i < MAX_LISTED) lines.push(`#${i + 1}: ${note}`);
      });
      const title =
        polys.length === 1 ? (yes ? "simple" : "not simple") : `${yes}/${polys.length} simple`;
      return { overlay, title, lines };
    },
  },
  {
    id: "centroid",
    group: "polygon",
    pointsAsPolygon: true,
    name: "Centroid",
    keywords: ["centroid", "centre", "center", "mass", "polygon"],
    gate: (s) => (polygonsOrPoints(s).length < 1 ? NEEDS_POLY : undefined),
    run: (scene) => {
      const polys = polygonsOrPoints(scene);
      const overlay = emptyOverlay();
      const lines: string[] = [];
      let title = "";
      polys.forEach((pts, i) => {
        const r = polygonCentroid(pts);
        if (!r) {
          if (i < MAX_LISTED) lines.push(`#${i + 1}: undefined (area 0)`);
          return;
        }
        overlay.points.push({ p: r.c, color: "accent", label: pt(r.c) });
        const exact = r.exact
          ? ` = (${fraction(r.exact.nx, r.exact.den)}, ${fraction(r.exact.ny, r.exact.den)})`
          : "";
        if (i < MAX_LISTED) lines.push(`#${i + 1}: ${pt(r.c)}${exact}`);
        if (i === 0) title = pt(r.c);
      });
      return {
        overlay,
        title: polys.length === 1 ? title || "undefined" : `${polys.length} polygons`,
        lines,
      };
    },
  },
  {
    id: "triangulation",
    group: "polygon",
    actions: [
      {
        label: "Replace with triangles",
        hint: "Replace the first polygon by its triangles",
        apply: (sc) => splitPolygon(sc, trianglesOf),
      },
    ],
    pointsAsPolygon: true,
    name: "Triangulation",
    keywords: ["triangulate", "triangles", "ear", "clipping", "diagonal", "polygon"],
    gate: (s) => {
      const polys = polygonsOrPoints(s);
      if (polys.length < 1) return NEEDS_POLY;
      const first = polys[0];
      if (first.length > MAX_TRIANGULATE) {
        return `The first polygon has more than ${MAX_TRIANGULATE} vertices`;
      }
      if (isSimplePolygon(first) === false) return "The first polygon must be simple";
      return undefined;
    },
    run: (scene) => {
      const poly = polygonsOrPoints(scene)[0];
      const overlay = emptyOverlay();
      const t = triangulate(poly);
      if (!t) return { overlay, title: "failed", lines: ["no ear found"] };
      overlay.polygons.push({ pts: poly, color: "accent" });
      for (const [a, b] of t.diagonals) {
        overlay.segments.push({ a, b, color: "accent", dashed: true });
      }
      const lines = [
        "of the first polygon, by ear clipping",
        `${t.triangles.length} triangles, ${t.diagonals.length} diagonals`,
      ];
      if (t.skipped > 0) lines.push(`${t.skipped} collinear vertices skipped`);
      return { overlay, title: `${t.triangles.length} triangles`, lines };
    },
  },
  {
    id: "pick",
    group: "polygon",
    pointsAsPolygon: true,
    name: "Lattice points (Pick)",
    keywords: ["pick", "lattice", "integer", "boundary", "interior", "grid", "points"],
    gate: (s) => {
      const polys = polygonsOrPoints(s);
      if (polys.length < 1) return NEEDS_POLY;
      if (!isLatticePolygon(polys[0])) return "The first polygon needs whole-number vertices";
      if (isSimplePolygon(polys[0]) === false) return "The first polygon must be simple";
      return undefined;
    },
    run: (scene) => {
      const poly = polygonsOrPoints(scene)[0];
      const info = pick(poly);
      const overlay = emptyOverlay();
      overlay.polygons.push({ pts: poly, color: "accent" });
      const xs = poly.map((p) => p.x);
      const ys = poly.map((p) => p.y);
      const box =
        (Math.max(...xs) - Math.min(...xs) + 1) * (Math.max(...ys) - Math.min(...ys) + 1);
      const lines = [
        "of the first polygon",
        `2S = ${info.area2}`,
        `B = ${info.boundary} on the boundary`,
        `I = ${info.interior} inside`,
      ];
      if (box <= 10000) {
        for (const p of latticePointsIn(poly)) {
          overlay.points.push({ p, color: "muted", bare: true, label: "·" });
        }
      } else {
        lines.push("too large to draw the points");
      }
      return { overlay, title: `I=${info.interior} B=${info.boundary}`, lines };
    },
  },
  {
    id: "minkowski",
    group: "polygon",
    name: "Minkowski sum",
    keywords: ["minkowski", "sum", "convex", "polygon", "add"],
    gate: (s) => {
      const polys = polygonsOf(s);
      if (polys.length < 2) return "Needs two polygons (G ...)";
      if (!isConvexPolygon(polys[0], true).convex || !isConvexPolygon(polys[1], true).convex) {
        return "The first two polygons must be convex";
      }
      return undefined;
    },
    run: (scene) => {
      const [a, b] = polygonsOf(scene);
      const sum = minkowskiSum(a, b);
      const overlay = emptyOverlay();
      overlay.polygons.push({ pts: sum, color: "accent", fill: true });
      const a2 = Math.abs(signedArea2(sum));
      const lines = [
        "of the first two polygons",
        `${sum.length} vertices`,
        allInts(sum) ? `2S = ${a2}` : `S = ${fmt(a2 / 2)}`,
      ];
      return { overlay, title: `${sum.length} vertices`, lines };
    },
  },
  {
    id: "diameter",
    group: "calipers",
    name: "Diameter (farthest pair)",
    keywords: ["diameter", "farthest", "furthest", "antipodal", "calipers", "pair"],
    gate: (s) => (pointsOf(s).length < 2 ? "Needs at least 2 points" : undefined),
    run: (scene) => {
      const r = diameter(pointsOf(scene))!;
      const overlay = emptyOverlay();
      overlay.segments.push({ a: r.a, b: r.b, color: "bad" });
      overlay.points.push({ p: r.a, color: "bad" }, { p: r.b, color: "bad" });
      const d = Math.sqrt(r.d2);
      const lines = [`d = ${fmt(d)}`];
      if (allInts([r.a, r.b])) lines.push(`d² = ${r.d2}`);
      lines.push(`between ${pt(r.a)} and ${pt(r.b)}`);
      return { overlay, title: `d=${fmt(d)}`, lines };
    },
  },
  {
    id: "width",
    group: "calipers",
    name: "Width",
    keywords: ["width", "thickness", "narrowest", "strip", "calipers", "parallel"],
    gate: (s) => (pointsOf(s).length < 2 ? "Needs at least 2 points" : undefined),
    run: (scene) => {
      const r = width(pointsOf(scene))!;
      const overlay = emptyOverlay();
      overlay.segments.push({ a: r.edgeA, b: r.edgeB, color: "good" });
      overlay.segments.push({ a: r.apex, b: r.foot, color: "good", dashed: true });
      overlay.points.push({ p: r.apex, color: "good" });
      const lines = [`w = ${fmt(r.width)}`];
      if (allInts([r.edgeA, r.edgeB, r.apex])) lines.push(`w² = ${r.w2num}/${r.w2den}`);
      lines.push(`from the hull edge ${pt(r.edgeA)} to ${pt(r.edgeB)}`);
      return { overlay, title: `w=${fmt(r.width)}`, lines };
    },
  },
  {
    id: "minrect",
    group: "calipers",
    name: "Minimum-area rectangle",
    keywords: ["rectangle", "bounding", "box", "minimum", "area", "oriented", "calipers"],
    gate: (s) => (pointsOf(s).length < 2 ? "Needs at least 2 points" : undefined),
    run: (scene) => {
      const r = minAreaRectangle(pointsOf(scene))!;
      const overlay = emptyOverlay();
      if (r.corners.length >= 3) overlay.polygons.push({ pts: r.corners, color: "accent" });
      else if (r.corners.length === 2) {
        overlay.segments.push({ a: r.corners[0], b: r.corners[1], color: "accent" });
      }
      const lines = [`S = ${fmt(r.area)}`];
      if (allInts([r.edgeA, r.edgeB]) && r.areaNum % r.areaDen !== 0) {
        lines.push(`S = ${r.areaNum}/${r.areaDen}`);
      }
      if (r.corners.length >= 3) {
        lines.push(`one side lies on the hull edge ${pt(r.edgeA)} to ${pt(r.edgeB)}`);
      } else lines.push("flat: the points are on one line");
      return { overlay, title: `S=${fmt(r.area)}`, lines };
    },
  },
  {
    id: "enclosing",
    group: "circles",
    name: "Smallest enclosing circle",
    keywords: ["circle", "enclosing", "smallest", "minimum", "welzl", "bounding", "disk"],
    gate: (s) => (pointsOf(s).length < 1 ? "Needs at least one point" : undefined),
    run: (scene) => {
      const pts = pointsOf(scene);
      const k = minEnclosingCircle(pts)!;
      const overlay = emptyOverlay();
      overlay.circles.push({ c: k.c, r: k.r, color: "accent" });
      overlay.points.push({ p: k.c, color: "accent", label: pt(k.c) });
      // NOTE: the points that hold the circle up lie on it
      const on = pts.filter(
        (p) => inCircle(k, p) && Math.hypot(p.x - k.c.x, p.y - k.c.y) >= k.r * (1 - 1e-9) - 1e-9,
      );
      for (const p of on) overlay.points.push({ p, color: "good" });
      const lines = [
        `r = ${fmt(k.r)}`,
        `centre ${pt(k.c)}`,
        `${on.length} ${on.length === 1 ? "point" : "points"} on the circle`,
      ];
      return { overlay, title: `r=${fmt(k.r)}`, lines };
    },
  },
  {
    id: "circleLine",
    group: "circles",
    name: "Circle & line intersections",
    keywords: ["circle", "line", "ray", "segment", "intersect", "secant", "tangent", "cross"],
    gate: (s) =>
      circlesOf(s).length < 1 || straightsOf(s).length < 1
        ? "Needs a circle (C ...) and a line, ray or segment"
        : undefined,
    run: (scene) => {
      const circles = circlesOf(scene);
      const straights = straightsOf(scene);
      if (circles.length * straights.length > MAX_CIRCLE_PAIRS) {
        return {
          overlay: emptyOverlay(),
          title: "too many",
          lines: [`${circles.length} circles x ${straights.length} lines; the limit is ${MAX_CIRCLE_PAIRS} pairs`],
        };
      }
      const overlay = emptyOverlay();
      const lines: string[] = [];
      let points = 0;
      let tangents = 0;
      for (const k of circles) {
        for (const l of straights) {
          const hit = circleLine(k, l);
          if (hit.points.length === 0) continue;
          points += hit.points.length;
          if (hit.tangent) tangents++;
          for (const p of hit.points) overlay.points.push({ p, color: hit.tangent ? "good" : "bad" });
          if (lines.length < MAX_LISTED) {
            lines.push(
              `line ${k.line + 1} x line ${l.line + 1}: ${hit.tangent ? "tangent at" : hit.points.length === 1 ? "1 point" : "2 points"} ${hit.points.map(pt).join(", ")}`,
            );
          }
        }
      }
      lines.unshift(`${points} ${points === 1 ? "point" : "points"}, ${tangents} tangent`);
      return { overlay, title: `${points} pts`, lines };
    },
  },
  {
    id: "circleCircle",
    group: "circles",
    name: "Circle & circle intersections",
    keywords: ["circle", "circles", "intersect", "overlap", "tangent", "touch", "radical"],
    gate: (s) => (circlesOf(s).length < 2 ? "Needs at least 2 circles (C ...)" : undefined),
    run: (scene) => {
      const circles = circlesOf(scene);
      if (circles.length > MAX_CIRCLES) {
        return {
          overlay: emptyOverlay(),
          title: "too many",
          lines: [`${circles.length} circles; the limit is ${MAX_CIRCLES}`],
        };
      }
      const overlay = emptyOverlay();
      const lines: string[] = [];
      let points = 0;
      const counts: Record<string, number> = {};
      const words: Record<string, string> = {
        same: "the same circle",
        apart: "apart",
        "touch-outside": "touch outside",
        cross: "cross",
        "touch-inside": "touch inside",
        inside: "one inside the other",
      };
      for (let i = 0; i < circles.length; i++) {
        for (let j = i + 1; j < circles.length; j++) {
          const hit = circleCircle(circles[i], circles[j]);
          counts[hit.relation] = (counts[hit.relation] ?? 0) + 1;
          points += hit.points.length;
          for (const p of hit.points) {
            overlay.points.push({ p, color: hit.relation === "cross" ? "bad" : "good" });
          }
          if (hit.relation !== "apart" && hit.relation !== "inside" && lines.length < MAX_LISTED) {
            const where = hit.points.length > 0 ? ` at ${hit.points.map(pt).join(", ")}` : "";
            lines.push(`line ${circles[i].line + 1} and line ${circles[j].line + 1}: ${words[hit.relation]}${where}`);
          }
        }
      }
      const summary = Object.entries(counts).map(([k, n]) => `${n} ${words[k]}`);
      lines.unshift(`${points} ${points === 1 ? "point" : "points"}`, ...summary);
      return { overlay, title: `${points} pts`, lines };
    },
  },
  {
    id: "pointTangents",
    group: "circles",
    name: "Tangents from points",
    keywords: ["tangent", "point", "circle", "touch", "outside"],
    gate: (s) =>
      circlesOf(s).length < 1
        ? "Needs a circle (C ...)"
        : pointsOf(s).length < 1
          ? "Needs at least one point"
          : undefined,
    run: (scene) => {
      const k = circlesOf(scene)[0];
      const overlay = emptyOverlay();
      overlay.circles.push({ c: k.c, r: k.r, color: "muted" });
      const lines = [`to the first circle (line ${k.line + 1})`];
      let count = 0;
      for (const p of pointsOf(scene)) {
        const ts = tangentsFromPoint(p, k);
        count += ts.length;
        for (const t of ts) {
          overlay.segments.push({ a: t.from, b: t.to, color: "accent" });
          overlay.points.push({ p: t.to, color: "good", bare: true, label: "·" });
        }
        if (lines.length <= MAX_LISTED) {
          lines.push(`${pt(p)}: ${ts.length === 0 ? "inside, none" : ts.length === 1 ? "on the circle, 1" : "2"}`);
        }
      }
      return { overlay, title: `${count} tangents`, lines };
    },
  },
  {
    id: "commonTangents",
    group: "circles",
    name: "Common tangents",
    keywords: ["tangent", "common", "circles", "outer", "inner", "external", "internal"],
    gate: (s) => (circlesOf(s).length < 2 ? "Needs at least 2 circles (C ...)" : undefined),
    run: (scene) => {
      const [a, b] = circlesOf(scene);
      const ts = commonTangents(a, b);
      const overlay = emptyOverlay();
      overlay.circles.push({ c: a.c, r: a.r, color: "muted" }, { c: b.c, r: b.r, color: "muted" });
      for (const t of ts) {
        overlay.segments.push({ a: t.from, b: t.to, color: "accent" });
        overlay.points.push({ p: t.from, color: "good", bare: true, label: "·" });
        overlay.points.push({ p: t.to, color: "good", bare: true, label: "·" });
      }
      const lines = [`of the first two circles (lines ${a.line + 1} and ${b.line + 1})`];
      lines.push(ts.length === 0 ? "none: one circle is inside the other" : `${ts.length} common tangents`);
      return { overlay, title: `${ts.length} tangents`, lines };
    },
  },
  {
    id: "halfPlanes",
    group: "clipping",
    name: "Half-plane intersection",
    keywords: ["half", "plane", "halfplane", "intersection", "feasible", "region", "lines", "left"],
    gate: (s) =>
      straightsOf(s).filter((l) => l.kind === "line").length < 1
        ? "Needs at least one line (L ...)"
        : undefined,
    run: (scene) => {
      const ls = straightsOf(scene).filter((l) => l.kind === "line");
      const hps = ls.map((l) => ({ p: l.a, d: { x: l.b.x - l.a.x, y: l.b.y - l.a.y } }));
      const reach = Math.max(1, ...ls.flatMap((l) => [l.a.x, l.a.y, l.b.x, l.b.y].map(Math.abs)));
      const frame = Math.max(1000, 100 * reach);
      const r = halfPlaneIntersection(hps, frame);
      const overlay = emptyOverlay();
      const lines = [`the left of each of ${ls.length} ${ls.length === 1 ? "line" : "lines"} (L a b, going a to b)`];
      let title = "empty";
      if (r.kind === "polygon") {
        overlay.polygons.push({ pts: r.pts, color: "good", fill: true });
        for (const p of r.pts) overlay.points.push({ p, color: "good", bare: true, label: "·" });
        if (r.unbounded) {
          title = "unbounded";
          lines.push(`unbounded: drawn up to the frame at +-${fmt(frame)}`);
        } else {
          title = `k=${r.pts.length}`;
          lines.push(`${r.pts.length} vertices`, `S = ${fmt(Math.abs(signedArea2(r.pts)) / 2)}`);
        }
      } else if (r.kind === "segment") {
        overlay.segments.push({ a: r.pts[0], b: r.pts[1], color: "good" });
        title = "segment";
        lines.push("a segment: no area", `from ${pt(r.pts[0])} to ${pt(r.pts[1])}`);
      } else if (r.kind === "point") {
        overlay.points.push({ p: r.pts[0], color: "good" });
        title = "point";
        lines.push(`a single point ${pt(r.pts[0])}`);
      } else lines.push("no point satisfies all of them");
      return { overlay, title, lines };
    },
  },
  {
    id: "cutPolygon",
    group: "clipping",
    name: "Cut polygon by a line",
    keywords: ["cut", "split", "clip", "polygon", "line", "halves", "convex"],
    gate: (s) => {
      const polys = polygonsOf(s);
      if (polys.length < 1) return "Needs a convex polygon (G ...)";
      if (straightsOf(s).filter((l) => l.kind === "line").length < 1) return "Needs a line (L ...)";
      if (!isConvexPolygon(polys[0], true).convex) return "The first polygon must be convex";
      return undefined;
    },
    run: (scene) => {
      const poly = polygonsOf(scene)[0];
      const l = straightsOf(scene).filter((x) => x.kind === "line")[0];
      const { left, right } = cutConvex(poly, l.a, l.b);
      const area = (v: Point[]) => Math.abs(signedArea2(v)) / 2;
      const overlay = emptyOverlay();
      if (left.length) overlay.polygons.push({ pts: left, color: "good", fill: true });
      if (right.length) overlay.polygons.push({ pts: right, color: "muted", fill: true });
      const lines = [
        `the first polygon cut by the first line (line ${l.line + 1}), the left part is green`,
        `left S = ${fmt(area(left))}, ${left.length} vertices`,
        `right S = ${fmt(area(right))}, ${right.length} vertices`,
      ];
      return { overlay, title: `${fmt(area(left))} | ${fmt(area(right))}`, lines };
    },
  },
  {
    id: "convexIntersection",
    group: "clipping",
    name: "Convex polygon intersection",
    keywords: ["intersection", "overlap", "common", "convex", "polygon", "clip", "two"],
    gate: (s) => {
      const polys = polygonsOf(s);
      if (polys.length < 2) return "Needs two convex polygons (G ...)";
      if (!isConvexPolygon(polys[0], true).convex || !isConvexPolygon(polys[1], true).convex) {
        return "The first two polygons must be convex";
      }
      return undefined;
    },
    run: (scene) => {
      const [a, b] = polygonsOf(scene);
      const reach = Math.max(1, ...[...a, ...b].flatMap((p) => [Math.abs(p.x), Math.abs(p.y)]));
      const r = halfPlaneIntersection([...edgesOf(a), ...edgesOf(b)], Math.max(1000, 100 * reach));
      const overlay = emptyOverlay();
      const lines = ["of the first two polygons"];
      let title = "empty";
      if (r.kind === "polygon") {
        overlay.polygons.push({ pts: r.pts, color: "good", fill: true });
        title = `${r.pts.length} vertices`;
        lines.push(`${r.pts.length} vertices`, `S = ${fmt(Math.abs(signedArea2(r.pts)) / 2)}`);
      } else if (r.kind === "segment") {
        overlay.segments.push({ a: r.pts[0], b: r.pts[1], color: "good" });
        title = "segment";
        lines.push("they share a segment: no area");
      } else if (r.kind === "point") {
        overlay.points.push({ p: r.pts[0], color: "good" });
        title = "point";
        lines.push(`they touch at ${pt(r.pts[0])}`);
      } else lines.push("they do not meet");
      return { overlay, title, lines };
    },
  },
  {
    id: "delaunay",
    group: "delaunay",
    name: "Delaunay triangulation",
    keywords: ["delaunay", "triangulation", "triangles", "empty", "circle", "mesh", "points"],
    gate: (s) => (pointsOf(s).length < 3 ? "Needs at least 3 points" : undefined),
    run: (scene) => {
      const pts = pointsOf(scene);
      if (pts.length > MAX_DELAUNAY_POINTS) {
        return {
          overlay: emptyOverlay(),
          title: "too many",
          lines: [`${pts.length} points; the limit is ${MAX_DELAUNAY_POINTS}`],
        };
      }
      const dt = delaunay(pts);
      const overlay = emptyOverlay();
      const edges = delaunayEdges(dt);
      for (const [a, b] of edges) overlay.segments.push({ a, b, color: "accent" });
      if (dt.tris.length === 0) {
        return { overlay, title: "no triangles", lines: ["all the points are on one line"] };
      }
      const hull = convexHull(dt.pts, true).length;
      return {
        overlay,
        title: `T=${dt.tris.length}`,
        lines: [
          `${dt.tris.length} triangles, ${edges.length} edges`,
          `${hull} points on the hull`,
          "no point is inside the circle of any triangle",
        ],
      };
    },
  },
  {
    id: "voronoi",
    group: "delaunay",
    name: "Voronoi diagram",
    keywords: ["voronoi", "cells", "nearest", "region", "dual", "delaunay", "bisector", "points"],
    gate: (s) => (pointsOf(s).length < 2 ? "Needs at least 2 points" : undefined),
    run: (scene) => {
      const pts = pointsOf(scene);
      if (pts.length > MAX_DELAUNAY_POINTS) {
        return {
          overlay: emptyOverlay(),
          title: "too many",
          lines: [`${pts.length} points; the limit is ${MAX_DELAUNAY_POINTS}`],
        };
      }
      const vd = voronoi(pts);
      const overlay = emptyOverlay();
      let open = 0;
      for (const e of vd.edges) {
        if (e.infinite) open++;
        overlay.segments.push({ a: e.a, b: e.b, color: "good", dashed: e.infinite });
      }
      for (const v of vd.vertices) overlay.points.push({ p: v, color: "good", bare: true, label: "·" });
      const lines = [
        `${vd.sites.length} cells`,
        `${vd.edges.length - open} finite edges, ${open} unbounded (dashed, cut at a frame)`,
        `${vd.vertices.length} vertices`,
      ];
      return { overlay, title: `${vd.sites.length} cells`, lines };
    },
  },
];

export type AlgoOn = Record<AlgoId, boolean>;

/* NOTE: built from ALGOS, so a new algorithm can never be forgotten here */
export const ALL_OFF = Object.fromEntries(
  ALGOS.map((a) => [a.id, false]),
) as AlgoOn;

export interface RunOutput {
  overlay: Overlay;
  results: Partial<Record<AlgoId, AlgoResult>>;
}

/* NOTE: runs every algorithm that is on and usable, merging their overlays.
 * One that is on but gated reports its reason and draws nothing. */
export function runAlgos(
  scene: Scene,
  on: AlgoOn,
  options: AlgoOptions,
): RunOutput {
  const overlay = emptyOverlay();
  const results: Partial<Record<AlgoId, AlgoResult>> = {};
  for (const algo of ALGOS) {
    if (!on[algo.id]) continue;
    const reason = algo.gate(scene);
    if (reason !== undefined) {
      results[algo.id] = { overlay: emptyOverlay(), lines: [reason] };
      continue;
    }
    const r = algo.run(scene, options);
    if (algo.pointsAsPolygon && pointsActAsPolygon(scene)) r.lines.unshift(POINTS_NOTE);
    results[algo.id] = r;
    overlay.polygons.push(...r.overlay.polygons);
    overlay.segments.push(...r.overlay.segments);
    overlay.circles.push(...r.overlay.circles);
    overlay.points.push(...r.overlay.points);
  }
  return { overlay, results };
}
