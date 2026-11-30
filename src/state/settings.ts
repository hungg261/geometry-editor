export type Theme = "light" | "dark";

export interface Settings {
  theme: Theme;
  snap: boolean; // drag onto integer coordinates
  showGrid: boolean;
  showAxes: boolean;
  showCoords: boolean; // print (x, y) next to every point
  showLabels: boolean;
  pointRadius: number;
  lineWidth: number;
  fontSize: number;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: "light",
  snap: true,
  showGrid: true,
  showAxes: true,
  showCoords: false,
  showLabels: true,
  pointRadius: 4,
  lineWidth: 2,
  fontSize: 12,
};

export const RANGES = {
  pointRadius: { min: 2, max: 12 },
  lineWidth: { min: 1, max: 6 },
  fontSize: { min: 8, max: 24 },
} as const;

const KEY = "geometry-editor:settings";

const bool = (v: unknown, d: boolean): boolean =>
  typeof v === "boolean" ? v : d;

function num(v: unknown, d: number, min: number, max: number): number {
  if (typeof v !== "number" || !Number.isFinite(v)) return d;
  return Math.min(max, Math.max(min, v));
}

/* NOTE: anything unknown, missing or out of range falls back to the default,
 * so a stale or hand-edited value can never break the page */
export function sanitizeSettings(raw: unknown): Settings {
  const r = (typeof raw === "object" && raw !== null ? raw : {}) as Record<
    string,
    unknown
  >;
  const d = DEFAULT_SETTINGS;
  return {
    theme: r.theme === "dark" || r.theme === "light" ? r.theme : d.theme,
    snap: bool(r.snap, d.snap),
    showGrid: bool(r.showGrid, d.showGrid),
    showAxes: bool(r.showAxes, d.showAxes),
    showCoords: bool(r.showCoords, d.showCoords),
    showLabels: bool(r.showLabels, d.showLabels),
    pointRadius: num(
      r.pointRadius,
      d.pointRadius,
      RANGES.pointRadius.min,
      RANGES.pointRadius.max,
    ),
    lineWidth: num(
      r.lineWidth,
      d.lineWidth,
      RANGES.lineWidth.min,
      RANGES.lineWidth.max,
    ),
    fontSize: num(
      r.fontSize,
      d.fontSize,
      RANGES.fontSize.min,
      RANGES.fontSize.max,
    ),
  };
}

export function loadSettings(): Settings {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved !== null) return sanitizeSettings(JSON.parse(saved));
  } catch {
    /* NOTE: storage blocked or corrupt JSON: use the defaults below */
  }
  let prefersDark = false;
  try {
    prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  } catch {
    /* NOTE: no matchMedia (tests) */
  }
  return { ...DEFAULT_SETTINGS, theme: prefersDark ? "dark" : "light" };
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* NOTE: storage blocked */
  }
}
