import { ReactNode, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { HR } from "./styles";

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/* NOTE: a centred dialog above everything; Esc or a click outside closes it */
function ModalPortal({ title, onClose, children }: Props) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    box.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 bg-ovr-darkened bg-opacity-80 z-[100] flex font-jetbrains overflow-auto p-2"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="flex flex-col border-2 rounded-lg bg-block text-text shadow-shadow shadow border-border hover:border-border-hover p-3 space-y-3 w-150 max-w-[95vw] m-auto outline-none"
      >
        <div className="flex justify-between items-center">
          <h4 className="text-base font-semibold">{title}</h4>
          <button
            className="text-border-hover hover:text-text"
            aria-label="Close"
            onClick={onClose}
          >
            ✕
          </button>
        </div>
        <hr className={HR} />
        {children}
      </div>
    </div>,
    document.body,
  );
}

export default ModalPortal;
