import type { Theme } from "./settings";

/* NOTE: <<- Summary ->>
 * The twelve colours a shape can have, written at the end of its line as
 * `@name` (for example `S 0 0 4 4 @red`). Each has one shade for the light and
 * one for the dark theme, so a coloured shape stays readable on both.
 */

export const COLOR_NAMES = [
  "red",
  "orange",
  "yellow",
  "lime",
  "green",
  "teal",
  "cyan",
  "blue",
  "purple",
  "pink",
  "brown",
  "gray",
] as const;

export type ColorName = (typeof COLOR_NAMES)[number];

export const isColorName = (s: string): s is ColorName =>
  (COLOR_NAMES as readonly string[]).includes(s);

const SHADES: Record<ColorName, { light: string; dark: string }> = {
  red: { light: "#cf222e", dark: "#ff7b72" },
  orange: { light: "#c2570c", dark: "#ffa657" },
  yellow: { light: "#a17a00", dark: "#e3b341" },
  lime: { light: "#5a8a00", dark: "#a5d66b" },
  green: { light: "#1a7f37", dark: "#56d364" },
  teal: { light: "#0f8f83", dark: "#3dd6c6" },
  cyan: { light: "#0a7ea4", dark: "#5cc8ff" },
  blue: { light: "#0550ae", dark: "#79a8ff" },
  purple: { light: "#7c3aed", dark: "#b794f6" },
  pink: { light: "#c2307a", dark: "#f778ba" },
  brown: { light: "#7d4e24", dark: "#c69a6d" },
  gray: { light: "#6b6b6b", dark: "#a0a0a0" },
};

export const colorHex = (name: ColorName, theme: Theme): string => SHADES[name][theme];

/* NOTE: "#rrggbb" as "rgba(r,g,b,a)" for fills */
export function withAlpha(hex: string, alpha: number): string {
  const n = (i: number) => parseInt(hex.slice(i, i + 2), 16);
  return `rgba(${n(1)},${n(3)},${n(5)},${alpha})`;
}
