import { useEffect } from "react";
import { Suggestion } from "../input/smartPaste";
import { BTN_CLEAR } from "./styles";

interface Props {
  suggestion: Suggestion;
  onApply: () => void;
  onDismiss: () => void;
}

export const HINT_MS = 15_000;

/* NOTE: a line under the input after a paste that looks like another format.
 * Enter applies it (and no new line is typed), Esc, any other key, a click
 * elsewhere or 15 seconds dismiss it. */
function SmartPasteHint({ suggestion, onApply, onDismiss }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (["Shift", "Control", "Alt", "Meta", "CapsLock"].includes(e.key)) return;
      if (e.key === "Enter" && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        onApply();
      } else {
        onDismiss();
      }
    };
    const onDown = (e: MouseEvent) => {
      if (!(e.target as HTMLElement | null)?.closest?.("[data-smart-paste]")) onDismiss();
    };
    const timer = setTimeout(onDismiss, HINT_MS);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("mousedown", onDown, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("mousedown", onDown, true);
    };
  }, [onApply, onDismiss]);

  const tabs = suggestion.texts.length;
  return (
    <div
      data-smart-paste
      role="status"
      className="flex items-center justify-between gap-2 rounded-md border border-border bg-block px-2 py-1 text-xs"
    >
      <span>
        Looks like {suggestion.note}
        {tabs > 1 ? `: ${tabs} tabs` : ""}. Press <b>Enter</b> to convert, any other key to keep it.
      </span>
      <button className={BTN_CLEAR} onClick={onApply}>
        Convert
      </button>
    </div>
  );
}

export default SmartPasteHint;
