/* NOTE: one colour per tab, taken from the tab id (not its position), so a tab
 * keeps its colour when another one is deleted. Used for the dot on the tab
 * and for the faded drawing of a tab that is not active. */
export const TAB_COLORS = [
  "#e5484d",
  "#f76b15",
  "#d6a100",
  "#30a46c",
  "#12a594",
  "#0090ff",
  "#8e4ec6",
  "#e93d82",
] as const;

export const tabColor = (id: number): string => TAB_COLORS[Math.abs(id) % TAB_COLORS.length];
