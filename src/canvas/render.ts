import { Overlay, OverlayColor, Point, Scene, Shape } from "../types";
import { Settings, Theme } from "../state/settings";
import { formatNumber } from "../input/serializeInput";
import { VertexHit } from "./hitTest";
import { CanvasRenderer, Renderer } from "./renderer";
import { Viewport, niceStep, toScreen, toWorld } from "./viewport";
import { shapeVertices } from "../geometry/shapes";
import { colorHex, withAlpha } from "../state/colors";
import { Drawings } from "../state/drawings";
import { noteLines } from "./drawingHit";

/* NOTE: <<- Summary ->>
 * `renderScene` decides what a Scene (and an algorithm Overlay) looks like and
 * draws it through a Renderer, so the live canvas, the PNG and the SVG all
 * come from this one function. Works in CSS pixels. Colours are plain strings
 * here because a canvas cannot read Tailwind classes.
 *
 * Painting order: background, grid, shapes (each with its label), overlay
 * (polygons, circles, segments, points), vertex dots, hover.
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
    bg: "#f5f5f5",
    grid: "#e2e2e2",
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
    bg: "#292929",
    grid: "#3a3a3a",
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

/* NOTE: another tab drawn faded under the active one: only its outlines and
 * vertices, in its own colour, with no labels or coordinates */
export interface Ghost {
  scene: Scene;
  color: string; // "#rrggbb"
}

const rgb = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];

/* NOTE: `hex` mixed into the background, `t` = how much of `hex` (0..1) */
export function blend(hex: string, bg: string, t: number): string {
  const a = rgb(hex);
  const b = rgb(bg);
  const c = a.map((v, i) => Math.round(b[i] + (v - b[i]) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

export interface RenderOptions {
  settings: Settings;
  ghosts?: Ghost[];
  drawings?: Drawings; // pen strokes and text notes, drawn on top of everything
  overlay?: Overlay;
  hover?: VertexHit | null;
  transparent?: boolean; // leave the background out (PNG with transparency)
}

const overlayColor = (c: OverlayColor, p: Palette): string => p[c];
const DASH = [6, 5];
const FAINT = 0.4;

/* NOTE: y = poly(x) sampled every few pixels across the picture; the curve is
 * cut where it runs far above or below it */
function drawGraph(
  r: Renderer,
  coeffs: number[],
  color: string,
  px: (p: Point) => Point,
  toW: (s: Point) => Point,
  w: number,
  h: number,
): void {
  let run: Point[] = [];
  const flush = () => {
    if (run.length > 1) r.polyline(run, false, { stroke: color, width: 1, strokeAlpha: FAINT });
    run = [];
  };
  for (let sx = 0; sx <= w + 3; sx += 3) {
    const x = toW({ x: sx, y: 0 }).x;
    let y = 0;
    for (let k = coeffs.length - 1; k >= 0; k--) y = y * x + coeffs[k];
    const s = px({ x, y });
    if (!Number.isFinite(s.y) || Math.abs(s.y) > 4 * h) flush();
    else run.push(s);
  }
  flush();
}

/* NOTE: the live canvas and the PNG: paint on a 2D context */
export function drawScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  vp: Viewport,
  scene: Scene,
  opts: RenderOptions,
): void {
  ctx.save();
  renderScene(new CanvasRenderer(ctx, w, h, opts.settings.fontSize), w, h, vp, scene, opts);
  ctx.restore();
}

export function renderScene(
  r: Renderer,
  w: number,
  h: number,
  vp: Viewport,
  scene: Scene,
  opts: RenderOptions,
): void {
  const { settings } = opts;
  const pal = PALETTES[settings.theme];
  const px = (p: Point) => toScreen(vp, w, h, p);

  if (!opts.transparent) r.background(pal.bg);
  if (settings.showGrid || settings.showAxes) drawGrid(r, w, h, vp, pal, settings);

  for (const g of opts.ghosts ?? []) {
    const line = blend(g.color, pal.bg, 0.45);
    const [cr, cg, cb] = rgb(g.color);
    const gp: Palette = {
      ...pal,
      shape: line,
      point: line,
      text: line,
      fill: `rgba(${cr},${cg},${cb},0.08)`,
    };
    const gs = { ...settings, showLabels: false, showCoords: false };
    for (const shape of g.scene.shapes) drawShape(r, shape, px, vp.scale, w, h, gp, gs, false);
    drawVertices(r, g.scene, px, w, gp, gs, false);
  }

  for (const shape of scene.shapes) drawShape(r, shape, px, vp.scale, w, h, pal, settings);
  if (opts.overlay) drawOverlay(r, opts.overlay, px, vp.scale, w, h, (s) => toWorld(vp, w, h, s), pal, settings);
  drawVertices(r, scene, px, w, pal, settings);
  if (opts.drawings) drawDrawings(r, opts.drawings, px, settings.theme);

  const hv = opts.hover;
  const shape = hv ? scene.shapes[hv.shape] : undefined;
  const v = hv && shape ? shapeVertices(shape)[hv.vertex] : undefined;
  if (v) {
    const s = px(v);
    r.circle(s, settings.pointRadius + 4, { stroke: pal.hover, width: 2 });
    drawTag(r, `(${formatNumber(v.x, 4)}, ${formatNumber(v.y, 4)})`, s, w, pal, settings);
  }
}

/* NOTE: a label beside a point; a label that would run off the right edge of
 * the picture goes to the left of the point instead (the font is monospace) */
function labelBeside(
  r: Renderer,
  text: string,
  at: Point,
  dx: number,
  y: number,
  w: number,
  settings: Settings,
  fill: string,
): void {
  const width = text.length * settings.fontSize * 0.6;
  if (at.x + dx + width > w && at.x - dx - width >= 0) {
    r.text(text, { x: at.x - dx, y }, { fill, align: "right" });
  } else {
    r.text(text, { x: at.x + dx, y }, { fill });
  }
}

function drawGrid(
  r: Renderer,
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
  // NOTE: where the numbers sit: below the x axis and right of the y axis,
  // kept inside the picture when an axis is off screen
  const numbersY = Math.min(h - 4, Math.max(settings.fontSize + 2, o.y + settings.fontSize + 2));
  const numbersX = Math.min(w - 4, Math.max(4, o.x + 4));

  if (settings.showGrid) {
    const lines: [Point, Point][] = [];
    for (let k = kx0; k <= kx1; k++) {
      const x = Math.round(toScreen(vp, w, h, { x: k * step, y: 0 }).x) + 0.5;
      lines.push([{ x, y: 0 }, { x, y: h }]);
    }
    for (let k = ky0; k <= ky1; k++) {
      const y = Math.round(toScreen(vp, w, h, { x: 0, y: k * step }).y) + 0.5;
      lines.push([{ x: 0, y }, { x: w, y }]);
    }
    r.lines(lines, { stroke: pal.grid, width: 1 });
  }

  if (settings.showAxes) {
    for (let k = kx0; k <= kx1; k++) {
      if (k === 0) continue;
      const sx = toScreen(vp, w, h, { x: k * step, y: 0 }).x;
      r.text(formatNumber(k * step, 6), { x: sx, y: numbersY }, { fill: pal.gridLabel, align: "center" });
    }
    for (let k = ky0; k <= ky1; k++) {
      if (k === 0) continue;
      const sy = toScreen(vp, w, h, { x: 0, y: k * step }).y;
      r.text(formatNumber(k * step, 6), { x: numbersX, y: sy - 3 }, { fill: pal.gridLabel });
    }
    const axes: [Point, Point][] = [];
    if (o.y >= 0 && o.y <= h) axes.push([{ x: 0, y: o.y }, { x: w, y: o.y }]);
    if (o.x >= 0 && o.x <= w) axes.push([{ x: o.x, y: 0 }, { x: o.x, y: h }]);
    r.lines(axes, { stroke: pal.axis, width: 1.5 });
  }
}

/* NOTE: a screen-space ray that is long enough to leave the picture */
function farPoint(a: Point, b: Point, w: number, h: number): Point {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const reach = 2 * (w + h);
  return { x: a.x + (dx / len) * reach, y: a.y + (dy / len) * reach };
}

function drawShape(
  r: Renderer,
  shape: Shape,
  px: (p: Point) => Point,
  scale: number,
  w: number,
  h: number,
  pal: Palette,
  settings: Settings,
  own = true, // NOTE: false for a faded tab: its own colours are not used
): void {
  const tint = own && shape.color ? colorHex(shape.color, settings.theme) : undefined;
  const line = { stroke: tint ?? pal.shape, width: settings.lineWidth };
  const area = { ...line, fill: tint ? withAlpha(tint, 0.22) : pal.fill };

  switch (shape.kind) {
    case "point":
      break;
    case "segment":
      r.polyline([px(shape.a), px(shape.b)], false, line);
      break;
    case "line": {
      const a = px(shape.a);
      const b = px(shape.b);
      r.polyline([farPoint(a, b, w, h), farPoint(b, a, w, h)], false, line);
      break;
    }
    case "ray": {
      const a = px(shape.a);
      r.polyline([a, farPoint(a, px(shape.b), w, h)], false, line);
      break;
    }
    case "polygon":
      r.polyline(shape.pts.map(px), true, area);
      break;
    case "circle":
      r.circle(px(shape.c), shape.r * scale, area);
      break;
  }

  if (settings.showLabels && shape.label) {
    const anchor = px(shapeVertices(shape)[0]);
    labelBeside(r, shape.label, anchor, settings.pointRadius + 4, anchor.y - settings.pointRadius - 3, w, settings, pal.text);
  }
}

function drawVertices(
  r: Renderer,
  scene: Scene,
  px: (p: Point) => Point,
  w: number,
  pal: Palette,
  settings: Settings,
  own = true,
): void {
  for (const shape of scene.shapes) {
    const tint = own && shape.color ? colorHex(shape.color, settings.theme) : undefined;
    const isPoint = shape.kind === "point";
    const radius = isPoint ? settings.pointRadius : Math.max(2, settings.pointRadius - 1.5);
    for (const v of shapeVertices(shape)) {
      r.circle(px(v), radius, { fill: tint ?? (isPoint ? pal.point : pal.shape) });
    }
    if (shape.kind === "point" && settings.showCoords) {
      drawTag(r, `(${formatNumber(shape.p.x, 4)}, ${formatNumber(shape.p.y, 4)})`, px(shape.p), w, pal, settings);
    }
  }
}

/* NOTE: pen strokes, then text notes (the top-left corner of a note is its anchor) */
function drawDrawings(
  r: Renderer,
  d: Drawings,
  px: (p: Point) => Point,
  theme: Theme,
): void {
  for (const s of d.strokes) {
    const pts: Point[] = [];
    for (let i = 0; i + 1 < s.pts.length; i += 2) pts.push(px({ x: s.pts[i], y: s.pts[i + 1] }));
    const color = colorHex(s.color, theme);
    if (pts.length === 1) {
      r.circle(pts[0], s.width / 2, { fill: color, fillAlpha: s.alpha });
    } else {
      r.polyline(pts, false, { stroke: color, width: s.width, strokeAlpha: s.alpha, round: true });
    }
  }
  for (const n of d.notes) {
    const at = px({ x: n.x, y: n.y });
    const color = colorHex(n.color, theme);
    noteLines(n).forEach((line, i) => {
      if (line === "") return;
      r.text(line, { x: at.x, y: at.y + n.size * (0.95 + 1.25 * i) }, { fill: color, size: n.size, bold: n.bold });
    });
  }
}

function drawTag(
  r: Renderer,
  text: string,
  at: Point,
  w: number,
  pal: Palette,
  settings: Settings,
): void {
  labelBeside(r, text, at, settings.pointRadius + 5, at.y + settings.fontSize + 2, w, settings, pal.text);
}

function drawOverlay(
  r: Renderer,
  overlay: Overlay,
  px: (p: Point) => Point,
  scale: number,
  w: number,
  h: number,
  toW: (s: Point) => Point,
  pal: Palette,
  settings: Settings,
): void {
  const width = settings.lineWidth + 1;

  // NOTE: the faint helpers go underneath everything else of the overlay
  for (const l of overlay.lines ?? []) {
    const a = px(l.a);
    const b = px(l.b);
    if (a.x === b.x && a.y === b.y) continue;
    r.polyline([farPoint(a, b, w, h), farPoint(b, a, w, h)], false, {
      stroke: overlayColor(l.color, pal),
      width: 1,
      strokeAlpha: FAINT,
    });
  }
  for (const g of overlay.graphs ?? []) drawGraph(r, g.coeffs, overlayColor(g.color, pal), px, toW, w, h);

  for (const poly of overlay.polygons) {
    const color = overlayColor(poly.color, pal);
    r.polyline(poly.pts.map(px), poly.pts.length > 2, {
      stroke: color,
      width,
      fill: poly.fill ? color : undefined,
      fillAlpha: 0.15,
    });
  }
  for (const c of overlay.circles) {
    r.circle(px(c.c), c.r * scale, {
      stroke: overlayColor(c.color, pal),
      width,
      dash: c.dashed ? DASH : undefined,
    });
  }
  for (const seg of overlay.segments) {
    r.polyline([px(seg.a), px(seg.b)], false, {
      stroke: overlayColor(seg.color, pal),
      width,
      dash: seg.dashed ? DASH : undefined,
    });
  }
  for (const pt of overlay.points) {
    const s = px(pt.p);
    const color = overlayColor(pt.color, pal);
    if (!pt.bare) r.circle(s, settings.pointRadius + 3, { stroke: color, width: 2 });
    if (pt.label) {
      labelBeside(r, pt.label, s, settings.pointRadius + 6, s.y - settings.pointRadius - 4, w, settings, color);
    }
  }
}
