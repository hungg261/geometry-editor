import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, sanitizeSettings } from "./settings";

describe("sanitizeSettings", () => {
  it("returns the defaults for garbage", () => {
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings("x")).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings(42)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings({})).toEqual(DEFAULT_SETTINGS);
  });

  it("keeps valid values", () => {
    const s = sanitizeSettings({
      theme: "dark",
      snap: false,
      pointRadius: 7,
    });
    expect(s.theme).toBe("dark");
    expect(s.snap).toBe(false);
    expect(s.pointRadius).toBe(7);
  });

  it("clamps numbers and rejects wrong types", () => {
    const s = sanitizeSettings({
      pointRadius: 1000,
      lineWidth: -5,
      fontSize: "big",
      theme: "blue",
      showGrid: "yes",
    });
    expect(s.pointRadius).toBe(12);
    expect(s.lineWidth).toBe(1);
    expect(s.fontSize).toBe(DEFAULT_SETTINGS.fontSize);
    expect(s.theme).toBe(DEFAULT_SETTINGS.theme);
    expect(s.showGrid).toBe(DEFAULT_SETTINGS.showGrid);
  });

  it("rejects NaN and Infinity", () => {
    const s = sanitizeSettings({ pointRadius: NaN, lineWidth: Infinity });
    expect(s.pointRadius).toBe(DEFAULT_SETTINGS.pointRadius);
    expect(s.lineWidth).toBe(DEFAULT_SETTINGS.lineWidth);
  });
});
