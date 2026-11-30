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
  diameter:
    "The two points that are farthest from each other (the point shapes), found " +
    "with rotating calipers on the convex hull in O(n log n). The title shows " +
    "the distance d, and d² is the exact integer for whole numbers.",
  width:
    "The smallest gap between two parallel lines that have all the points " +
    "between them. One of the lines lies on a hull edge (drawn), and the dashed " +
    "segment is the width itself. For whole numbers w² is shown as an exact " +
    "fraction. A set of points on one line has width 0.",
  minrect:
    "The rectangle of the smallest area around all the points; it may be " +
    "turned. One side lies on a hull edge. The title shows its area S, with " +
    "the exact fraction for whole numbers when S is not an integer. Points on " +
    "one line give a flat rectangle with area 0.",
  enclosing:
    "The smallest circle that has all the points (the point shapes) inside or on " +
    "it, by Welzl's randomised algorithm in expected O(n). The shuffle uses a " +
    "fixed order, so the picture never changes between draws. The points that " +
    "hold the circle (2 or 3) are marked green. The title shows the radius r.",
  circleLine:
    "Every point where a circle (C ...) meets a line (L), a ray (R) or a segment " +
    "(S): a ray or segment only counts where it really is. Crossings are ringed " +
    "red, a tangent (the line only touches) is ringed green. Whole numbers are " +
    "decided exactly. The title shows the number of points.",
  circleCircle:
    "Every pair of circles: whether they are apart, touch outside, cross, touch " +
    "inside, lie one inside the other, or are the same circle. Crossings are " +
    "ringed red and touching points green. Whole numbers are decided exactly. " +
    "Limited to 300 circles (all pairs are tried).",
  pointTangents:
    "The tangent lines from every point to the first circle, drawn as segments " +
    "from the point to the touching point. A point outside has 2, a point on the " +
    "circle has 1 (itself), a point inside has none.",
  commonTangents:
    "The common tangent lines of the first two circles, drawn between their " +
    "touching points: 4 when the circles are apart, 3 when they touch outside, " +
    "2 when they cross, 1 when they touch inside, none when one lies inside the " +
    "other.",
  halfPlanes:
    "The region that is on the LEFT of every line (L a b, going from a to b). " +
    "Sorted by angle with a deque in O(n log n). Whole-number input is decided " +
    "exactly with big integers, so a region that is only a point or a segment is " +
    "told apart from an empty one (for up to about 60 lines). A region that has " +
    "no end is drawn up to a frame and marked unbounded.",
  cutPolygon:
    "Cuts the first polygon with the first line (L a b) into the part on its " +
    "left (green) and the part on its right (grey), with both areas. The polygon " +
    "must be convex.",
  convexIntersection:
    "The overlap of the first two polygons, which must both be convex, as the " +
    "intersection of all their edge half-planes. The result may also be a single " +
    "point, a segment, or empty; whole numbers are decided exactly.",
  delaunay:
    "The Delaunay triangulation of the points (the point shapes): triangles such " +
    "that no point lies inside the circle through the corners of any triangle. " +
    "Built by adding the points in order and flipping edges that break that rule; " +
    "whole numbers are decided exactly with big integers, so points on one circle " +
    "are never a problem. Points on one line make no triangles. Limited to 2000 " +
    "points.",
  voronoi:
    "The Voronoi diagram of the points: every point owns the part of the plane " +
    "that is closer to it than to any other point, and the green edges are the " +
    "borders. The vertices are the circumcentres of the Delaunay triangles. Edges " +
    "that go on for ever are dashed and cut at a frame. Limited to 2000 points.",
};
