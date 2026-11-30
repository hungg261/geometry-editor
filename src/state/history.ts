/* NOTE: <<- Summary ->>
 * App-level undo / redo, same mechanism as graph_editor. Every undoable action
 * pushes an entry; applying an entry performs it and returns the entry that
 * reverses it, so undo and redo share one code path (undo pops from `past` and
 * pushes the inverse to `future`, redo does the opposite). Pushing a new action
 * clears `future`.
 */

export interface HistoryEntry {
  apply: () => HistoryEntry;
}

const MAX_ENTRIES = 200;

let past: HistoryEntry[] = [];
let future: HistoryEntry[] = [];
let version = 0;
const listeners = new Set<() => void>();

function emit(): void {
  version++;
  listeners.forEach((fn) => fn());
}

export function pushHistory(entry: HistoryEntry): void {
  past.push(entry);
  future = [];
  while (past.length > MAX_ENTRIES) past.shift();
  emit();
}

export function undo(): void {
  const entry = past.pop();
  if (entry === undefined) return;
  future.push(entry.apply());
  emit();
}

export function redo(): void {
  const entry = future.pop();
  if (entry === undefined) return;
  past.push(entry.apply());
  emit();
}

/* NOTE: forget everything (used by tests and when a share link is opened) */
export function resetHistory(): void {
  past = [];
  future = [];
  emit();
}

export const canUndo = (): boolean => past.length > 0;
export const canRedo = (): boolean => future.length > 0;

export function subscribeHistory(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export const getHistoryVersion = (): number => version;
