import { describe, expect, it } from "vitest";
import { degenerateMove } from "./shapes";
import { parseInput } from "../input/parseInput";

const shape = (t: string) => parseInput(t).shapes[0];

describe("degenerateMove", () => {
  it("refuses an end of a line or ray landing on its other end", () => {
    expect(degenerateMove(shape("L 0 0 3 4"), 0, { x: 3, y: 4 })).toBe(true);
    expect(degenerateMove(shape("L 0 0 3 4"), 1, { x: 0, y: 0 })).toBe(true);
    expect(degenerateMove(shape("R 0 0 3 4"), 1, { x: 0, y: 0 })).toBe(true);
  });
  it("allows any other move", () => {
    expect(degenerateMove(shape("L 0 0 3 4"), 0, { x: 1, y: 4 })).toBe(false);
    expect(degenerateMove(shape("S 0 0 3 4"), 0, { x: 3, y: 4 })).toBe(false);
    expect(degenerateMove(shape("1 1"), 0, { x: 1, y: 1 })).toBe(false);
  });
});
