import {
  ALGOS,
  ALL_OFF,
  AlgoEntry,
  AlgoId,
  AlgoOn,
  GroupId,
} from "../algorithms/algoRegistry";

/* NOTE: <<- Summary ->>
 * The pure rules behind the Algos panel: which algorithms are listed (search,
 * "On only"), what the group badge counts, and how "Turn all off" and
 * "Restore" work. The panel itself only draws what these return.
 */

export function matchesQuery(a: AlgoEntry, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (needle === "") return true;
  return (
    a.name.toLowerCase().includes(needle) ||
    a.keywords.some((k) => k.includes(needle))
  );
}

/* NOTE: the algorithms to list, in registry order. "On only" keeps the ones
 * that are on, including one that is struck through but still on, so that it
 * can be switched off. It combines with the search text. */
export function visibleAlgos(
  query: string,
  onOnly: boolean,
  on: AlgoOn,
  algos: AlgoEntry[] = ALGOS,
): AlgoEntry[] {
  return algos.filter((a) => matchesQuery(a, query) && (!onOnly || on[a.id]));
}

export const countOn = (on: AlgoOn): number =>
  ALGOS.filter((a) => on[a.id]).length;

/* NOTE: what a group's badge shows: algorithms that are on AND usable now, so
 * a struck-through one that is still on is not counted */
export function groupOnCount(
  group: GroupId,
  on: AlgoOn,
  isLocked: (a: AlgoEntry) => boolean,
  algos: AlgoEntry[] = ALGOS,
): number {
  return algos.filter((a) => a.group === group && on[a.id] && !isLocked(a)).length;
}

/* NOTE: switch everything off and remember exactly what was on */
export function turnAllOff(on: AlgoOn): { next: AlgoOn; restore: AlgoId[] } {
  return {
    next: { ...ALL_OFF },
    restore: ALGOS.filter((a) => on[a.id]).map((a) => a.id),
  };
}

/* NOTE: turn those algorithms back on. It only ever switches things ON, so
 * something that is on now (or that clashes with what was turned on since)
 * is never switched off. */
export function restoreOn(on: AlgoOn, restore: AlgoId[]): AlgoOn {
  const next = { ...on };
  for (const id of restore) next[id] = true;
  return next;
}

/* NOTE: the label of the "Expand all" / "Collapse all" link: it offers
 * whichever applies */
export function expandAllLabel(
  groups: GroupId[],
  isOpen: (g: GroupId) => boolean,
): "Expand all" | "Collapse all" {
  return groups.length > 0 && groups.every(isOpen) ? "Collapse all" : "Expand all";
}
