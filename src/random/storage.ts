import { DEFAULT_RANDOM, KINDS, RandConfig } from "./generator";

/* NOTE: the last configuration of the Random dialog, remembered in the browser.
 * It is read back field by field, so an old or edited value can never put the
 * dialog in a broken state. */

const KEY = "geometry-editor:random";

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export function sanitizeRandom(raw: unknown): RandConfig {
  if (!isObj(raw)) return { ...DEFAULT_RANDOM };
  const out: Record<string, unknown> = { ...DEFAULT_RANDOM };
  const d = DEFAULT_RANDOM as unknown as Record<string, unknown>;
  for (const key of Object.keys(d)) {
    const v = raw[key];
    if (typeof v === typeof d[key] && (typeof v !== "number" || Number.isFinite(v))) out[key] = v;
  }
  if (!KINDS.some((k) => k.id === out.kind)) out.kind = DEFAULT_RANDOM.kind;
  if (out.layout !== "block" && out.layout !== "lines") out.layout = DEFAULT_RANDOM.layout;
  if (out.target !== "this" && out.target !== "new") out.target = DEFAULT_RANDOM.target;
  return out as unknown as RandConfig;
}

export function loadRandom(): RandConfig {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved !== null) return sanitizeRandom(JSON.parse(saved));
  } catch {
    /* NOTE: storage blocked or corrupt JSON: the defaults */
  }
  return { ...DEFAULT_RANDOM };
}

/* NOTE: has the Random dialog been set up (and its Generate pressed) before? */
export function hasSavedRandom(): boolean {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
}

export function saveRandom(c: RandConfig): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(c));
  } catch {
    /* NOTE: storage blocked */
  }
}
