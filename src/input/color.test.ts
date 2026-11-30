import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { parseInput, tokenizeColored } from "./parseInput";
import { setColor, setVertex } from "./serializeInput";
import { paintShape } from "./paint";
import { COLOR_NAMES } from "../state/colors";
import { exportScene } from "./exportInput";
import { write } from "../algorithms/transform";

const NL = String.fromCharCode(10);
const lines = (...l: string[]) => l.join(NL);

describe("tokenizeColored", () => {
  it("splits a trailing colour off", () => {
    expect(tokenizeColored("1 2 @red")).toEqual({ toks: ["1", "2"], color: "red" });
    expect(tokenizeColored("S 0 0 1 1 hello @Blue")).toEqual({ toks: ["S", "0", "0", "1", "1", "hello"], color: "blue" });
  });
  it("leaves an unknown @word, and a lone one, alone", () => {
    expect(tokenizeColored("1 2 @nope")).toEqual({ toks: ["1", "2", "@nope"], badColor: "@nope" });
    expect(tokenizeColored("@red")).toEqual({ toks: ["@red"] });
    expect(tokenizeColored("")).toEqual({ toks: [] });
  });
});

describe("parsing colours", () => {
  it("every kind of shape can have one", () => {
    const scene = parseInput(
      lines("P 1 1 A @red", "S 0 0 1 1 @orange", "L 0 0 1 1 @yellow", "R 0 0 1 1 @lime", "C 0 0 2 @green", "G 0 0 4 0 4 4 @teal", "5 5 @cyan", "1 2 3 4 @blue"),
    );
    expect(scene.errors).toEqual([]);
    expect(scene.shapes.map((s) => s.color)).toEqual(["red", "orange", "yellow", "lime", "green", "teal", "cyan", "blue"]);
    expect(scene.shapes[0].label).toBe("A");
  });
  it("a shape without a colour has none", () => {
    expect(parseInput("1 1").shapes[0].color).toBeUndefined();
  });
  it("a header colours the whole block, a line colours its own point", () => {
    const pts = parseInput(lines("3 @purple", "0 0", "1 1 @pink", "2 2"));
    expect(pts.errors).toEqual([]);
    expect(pts.shapes.map((s) => s.color)).toEqual(["purple", "pink", "purple"]);
    const poly = parseInput(lines("G 3 @brown", "0 0", "4 0", "0 4"));
    expect(poly.errors).toEqual([]);
    expect(poly.shapes[0].color).toBe("brown");
  });
  it("an unknown colour is an error on a line of numbers", () => {
    const scene = parseInput("1 2 @nope");
    expect(scene.errors[0].message).toMatch(/Unknown colour @nope/);
    expect(scene.shapes).toEqual([]);
  });
  it("but in a keyword line it is part of the label (as before)", () => {
    const scene = parseInput("P 1 1 hello @world");
    expect(scene.errors).toEqual([]);
    expect(scene.shapes[0].label).toBe("hello @world");
    expect(scene.shapes[0].color).toBeUndefined();
  });
  it("a label that ends in a real colour becomes that colour (documented)", () => {
    const s = parseInput("P 1 1 sky @blue").shapes[0];
    expect(s.color).toBe("blue");
    expect(s.label).toBe("sky");
  });
  it("comments with an @name are still comments", () => {
    expect(parseInput("# note @red").shapes).toEqual([]);
  });
});

describe("setColor", () => {
  it("adds, replaces and removes the trailing colour", () => {
    expect(setColor("S 0 0 1 1", 0, "red")).toBe("S 0 0 1 1 @red");
    expect(setColor("S 0 0 1 1 @red", 0, "blue")).toBe("S 0 0 1 1 @blue");
    expect(setColor("S 0 0 1 1 @red", 0, null)).toBe("S 0 0 1 1");
    expect(setColor("S 0 0 1 1", 0, null)).toBe("S 0 0 1 1");
  });
  it("only the chosen line changes, spacing before is kept", () => {
    expect(setColor(lines("1 1", "  2   2", "3 3"), 1, "gray")).toBe(lines("1 1", "  2   2 @gray", "3 3"));
  });
  it("a last word that is not a colour is kept", () => {
    expect(setColor("P 1 1 @world", 0, "red")).toBe("P 1 1 @world @red");
    expect(setColor("P 1 1 @world", 0, null)).toBe("P 1 1 @world");
  });
  it("a missing line changes nothing", () => {
    expect(setColor("1 1", 5, "red")).toBe("1 1");
  });
  it("setting a colour gives a scene with that colour and no other change (property)", () => {
    fc.assert(
      fc.property(fc.constantFrom(...COLOR_NAMES), fc.constantFrom(...COLOR_NAMES), (a, b) => {
        const base = "S 0 0 3 4 label";
        const once = setColor(base, 0, a);
        const twice = setColor(once, 0, b);
        expect(parseInput(once).shapes[0].color).toBe(a);
        expect(parseInput(twice).shapes[0].color).toBe(b);
        expect(parseInput(twice).shapes[0].label).toBe("label");
        expect(setColor(twice, 0, null)).toBe(base);
      }),
    );
  });
  it("dragging a vertex still finds its numbers and keeps the colour (property)", () => {
    fc.assert(
      fc.property(fc.integer({ min: -50, max: 50 }), fc.integer({ min: -50, max: 50 }), fc.constantFrom(...COLOR_NAMES), (x, y, c) => {
        const text = lines("P 1 2 name @" + c, "3 4 @" + c, "S 0 0 1 1 @" + c);
        const scene = parseInput(text);
        let t = text;
        for (const s of scene.shapes) {
          const v = s.kind === "point" ? s.p : s.kind === "segment" ? s.b : undefined;
          if (v) t = setVertex(t, v.ref, { x, y });
        }
        const out = parseInput(t);
        expect(out.errors).toEqual([]);
        expect(out.shapes.map((s) => s.color)).toEqual([c, c, c]);
        expect(out.shapes[0].label).toBe("name");
      }),
    );
  });
});

describe("paintShape", () => {
  const text = lines("0 0", "S 0 0 1 1", "G 3 @red", "0 0", "4 0", "0 4");
  const scene = parseInput(text);
  it("colours the shape's own line, or a polygon's header", () => {
    expect(paintShape(text, scene, 0, "blue")).toBe(lines("0 0 @blue", "S 0 0 1 1", "G 3 @red", "0 0", "4 0", "0 4"));
    expect(paintShape(text, scene, 2, "blue")).toBe(lines("0 0", "S 0 0 1 1", "G 3 @blue", "0 0", "4 0", "0 4"));
  });
  it("the same colour again, or nothing to clear, changes nothing", () => {
    expect(paintShape(text, scene, 2, "red")).toBeNull();
    expect(paintShape(text, scene, 0, null, true)).toBeNull();
  });
  it("clearing (Alt, or the none swatch) takes the colour away", () => {
    expect(paintShape(text, scene, 2, "blue", true)).toBe(lines("0 0", "S 0 0 1 1", "G 3", "0 0", "4 0", "0 4"));
    expect(paintShape(text, scene, 2, null)).toBe(lines("0 0", "S 0 0 1 1", "G 3", "0 0", "4 0", "0 4"));
  });
  it("an unknown shape gives null", () => {
    expect(paintShape(text, scene, 99, "red")).toBeNull();
  });
});

describe("colours are not part of the exported input", () => {
  it("exportScene writes plain numbers", () => {
    expect(exportScene(parseInput("1 2 @red"), "points")).toBe("1" + NL + "1 2");
  });
});

describe("writing shapes keeps their colour", () => {
  it("write puts @colour back on the line", () => {
    const scene = parseInput(lines("P 1 1 A @red", "S 0 0 1 1 @blue", "C 0 0 2 @gray", "G 0 0 4 0 0 4 @pink"));
    expect(write(scene.shapes)).toBe(lines("P 1 1 A @red", "S 0 0 1 1 @blue", "C 0 0 2 @gray", "G 0 0 4 0 0 4 @pink"));
  });
});
