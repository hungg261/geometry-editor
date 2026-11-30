import { COLOR_NAMES, ColorName, colorHex } from "../state/colors";
import { Theme } from "../state/settings";

interface Props {
  color: ColorName | null; // null = take the colour away
  theme: Theme;
  onColor: (c: ColorName | null) => void;
  allowNone?: boolean; // the "none" swatch (Paint only)
}

/* NOTE: the colours of the Paint tool, shown under the toolbar while it is on */
function PaintBar({ color, theme, onColor, allowNone = true }: Props) {
  const ring = "ring-2 ring-offset-1 ring-border-active ring-offset-block";
  return (
    <div
      role="radiogroup"
      aria-label="Paint colour"
      className="font-jetbrains mb-3 flex flex-wrap items-center gap-1.5"
    >
      {COLOR_NAMES.map((name) => (
        <button
          key={name}
          role="radio"
          aria-checked={color === name}
          aria-label={name}
          title={name}
          className={`h-6 w-6 rounded-full border border-border ${color === name ? ring : ""}`}
          style={{ backgroundColor: colorHex(name, theme) }}
          onClick={() => onColor(name)}
        />
      ))}
      {allowNone && (
      <button
        role="radio"
        aria-checked={color === null}
        aria-label="no colour"
        title="No colour: clicking a shape takes its colour away"
        className={`h-6 rounded-full border border-border px-2 text-xs ${color === null ? ring : ""}`}
        onClick={() => onColor(null)}
      >
        none
      </button>
      )}
    </div>
  );
}

export default PaintBar;
