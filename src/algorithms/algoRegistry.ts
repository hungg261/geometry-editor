import { Overlay, Point, Scene, emptyOverlay } from "../types";
import { formatNumber } from "../input/serializeInput";
import { allInts, dist } from "../geometry/vec";
import { convexHull, perimeter, signedArea2 } from "./convexHull";
import { polygonArea } from "./polygonArea";
import { pointInPolygon } from "./pointInPolygon";
import { closestPair } from "./closestPair";
import { MAX_SEGMENTS, segmentCrossings } from "./segmentIntersections";
import { pointsOf, polygonsOf, segmentsOf } from "./sceneQuery";

/* NOTE: <<- Summary ->>
 * Every algorithm of the "Algos" tab described as data, so the panel can group,
 * search and strike them through, and the canvas can draw their overlays. An
 * algorithm that would show nothing for the current scene has a `gate` that
 * says why; the panel strikes it through instead of silently doing nothing.
 */

export type AlgoId = "hull" | "area" | "pip" | "closest" | "intersections";
export type GroupId = "hulls" | "pairs";

export const GROUPS: { id: GroupId; name: string }[] = [
  { id: "hulls", name: "Hulls & polygons" },
  { id: "pairs", name: "Pairs & intersections" },
];

export interface AlgoOptions {
  hullKeepCollinear: boolean;
}

export const DEFAULT_ALGO_OPTIONS: AlgoOptions = { hullKeepCollinear: false };

export interface AlgoResult {
  overlay: Overlay;
  title?: string; // short result written next to the name, e.g. "h=5"
  lines: string[]; // longer explanation under the toggle
}

export interface AlgoEntry {
  id: AlgoId;
  group: GroupId;
  name: string;
  keywords: string[];
  // NOTE: undefined = usable; otherwise the reason it cannot show anything
  gate: (scene: Scene) => string | undefined;
  option?: { key: keyof AlgoOptions; label: string };
  run: (scene: Scene, options: AlgoOptions) => AlgoResult;
}

const fmt = (v: number) => formatNumber(v, 6);
const pt = (p: Point) => `(${formatNumber(p.x, 4)}, ${formatNumber(p.y, 4)})`;
const MAX_LISTED = 30;

export const ALGOS: AlgoEntry[] = [
  {
    id: "hull",
    group: "hulls",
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
    name: "Polygon area",
    keywords: ["area", "polygon", "shoelace", "orientation", "cw", "ccw", "simple"],
    gate: (s) => (polygonsOf(s).length < 1 ? "Needs a polygon (G ...)" : undefined),
    run: (scene) => {
      const polys = polygonsOf(scene);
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
    results[algo.id] = r;
    overlay.polygons.push(...r.overlay.polygons);
    overlay.segments.push(...r.overlay.segments);
    overlay.circles.push(...r.overlay.circles);
    overlay.points.push(...r.overlay.points);
  }
  return { overlay, results };
}
