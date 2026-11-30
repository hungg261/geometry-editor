import { Point } from "../types";
import { onSegment, orient } from "../geometry/vec";

export type Where = "in" | "on" | "out";

/* NOTE: even-odd rule with an exact boundary test first. A point on an edge or
 * corner is "on"; otherwise count how many edges a ray to the right crosses.
 * With integer coordinates there is no rounding anywhere. */
export function pointInPolygon(p: Point, poly: Point[]): Where {
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    if (onSegment(p, poly[i], poly[(i + 1) % n])) return "on";
  }
  let inside = false;
  for (let i = 0; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    if (a.y > p.y === b.y > p.y) continue; // the edge does not cross the line y = p.y
    // NOTE: p is left of an upward edge / right of a downward one => the ray hits it
    const side = orient(a, b, p);
    if (b.y > a.y ? side > 0 : side < 0) inside = !inside;
  }
  return inside ? "in" : "out";
}
