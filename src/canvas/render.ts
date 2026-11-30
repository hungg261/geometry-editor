import { Overlay, OverlayColor, Point, Scene, Shape } from "../types";
import { Settings, Theme } from "../state/settings";
import { formatNumber } from "../input/serializeInput";
import { VertexHit } from "./hitTest";
import { Viewport, niceStep, toScreen, toWorld } from "./viewport";
import { shapeVertices } from "../geometry/shapes";

/* NOTE: <<- Summary ->>
 * Draws a Scene (and an algorithm Overlay) on a 2D canvas context. Works in
 * CSS pixels; the caller sets the device-pixel-ratio transform. Colours are
 * plain strings here because a canvas cannot read Tailwind classes.
 */

export interface Palette {
  bg: string;
  grid: string;
  gridLabel: string;
  axis: string;
  text: string;
  shape: string;
  fill: string;
  point: string;
  hover: string;
  accent: string;
  good: string;
  bad: string;
  muted: string;
}

export const PALETTES: Record<Theme, Palette> = {
  light: {
    bg: "#fafafa",
    grid: "#e4e4e4",
    gridLabel: "#8a8a8a",
    axis: "#8a8a8a",
    text: "#2e2e2e",
    shape: "#005099",
    fill: "rgba(112,166,248,0.22)",
    point: "#993a00",
    hover: "#c77700",
    accent: "#6200a9",
    good: "#148f00",
    bad: "#99001c",
    muted: "#9a9a9a",
  },
  dark: {
    bg: "#242424",
    grid: "#333333",
    gridLabel: "#7a7a7a",
    axis: "#7a7a7a",
    text: "#e0e0e0",
    shape: "#70a6f8",
    fill: "rgba(112,166,248,0.2)",
    point: "#f7a26e",
    hover: "#f8d16f",
    accent: "#c177f8",
    good: "#7ff96d",
    bad: "#f76e87",
    muted: "#888888",
  },
};

export interface RenderOptions {
  settings: Settings;
  overlay?: Overlay;
  hover?: VertexHit | null;
  transparent?: boolean; // leave the background out (PNG with transparency)
}

const overlayColor = (c: OverlayColor, p: Palette): string => p[c];

export function drawScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  vp: Viewport,
  scene: Scene,
  opts: RenderOptions,
): void {
  const { settings } = opts;
  const pal = PALETTES[settings.theme];
  const px = (p: Point) => toScreen(vp, w, h, p);

  ctx.save();
  if (!opts.transparent) {
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.font = `${settings.fontSize}px "Jetbrains Mono", monospace`;
  ctx.textBaseline = "alphabetic";

  if (settings.showGrid || settings.showAxes) drawGrid(ctx, w, h, vp, pal, settings);

  for (const shape of scene.shapes) drawShape(ctx, shape, px, w, h, pal, settings);
  if (opts.overlay) drawOverlay(ctx, opts.overlay, px, pal, settings);
  drawVertices(ctx, scene, px, pal, settings);

  const hv = opts.hover;
  if (hv) {
    const shape = scene.shapes[hv.shape];
    const v = shape ? shapeVertices(shape)[hv.vertex] : undefined;
    if (v) {
      const s = px(v);
      ctx.strokeStyle = pal.hover;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, settings.pointRadius + 4, 0, Math.PI * 2);
      ctx.stroke();
      drawTag(ctx, `(${formatNumber(v.x, 4)}, ${formatNumber(v.y, 4)})`, s, pal, settings);
    }
  }
  ctx.restore();
}

function drawGrid(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  vp: Viewport,
  pal: Palette,
  settings: Settings,
): void {
  const step = niceStep(vp.scale);
  const tl = toWorld(vp, w, h, { x: 0, y: 0 });
  const br = toWorld(vp, w, h, { x: w, y: h });
  const kx0 = Math.ceil(tl.x / step);
  const kx1 = Math.floor(br.x / step);
  const ky0 = Math.ceil(br.y / step);
  const ky1 = Math.floor(tl.y / step);
  const o = toScreen(vp, w, h, { x: 0, y: 0 });
  const labelX = Math.min(h - 4, Math.max(settings.fontSize + 2, o.y + settings.fontSize + 2));
  const labelY = Math.min(w - 4, Math.max(4, o.x + 4));

  ctx.lineWidth = 1;
  ctx.fillStyle = pal.gridLabel;

  if (settings.showGrid) {
    ctx.strokeStyle = pal.grid;
    ctx.beginPath();
    for (let k = kx0; k <= kx1; k++) {
      const x = Math.round(toScreen(vp, w, h, { x: k * step, y: 0 }).x) + 0.5;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let k = ky0; k <= ky1; k++) {
      const y = Math.round(toScreen(vp, w, h, { x: 0, y: k * step }).y) + 0.5;
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
  }

  if (settings.showAxes) {
    ctx.fillStyle = pal.gridLabel;
    ctx.textAlign = "center";
    for (let k = kx0; k <= kx1; k++) {
      if (k === 0) continue;
      const sx = toScreen(vp, w, h, { x: k * step, y: 0 }).x;
      ctx.fillText(formatNumber(k * step, 6), sx, labelX);
    }
    ctx.textAlign = "left";
    for (let k = ky0; k <= ky1; k++) {
      if (k === 0) continue;
      const sy = toScreen(vp, w, h, { x: 0, y: k * step }).y;
      ctx.fillText(formatNumber(k * step, 6), labelY, sy - 3);
    }
    ctx.strokeStyle = pal.axis;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (o.y >= 0 && o.y <= h) {
      ctx.moveTo(0, o.y);
      ctx.lineTo(w, o.y);
    }
    if (o.x >= 0 && o.x <= w) {
      ctx.moveTo(o.x, 0);
      ctx.lineTo(o.x, h);
    }
    ctx.stroke();
  }
}

/* NOTE: a screen-space ray that is long enough to leave the canvas */
function farPoint(a: Point, b: Point, w: number, h: number): Point {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const reach = 2 * (w + h);
  return { x: a.x + (dx / len) * reach, y: a.y + (dy / len) * reach };
}

function drawShape(
  ctx: CanvasRenderingContext2D,
  shape: Shape,
  px: (p: Point) => Point,
  w: number,
  h: number,
  pal: Palette,
  settings: Settings,
): void {
  ctx.lineWidth = settings.lineWidth;
  ctx.strokeStyle = pal.shape;
  ctx.fillStyle = pal.fill;
  ctx.setLineDash([]);

  switch (shape.kind) {
    case "point":
      break;
    case "segment": {
      const a = px(shape.a);
      const b = px(shape.b);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      break;
    }
    case "line": {
      const a = px(shape.a);
      const b = px(shape.b);
      const f = farPoint(a, b, w, h);
      const g = farPoint(b, a, w, h);
      ctx.beginPath();
      ctx.moveTo(f.x, f.y);
      ctx.lineTo(g.x, g.y);
      ctx.stroke();
      break;
    }
    case "ray": {
      const a = px(shape.a);
      const f = farPoint(a, px(shape.b), w, h);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(f.x, f.y);
      ctx.stroke();
      break;
    }
    case "polygon": {
      ctx.beginPath();
      shape.pts.forEach((p, i) => {
        const s = px(p);
        if (i === 0) ctx.moveTo(s.x, s.y);
        else ctx.lineTo(s.x, s.y);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "circle": {
      const c = px(shape.c);
      ctx.beginPath();
      ctx.arc(c.x, c.y, shape.r * Math.abs(px({ x: 1, y: 0 }).x - px({ x: 0, y: 0 }).x), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
  }

  if (settings.showLabels && shape.label) {
    const anchor = px(shapeVertices(shape)[0]);
    ctx.fillStyle = pal.text;
    ctx.textAlign = "left";
    ctx.fillText(shape.label, anchor.x + settings.pointRadius + 4, anchor.y - settings.pointRadius - 3);
  }
}

function drawVertices(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  px: (p: Point) => Point,
  pal: Palette,
  settings: Settings,
): void {
  for (const shape of scene.shapes) {
    const isPoint = shape.kind === "point";
    const r = isPoint ? settings.pointRadius : Math.max(2, settings.pointRadius - 1.5);
    ctx.fillStyle = isPoint ? pal.point : pal.shape;
    for (const v of shapeVertices(shape)) {
      const s = px(v);
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (isPoint && settings.showCoords) {
      const s = px(shape.p);
      drawTag(ctx, `(${formatNumber(shape.p.x, 4)}, ${formatNumber(shape.p.y, 4)})`, s, pal, settings);
    }
  }
}

function drawTag(
  ctx: CanvasRenderingContext2D,
  text: string,
  at: Point,
  pal: Palette,
  settings: Settings,
): void {
  ctx.fillStyle = pal.text;
  ctx.textAlign = "left";
  ctx.fillText(text, at.x + settings.pointRadius + 5, at.y + settings.fontSize + 2);
}

function drawOverlay(
  ctx: CanvasRenderingContext2D,
  overlay: Overlay,
  px: (p: Point) => Point,
  pal: Palette,
  settings: Settings,
): void {
  for (const poly of overlay.polygons) {
    if (poly.pts.length === 0) continue;
    ctx.strokeStyle = overlayColor(poly.color, pal);
    ctx.fillStyle = overlayColor(poly.color, pal);
    ctx.lineWidth = settings.lineWidth + 1;
    ctx.setLineDash([]);
    ctx.beginPath();
    poly.pts.forEach((p, i) => {
      const s = px(p);
      if (i === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    });
    if (poly.pts.length > 2) ctx.closePath();
    if (poly.fill) {
      ctx.globalAlpha = 0.15;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.stroke();
  }
  for (const seg of overlay.segments) {
    const a = px(seg.a);
    const b = px(seg.b);
    ctx.strokeStyle = overlayColor(seg.color, pal);
    ctx.lineWidth = settings.lineWidth + 1;
    ctx.setLineDash(seg.dashed ? [6, 5] : []);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const pt of overlay.points) {
    const s = px(pt.p);
    ctx.strokeStyle = overlayColor(pt.color, pal);
    ctx.lineWidth = 2;
    if (!pt.bare) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, settings.pointRadius + 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (pt.label) {
      ctx.fillStyle = overlayColor(pt.color, pal);
      ctx.textAlign = "left";
      ctx.fillText(pt.label, s.x + settings.pointRadius + 6, s.y - settings.pointRadius - 4);
    }
  }
}
