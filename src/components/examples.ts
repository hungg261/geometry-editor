export interface Example {
  name: string;
  text: string;
}

export const EXAMPLES: Example[] = [
  {
    name: "Points",
    text: "10\n1 1\n4 7\n6 3\n8 8\n2 5\n9 2\n5 5\n3 9\n7 6\n0 4",
  },
  {
    name: "Polygon and points",
    text: "G 0 0 8 0 8 6 4 9 0 6\n4 3\n9 9\n-1 2\n8 3",
  },
  {
    name: "Segments",
    text: "S 0 0 6 4\nS 0 4 6 0\nS 1 1 5 1\nS 2 -1 2 5\nS 7 0 9 2",
  },
  {
    name: "Circle, line and ray",
    text: "C 0 0 3\nL -4 -4 4 4\nR 0 0 5 -2\nP 3 0 A",
  },
];

export const DEFAULT_TEXT = EXAMPLES[0].text;
