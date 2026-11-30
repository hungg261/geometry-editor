import { ParseError } from "../types";
import { BTN_CLEAR, CARD, TEXTAREA } from "./styles";

interface Props {
  text: string;
  errors: ParseError[];
  shapeCount: number;
  onEdit: (text: string) => void;
  onClear: () => void;
}

const PLACEHOLDER = `One shape per line:
  x y               point
  x1 y1 x2 y2       segment
  C cx cy r         circle
  G x1 y1 ... xk yk polygon
or "n", then n lines "x y"`;

/* NOTE: the input card: the text box, what is wrong with it (or how many
 * shapes it holds) and the Clear button */
function InputPanel({ text, errors, shapeCount, onEdit, onClear }: Props) {
  const bad = errors.length > 0;
  return (
    <section className={`${CARD} list-none`} aria-label="Input">
      <textarea
        className={`${TEXTAREA} h-64 font-semibold text-lg lg:h-80 ${
          bad ? "border-format-bad-border" : "border-border focus:border-border-active"
        }`}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        wrap="off"
        placeholder={PLACEHOLDER}
        value={text}
        onChange={(e) => onEdit(e.target.value)}
        aria-label="Input text"
        aria-invalid={bad}
      />

      {bad ? (
        <ul
          className="max-h-32 overflow-y-auto text-xs text-format-bad-border thin-scrollbar"
          aria-label="Input errors"
        >
          {errors.map((e, i) => (
            <li key={i}>
              Line {e.line + 1}: {e.message}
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
      </div>
    </section>
  );
}

export default InputPanel;
