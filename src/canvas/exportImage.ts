import { Overlay, Scene } from "../types";
import { Settings } from "../state/settings";
import { sceneBBox } from "../geometry/shapes";
import { Ghost, drawScene, renderScene } from "./render";
import { Drawings } from "../state/drawings";
import { SvgRenderer } from "./renderer";
import { Viewport, fitBBox } from "./viewport";

/* NOTE: <<- Summary ->>
 * The picture as a file. PNG is the canvas renderer run on an off-screen
 * canvas; SVG is the very same `renderScene` run through SvgRenderer, with
 * real <text> so it stays editable and searchable.
 */

export interface ImageOptions {
  drawings: boolean; // include the pen strokes and text notes (when there are any)
  transparent: boolean;
  fit: boolean; // frame the whole drawing instead of the current view
}

export const DEFAULT_IMAGE_OPTIONS: ImageOptions = { drawings: true, transparent: false, fit: false };

/* NOTE: the view that the image uses */
export function imageViewport(
  scene: Scene, // NOTE: every tab that is shown, as one scene (only its extent is used)
  current: Viewport,
  w: number,
  h: number,
  opts: ImageOptions,
): Viewport {
  return opts.fit ? fitBBox(sceneBBox(scene), w, h, 40) : current;
}

export function toSvg(
  scene: Scene,
  vp: Viewport,
  w: number,
  h: number,
  settings: Settings,
  overlay: Overlay | undefined,
  opts: ImageOptions,
  ghosts: Ghost[] = [],
  drawings?: Drawings,
): string {
  const svg = new SvgRenderer(w, h, settings.fontSize);
  renderScene(svg, w, h, vp, scene, {
    settings,
    overlay,
    ghosts,
    drawings,
    transparent: opts.transparent,
  });
  return svg.finish();
}

/* NOTE: PNG at `pixelRatio` times the size on screen (2 = sharp on retina) */
export function renderPng(
  scene: Scene,
  vp: Viewport,
  w: number,
  h: number,
  settings: Settings,
  overlay: Overlay | undefined,
  opts: ImageOptions,
  ghosts: Ghost[] = [],
  drawings?: Drawings,
  pixelRatio = 2,
): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * pixelRatio));
  canvas.height = Math.max(1, Math.round(h * pixelRatio));
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.resolve(null);
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  drawScene(ctx, w, h, vp, scene, {
    settings,
    overlay,
    ghosts,
    drawings,
    transparent: opts.transparent,
  });
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
}
