import { Drawings, NO_DRAWINGS } from "./drawings";

/* NOTE: <<- Summary ->>
 * Several test cases ("tabs") in one editor. A Workspace is immutable plain
 * data: every function returns a new one, so history can keep snapshots.
 * Tab ids only ever grow (never reused), so a colour or a "hidden" flag that is
 * remembered by id cannot jump to another tab after a delete.
 */

export interface Tab {
  id: number;
  text: string;
}

export interface Workspace {
  tabs: Tab[];
  active: number; // id of the active tab
  drawings: Drawings; // pen strokes and text notes: one layer for every tab
}

export const MAX_TABS = 50;

let counter = 0;
const freshId = (): number => ++counter;

export function makeWorkspace(texts: string[], active = 0, drawings: Drawings = NO_DRAWINGS): Workspace {
  const list = texts.length > 0 ? texts.slice(0, MAX_TABS) : [""];
  const tabs = list.map((text) => ({ id: freshId(), text }));
  const at = Math.min(tabs.length - 1, Math.max(0, Math.trunc(active) || 0));
  return { tabs, active: tabs[at].id, drawings };
}

export const activeIndex = (ws: Workspace): number =>
  Math.max(0, ws.tabs.findIndex((t) => t.id === ws.active));

export const activeTab = (ws: Workspace): Tab => ws.tabs[activeIndex(ws)];

export const texts = (ws: Workspace): string[] => ws.tabs.map((t) => t.text);

export const setActiveText = (ws: Workspace, text: string): Workspace => ({
  ...ws,
  tabs: ws.tabs.map((t) => (t.id === ws.active ? { ...t, text } : t)),
});

export const selectTab = (ws: Workspace, id: number): Workspace =>
  ws.tabs.some((t) => t.id === id) ? { ...ws, active: id } : ws;

/* NOTE: a new tab after the active one, which becomes active; unchanged at the
 * limit */
export function addTab(ws: Workspace, text = ""): Workspace {
  if (ws.tabs.length >= MAX_TABS) return ws;
  const tab = { id: freshId(), text };
  const tabs = ws.tabs.slice();
  tabs.splice(activeIndex(ws) + 1, 0, tab);
  return { ...ws, tabs, active: tab.id };
}

export const duplicateTab = (ws: Workspace, id: number): Workspace => {
  const src = ws.tabs.find((t) => t.id === id);
  if (!src || ws.tabs.length >= MAX_TABS) return ws;
  const tab = { id: freshId(), text: src.text };
  const tabs = ws.tabs.slice();
  tabs.splice(ws.tabs.indexOf(src) + 1, 0, tab);
  return { ...ws, tabs, active: tab.id };
};

/* NOTE: the last tab cannot be removed; removing the active one activates its
 * neighbour (the next, or the previous at the end) */
export function removeTab(ws: Workspace, id: number): Workspace {
  const at = ws.tabs.findIndex((t) => t.id === id);
  if (at < 0 || ws.tabs.length <= 1) return ws;
  const tabs = ws.tabs.filter((t) => t.id !== id);
  if (id !== ws.active) return { ...ws, tabs };
  return { ...ws, tabs, active: tabs[Math.min(at, tabs.length - 1)].id };
}

/* NOTE: same tabs, same texts, same drawings (which tab is active is not a change of content) */
export const sameContent = (a: Workspace, b: Workspace): boolean =>
  a === b ||
  (a.drawings === b.drawings &&
    a.tabs.length === b.tabs.length &&
    a.tabs.every((t, i) => t.id === b.tabs[i].id && t.text === b.tabs[i].text));

/* NOTE: the first text goes into the active tab, the others become new tabs
 * right after it (as many as fit); the active tab stays the same */
export function putTexts(ws: Workspace, list: string[]): Workspace {
  if (list.length === 0) return ws;
  const at = activeIndex(ws);
  const room = Math.max(0, MAX_TABS - ws.tabs.length);
  const extra = list.slice(1, 1 + room).map((text) => ({ id: freshId(), text }));
  const tabs = ws.tabs.map((t) => (t.id === ws.active ? { ...t, text: list[0] } : t));
  tabs.splice(at + 1, 0, ...extra);
  return { ...ws, tabs };
}
