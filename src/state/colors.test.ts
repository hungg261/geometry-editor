import { describe, expect, it } from "vitest";
import { COLOR_NAMES, colorHex, isColorName, withAlpha } from "./colors";

describe("colours", () => {
  it("twelve different names, each with two different shades", () => {
    expect(COLOR_NAMES).toHaveLength(12);
    expect(new Set(COLOR_NAMES).size).toBe(12);
    for (const n of COLOR_NAMES) {
      expect(colorHex(n, "light")).toMatch(/^#[0-9a-f]{6}$/);
      expect(colorHex(n, "dark")).toMatch(/^#[0-9a-f]{6}$/);
      expect(colorHex(n, "light")).not.toBe(colorHex(n, "dark"));
    }
    expect(new Set(COLOR_NAMES.map((n) => colorHex(n, "light"))).size).toBe(12);
  });
  it("isColorName", () => {
    expect(isColorName("red")).toBe(true);
    expect(isColorName("Red")).toBe(false);
    expect(isColorName("magenta")).toBe(false);
  });
  it("withAlpha makes rgba", () => {
    expect(withAlpha("#ff8000", 0.5)).toBe("rgba(255,128,0,0.5)");
  });
});
