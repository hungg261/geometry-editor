/* NOTE: the tools of the toolbar above the canvas */
export type Tool = "move" | "paint" | "pen" | "eraser" | "text";

export const TOOLS: { id: Tool; name: string; hint: string }[] = [
  { id: "move", name: "Move", hint: "Drag vertices and the view" },
  { id: "paint", name: "Paint", hint: "Click a shape to colour it (Alt-click removes the colour)" },
  { id: "pen", name: "Pen", hint: "Draw freehand on the plane" },
  { id: "eraser", name: "Eraser", hint: "Drag over pen strokes and text notes to delete them" },
  { id: "text", name: "Text", hint: "Click to write a note; click a note to edit it" },
];

export interface PenStyle {
  color: import("../state/colors").ColorName;
  width: number; // px
  alpha: number; // 0.1 .. 1
}

export interface TextStyle {
  color: import("../state/colors").ColorName;
  size: number; // px
  bold: boolean;
}

export const DEFAULT_PEN: PenStyle = { color: "red", width: 3, alpha: 1 };
export const DEFAULT_TEXT_STYLE: TextStyle = { color: "blue", size: 16, bold: false };
export const DEFAULT_ERASER = 14; // px radius
