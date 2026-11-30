import { Overlay, Point, Scene, Shape } from "../types";
import { Settings } from "../state/settings";
import { formatNumber } from "../input/serializeInput";
import { sceneBBox, shapeVertices } from "../geometry/shapes";
import { PALETTES, Palette, drawScene } from "./render";
import { Viewport, fitBBox, niceStep, toScreen, toWorld } from "./viewport";

/* NOTE: <<- Summary ->>
 * The picture as a file. PNG is the canvas renderer run on an off-screen
 * canvas; SVG is written out by hand from the same scene and palette, with
 * real <text> so it stays editable and searchable.
 */

export interface ImageOptions {
  transparent: boolean;
  fit: boolean; // frame the whole drawing instead of the current view
}

export const DEFAULT_IMAGE_OPTIONS: ImageOptions = { transparent: false, fit: false };

/* NOTE: the view that the image uses */
export function imageViewport(
  scene: Scene,
  current: Viewport,
  w: number,
  h: number,
  opts: ImageOptions,
): Viewport {
  return opts.fit ? fitBBox(sceneBBox(scene), w, h, 40) : current;
}

const esc = (s: string): string =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const r2 = (v: number): number => Math.round(v * 100) / 100;

const color = (c: "accent" | "good" | "bad" | "muted", p: Palette): string => p[c];

function farPoint(a: Point, b: Point, w: number, h: number): Point {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const reach = 2 * (w + h);
  return { x: a.x + (dx / len) * reach, y: a.y + (dy / len) * reach };
}

export function toSvg(
  scene: Scene,
  vp: Viewport,
  w: number,
  h: number,
  settings: Settings,
  overlay: Overlay | undefined,
  opts: ImageOptions,
): string {
  const pal = PALETTES[settings.theme];
  const px = (p: Point) => toScreen(vp, w, h, p);
  const out: string[] = [];
  const text = (s: string, x: number, y: number, fill: string, anchor = "start") =>
    out.push(
      `<text x="${r2(x)}" y="${r2(y)}" fill="${fill}" text-anchor="${anchor}">${esc(s)}</text>`,
    );

  out.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="'JetBrains Mono', monospace" font-size="${settings.fontSize}">`,
  );
  if (!opts.transparent) out.push(`<rect width="${w}" height="${h}" fill="${pal.bg}"/>`);

  // grid and axes
  const step = niceStep(vp.scale);
  const tl = toWorld(vp, w, h, { x: 0, y: 0 });
  const br = toWorld(vp, w, h, { x: w, y: h });
  const kx0 = Math.ceil(tl.x / step);
  const kx1 = Math.floor(br.x / step);
  const ky0 = Math.ceil(br.y / step);
  const ky1 = Math.floor(tl.y / step);
  const o = px({ x: 0, y: 0 });
  if (settings.showGrid) {
    let d = "";
    for (let k = kx0; k <= kx1; k++) d += `M${r2(px({ x: k * step, y: 0 }).x)} 0V${h}`;
    for (let k = ky0; k <= ky1; k++) d += `M0 ${r2(px({ x: 0, y: k * step }).y)}H${w}`;
    if (d) out.push(`<path d="${d}" stroke="${pal.grid}" stroke-width="1" fill="none"/>`);
  }
  if (settings.showAxes) {
    const labelY = Math.min(h - 4, Math.max(settings.fontSize + 2, o.y + settings.fontSize + 2));
    const labelX = Math.min(w - 4, Math.max(4, o.x + 4));
    for (let k = kx0; k <= kx1; k++) {
      if (k !== 0) text(formatNumber(k * step, 6), px({ x: k * step, y: 0 }).x, labelY, pal.gridLabel, "middle");
    }
    for (let k = ky0; k <= ky1; k++) {
      if (k !== 0) text(formatNumber(k * step, 6), labelX, px({ x: 0, y: k * step }).y - 3, pal.gridLabel);
    }
    let d = "";
    if (o.y >= 0 && o.y <= h) d += `M0 ${r2(o.y)}H${w}`;
    if (o.x >= 0 && o.x <= w) d += `M${r2(o.x)} 0V${h}`;
    if (d) out.push(`<path d="${d}" stroke="${pal.axis}" stroke-width="1.5" fill="none"/>`);
  }

  // shapes
  const stroke = `stroke="${pal.shape}" stroke-width="${settings.lineWidth}"`;
  const shapeSvg = (s: Shape): void => {
    switch (s.kind) {
      case "point":
        break;
      case "segment": {
        const a = px(s.a);
        const b = px(s.b);
        out.push(`<line x1="${r2(a.x)}" y1="${r2(a.y)}" x2="${r2(b.x)}" y2="${r2(b.y)}" ${stroke}/>`);
        break;
      }
      case "line": {
        const a = px(s.a);
        const b = px(s.b);
        const f = farPoint(a, b, w, h);
        const g = farPoint(b, a, w, h);
        out.push(`<line x1="${r2(f.x)}" y1="${r2(f.y)}" x2="${r2(g.x)}" y2="${r2(g.y)}" ${stroke}/>`);
        break;
      }
      case "ray": {
        const a = px(s.a);
        const f = farPoint(a, px(s.b), w, h);
        out.push(`<line x1="${r2(a.x)}" y1="${r2(a.y)}" x2="${r2(f.x)}" y2="${r2(f.y)}" ${stroke}/>`);
        break;
      }
      case "polygon":
        out.push(
          `<polygon points="${s.pts.map((p) => `${r2(px(p).x)},${r2(px(p).y)}`).join(" ")}" fill="${pal.fill}" ${stroke}/>`,
        );
        break;
      case "circle": {
        const c = px(s.c);
        out.push(`<circle cx="${r2(c.x)}" cy="${r2(c.y)}" r="${r2(s.r * vp.scale)}" fill="${pal.fill}" ${stroke}/>`);
        break;
      }
    }
  };
  for (const s of scene.shapes) shapeSvg(s);

  // overlay (below the vertices, like on the canvas)
  if (overlay) {
    for (const poly of overlay.polygons) {
      if (poly.pts.length === 0) continue;
      const c = color(poly.color, pal);
      const pts = poly.pts.map((p) => `${r2(px(p).x)},${r2(px(p).y)}`).join(" ");
      const fill = poly.fill ? c : "none";
      const tag = poly.pts.length > 2 ? "polygon" : "polyline";
      out.push(
        `<${tag} points="${pts}" fill="${fill}" fill-opacity="0.15" stroke="${c}" stroke-width="${settings.lineWidth + 1}"/>`,
      );
    }
    for (const seg of overlay.segments) {
      const a = px(seg.a);
      const b = px(seg.b);
      const dash = seg.dashed ? ' stroke-dasharray="6 5"' : "";
      out.push(
        `<line x1="${r2(a.x)}" y1="${r2(a.y)}" x2="${r2(b.x)}" y2="${r2(b.y)}" stroke="${color(seg.color, pal)}" stroke-width="${settings.lineWidth + 1}"${dash}/>`,
      );
    }
  }

  // vertices, labels, coordinates
  for (const s of scene.shapes) {
    const isPoint = s.kind === "point";
    const r = isPoint ? settings.pointRadius : Math.max(2, settings.pointRadius - 1.5);
    const fill = isPoint ? pal.point : pal.shape;
    for (const v of shapeVertices(s)) {
      const p = px(v);
      out.push(`<circle cx="${r2(p.x)}" cy="${r2(p.y)}" r="${r}" fill="${fill}"/>`);
    }
    if (settings.showLabels && s.label) {
      const a = px(shapeVertices(s)[0]);
      text(s.label, a.x + settings.pointRadius + 4, a.y - settings.pointRadius - 3, pal.text);
    }
    if (isPoint && settings.showCoords) {
      const a = px(s.p);
      text(
        `(${formatNumber(s.p.x, 4)}, ${formatNumber(s.p.y, 4)})`,
        a.x + settings.pointRadius + 5,
        a.y + settings.fontSize + 2,
        pal.text,
      );
    }
  }

  if (overlay) {
    for (const pt of overlay.points) {
      const p = px(pt.p);
      const c = color(pt.color, pal);
      if (!pt.bare) {
        out.push(
          `<circle cx="${r2(p.x)}" cy="${r2(p.y)}" r="${settings.pointRadius + 3}" fill="none" stroke="${c}" stroke-width="2"/>`,
        );
      }
      if (pt.label) text(pt.label, p.x + settings.pointRadius + 6, p.y - settings.pointRadius - 4, c);
    }
  }

  out.push("</svg>");
  return out.join("\n");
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
  pixelRatio = 2,
): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * pixelRatio));
  canvas.height = Math.max(1, Math.round(h * pixelRatio));
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.resolve(null);
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  drawScene(ctx, w, h, vp, scene, { settings, overlay, transparent: opts.transparent });
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
}
