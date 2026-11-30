import { ParseError } from "../types";
import { EXAMPLES } from "./examples";

interface Props {
  text: string;
  errors: ParseError[];
  shapeCount: number;
  onEdit: (text: string) => void;
  onExample: (text: string) => void;
}

const PLACEHOLDER = `One shape per line:
  x y               point
  x1 y1 x2 y2       segment
  C cx cy r         circle
  G x1 y1 ... xk yk polygon
or "n" followed by n lines "x y"`;

function InputPanel({ text, errors, shapeCount, onEdit, onExample }: Props) {
  const bad = errors.length > 0;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold">Input</span>
        <select
          className="rounded border border-border bg-block px-1 py-0.5 text-xs"
          value=""
          aria-label="Load an example"
          onChange={(e) => {
            const ex = EXAMPLES[Number(e.target.value)];
            if (ex) onExample(ex.text);
          }}
        >
          <option value="" disabled>
            Examples…
          </option>
          {EXAMPLES.map((ex, i) => (
            <option key={ex.name} value={i}>
              {ex.name}
            </option>
          ))}
        </select>
      </div>

      <textarea
        className={`min-h-32 flex-1 resize-none rounded border bg-block p-2 text-sm outline-none placeholder:text-placeholder ${
          bad
            ? "border-format-bad-border"
            : "border-border focus:border-border-active"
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
        <div className="text-xs text-placeholder">
          {shapeCount} {shapeCount === 1 ? "shape" : "shapes"}
        </div>
      )}
    </div>
  );
}

export default InputPanel;
