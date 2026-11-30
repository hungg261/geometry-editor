import { ICON_BTN, TEXT_BTN } from "./styles";
import { ZOOM_STEP } from "../state/shortcuts";
import { TOOLS, Tool } from "../canvas/tools";

export type { Tool };

interface Props {
  tool: Tool;
  onTool: (t: Tool) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onFit: () => void;
  onZoom: (factor: number) => void;
}

const icon = {
  viewBox: "0 0 24 24",
  fill: "none",
  className: "stroke-text w-4/5 h-4/5",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

/* NOTE: the row above the canvas: Fit on the left, Undo / Redo on the right
 * (the tools sit beside Fit) */
function CanvasToolbar({ tool, onTool, canUndo, canRedo, onUndo, onRedo, onFit, onZoom }: Props) {
  return (
    <div className="font-jetbrains mb-3 flex items-center justify-between gap-x-3">
      <div className="flex gap-1.5 shrink-0">
        {/* NOTE: a word, not an icon: the usual four-corner icon reads as
            "full screen", which this is not */}
        <button
          className={TEXT_BTN}
          title="Zoom and move the view so the whole drawing fits"
          onClick={onFit}
        >
          Fit
        </button>
        <button className={TEXT_BTN} aria-label="Zoom out" title="Zoom out (-)" onClick={() => onZoom(1 / ZOOM_STEP)}>
          −
        </button>
        <button className={TEXT_BTN} aria-label="Zoom in" title="Zoom in (+)" onClick={() => onZoom(ZOOM_STEP)}>
          +
        </button>
        <div role="radiogroup" aria-label="Tool" className="flex gap-1.5">
          {TOOLS.map(({ id, name, hint }) => (
            <button
              key={id}
              role="radio"
              aria-checked={tool === id}
              title={hint}
              className={`${TEXT_BTN} ${tool === id ? "bg-clear-hover" : ""}`}
              onClick={() => onTool(id)}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="flex gap-1.5 shrink-0">
        <button
          className={ICON_BTN}
          aria-label="Undo"
          title="Undo (Ctrl+Z)"
          disabled={!canUndo}
          onClick={onUndo}
        >
          <svg {...icon}>
            <path d="M3 7v6h6" />
            <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" />
          </svg>
        </button>
        <button
          className={ICON_BTN}
          aria-label="Redo"
          title="Redo (Ctrl+Y)"
          disabled={!canRedo}
          onClick={onRedo}
        >
          <svg {...icon}>
            <path d="M21 7v6h-6" />
            <path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3L21 13" />
          </svg>
        </button>
      </div>
    </div>
  );
}

export default CanvasToolbar;
