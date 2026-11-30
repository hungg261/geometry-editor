import { Scene } from "../types";
import { ColorName } from "../state/colors";
import { setColor } from "./serializeInput";

/* NOTE: what a click with the Paint tool does to the text: colour the shape (or
 * take its colour away when `clear` is set, e.g. with Alt held, or when the
 * "no colour" swatch is chosen). A shape of an `n` / `G n` block is coloured on
 * its own line (a point) or on its header (a polygon). Null when nothing would
 * change. */
export function paintShape(
  text: string,
  scene: Scene,
  shapeIndex: number,
  color: ColorName | null,
  clear = false,
): string | null {
  const shape = scene.shapes[shapeIndex];
  if (!shape) return null;
  const want = clear ? null : color;
  if ((shape.color ?? null) === want) return null;
  const next = setColor(text, shape.line, want);
  return next === text ? null : next;
}
