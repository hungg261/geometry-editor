import { Scene, Shape } from "../types";
import { shapeVertices } from "../geometry/shapes";
import { Item } from "../geometry/inspect";

/* NOTE: <<- Summary ->>
 * What Shift+click has picked: a vertex (a point) or a whole shape. Only view
 * state: it points into the current scene by index and is resolved against it
 * every time, so a pick whose shape was edited away is dropped, never stale.
 */

export interface Pick {
  shape: number; // index in Scene.shapes
  kind: Shape["kind"]; // to notice that another shape took the place
  n: number; // how many shapes there were: adding or removing one drops the pick instead of moving it
  vertex?: number; // set: this vertex as a point; unset: the whole shape
}

export const MAX_PICKS = 200;

const same = (a: Pick, b: Pick) => a.shape === b.shape && a.vertex === b.vertex;

/* NOTE: picking something picked again lets go of it; the list has a limit */
export function togglePick(picks: Pick[], p: Pick): Pick[] {
  if (picks.some((x) => same(x, p))) return picks.filter((x) => !same(x, p));
  return picks.length >= MAX_PICKS ? picks : [...picks, p];
}

export function resolvePicks(scene: Scene, picks: Pick[]): { items: Item[]; picks: Pick[] } {
  const items: Item[] = [];
  const kept: Pick[] = [];
  for (const pk of picks) {
    const shape = scene.shapes[pk.shape];
    if (!shape || shape.kind !== pk.kind || pk.n !== scene.shapes.length) continue;
    let item: Item | null = null;
    if (pk.vertex !== undefined) {
      const v = shapeVertices(shape)[pk.vertex];
      if (v) item = { kind: "point", p: { x: v.x, y: v.y } };
    } else if (shape.kind === "segment" || shape.kind === "line" || shape.kind === "ray") {
      item = {
        kind: "straight",
        k: shape.kind,
        a: { x: shape.a.x, y: shape.a.y },
        b: { x: shape.b.x, y: shape.b.y },
      };
    } else if (shape.kind === "circle") {
      item = { kind: "circle", c: { x: shape.c.x, y: shape.c.y }, r: shape.r };
    } else if (shape.kind === "polygon") {
      item = { kind: "polygon", pts: shape.pts.map((p) => ({ x: p.x, y: p.y })) };
    }
    if (item) {
      items.push(item);
      kept.push(pk);
    }
  }
  return { items, picks: kept };
}
