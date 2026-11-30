import { Point } from "../types";

/* NOTE: <<- Summary ->>
 * One drawing interface, two back ends. `renderScene` (render.ts) says WHAT to
 * draw once; CanvasRenderer paints it on a 2D context and SvgRenderer writes
 * it out as SVG (with real <text>), so the screen, the PNG and the SVG can
 * never drift apart. Everything is in screen space (CSS pixels).
 */

export interface PaintStyle {
  stroke?: string;
  fill?: string;
  width?: number; // stroke width in px (default 1)
  dash?: number[]; // dash pattern, empty or missing = solid
  fillAlpha?: number; // 0..1, applies to the fill only (default 1)
  strokeAlpha?: number; // 0..1, applies to the stroke only (default 1)
  round?: boolean; // round line ends and joins (pen strokes)
}

export interface TextStyle {
  fill: string;
  align?: "left" | "center" | "right";
  size?: number; // font size in px (default: the settings' font size)
  bold?: boolean;
}

export interface Renderer {
  background(color: string): void;
  // NOTE: many separate segments drawn as one batch (the grid, the axes)
  lines(segments: readonly (readonly [Point, Point])[], style: PaintStyle): void;
  // NOTE: an open path, or a closed one that can be filled
  polyline(pts: readonly Point[], closed: boolean, style: PaintStyle): void;
  circle(center: Point, r: number, style: PaintStyle): void;
  text(s: string, at: Point, style: TextStyle): void;
}

/* ------------------------------------------------------------------ canvas */

export class CanvasRenderer implements Renderer {
  private readonly font: string;

  constructor(
    private readonly ctx: CanvasRenderingContext2D,
    private readonly w: number,
    private readonly h: number,
    private readonly fontSize: number,
  ) {
    this.font = `${fontSize}px "Jetbrains Mono", monospace`;
    ctx.font = this.font;
    ctx.textBaseline = "alphabetic";
  }

  private fillWith(style: PaintStyle): void {
    if (style.fill === undefined) return;
    const { ctx } = this;
    ctx.fillStyle = style.fill;
    ctx.globalAlpha = style.fillAlpha ?? 1;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  private strokeWith(style: PaintStyle): void {
    if (style.stroke === undefined) return;
    const { ctx } = this;
    ctx.strokeStyle = style.stroke;
    ctx.lineWidth = style.width ?? 1;
    ctx.setLineDash(style.dash ?? []);
    ctx.lineCap = style.round ? "round" : "butt";
    ctx.lineJoin = style.round ? "round" : "miter";
    if (style.strokeAlpha !== undefined) ctx.globalAlpha = style.strokeAlpha;
    ctx.stroke();
    if (style.strokeAlpha !== undefined) ctx.globalAlpha = 1;
  }

  background(color: string): void {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(0, 0, this.w, this.h);
  }

  lines(segments: readonly (readonly [Point, Point])[], style: PaintStyle): void {
    if (segments.length === 0) return;
    const { ctx } = this;
    ctx.beginPath();
    for (const [a, b] of segments) {
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    this.strokeWith(style);
  }

  polyline(pts: readonly Point[], closed: boolean, style: PaintStyle): void {
    if (pts.length === 0) return;
    const { ctx } = this;
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    if (closed) ctx.closePath();
    this.fillWith(style);
    this.strokeWith(style);
  }

  circle(center: Point, r: number, style: PaintStyle): void {
    const { ctx } = this;
    ctx.beginPath();
    ctx.arc(center.x, center.y, r, 0, Math.PI * 2);
    this.fillWith(style);
    this.strokeWith(style);
  }

  text(s: string, at: Point, style: TextStyle): void {
    const { ctx } = this;
    ctx.fillStyle = style.fill;
    ctx.textAlign = style.align ?? "left";
    const custom = style.size !== undefined || style.bold === true;
    if (custom) ctx.font = `${style.bold ? "bold " : ""}${style.size ?? this.fontSize}px "Jetbrains Mono", monospace`;
    ctx.fillText(s, at.x, at.y);
    if (custom) ctx.font = this.font;
  }
}

/* --------------------------------------------------------------------- svg */

export const escapeXml = (s: string): string =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const n = (v: number): number => Math.round(v * 100) / 100;

function attrs(style: PaintStyle): string {
  const a = [`fill="${style.fill ?? "none"}"`];
  if (style.fill !== undefined && style.fillAlpha !== undefined) {
    a.push(`fill-opacity="${style.fillAlpha}"`);
  }
  if (style.stroke !== undefined) {
    a.push(`stroke="${style.stroke}"`, `stroke-width="${style.width ?? 1}"`);
    if (style.dash && style.dash.length > 0) {
      a.push(`stroke-dasharray="${style.dash.join(" ")}"`);
    }
    if (style.strokeAlpha !== undefined) a.push(`stroke-opacity="${style.strokeAlpha}"`);
    if (style.round) a.push('stroke-linecap="round"', 'stroke-linejoin="round"');
  }
  return a.join(" ");
}

export class SvgRenderer implements Renderer {
  private readonly out: string[] = [];

  constructor(
    private readonly w: number,
    private readonly h: number,
    private readonly fontSize: number,
  ) {}

  background(color: string): void {
    this.out.push(`<rect width="${this.w}" height="${this.h}" fill="${color}"/>`);
  }

  lines(segments: readonly (readonly [Point, Point])[], style: PaintStyle): void {
    if (segments.length === 0) return;
    const d = segments
      .map(([a, b]) => `M${n(a.x)} ${n(a.y)}L${n(b.x)} ${n(b.y)}`)
      .join("");
    this.out.push(`<path d="${d}" ${attrs(style)}/>`);
  }

  polyline(pts: readonly Point[], closed: boolean, style: PaintStyle): void {
    if (pts.length === 0) return;
    if (!closed && pts.length === 2) {
      const [a, b] = pts;
      this.out.push(
        `<line x1="${n(a.x)}" y1="${n(a.y)}" x2="${n(b.x)}" y2="${n(b.y)}" ${attrs(style)}/>`,
      );
      return;
    }
    const points = pts.map((p) => `${n(p.x)},${n(p.y)}`).join(" ");
    this.out.push(`<${closed ? "polygon" : "polyline"} points="${points}" ${attrs(style)}/>`);
  }

  circle(center: Point, r: number, style: PaintStyle): void {
    this.out.push(`<circle cx="${n(center.x)}" cy="${n(center.y)}" r="${n(r)}" ${attrs(style)}/>`);
  }

  text(s: string, at: Point, style: TextStyle): void {
    const anchor = style.align === "center" ? "middle" : style.align === "right" ? "end" : "start";
    const font =
      (style.size !== undefined ? ` font-size="${style.size}"` : "") +
      (style.bold ? ' font-weight="bold"' : "");
    this.out.push(
      `<text x="${n(at.x)}" y="${n(at.y)}" fill="${style.fill}" text-anchor="${anchor}"${font}>${escapeXml(s)}</text>`,
    );
  }

  /* NOTE: the finished document */
  finish(): string {
    const head =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${this.w}" height="${this.h}" ` +
      `viewBox="0 0 ${this.w} ${this.h}" font-family="'JetBrains Mono', monospace" font-size="${this.fontSize}">`;
    return [head, ...this.out, "</svg>"].join("\n");
  }
}
