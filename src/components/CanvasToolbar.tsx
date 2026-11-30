import { ICON_BTN } from "./styles";

interface Props {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onFit: () => void;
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
 * (the drawing tools will join them later) */
function CanvasToolbar({ canUndo, canRedo, onUndo, onRedo, onFit }: Props) {
  return (
    <div className="font-jetbrains mb-3 flex items-center justify-between gap-x-3">
      <div className="flex gap-1.5 shrink-0">
        <button
          className={ICON_BTN}
          aria-label="Fit"
          title="Fit the whole drawing"
          onClick={onFit}
        >
          <svg {...icon}>
            <path d="M8 3H5a2 2 0 0 0-2 2v3" />
            <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
            <path d="M3 16v3a2 2 0 0 0 2 2h3" />
            <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
          </svg>
        </button>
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
