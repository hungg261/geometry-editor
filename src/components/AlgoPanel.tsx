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
import { HR, INPUT } from "./styles";
import { Toggle } from "./ui";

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
  const onCount = ALGOS.filter((a) => on[a.id]).length;

  return (
    <>
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search algorithms…"
        aria-label="Search algorithms"
        className={`${INPUT} w-full`}
      />

      <div className="flex items-center justify-between text-xs font-light text-border-hover">
        <span>{onCount} on</span>
        <button
          className="hover:text-text disabled:opacity-40 disabled:hover:text-border-hover"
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
          <section key={g.id} className="flex flex-col space-y-3">
            <h3 className="font-semibold border-b-2 border-border pb-1">{g.name}</h3>
            {entries.map((a, i) => {
              const reason = a.gate(scene);
              const gated = reason !== undefined;
              const isOn = on[a.id];
              const result = results[a.id];
              return (
                <div key={a.id} className="flex flex-col space-y-2">
                  {i > 0 && <hr className={HR} />}
                  <Toggle
                    label={a.name}
                    info={algoInfo[a.id]}
                    value={isOn && !gated ? result?.title : undefined}
                    labels={["Hide", "Show"]}
                    checked={isOn}
                    dimmed={gated}
                    // NOTE: a locked algorithm can be switched off but not on
                    locked={gated && !isOn}
                    title={gated ? reason : undefined}
                    onChange={(v) => onToggle(a.id, v)}
                  />

                  {isOn && a.option && !gated && (
                    <Toggle
                      label={a.option.label}
                      checked={options[a.option.key]}
                      onChange={(v) =>
                        onOptions({ ...options, [a.option!.key]: v })
                      }
                    />
                  )}

                  {isOn && result && (
                    <ul className="text-xs font-light text-border-hover">
                      {result.lines.map((l, k) => (
                        <li key={k}>{l}</li>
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
        <p className="text-xs font-light text-border-hover">No algorithm matches.</p>
      )}
    </>
  );
}

export default AlgoPanel;
