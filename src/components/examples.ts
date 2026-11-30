export interface Example {
  name: string;
  hint: string; // what it is good for, shown under the preview
  text: string;
}

export const EXAMPLES: Example[] = [
  {
    name: "Points",
    hint: "Convex hull, closest pair, calipers",
    text: "10\n1 1\n4 7\n6 3\n8 8\n2 5\n9 2\n5 5\n3 9\n7 6\n0 4",
  },
  {
    name: "Polygon and points",
    hint: "Point in polygon, area, centroid",
    text: "G 0 0 8 0 8 6 4 9 0 6\n4 3\n9 9\n-1 2\n8 3",
  },
  {
    name: "Segments",
    hint: "Segment intersections",
    text: "S 0 0 6 4\nS 0 4 6 0\nS 1 1 5 1\nS 2 -1 2 5\nS 7 0 9 2",
  },
  {
    name: "Circle, line and ray",
    hint: "Circle and line intersections",
    text: "C 0 0 3\nL -4 -4 4 4\nR 0 0 5 -2\nP 3 0 A",
  },
  {
    name: "Two convex polygons",
    hint: "Convex polygon intersection, Minkowski sum",
    text: "G 0 0 6 0 6 4 0 4\nG 3 2 9 2 9 7 3 7",
  },
  {
    name: "Concave polygon",
    hint: "Triangulation, Pick, is it convex?",
    text: "G 0 0 8 0 8 3 4 3 4 6 8 6 8 9 0 9",
  },
  {
    name: "Half-planes",
    hint: "Half-plane intersection, cut polygon",
    text: "L 0 0 8 0\nL 8 0 8 6\nL 8 6 4 9\nL 4 9 0 6\nL 0 6 0 0",
  },
  {
    name: "Point cloud",
    hint: "Enclosing circle, diameter, width, rectangle",
    text: "16\n1 1\n3 6\n5 2\n7 8\n9 4\n11 9\n12 2\n14 6\n2 10\n4 12\n6 5\n8 1\n10 7\n13 11\n15 3\n0 7",
  },
  {
    name: "Two circles",
    hint: "Circle intersections, tangents",
    text: "C 0 0 3\nC 7 1 2\n8 7",
  },
  {
    name: "Collinear and duplicates",
    hint: "Edge cases for hulls and pairs",
    text: "9\n0 0\n1 1\n2 2\n3 3\n3 3\n4 4\n0 0\n5 5\n5 5",
  },
];

export const DEFAULT_TEXT = EXAMPLES[0].text;
