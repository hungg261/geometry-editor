import { Point, SrcRef } from "../types";

/* NOTE: <<- Summary ->>
 * Scene -> text, the other direction. We never regenerate the whole text:
 * dragging a vertex only rewrites its own two tokens, so comments, labels,
 * spacing and every other line stay exactly as typed.
 */

export function formatNumber(v: number, decimals = 6): string {
  if (!Number.isFinite(v)) return "0";
  const s = Number(v.toFixed(decimals)).toString();
  return s === "-0" ? "0" : s;
}

/* NOTE: replace the x and y tokens that `ref` points at; returns the text
 * unchanged if the reference no longer fits */
export function setVertex(text: string, ref: SrcRef, p: Point): string {
  const lines = text.split("\n");
  const line = lines[ref.line];
  if (line === undefined) return text;

  const parts = line.match(/\S+|\s+/g) ?? [];
  let tok = -1;
  let xi = -1;
  let yi = -1;
  for (let k = 0; k < parts.length; k++) {
    if (/^\s/.test(parts[k])) continue;
    tok++;
    if (tok === ref.tok) xi = k;
    if (tok === ref.tok + 1) yi = k;
  }
  if (xi < 0 || yi < 0) return text;

  parts[xi] = formatNumber(p.x);
  parts[yi] = formatNumber(p.y);
  lines[ref.line] = parts.join("");
  return lines.join("\n");
}

/* NOTE: several vertices at once (e.g. dragging a whole shape) */
export function setVertices(
  text: string,
  moves: { ref: SrcRef; p: Point }[],
): string {
  return moves.reduce((t, m) => setVertex(t, m.ref, m.p), text);
}
