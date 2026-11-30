import {
  ALL_OFF,
  AlgoOn,
  AlgoOptions,
  DEFAULT_ALGO_OPTIONS,
} from "../algorithms/algoRegistry";
import { MAX_SCALE, MIN_SCALE, Viewport } from "../canvas/viewport";
import { Settings, sanitizeSettings } from "./settings";
import { MAX_TABS } from "./workspace";
import { Drawings, drawingsForShare, sanitizeDrawings } from "./drawings";

/* NOTE: <<- Summary ->>
 * A share link / code holds the input text plus, if the sender ticks them, the
 * viewport, the algorithms that are on and the settings. With several tabs it
 * also holds `tabs` (every text) and `active`; `text` is always the active
 * tab's text, so a link from before tabs existed is just one tab.
 *
 *   code = "z=" + base64url(deflate-raw(JSON))     (normal)
 *        = "g=" + base64url(JSON)                  (browser cannot compress)
 *   link = <page url>#<code>
 *
 * Everything lives in the URL hash, nothing is uploaded. A code can come from
 * anyone, so decoding checks every field and caps the decompressed size.
 */

export interface ShareData {
  text: string; // the active tab
  tabs?: string[]; // every tab, present only with 2 or more
  active?: number; // index into tabs
  viewport?: Viewport;
  settings?: Settings;
  algos?: { on: AlgoOn; options: AlgoOptions };
  drawings?: Drawings; // pen strokes and text notes (ids are given anew when read)
}

export interface ShareParts {
  view: boolean;
  algos: boolean;
  settings: boolean;
  drawings: boolean;
}

export const NO_PARTS: ShareParts = { view: false, algos: false, settings: false, drawings: false };

export const MAX_TEXT = 1_000_000; // characters of input text
const MAX_JSON_BYTES = 4 * 1024 * 1024; // decompressed size cap

/* ------------------------------------------------------------ base64url */

export function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromBase64Url(s: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]*$/.test(s)) return null;
  try {
    const b = s.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(b + "=".repeat((4 - (b.length % 4)) % 4));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

/* ---------------------------------------------------------- compression */

async function pipe(
  input: Uint8Array,
  stream: CompressionStream | DecompressionStream,
  cap: number,
): Promise<Uint8Array> {
  const writer = stream.writable.getWriter();
  // NOTE: errors surface on the read side; keep these from going unhandled
  writer.write(input as BufferSource).catch(() => undefined);
  writer.close().catch(() => undefined);
  const reader = stream.readable.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > cap) {
      await reader.cancel();
      throw new Error("too large");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

const canCompress = (): boolean =>
  typeof CompressionStream !== "undefined" &&
  typeof DecompressionStream !== "undefined";

/* ----------------------------------------------------------- encode/decode */

export async function encodeShare(data: ShareData): Promise<string> {
  // NOTE: ids are only for this session: they are left out of the link
  const wire = data.drawings ? { ...data, drawings: drawingsForShare(data.drawings) } : data;
  const json = new TextEncoder().encode(JSON.stringify(wire));
  if (canCompress()) {
    try {
      const z = await pipe(json, new CompressionStream("deflate-raw"), Infinity);
      return "z=" + toBase64Url(z);
    } catch {
      /* NOTE: format not supported: fall through to the plain code */
    }
  }
  return "g=" + toBase64Url(json);
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const num = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;

export function sanitizeViewport(raw: unknown): Viewport | undefined {
  if (!isObj(raw)) return undefined;
  const cx = num(raw.cx);
  const cy = num(raw.cy);
  const scale = num(raw.scale);
  if (cx === null || cy === null || scale === null) return undefined;
  return { cx, cy, scale: Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale)) };
}

function sanitizeAlgos(raw: unknown): ShareData["algos"] {
  if (!isObj(raw)) return undefined;
  const on = { ...ALL_OFF };
  const rawOn = isObj(raw.on) ? raw.on : {};
  for (const k of Object.keys(on) as (keyof AlgoOn)[]) on[k] = rawOn[k] === true;
  // NOTE: every known option, taken only if it has the type of its default
  const rawOpt = isObj(raw.options) ? raw.options : {};
  const options = { ...DEFAULT_ALGO_OPTIONS } as Record<string, unknown>;
  for (const key of Object.keys(DEFAULT_ALGO_OPTIONS)) {
    const fallback = (DEFAULT_ALGO_OPTIONS as unknown as Record<string, unknown>)[key];
    options[key] = typeof rawOpt[key] === typeof fallback ? rawOpt[key] : fallback;
  }
  return { on, options: options as unknown as AlgoOptions };
}

/* NOTE: 2..MAX_TABS strings with a total size within MAX_TEXT, else undefined */
function sanitizeTabs(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw) || raw.length < 2 || raw.length > MAX_TABS) return undefined;
  if (!raw.every((t) => typeof t === "string")) return undefined;
  const total = raw.reduce((n: number, t: string) => n + t.length, 0);
  return total > MAX_TEXT ? undefined : (raw as string[]);
}

/* NOTE: only known, well-typed fields survive; null if there is no usable text */
export function sanitizeShare(raw: unknown): ShareData | null {
  if (!isObj(raw) || typeof raw.text !== "string") return null;
  if (raw.text.length > MAX_TEXT) return null;
  const out: ShareData = { text: raw.text };
  const tabs = sanitizeTabs(raw.tabs);
  if (tabs) {
    const a = num(raw.active);
    const active = a === null ? 0 : Math.min(tabs.length - 1, Math.max(0, Math.trunc(a)));
    out.tabs = tabs;
    out.active = active;
    out.text = tabs[active];
  }
  const viewport = sanitizeViewport(raw.viewport);
  if (viewport) out.viewport = viewport;
  if (isObj(raw.settings)) out.settings = sanitizeSettings(raw.settings);
  const algos = sanitizeAlgos(raw.algos);
  if (algos) out.algos = algos;
  const drawings = sanitizeDrawings(raw.drawings);
  if (drawings) out.drawings = drawings;
  return out;
}

/* NOTE: null for anything that is not a valid code, never throws */
export async function decodeShare(code: string): Promise<ShareData | null> {
  try {
    const kind = code.slice(0, 2);
    const bytes = fromBase64Url(code.slice(2));
    if (bytes === null || (kind !== "z=" && kind !== "g=")) return null;
    let json: Uint8Array;
    if (kind === "z=") {
      if (!canCompress()) return null;
      json = await pipe(bytes, new DecompressionStream("deflate-raw"), MAX_JSON_BYTES);
    } else {
      if (bytes.length > MAX_JSON_BYTES) return null;
      json = bytes;
    }
    return sanitizeShare(JSON.parse(new TextDecoder().decode(json)));
  } catch {
    return null;
  }
}

/* ----------------------------------------------------------- links & codes */

export function shareLink(
  code: string,
  loc: { origin: string; pathname: string } = window.location,
): string {
  return `${loc.origin}${loc.pathname}#${code}`;
}

/* NOTE: accepts a whole link or just the code; null if it is neither */
export function extractCode(input: string): string | null {
  const t = input.trim();
  const at = t.lastIndexOf("#");
  const code = (at >= 0 ? t.slice(at + 1) : t).trim();
  return /^[zg]=[A-Za-z0-9_-]+$/.test(code) ? code : null;
}

/* NOTE: what the Import box accepts: a link, a code, or the JSON of a
 * downloaded share file; null if it is none of them */
export async function parseImport(input: string): Promise<ShareData | null> {
  const code = extractCode(input);
  if (code !== null) return decodeShare(code);
  try {
    return sanitizeShare(JSON.parse(input));
  } catch {
    return null;
  }
}

export function buildShareData(
  state: {
    text: string; // the active tab
    tabs?: string[]; // every tab; used when there are 2 or more
    active?: number;
    viewport: Viewport;
    settings: Settings;
    algoOn: AlgoOn;
    algoOptions: AlgoOptions;
    drawings?: Drawings;
  },
  parts: ShareParts,
): ShareData {
  const data: ShareData = { text: state.text };
  if (state.tabs && state.tabs.length > 1) {
    data.tabs = state.tabs;
    data.active = state.active ?? 0;
  }
  if (parts.view) data.viewport = state.viewport;
  if (parts.settings) data.settings = state.settings;
  if (parts.algos) data.algos = { on: state.algoOn, options: state.algoOptions };
  if (parts.drawings && state.drawings && (state.drawings.strokes.length > 0 || state.drawings.notes.length > 0)) {
    data.drawings = state.drawings;
  }
  return data;
}

/* ------------------------------------------------------- opening a link */

let shared: ShareData | null = null;

/* NOTE: called once before the first render: decodes `#z=...` if present */
export async function loadShared(): Promise<void> {
  const hash = typeof location === "undefined" ? "" : location.hash.slice(1);
  if (hash === "") return;
  const code = extractCode(hash);
  shared = code === null ? null : await decodeShare(code);
  if (code !== null) {
    // NOTE: drop the hash so a refresh does not undo later edits
    history.replaceState(null, "", location.pathname + location.search);
  }
}

export const getShared = (): ShareData | null => shared;
