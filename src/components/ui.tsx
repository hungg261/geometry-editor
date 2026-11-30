import { ReactNode, useState } from "react";

/* NOTE: <<- Summary ->>
 * Small controls shared by the panels, same look as graph_editor: a title with
 * an (i) tooltip, an "Off | On" switch and a slider with a few ticks.
 */

export function InfoTitle({
  title,
  info,
  value,
  dimmed = false,
}: {
  title: string;
  info?: string; // tooltip text behind the (i)
  value?: string; // short result written at the right, e.g. "h=5"
  dimmed?: boolean; // locked: struck through
}) {
  return (
    <div className="relative flex items-center space-x-1.5">
      <h4 className={`font-semibold text-base ${dimmed ? "text-border-hover" : ""}`}>
        {dimmed ? <s>{title}</s> : title}
      </h4>
      {info && (
        <button
          type="button"
          className="group shrink-0 outline-none"
          aria-label={`About ${title}`}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth="1.5"
            stroke="currentColor"
            className="size-4 text-border-hover hover:text-text group-focus:text-text cursor-help"
            aria-hidden
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z"
            />
          </svg>
          <span
            role="tooltip"
            className="absolute left-0 right-0 top-full mt-1 z-30 invisible group-hover:visible group-focus:visible border-2 border-border-hover rounded-lg bg-block px-2 py-1 text-left text-xs font-normal whitespace-pre-line shadow-shadow shadow"
          >
            {info}
          </span>
        </button>
      )}
      {value && (
        <span className="ml-auto shrink-0 whitespace-nowrap text-[11px] tracking-tight font-light">
          {value}
        </span>
      )}
    </div>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
  info,
  value,
  labels = ["Off", "On"],
  dimmed = false,
  locked = false,
  title,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  info?: string;
  value?: string;
  labels?: [string, string]; // text for off and on, e.g. Hide | Show
  dimmed?: boolean; // would show nothing right now: struck through
  locked?: boolean; // cannot be switched on
  title?: string; // native tooltip, used to say why it is locked
}) {
  const on = "text-selected";
  return (
    <div className="flex flex-col space-y-3 rounded-md" title={title}>
      <InfoTitle title={label} info={info} value={value} dimmed={dimmed} />
      <div className="flex font-light text-sm justify-between">
        <span>
          <span className={checked ? "" : on}>{labels[0]}</span>
          {" | "}
          <span className={checked ? on : ""}>{labels[1]}</span>
        </span>
        <label className="relative block h-5 w-9 shrink-0">
          <input
            type="checkbox"
            className="peer sr-only"
            aria-label={label}
            checked={checked}
            disabled={locked}
            onChange={(e) => onChange(e.target.checked)}
          />
          <span
            className={`absolute top-0 left-0 w-9 h-5 rounded-full bg-toggle-uncheck transition-all duration-75 hover:bg-toggle-hover peer-checked:bg-toggle-check peer-focus-visible:ring-2 peer-focus-visible:ring-border-active ${
              locked ? "cursor-not-allowed opacity-50" : "cursor-pointer"
            }`}
          />
          <span
            className={`absolute top-0.5 left-0.5 w-4 h-4 bg-toggle-circle rounded-full transition-all duration-75 peer-checked:translate-x-4 ${
              locked ? "cursor-not-allowed opacity-50" : "cursor-pointer"
            }`}
          />
        </label>
      </div>
    </div>
  );
}

export const RANGE_CLASS =
  "range appearance-none outline-none bg-slider h-1 rounded-full cursor-ew-resize [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:border-none [&::-webkit-slider-thumb]:bg-slider-thumb [&::-webkit-slider-thumb]:rounded-full [&::-moz-range-thumb]:bg-slider-thumb [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:border-none [&::-moz-range-thumb]:rounded-full";

export function Slider({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  const mid = Math.round((min + max) / 2);
  return (
    <div className="flex flex-col space-y-2">
      <InfoTitle title={label} value={String(value)} />
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className={`${RANGE_CLASS} w-5/6 self-center`}
      />
      <div className="flex justify-between w-5/6 self-center text-sm font-light">
        {[min, mid, max].map((t) => (
          <div key={t} className="w-0">
            {t}
          </div>
        ))}
      </div>
    </div>
  );
}

/* NOTE: a row of chips; the selected one is tan */
export function Chips<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { id: T; text: ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="flex flex-wrap items-center text-sm gap-1" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={`px-2 rounded-md ${
            value === o.id
              ? "bg-clear-hover"
              : "bg-ovr-darkened bg-opacity-50 hover:bg-clear-hover hover:bg-opacity-50"
          }`}
        >
          {o.text}
        </button>
      ))}
    </div>
  );
}

/* NOTE: a small "Copy" link that puts `text` on the clipboard */
export function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="self-start text-xs underline text-border-hover hover:text-text"
      title="Copy this result as text"
      onClick={() => {
        navigator.clipboard?.writeText(text).then(
          () => {
            setDone(true);
            setTimeout(() => setDone(false), 1200);
          },
          () => undefined,
        );
      }}
    >
      {done ? "Copied" : "Copy"}
    </button>
  );
}
