import { ReactNode, useRef } from "react";
import { ParseError } from "../types";
import { BTN_CLEAR, BTN_GREEN, CARD, TEXTAREA } from "./styles";

interface Props {
  text: string;
  errors: ParseError[];
  shapeCount: number;
  onEdit: (text: string) => void;
  onClear: () => void;
  onBuild: () => void; // the Build… dialog
  onRandom: () => void; // make a case at once with the saved settings
  onRandomSettings: () => void; // the gear
  onPasted?: (pasted: string, replacesAll: boolean) => void; // text was pasted into the box
  hint?: ReactNode; // shown under the box (the smart-paste line)
}

const PLACEHOLDER = `One shape per line:
  x y               point
  x1 y1 x2 y2       segment
  C cx cy r         circle
  G x1 y1 ... xk yk polygon
or "n", then n lines "x y"`;

/* NOTE: the input card: the text box, what is wrong with it (or how many
 * shapes it holds) and the Clear button */
function InputPanel({
  text,
  errors,
  shapeCount,
  onEdit,
  onClear,
  onBuild,
  onRandom,
  onRandomSettings,
  onPasted,
  hint,
}: Props) {
  const bad = errors.length > 0;
  const box = useRef<HTMLTextAreaElement>(null);
  // NOTE: a click on "Line N: ..." selects that line in the box and scrolls to it
  const jumpTo = (line: number) => {
    const ta = box.current;
    if (!ta) return;
    const lines = ta.value.split("\n");
    let start = 0;
    for (let i = 0; i < line && i < lines.length; i++) start += lines[i].length + 1;
    const end = start + (lines[line]?.length ?? 0);
    ta.focus();
    ta.setSelectionRange(start, end);
    const lh = parseFloat(getComputedStyle(ta).lineHeight) || 24;
    ta.scrollTop = Math.max(0, line * lh - ta.clientHeight / 2);
  };
  return (
    <section className={`${CARD} list-none`} aria-label="Input">
      <textarea
        className={`${TEXTAREA} h-64 font-semibold text-lg lg:h-80 ${
          bad ? "border-format-bad-border" : "border-border focus:border-border-active"
        }`}
        ref={box}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        wrap="off"
        placeholder={PLACEHOLDER}
        value={text}
        onChange={(e) => onEdit(e.target.value)}
        onPaste={(e) => {
          const ta = e.currentTarget;
          const all = ta.value === "" || (ta.selectionStart === 0 && ta.selectionEnd === ta.value.length);
          onPasted?.(e.clipboardData.getData("text"), all);
        }}
        aria-label="Input text"
        aria-invalid={bad}
      />

      {hint}

      {bad ? (
        <ul
          className="max-h-32 overflow-y-auto text-xs text-format-bad-border thin-scrollbar"
          aria-label="Input errors"
        >
          {errors.map((e, i) => (
            <li key={i}>
              <button
                type="button"
                className="text-left hover:underline"
                title="Select this line in the box"
                onClick={() => jumpTo(e.line)}
              >
                Line {e.line + 1}: {e.message}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="text-sm font-light text-border-hover">
          {shapeCount} {shapeCount === 1 ? "shape" : "shapes"}
        </div>
      )}

      <div className="flex justify-between">
        <button className={BTN_CLEAR} onClick={onClear} disabled={text === ""}>
          Clear
        </button>
        <button className={BTN_CLEAR} onClick={onBuild} title="Make a new case out of this tab">
          Build…
        </button>
        <div className="inline-flex">
          <button
            className={`${BTN_GREEN} rounded-r-none`}
            title="Make a new random case with the saved settings"
            onClick={onRandom}
          >
            Random
          </button>
          <button
            className={`${BTN_GREEN} rounded-l-none border-l border-border px-1.5`}
            aria-label="Random settings"
            title="Random settings"
            onClick={onRandomSettings}
          >
            ⚙
          </button>
        </div>
      </div>
    </section>
  );
}

export default InputPanel;
