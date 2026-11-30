import { convexHull } from "../algorithms/convexHull";
import { isSimplePolygon } from "../algorithms/polygonArea";
import { isNumber, tokenize } from "./parseInput";

/* NOTE: <<- Summary ->>
 * Pasted text from a contest statement rarely is in this editor's format.
 * `detectPaste` looks at what was pasted and, only when every count in it
 * fits the whole text, suggests a rewrite. Nothing is changed until the user
 * says yes. It is pure: text in, suggestion (or null) out.
 *
 * - `t` then t test cases ("n" and n lines "x y")  -> one tab each
 * - n points that form a simple polygon            -> "G n"
 * - a polygon, then q and q query points           -> "G n" for the polygon
 * - n, then n lines "x y r" (r > 0)                -> circles ("C x y r")
 * - "n m", n points, m segments (4 numbers a line) -> "n" and the lines
 * - (x, y) or x,y or [x, y]                        -> brackets and commas become spaces
 */

export interface Suggestion {
  note: string; // what it looks like
  texts: string[]; // the first goes into this tab, the others become new tabs
}

const INT = /^\d+$/;
const MAX_TESTS = 50;
const SEPARATORS = /[(),[\];]/g;

const isInt = (t: string): boolean => INT.test(t);
const single = (row: string[] | undefined): number | null =>
  row !== undefined && row.length === 1 && isInt(row[0]) ? Number(row[0]) : null;
const pairs = (rows: string[][]): boolean => rows.every((r) => r.length === 2);
const toPoints = (rows: string[][]) => rows.map((r) => ({ x: Number(r[0]), y: Number(r[1]) }));
const join = (rows: string[][]): string => rows.map((r) => r.join(" ")).join("\n");

const isSimple = (rows: string[][]): boolean => {
  const pts = toPoints(rows);
  return convexHull(pts).length >= 3 && isSimplePolygon(pts) === true;
};

/* NOTE: the rows of a test case "n", n pairs, starting at `at`; null if they are not there */
function block(rows: string[][], at: number): { text: string; next: number } | null {
  const n = single(rows[at]);
  if (n === null || n < 1 || at + 1 + n > rows.length) return null;
  const body = rows.slice(at + 1, at + 1 + n);
  if (!pairs(body)) return null;
  return { text: `${n}\n${join(body)}`, next: at + 1 + n };
}

function rules(rows: string[][]): Suggestion | null {
  if (rows.length < 2) return null;

  const t = single(rows[0]);
  if (t !== null && t >= 2 && t <= MAX_TESTS) {
    const texts: string[] = [];
    let at = 1;
    for (let k = 0; k < t; k++) {
      const b = block(rows, at);
      if (b === null) break;
      texts.push(b.text);
      at = b.next;
    }
    if (texts.length === t && at === rows.length) return { note: `t = ${t} test cases`, texts };
  }

  const n = single(rows[0]);
  if (n !== null && n >= 3 && rows.length >= 1 + n && pairs(rows.slice(1, 1 + n)) && isSimple(rows.slice(1, 1 + n))) {
    const poly = rows.slice(1, 1 + n);
    if (rows.length === 1 + n) return { note: `a polygon, n = ${n}`, texts: [`G ${n}\n${join(poly)}`] };
    const q = single(rows[1 + n]);
    if (q !== null && q >= 1 && rows.length === 2 + n + q && pairs(rows.slice(2 + n))) {
      return {
        note: `a polygon, n = ${n}, and ${q} query ${q === 1 ? "point" : "points"}`,
        texts: [`G ${n}\n${join(poly)}\n${q}\n${join(rows.slice(2 + n))}`],
      };
    }
  }

  if (n !== null && n >= 1 && rows.length === 1 + n) {
    const body = rows.slice(1);
    if (body.every((r) => r.length === 3 && Number(r[2]) > 0)) {
      return { note: `n = ${n} circles`, texts: [body.map((r) => `C ${r.join(" ")}`).join("\n")] };
    }
  }

  const head = rows[0];
  if (head.length === 2 && isInt(head[0]) && isInt(head[1])) {
    const a = Number(head[0]);
    const b = Number(head[1]);
    if (a >= 1 && b >= 1 && rows.length === 1 + a + b) {
      const pts = rows.slice(1, 1 + a);
      const segs = rows.slice(1 + a);
      if (pairs(pts) && segs.every((r) => r.length === 4)) {
        return { note: `${a} points and ${b} segments`, texts: [`${a}\n${join(pts)}\n${join(segs)}`] };
      }
    }
  }
  return null;
}

export function detectPaste(raw: string): Suggestion | null {
  const lines = raw.replace(/\r\n?/g, "\n").split("\n");
  const cleanedLines = lines.map((l) => (l.trimStart().startsWith("#") ? l : l.replace(SEPARATORS, " ").trim()));
  const changed = cleanedLines.some((l, i) => l !== lines[i].trim());
  const rows: string[][] = [];
  for (const l of cleanedLines) {
    if (l.trim() === "" || l.trimStart().startsWith("#")) continue;
    const toks = tokenize(l);
    if (!toks.every(isNumber)) return null; // already in the editor's own format, or not numbers
    rows.push(toks);
  }
  if (rows.length === 0) return null;

  const hit = rules(rows);
  if (hit) return changed ? { ...hit, note: `${hit.note} (brackets and commas removed)` } : hit;
  if (changed) {
    return { note: "numbers in brackets or with commas", texts: [cleanedLines.map((l) => l.replace(/[ \t]+/g, " ")).join("\n").replace(/\n{3,}/g, "\n\n").trim()] };
  }
  return null;
}
