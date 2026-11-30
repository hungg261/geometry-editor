import { useState } from "react";
import { Scene } from "../types";
import {
  ALGOS,
  AlgoEntry,
  AlgoId,
  AlgoOn,
  AlgoOptions,
  AlgoResult,
  GROUPS,
} from "../algorithms/algoRegistry";
import { algoInfo } from "../algorithms/algoInfo";

interface Props {
  scene: Scene;
  on: AlgoOn;
  options: AlgoOptions;
  results: Partial<Record<AlgoId, AlgoResult>>;
  onToggle: (id: AlgoId, value: boolean) => void;
  onOptions: (o: AlgoOptions) => void;
  onAllOff: () => void;
}

const matches = (a: AlgoEntry, q: string): boolean => {
  const needle = q.trim().toLowerCase();
  if (needle === "") return true;
  return (
    a.name.toLowerCase().includes(needle) ||
    a.keywords.some((k) => k.includes(needle))
  );
};

function AlgoPanel({
  scene,
  on,
  options,
  results,
  onToggle,
  onOptions,
  onAllOff,
}: Props) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<AlgoId | null>(null);
  const onCount = ALGOS.filter((a) => on[a.id]).length;

  return (
    <div className="flex flex-col gap-3">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search algorithms…"
        aria-label="Search algorithms"
        className="rounded border border-border bg-block px-2 py-1 text-sm outline-none placeholder:text-placeholder focus:border-border-active"
      />

      <div className="flex items-center justify-between text-xs text-placeholder">
        <span>{onCount} on</span>
        <button
          className="underline hover:text-text disabled:no-underline disabled:opacity-40 disabled:hover:text-placeholder"
          disabled={onCount === 0}
          onClick={onAllOff}
        >
          Turn all off
        </button>
      </div>

      {GROUPS.map((g) => {
        const entries = ALGOS.filter((a) => a.group === g.id && matches(a, query));
        if (entries.length === 0) return null;
        return (
          <section key={g.id} className="flex flex-col gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-placeholder">
              {g.name}
            </h3>
            {entries.map((a) => {
              const reason = a.gate(scene);
              const gated = reason !== undefined;
              const isOn = on[a.id];
              const result = results[a.id];
              return (
                <div key={a.id} className="flex flex-col gap-1">
                  <div className="flex items-center gap-2 text-sm">
                    <label
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-2"
                      title={gated ? reason : undefined}
                    >
                      <input
                        type="checkbox"
                        className="h-4 w-4 shrink-0 accent-toggle-check"
                        checked={isOn}
                        // NOTE: a locked algorithm can be switched off but not on
                        disabled={gated && !isOn}
                        onChange={(e) => onToggle(a.id, e.target.checked)}
                      />
                      <span
                        className={`truncate ${gated ? "text-placeholder line-through" : ""}`}
                      >
                        {a.name}
                      </span>
                      {isOn && !gated && result?.title && (
                        <span className="shrink-0 text-xs text-selected">
                          · {result.title}
                        </span>
                      )}
                    </label>
                    <button
                      className="shrink-0 rounded px-1 text-xs text-placeholder hover:text-text"
                      aria-label={`About ${a.name}`}
                      aria-expanded={open === a.id}
                      onClick={() => setOpen(open === a.id ? null : a.id)}
                    >
                      (i)
                    </button>
                  </div>

                  {open === a.id && (
                    <p className="rounded bg-block p-2 text-xs leading-relaxed">
                      {algoInfo[a.id]}
                    </p>
                  )}

                  {isOn && a.option && !gated && (
                    <label className="ml-6 flex cursor-pointer items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        className="h-3.5 w-3.5 accent-toggle-check"
                        checked={options[a.option.key]}
                        onChange={(e) =>
                          onOptions({
                            ...options,
                            [a.option!.key]: e.target.checked,
                          })
                        }
                      />
                      {a.option.label}
                    </label>
                  )}

                  {isOn && result && (
                    <ul className="ml-6 text-xs text-placeholder">
                      {result.lines.map((l, i) => (
                        <li key={i}>{l}</li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </section>
        );
      })}

      {ALGOS.every((a) => !matches(a, query)) && (
        <p className="text-xs text-placeholder">No algorithm matches.</p>
      )}
    </div>
  );
}

export default AlgoPanel;
