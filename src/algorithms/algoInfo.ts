import type { AlgoId } from "./algoRegistry";

/* NOTE: help text shown behind the (i) of every algorithm. Keep these in sync
 * with the algorithm table in README.md. */
export const algoInfo: Record<AlgoId, string> = {
  hull:
    "Smallest convex polygon around all the points (the point shapes). " +
    "Drawn in purple; the title shows the number of corners h. Duplicate points " +
    "are ignored. If every point is on one line the hull is that segment. " +
    "Tick \"Keep collinear points\" to keep the points that lie on a hull edge.",
  area:
    "Area of every polygon (G ...), or of the points read in order when there is no polygon. For whole-number coordinates the title " +
    "shows twice the area, 2S, which is an exact integer; otherwise S. The " +
    "orientation says whether the vertices go counter-clockwise (CCW) or " +
    "clockwise (CW). A polygon whose edges cross is marked, and its value is " +
    "then the signed sum of the shoelace formula.",
  pip:
    "Tells for every point whether it is inside (in), on the boundary (on) or " +
    "outside (out) the first polygon. Whole-number input is exact: there is " +
    "no rounding, so a point on an edge is always reported on.",
  closest:
    "The two points that are nearest to each other (the point shapes), by " +
    "divide and conquer in O(n log n). The title shows the distance d; two " +
    "equal points give d = 0.",
  intersections:
    "Every pair of segments (S ...) that meet. Crossing and touching points " +
    "are ringed in red, a stretch where two segments lie on each other is " +
    "drawn in red. The title shows k, the number of pairs that meet. Lines " +
    "and rays are not included. Limited to 2000 segments (all pairs are tried).",
  convexity:
    "Tells for every polygon (G ..., or the points in order when there is none) whether it is convex: all turns go the same " +
    "way and the outline does not cross itself (a pentagram is not convex). " +
    "Convex polygons are drawn green, the others red. Tick \"Allow collinear " +
    "vertices\" to accept a vertex that lies on the line of its neighbours. " +
    "Exact for whole-number input.",
  simplicity:
    "Tells for every polygon whether it is simple, meaning no two edges touch " +
    "except neighbours at their shared corner. A polygon that is not simple is " +
    "drawn red, with the first two edges that meet marked. O(n^2), up to 2000 " +
    "vertices.",
  centroid:
    "Centre of mass of every polygon, as if it were a flat sheet (not the " +
    "average of the corners). For whole-number input the exact fraction is " +
    "shown below. A polygon with area 0 has no centroid.",
  triangulation:
    "Cuts the first polygon into triangles by ear clipping. The polygon must be " +
    "simple, with at most 500 vertices. The n - 3 diagonals are dashed. " +
    "Vertices that lie on a straight line between neighbours are skipped first.",
  pick:
    "Counts the whole-number points of the first polygon with Pick's theorem: " +
    "S = I + B/2 - 1, where B is the number of lattice points on the boundary " +
    "and I the number strictly inside. Needs whole-number vertices and a simple " +
    "polygon. The points are drawn as dots when the bounding box is small.",
  minkowski:
    "Minkowski sum of the first two polygons, which must be convex: the shape " +
    "swept when one polygon is slid over every point of the other. " +
    "Counter-clockwise, exact, in O(n + m).",
};
