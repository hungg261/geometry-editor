import { ReactNode, useEffect, useRef, useState } from "react";
import { PANEL } from "./styles";

interface Props {
  label: ReactNode; // what the button shows
  ariaLabel?: string;
  buttonClass: string;
  openClass?: string; // extra button classes while the panel is open
  align?: "left" | "right";
  up?: boolean; // open above the button (for the bottom-left corner bar)
  panelClass?: string;
  children: ReactNode | ((close: () => void) => ReactNode);
}

/* NOTE: a button that opens a small floating panel; Esc or a click outside
 * closes it */
function Popover({
  label,
  ariaLabel,
  buttonClass,
  openClass = "",
  align = "left",
  up = false,
  panelClass = "p-2",
  children,
}: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const close = () => setOpen(false);
  return (
    <div ref={root} className="relative">
      <button
        type="button"
        className={`${buttonClass} ${open ? openClass : ""}`}
        aria-label={ariaLabel}
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {label}
      </button>
      {open && (
        <div
          className={`absolute z-40 ${up ? "bottom-full mb-2" : "top-full mt-1.5"} ${
            align === "right" ? "right-0" : "left-0"
          } ${PANEL} ${panelClass}`}
        >
          {typeof children === "function" ? children(close) : children}
        </div>
      )}
    </div>
  );
}

export default Popover;
