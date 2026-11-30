import { ParseError, Scene, Shape, Vertex } from "../types";

/* NOTE: <<- Summary ->>
 * Text -> Scene. One shape per line; see README "Input" for the grammar.
 *
 *   x y                point          P x y [label]
 *   x1 y1 x2 y2        segment        S x1 y1 x2 y2 [label]
 *                                     L ... (infinite line)   R ... (ray a->b)
 *                                     C cx cy r [label]       (circle)
 *   n                  then n lines `x y`, each one a point
 *   G x1 y1 ... xk yk  polygon        G n  then n lines `x y`
 *
 * Blank lines and lines starting with `#` are ignored. A bad line is reported
 * and skipped; the other lines still make shapes.
 */

const NUM = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
const COUNT = /^\d+$/;
const KEYWORDS = "PSLRCG";

export const isNumber = (t: string): boolean => NUM.test(t);

export function tokenize(line: string): string[] {
  return line.trim().split(/\s+/).filter((t) => t.length > 0);
}

type WithoutId<T> = T extends unknown ? Omit<T, "id"> : never;

const isSkippable =(toks: string[]): boolean =>
  toks.length === 0 || toks[0].startsWith("#");

function vertex(toks: string[], tok: number, line: number): Vertex {
  return { x: Number(toks[tok]), y: Number(toks[tok + 1]), ref: { line, tok } };
}

const allNumbers = (toks: string[], from: number, count: number): boolean => {
  if (toks.length < from + count) return false;
  for (let i = from; i < from + count; i++) if (!isNumber(toks[i])) return false;
  return true;
};

interface Gathered {
  pts: Vertex[];
  next: number; // first line not consumed
  error?: ParseError;
}

/* NOTE: read `n` lines of `x y` starting at line `start` (blank and comment
 * lines are skipped). On a bad line it stops there without consuming it. */
function gather(
  lines: string[],
  start: number,
  n: number,
  header: number,
): Gathered {
  const pts: Vertex[] = [];
  let j = start;
  while (pts.length < n && j < lines.length) {
    const toks = tokenize(lines[j]);
    if (isSkippable(toks)) {
      j++;
      continue;
    }
    if (toks.length !== 2 || !allNumbers(toks, 0, 2)) {
      return {
        pts,
        next: j,
        error: {
          line: header,
          message: `Expected ${n} lines of "x y" (line ${j + 1} is not one)`,
        },
      };
    }
    pts.push(vertex(toks, 0, j));
    j++;
  }
  if (pts.length < n) {
    return {
      pts,
      next: j,
      error: {
        line: header,
        message: `Expected ${n} lines of "x y" but found ${pts.length}`,
      },
    };
  }
  return { pts, next: j };
}

export function parseInput(text: string): Scene {
  const lines = text.split("\n");
  const shapes: Shape[] = [];
  const errors: ParseError[] = [];

  const add = (s: WithoutId<Shape>) => {
    shapes.push({ ...s, id: shapes.length } as Shape);
  };
  const fail = (line: number, message: string) =>
    errors.push({ line, message });

  let i = 0;
  while (i < lines.length) {
    const line = i;
    const toks = tokenize(lines[line]);
    i++;
    if (isSkippable(toks)) continue;

    const first = toks[0];

    // NOTE: keyword forms
    if (/^[A-Za-z]/.test(first)) {
      const key = first.toUpperCase();
      if (first.length !== 1 || !KEYWORDS.includes(key)) {
        fail(line, `Unknown keyword "${first}" (use P, S, L, R, C or G)`);
        continue;
      }
      const label = (from: number) =>
        toks.length > from ? toks.slice(from).join(" ") : undefined;

      if (key === "P") {
        if (!allNumbers(toks, 1, 2)) {
          fail(line, 'Expected "P x y [label]"');
          continue;
        }
        add({ kind: "point", line, label: label(3), p: vertex(toks, 1, line) });
      } else if (key === "S" || key === "L" || key === "R") {
        if (!allNumbers(toks, 1, 4)) {
          fail(line, `Expected "${key} x1 y1 x2 y2 [label]"`);
          continue;
        }
        const a = vertex(toks, 1, line);
        const b = vertex(toks, 3, line);
        if (key !== "S" && a.x === b.x && a.y === b.y) {
          fail(line, "A line or ray needs two different points");
          continue;
        }
        add({
          kind: key === "S" ? "segment" : key === "L" ? "line" : "ray",
          line,
          label: label(5),
          a,
          b,
        });
      } else if (key === "C") {
        if (!allNumbers(toks, 1, 3)) {
          fail(line, 'Expected "C cx cy r [label]"');
          continue;
        }
        const r = Number(toks[3]);
        if (!(r > 0)) {
          fail(line, "A circle needs a radius greater than 0");
          continue;
        }
        add({
          kind: "circle",
          line,
          label: label(4),
          c: vertex(toks, 1, line),
          r,
        });
      } else {
        // NOTE: polygon, either `G n` + n lines or all coordinates inline
        const rest = toks.slice(1);
        if (rest.length === 1 && COUNT.test(rest[0])) {
          const n = Number(rest[0]);
          if (n < 3) {
            fail(line, "A polygon needs at least 3 vertices");
            continue;
          }
          const g = gather(lines, i, n, line);
          i = g.next;
          if (g.error) {
            fail(g.error.line, g.error.message);
            continue;
          }
          add({ kind: "polygon", line, pts: g.pts });
        } else {
          if (rest.length % 2 !== 0 || !allNumbers(toks, 1, rest.length)) {
            fail(line, 'Expected "G x1 y1 x2 y2 ..." (pairs of numbers)');
            continue;
          }
          if (rest.length < 6) {
            fail(line, "A polygon needs at least 3 vertices");
            continue;
          }
          const pts: Vertex[] = [];
          for (let t = 1; t < toks.length; t += 2) pts.push(vertex(toks, t, line));
          add({ kind: "polygon", line, pts });
        }
      }
      continue;
    }

    // NOTE: plain numbers
    if (!allNumbers(toks, 0, toks.length)) {
      fail(line, "Cannot read this line (expected numbers)");
      continue;
    }
    if (toks.length === 1) {
      if (!COUNT.test(first)) {
        fail(line, "A single number must be a count of points (n >= 0)");
        continue;
      }
      const g = gather(lines, i, Number(first), line);
      i = g.next;
      for (const p of g.pts) {
        add({ kind: "point", line: p.ref.line, p });
      }
      if (g.error) fail(g.error.line, g.error.message);
    } else if (toks.length === 2) {
      add({ kind: "point", line, p: vertex(toks, 0, line) });
    } else if (toks.length === 4) {
      add({
        kind: "segment",
        line,
        a: vertex(toks, 0, line),
        b: vertex(toks, 2, line),
      });
    } else {
      fail(
        line,
        `Expected 2 numbers (point) or 4 numbers (segment), got ${toks.length}`,
      );
    }
  }

  return { shapes, errors };
}
