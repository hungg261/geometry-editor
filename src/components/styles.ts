/* NOTE: <<- Summary ->>
 * Class strings shared by the panels and dialogs, so that every card, pill,
 * chip and button looks like graph_editor's (same Tailwind theme tokens).
 */

// a rounded panel with a thin border; sections inside are split with HR
export const CARD =
  "flex flex-col border-2 rounded-lg bg-block shadow-shadow shadow border-border hover:border-border-hover p-3 space-y-3";
export const HR = "border-dashed border-border";

// tan "Clear"-style and green "Random"-style action buttons
export const BTN_CLEAR =
  "bg-clear-normal hover:bg-clear-hover active:bg-clear-active rounded-md px-2 py-1 whitespace-nowrap text-sm disabled:opacity-50 disabled:pointer-events-none";
export const BTN_GREEN =
  "bg-randomize hover:bg-randomize-hover active:bg-randomize-active rounded-md px-2 py-1 whitespace-nowrap text-sm disabled:opacity-50 disabled:pointer-events-none";
// outlined buttons under the canvas (Import, Export, Download)
export const BTN_OUTLINE =
  "font-jetbrains text-sm border-2 border-border rounded-lg px-2 py-1.5 hover:border-border-hover";

// tab pills (Modes | Algos | Appearance) and the small "Init" button
export const PILL_ON =
  "h-7 border-2 border-clear-normal bg-clear-hover hover:bg-clear-active rounded-md px-2 py-1 inline-flex items-center justify-center active:bg-tab-active font-semibold";
export const PILL_OFF =
  "h-7 border-2 border-border bg-block hover:border-border-hover hover:bg-tab-hover rounded-md px-2 py-1 inline-flex items-center justify-center active:bg-tab-active font-semibold";

// chips inside dialogs: tan when selected
export const CHIP = "px-2 rounded-md";
export const CHIP_ON = "bg-clear-hover";
export const CHIP_OFF =
  "bg-ovr-darkened bg-opacity-50 hover:bg-clear-hover hover:bg-opacity-50";

// square icon buttons of the toolbar above the canvas
export const ICON_BTN =
  "inline-flex transition duration-500 ease-in-out hover:rounded-3xl border-2 border-border text-center text-lg hover:border-border-hover hover:bg-tab-hover rounded-md w-7 h-7 items-center justify-center active:bg-tab-active disabled:opacity-40 disabled:pointer-events-none";

// the same button with a word instead of an icon (Fit)
export const TEXT_BTN =
  "inline-flex transition duration-500 ease-in-out hover:rounded-3xl border-2 border-border text-sm hover:border-border-hover hover:bg-tab-hover rounded-md h-7 px-2 items-center justify-center active:bg-tab-active disabled:opacity-40 disabled:pointer-events-none";

// text boxes
export const TEXTAREA =
  "bg-ovr font-jetbrains resize-none border-2 rounded-md px-2 py-1 focus:outline-none text-sm placeholder-placeholder w-auto thin-scrollbar";
export const INPUT =
  "bg-ovr border-2 border-border rounded-md px-2 py-1 text-sm outline-none focus:border-border-active placeholder-placeholder";

// a small floating panel (menus, credits)
export const PANEL =
  "border-2 border-border-hover rounded-lg bg-block shadow shadow-shadow";
