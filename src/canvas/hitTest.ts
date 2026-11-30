import { Scene } from "../types";
import { shapeVertices } from "../geometry/shapes";
import { Viewport, toScreen } from "./viewport";

export interface VertexHit {
  shape: number; // index in scene.shapes
  vertex: number; // index in shapeVertices(shape)
}

/* NOTE: the vertex closest to the cursor (screen pixels) within `radiusPx`.
 * On equal distance the one drawn last (on top) wins. */
export function hitVertex(
  scene: Scene,
  vp: Viewport,
  w: number,
  h: number,
  sx: number,
  sy: number,
  radiusPx = 10,
): VertexHit | null {
  let best: VertexHit | null = null;
  let bestD2 = radiusPx * radiusPx;
  scene.shapes.forEach((shape, si) => {
    shapeVertices(shape).forEach((v, vi) => {
      const s = toScreen(vp, w, h, v);
      const d2 = (s.x - sx) ** 2 + (s.y - sy) ** 2;
      if (d2 <= bestD2) {
        bestD2 = d2;
        best = { shape: si, vertex: vi };
      }
    });
  });
  return best;
}

/* NOTE: the first other tab that has a vertex under the cursor; clicking it
 * only activates that tab */
export function hitGhost(
  ghosts: { id: number; scene: Scene }[],
  vp: Viewport,
  w: number,
  h: number,
  sx: number,
  sy: number,
  radiusPx = 10,
): number | null {
  for (let i = ghosts.length - 1; i >= 0; i--) {
    if (hitVertex(ghosts[i].scene, vp, w, h, sx, sy, radiusPx)) return ghosts[i].id;
  }
  return null;
}
