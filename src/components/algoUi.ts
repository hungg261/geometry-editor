import { GROUPS, GroupId } from "../algorithms/algoRegistry";

/* NOTE: which groups of the Algos panel are folded, remembered in the browser.
 * A group that was never touched is open. */

export type GroupsOpen = Partial<Record<GroupId, boolean>>;

const KEY = "geometry-editor:algoGroups";

export const isGroupOpen = (open: GroupsOpen, id: GroupId): boolean =>
  open[id] !== false;

/* NOTE: only known groups with a true / false survive */
export function sanitizeGroupsOpen(raw: unknown): GroupsOpen {
  const out: GroupsOpen = {};
  if (typeof raw !== "object" || raw === null) return out;
  const r = raw as Record<string, unknown>;
  for (const g of GROUPS) {
    if (typeof r[g.id] === "boolean") out[g.id] = r[g.id] as boolean;
  }
  return out;
}

export function loadGroupsOpen(): GroupsOpen {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved !== null) return sanitizeGroupsOpen(JSON.parse(saved));
  } catch {
    /* NOTE: storage blocked or corrupt JSON: every group open */
  }
  return {};
}

export function saveGroupsOpen(open: GroupsOpen): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(open));
  } catch {
    /* NOTE: storage blocked */
  }
}

export function setAllGroups(isOpen: boolean): GroupsOpen {
  return Object.fromEntries(GROUPS.map((g) => [g.id, isOpen])) as GroupsOpen;
}

/* NOTE: what the Copy button puts on the clipboard: the short result, then the lines */
export const resultText = (r: { title?: string; lines: string[] }): string =>
  [...(r.title ? [r.title] : []), ...r.lines].join("\n");
