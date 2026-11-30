import { Settings } from "../state/settings";
import { parseInput } from "../input/parseInput";
import { sceneBBox } from "../geometry/shapes";
import { fitBBox } from "../canvas/viewport";
import { toSvg } from "../canvas/exportImage";

export const PREVIEW_W = 200;
export const PREVIEW_H = 140;

/* NOTE: a small picture of a sample, drawn by the same code as the canvas and
 * the SVG export (as an <img>, so it needs no canvas of its own) */
export function previewUrl(text: string, settings: Settings): string {
  const scene = parseInput(text);
  const vp = fitBBox(sceneBBox(scene), PREVIEW_W, PREVIEW_H, 18);
  const svg = toSvg(
    scene,
    vp,
    PREVIEW_W,
    PREVIEW_H,
    {
      ...settings,
      showGrid: false,
      showAxes: false,
      showLabels: false,
      showCoords: false,
      pointRadius: 3,
      lineWidth: 2,
      fontSize: 10,
    },
    undefined,
    { drawings: true, transparent: false, fit: false },
  );
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}
