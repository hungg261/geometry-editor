import { Tool } from "../canvas/tools";

/* NOTE: <<- Summary ->>
 * Keyboard shortcuts as a pure decision: a key event plus "is the user typing"
 * and "is a dialog open" gives an action or nothing. The App only runs it.
 */

export type ShortcutAction =
  | { type: "tool"; tool: Tool }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "help" }
  | { type: "search" }
  | { type: "fit" }
  | { type: "escape" }
  | { type: "zoom"; factor: number }
  | { type: "prevTab" }
  | { type: "nextTab" };

export interface KeyInfo {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}

export interface KeyContext {
  typing: boolean; // focus is in a text box
  dialog: boolean; // a dialog is open
}

export const ZOOM_STEP = 1.25;

const TOOL_KEYS: Record<string, Tool> = { v: "move", b: "paint", p: "pen", e: "eraser", t: "text" };
const TOOL_DIGITS: Tool[] = ["move", "paint", "pen", "eraser", "text"];

export function resolveShortcut(e: KeyInfo, ctx: KeyContext): ShortcutAction | null {
  if (ctx.dialog) return null;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  const mod = e.ctrlKey || e.metaKey;

  if (mod && !e.altKey) {
    if (key === "k") return { type: "search" };
    if (key === "/") return { type: "help" };
    if (key === "z") return e.shiftKey ? { type: "redo" } : { type: "undo" };
    if (key === "y") return { type: "redo" };
    return null;
  }
  if (mod) return null;

  // NOTE: Alt+1..5 picks a tool even from inside a text box
  if (e.altKey) {
    const at = "12345".indexOf(key);
    return key.length === 1 && at >= 0 ? { type: "tool", tool: TOOL_DIGITS[at] } : null;
  }

  // NOTE: plain keys are for the page only; in a text box they are text
  if (ctx.typing) return null;
  if (key in TOOL_KEYS) return { type: "tool", tool: TOOL_KEYS[key] };
  if (key === "f") return { type: "fit" };
  if (key === "+" || key === "=") return { type: "zoom", factor: ZOOM_STEP };
  if (key === "-") return { type: "zoom", factor: 1 / ZOOM_STEP };
  if (key === "[") return { type: "prevTab" };
  if (key === "]") return { type: "nextTab" };
  if (key === "Escape") return { type: "escape" };
  return null;
}

/* NOTE: what the Shortcuts dialog lists (kept next to the rules above) */
export const SHORTCUTS: { keys: string; what: string }[] = [
  { keys: "V  B  P  E  T", what: "Tool: Move, Paint, Pen, Eraser, Text" },
  { keys: "Alt+1 … Alt+5", what: "The same five tools, also while typing" },
  { keys: "Esc", what: "Clear the picked items, else back to the Move tool" },
  { keys: "Shift+click", what: "Pick a point or shape (Move tool) and see facts about it" },
  { keys: "F", what: "Fit the view to everything shown" },
  { keys: "+   -", what: "Zoom in / out" },
  { keys: "[   ]", what: "Previous / next tab" },
  { keys: "Ctrl+Z", what: "Undo" },
  { keys: "Ctrl+Y  or  Ctrl+Shift+Z", what: "Redo" },
  { keys: "Ctrl+K", what: "Search the algorithms" },
  { keys: "Ctrl+/", what: "This list" },
];

/* NOTE: the neighbour tab id (wrapping), or the same id when there is one tab */
export function neighbourTab(ids: readonly number[], active: number, step: 1 | -1): number {
  const at = ids.indexOf(active);
  if (at < 0 || ids.length === 0) return active;
  return ids[(at + step + ids.length) % ids.length];
}
