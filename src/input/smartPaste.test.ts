import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { detectPaste } from "./smartPaste";
import { parseInput } from "./parseInput";

const text = (s: string | null) => (s === null ? null : detectPaste(s)?.texts ?? null);

describe("detectPaste", () => {
  it("nothing to say about ordinary input", () => {
    expect(detectPaste("")).toBeNull();
    expect(detectPaste("2\n0 0\n5 0")).toBeNull(); // two points
    expect(detectPaste("5\n1 1\n2 2")).toBeNull(); // the count does not fit
  });

  it("points that are already in the editor's own format are left alone", () => {
    expect(detectPaste("P 1 2 a\nC 0 0 3")).toBeNull();
    expect(detectPaste("1 2\n3 4")).toBeNull();
  });

  it("t test cases become one text each", () => {
    const s = detectPaste("2\n2\n0 0\n1 1\n1\n5 5");
    expect(s?.note).toBe("t = 2 test cases");
    expect(s?.texts).toEqual(["2\n0 0\n1 1", "1\n5 5"]);
  });

  it("t that does not fit the text is not suggested", () => {
    expect(detectPaste("3\n2\n0 0\n1 1\n1\n5 5")).toBeNull(); // only two blocks
    expect(detectPaste("2\n2\n0 0\n1 1\n1\n5 5\n9 9")).toBeNull(); // a row left over
    expect(detectPaste("2\n2\n0 0\n1\n1\n5 5")).toBeNull(); // a block is short
  });

  it("n points that make a simple polygon become G n", () => {
    const s = detectPaste("4\n0 0\n4 0\n4 4\n0 4");
    expect(s?.note).toBe("a polygon, n = 4");
    expect(s?.texts).toEqual(["G 4\n0 0\n4 0\n4 4\n0 4"]);
    expect(parseInput(s!.texts[0]).shapes[0].kind).toBe("polygon");
  });

  it("a bow-tie or collinear set is not a polygon", () => {
    expect(detectPaste("4\n0 0\n4 4\n4 0\n0 4")).toBeNull();
    expect(detectPaste("3\n0 0\n1 1\n2 2")).toBeNull();
  });

  it("a polygon followed by q query points", () => {
    const s = detectPaste("4\n0 0\n4 0\n4 4\n0 4\n2\n1 1\n9 9");
    expect(s?.note).toBe("a polygon, n = 4, and 2 query points");
    const scene = parseInput(s!.texts[0]);
    expect(scene.errors).toEqual([]);
    expect(scene.shapes.map((x) => x.kind)).toEqual(["polygon", "point", "point"]);
  });

  it("n rows of x y r are circles", () => {
    const s = detectPaste("2\n0 0 3\n5 5 1");
    expect(s?.note).toBe("n = 2 circles");
    expect(s?.texts).toEqual(["C 0 0 3\nC 5 5 1"]);
    expect(detectPaste("2\n0 0 3\n5 5 0")).toBeNull(); // r must be > 0
    expect(detectPaste("2\n0 0 3")).toBeNull(); // too few rows
  });

  it("n m, n points, m segments", () => {
    const s = detectPaste("2 1\n0 0\n3 3\n0 0 3 3");
    expect(s?.note).toBe("2 points and 1 segments");
    const scene = parseInput(s!.texts[0]);
    expect(scene.errors).toEqual([]);
    expect(scene.shapes.map((x) => x.kind)).toEqual(["point", "point", "segment"]);
    expect(detectPaste("2 2\n0 0\n3 3\n0 0 3 3")).toBeNull();
  });

  it("brackets and commas become spaces", () => {
    expect(text("(1, 2)\n(3, 4)")).toEqual(["1 2\n3 4"]);
    expect(text("[1,2]\n[3,4]")).toEqual(["1 2\n3 4"]);
    expect(detectPaste("(1, 2)\n(3, 4)")?.note).toBe("numbers in brackets or with commas");
  });

  it("the cleaning is also applied before the other rules and mentioned", () => {
    const s = detectPaste("2\n(0, 0, 3)\n(5, 5, 1)");
    expect(s?.texts).toEqual(["C 0 0 3\nC 5 5 1"]);
    expect(s?.note).toBe("n = 2 circles (brackets and commas removed)");
  });

  it("text with words in it is never rewritten", () => {
    expect(detectPaste("P 1,2 label")).toBeNull();
    expect(detectPaste("hello, world")).toBeNull();
  });

  it("comments and blank lines do not count", () => {
    expect(detectPaste("# polygon\n\n4\n0 0\n4 0\n4 4\n0 4\n")?.texts).toEqual(["G 4\n0 0\n4 0\n4 4\n0 4"]);
  });

  it("whatever it suggests parses without errors", () => {
    fc.assert(
      fc.property(fc.array(fc.array(fc.integer({ min: -9, max: 9 }), { minLength: 1, maxLength: 5 }), { maxLength: 12 }), (rows) => {
        const s = detectPaste(rows.map((r) => r.join(" ")).join("\n"));
        if (s) for (const t of s.texts) if (parseInput(t).errors.length > 0) throw new Error(t);
      }),
      { numRuns: 500 },
    );
  });
});
