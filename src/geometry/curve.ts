import { Point } from "../types";
import { allInts } from "./vec";
import { Q, q, qAdd, qDiv, qIsInt, qIsZero, qMul, qNeg, qSign, qSub, qText, qToNumber } from "./rational";
import { formatNumber } from "../input/serializeInput";

/* NOTE: <<- Summary ->>
 * The polynomial of lowest degree through a few points (Newton's divided
 * differences), exact for whole-number input and in floats otherwise, and the
 * text forms of a line: y = ax + b and ax + by = c.
 */

export interface Poly {
  coeffs: number[]; // constant first: coeffs[k] is the factor of x^k
  text: string; // "y = 1/2x² − 3x + 4"
  degree: number;
}

const SUP = ["", "", "²", "³"];

/* NOTE: the points need distinct x; returns null when two share an x */
export function interpolate(pts: Point[]): Poly | null {
  const exact = allInts(pts);
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      if (exact ? pts[i].x === pts[j].x : Math.abs(pts[i].x - pts[j].x) < 1e-12) return null;
    }
  }
  return exact ? interpExact(pts) : interpFloat(pts);
}

function interpExact(pts: Point[]): Poly {
  const n = pts.length;
  const xs = pts.map((p) => q(p.x));
  const c: Q[] = pts.map((p) => q(p.y));
  // NOTE: divided differences in place: c[i] ends as f[x0..xi]
  for (let j = 1; j < n; j++) {
    for (let i = n - 1; i >= j; i--) c[i] = qDiv(qSub(c[i], c[i - 1]), qSub(xs[i], xs[i - j]));
  }
  let poly: Q[] = [c[n - 1]];
  for (let i = n - 2; i >= 0; i--) {
    const next: Q[] = new Array(poly.length + 1).fill(q(0));
    for (let j = 0; j < poly.length; j++) {
      next[j + 1] = qAdd(next[j + 1], poly[j]);
      next[j] = qSub(next[j], qMul(xs[i], poly[j]));
    }
    next[0] = qAdd(next[0], c[i]);
    poly = next;
  }
  while (poly.length > 1 && qIsZero(poly[poly.length - 1])) poly.pop();
  return { coeffs: poly.map(qToNumber), degree: poly.length - 1, text: `y = ${polyText(poly.map(qTerm))}` };
}

function interpFloat(pts: Point[]): Poly {
  const n = pts.length;
  const c = pts.map((p) => p.y);
  for (let j = 1; j < n; j++) {
    for (let i = n - 1; i >= j; i--) c[i] = (c[i] - c[i - 1]) / (pts[i].x - pts[i - j].x);
  }
  let poly = [c[n - 1]];
  for (let i = n - 2; i >= 0; i--) {
    const next = new Array<number>(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j + 1] += poly[j];
      next[j] -= pts[i].x * poly[j];
    }
    next[0] += c[i];
    poly = next;
  }
  while (poly.length > 1 && Math.abs(poly[poly.length - 1]) < 1e-9) poly.pop();
  return {
    coeffs: poly,
    degree: poly.length - 1,
    text: `y = ${polyText(poly.map((v) => ({ sign: v < 0 ? -1 : v > 0 ? 1 : 0, abs: formatNumber(Math.abs(v), 4), one: Math.abs(v) === 1 })))}`,
  };
}

interface Term {
  sign: -1 | 0 | 1;
  abs: string; // the magnitude as text
  one: boolean; // magnitude is exactly 1 (left out before x)
}

const qTerm = (a: Q): Term => {
  const abs = qSign(a) < 0 ? qNeg(a) : a;
  return { sign: qSign(a), abs: qText(abs), one: qIsInt(abs) && abs.n === 1n };
};

/* NOTE: the terms, constant first, as "1/2x² − 3x + 4" */
function polyText(terms: Term[]): string {
  let out = "";
  for (let k = terms.length - 1; k >= 0; k--) {
    const t = terms[k];
    if (t.sign === 0 && !(k === 0 && out === "")) continue;
    const body = k === 0 ? t.abs : `${t.one ? "" : t.abs}x${SUP[k] ?? `^${k}`}`;
    if (out === "") out = `${t.sign < 0 ? "−" : ""}${body}`;
    else out += ` ${t.sign < 0 ? "−" : "+"} ${body}`;
  }
  return out === "" ? "0" : out;
}

export interface LineForms {
  slope: string; // "y = 2x + 1", "y = 3" or "x = 4"
  general: string; // "2x − y = −1"
}

/* NOTE: the two forms as result lines, the second left out when it reads the
 * same as the first (y = 3, x = 4) */
export const formLines = (f: LineForms): string[] => (f.slope === f.general ? [f.slope] : [f.slope, f.general]);

/* NOTE: "ax + by = c" with a > 0 (or a = 0 and b > 0); whole numbers are
 * divided by their gcd */
export function generalFormText(A: number, B: number, C: number): string {
  const exact = [A, B, C].every(Number.isInteger);
  if (exact) {
    const g = gcdInt(gcdInt(A, B), C) || 1;
    A /= g;
    B /= g;
    C /= g;
  }
  if (A < 0 || (A === 0 && B < 0)) {
    A = -A;
    B = -B;
    C = -C;
  }
  const num = (v: number) => (exact ? String(v + 0) : formatNumber(v, 4)).replace("-", "−");
  return generalText(A, B, C, num);
}

/* NOTE: the line through a and b (which must differ), as y = ax + b and
 * ax + by = c; whole numbers stay exact fractions */
export function lineForms(a: Point, b: Point): LineForms {
  const exact = allInts([a, b]);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const general = generalFormText(dy, -dx, dy * a.x - dx * a.y);
  if (dx === 0) return { slope: `x = ${formatNumber(a.x, 4)}`, general };
  if (exact) {
    const m = q(dy, dx);
    const k = qSub(q(a.y), qMul(m, q(a.x)));
    return { slope: `y = ${polyText([qTerm(k), qTerm(m)])}`, general };
  }
  const m = dy / dx;
  const k = a.y - m * a.x;
  const t = (v: number): Term => ({ sign: v < 0 ? -1 : v > 0 ? 1 : 0, abs: formatNumber(Math.abs(v), 4), one: Math.abs(v) === 1 });
  return { slope: `y = ${polyText([t(k), t(m)])}`, general };
}

const gcdInt = (a: number, b: number): number => {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
};

function generalText(A: number, B: number, C: number, num: (v: number) => string): string {
  const part = (v: number, name: string, first: boolean): string => {
    if (v === 0) return "";
    const mag = Math.abs(v) === 1 ? "" : num(Math.abs(v));
    const sign = v < 0 ? (first ? "−" : " − ") : first ? "" : " + ";
    return `${sign}${mag}${name}`;
  };
  const left = part(A, "x", true) + part(B, "y", A === 0);
  return `${left} = ${num(C)}`;
}
