import { PANEL } from "./styles";
import { CopyButton } from "./ui";

interface Props {
  title: string; // "3 points"
  lines: string[];
  onClear: () => void;
}

/* NOTE: the facts about what Shift+click has picked, floating in the corner of
 * the canvas; it exists only while something is picked */
function PickCard({ title, lines, onClear }: Props) {
  return (
    <section
      aria-label="Picked"
      className={`${PANEL} absolute left-2 top-2 z-10 max-h-[70%] w-72 max-w-[85%] space-y-1 overflow-y-auto p-2 text-xs thin-scrollbar`}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-2">
        <h4 className="font-semibold">{title}</h4>
        <div className="flex items-center gap-2">
          <CopyButton text={[title, ...lines].join("\n")} />
          <button
            type="button"
            aria-label="Clear picks"
            title="Clear the picks (Esc)"
            className="text-border-hover hover:text-text"
            onClick={onClear}
          >
            ✕
          </button>
        </div>
      </div>
      <ul className="space-y-0.5 font-light">
        {lines.map((l, i) => (
          <li key={i} className="break-words">
            {l}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default PickCard;
