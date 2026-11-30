import { Scene } from "../types";
import { formatNumber } from "./serializeInput";

/* NOTE: <<- Summary ->>
 * The scene written back as input for a solution or a stress test. Only the
 * shapes of the chosen kind are written; the others are left out.
 */

export type ExportFormat = "points" | "segments" | "polygons";

export const EXPORT_FORMATS: { id: ExportFormat; name: string; hint: string }[] = [
  { id: "points", name: "Points", hint: "n, then one line x y per point" },
  { id: "segments", name: "Segments", hint: "m, then x1 y1 x2 y2 per segment" },
  {
    id: "polygons",
    name: "Polygons",
    hint: "p, then for each polygon its k and k lines x y",
  },
];

export const MAX_DECIMALS = 9;

export function exportScene(
  scene: Scene,
  format: ExportFormat,
  decimals = 6,
): string {
  const d = Math.min(MAX_DECIMALS, Math.max(0, Math.round(decimals)));
  const f = (v: number) => formatNumber(v, d);
  const out: string[] = [];

  if (format === "points") {
    const pts = scene.shapes.flatMap((s) => (s.kind === "point" ? [s.p] : []));
    out.push(String(pts.length));
    for (const p of pts) out.push(`${f(p.x)} ${f(p.y)}`);
  } else if (format === "segments") {
    const segs = scene.shapes.flatMap((s) => (s.kind === "segment" ? [s] : []));
    out.push(String(segs.length));
    for (const s of segs) out.push(`${f(s.a.x)} ${f(s.a.y)} ${f(s.b.x)} ${f(s.b.y)}`);
  } else {
    const polys = scene.shapes.flatMap((s) => (s.kind === "polygon" ? [s] : []));
    out.push(String(polys.length));
    for (const poly of polys) {
      out.push(String(poly.pts.length));
      for (const p of poly.pts) out.push(`${f(p.x)} ${f(p.y)}`);
    }
  }
  return out.join("\n");
}

/* NOTE: how many shapes of that kind there are (shown beside the format) */
export function countFor(scene: Scene, format: ExportFormat): number {
  const kind = format === "points" ? "point" : format === "segments" ? "segment" : "polygon";
  return scene.shapes.filter((s) => s.kind === kind).length;
}

/* NOTE: several tabs as one input: the number of tests t on the first line,
 * then every test written in the same format, one after the other */
export function exportTabs(scenes: Scene[], format: ExportFormat, decimals = 6): string {
  return [String(scenes.length), ...scenes.map((sc) => exportScene(sc, format, decimals))].join("\n");
}
