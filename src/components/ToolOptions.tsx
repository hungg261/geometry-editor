import { ColorName } from "../state/colors";
import { Theme } from "../state/settings";
import { ALPHAS, SIZES, WIDTHS } from "../state/drawings";
import { PenStyle, TextStyle, Tool } from "../canvas/tools";
import PaintBar from "./PaintBar";
import { BTN_CLEAR } from "./styles";
import { RANGE_CLASS } from "./ui";

interface Props {
  tool: Tool;
  theme: Theme;
  paintColor: ColorName | null;
  onPaintColor: (c: ColorName | null) => void;
  pen: PenStyle;
  onPen: (p: PenStyle) => void;
  text: TextStyle;
  onText: (t: TextStyle) => void;
  eraser: number;
  onEraser: (r: number) => void;
  drawingCount: number; // strokes + notes
  onClearDrawings: () => void;
}

function Range({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  show = (v) => String(v),
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  show?: (v: number) => string;
}) {
  return (
    <label className="flex items-center gap-2 text-xs">
      <span>{label}</span>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className={`${RANGE_CLASS} w-28`}
      />
      <span className="w-8 font-light text-border-hover">{show(value)}</span>
    </label>
  );
}

/* NOTE: the options of the tool that is on, in a row under the toolbar: the
 * colours for Paint, Pen and Text, and what each tool needs besides */
function ToolOptions(p: Props) {
  // NOTE: the row keeps one height for every tool, so the canvas does not jump
  if (p.tool === "move") {
    return (
      <div className="font-jetbrains mb-3 text-xs font-light text-border-hover lg:min-h-[6rem]">
        Drag a vertex to move it · drag empty space to pan · scroll to zoom
      </div>
    );
  }
  return (
    <div className="font-jetbrains mb-3 flex flex-col gap-2 lg:min-h-[6rem]">
      {p.tool === "paint" && <PaintBar color={p.paintColor} theme={p.theme} onColor={p.onPaintColor} />}
      {p.tool === "pen" && (
        <>
          <PaintBar color={p.pen.color} theme={p.theme} allowNone={false} onColor={(c) => c && p.onPen({ ...p.pen, color: c })} />
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <Range label="Pen width" value={p.pen.width} min={WIDTHS.min} max={WIDTHS.max} onChange={(width) => p.onPen({ ...p.pen, width })} />
            <Range
              label="Pen opacity"
              value={p.pen.alpha}
              min={ALPHAS.min}
              max={ALPHAS.max}
              step={0.05}
              onChange={(alpha) => p.onPen({ ...p.pen, alpha })}
              show={(v) => `${Math.round(v * 100)}%`}
            />
          </div>
        </>
      )}
      {p.tool === "text" && (
        <>
          <PaintBar color={p.text.color} theme={p.theme} allowNone={false} onColor={(c) => c && p.onText({ ...p.text, color: c })} />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <Range label="Text size" value={p.text.size} min={SIZES.min} max={SIZES.max} onChange={(size) => p.onText({ ...p.text, size })} />
            <label className="flex cursor-pointer items-center gap-1 text-xs">
              <input
                type="checkbox"
                checked={p.text.bold}
                onChange={(e) => p.onText({ ...p.text, bold: e.target.checked })}
              />
              <span>Bold</span>
            </label>
          </div>
        </>
      )}
      {p.tool === "eraser" && <Range label="Eraser size" value={p.eraser} min={4} max={48} onChange={p.onEraser} />}
      {p.tool !== "paint" && (
        <div>
          <button className={`${BTN_CLEAR} text-xs`} disabled={p.drawingCount === 0} onClick={p.onClearDrawings}>
            Clear drawings{p.drawingCount > 0 ? ` · ${p.drawingCount}` : ""}
          </button>
        </div>
      )}
    </div>
  );
}

export default ToolOptions;
