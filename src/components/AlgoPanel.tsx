import { useEffect, useRef, useState } from "react";
import { Scene } from "../types";
import {
  ALGOS,
  AlgoId,
  AlgoOn,
  AlgoOptions,
  AlgoResult,
  GROUPS,
  GroupId,
} from "../algorithms/algoRegistry";
import { algoInfo } from "../algorithms/algoInfo";
import {
  countOn,
  expandAllLabel,
  groupOnCount,
  restoreOn,
  turnAllOff,
  visibleAlgos,
} from "./algoFilter";
import {
  GroupsOpen,
  isGroupOpen,
  loadGroupsOpen,
  resultText,
  saveGroupsOpen,
  setAllGroups,
} from "./algoUi";
import { HR, INPUT } from "./styles";
import { Toggle } from "./ui";

interface Props {
  scene: Scene;
  on: AlgoOn;
  options: AlgoOptions;
  results: Partial<Record<AlgoId, AlgoResult>>;
  onChange: (on: AlgoOn) => void;
  onOptions: (o: AlgoOptions) => void;
  onApply: (text: string) => void; // a result button rewrote the input
  focusSearch: boolean; // Ctrl+K asked for the search box
  onFocused: () => void;
}

const LINK = "hover:text-text whitespace-nowrap";

function AlgoPanel({
  scene,
  on,
  options,
  results,
  onChange,
  onOptions,
  onApply,
  focusSearch,
  onFocused,
}: Props) {
  const [query, setQuery] = useState("");
  const [onOnly, setOnOnly] = useState(false);
  const [restore, setRestore] = useState<AlgoId[]>([]);
  const [groupsOpen, setGroupsOpen] = useState<GroupsOpen>(loadGroupsOpen);
  const search = useRef<HTMLInputElement>(null);

  const onCount = countOn(on);
  // NOTE: "On only" lets go by itself when nothing is on any more
  const onOnlyActive = onOnly && onCount > 0;
  useEffect(() => {
    if (onOnly && onCount === 0) setOnOnly(false);
  }, [onOnly, onCount]);

  useEffect(() => {
    if (!focusSearch) return;
    search.current?.focus();
    search.current?.select();
    onFocused();
  }, [focusSearch, onFocused]);

  const locked = (a: (typeof ALGOS)[number]) => a.gate(scene) !== undefined;
  const visible = visibleAlgos(query, onOnlyActive, on);
  // NOTE: while searching or filtering, every group that has a match is shown open
  const forced = query.trim() !== "" || onOnlyActive;

  const updateGroups = (next: GroupsOpen) => {
    setGroupsOpen(next);
    saveGroupsOpen(next);
  };
  const allLabel = expandAllLabel(
    GROUPS.map((g) => g.id),
    (g) => isGroupOpen(groupsOpen, g),
  );
  const toggleGroup = (id: GroupId) =>
    updateGroups({ ...groupsOpen, [id]: !isGroupOpen(groupsOpen, id) });

  const setOne = (id: AlgoId, value: boolean) => {
    // NOTE: switching one on by hand makes "Restore" forget the old set
    if (value) setRestore([]);
    onChange({ ...on, [id]: value });
  };

  return (
    <>
      <div className="flex items-center gap-2">
        <input
          ref={search}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search algorithms… (Ctrl+K)"
          aria-label="Search algorithms"
          className={`${INPUT} min-w-0 flex-1`}
        />
        <button
          aria-label={allLabel}
          title={allLabel}
          className={`shrink-0 w-7 h-7 rounded-md border-2 border-border hover:border-border-hover text-sm ${LINK}`}
          onClick={() => updateGroups(setAllGroups(allLabel === "Expand all"))}
        >
          {allLabel === "Expand all" ? "▸" : "▾"}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-light text-border-hover">
        {onCount > 0 && (
          <button
            aria-pressed={onOnlyActive}
            className={onOnlyActive ? "text-text whitespace-nowrap" : LINK}
            onClick={() => setOnOnly(!onOnlyActive)}
          >
            On only · {onCount}
          </button>
        )}
        {onCount > 0 && (
          <button
            className={LINK}
            onClick={() => {
              const { next, restore: was } = turnAllOff(on);
              setRestore(was);
              onChange(next);
            }}
          >
            Turn all off
          </button>
        )}
        {restore.length > 0 && (
          <button
            className={LINK}
            onClick={() => {
              onChange(restoreOn(on, restore));
              setRestore([]);
            }}
          >
            Restore {restore.length}
          </button>
        )}
      </div>

      {GROUPS.map((g) => {
        const entries = visible.filter((a) => a.group === g.id);
        if (entries.length === 0) return null;
        const open = forced || isGroupOpen(groupsOpen, g.id);
        const badge = groupOnCount(g.id, on, locked);
        return (
          <section key={g.id} className="flex flex-col space-y-3">
            <button
              className="flex items-center justify-between text-left border-b-2 border-border hover:border-border-hover pb-1 disabled:cursor-default"
              aria-expanded={open}
              disabled={forced}
              onClick={() => toggleGroup(g.id)}
            >
              <span className="font-semibold">
                <span className="inline-block w-4" aria-hidden>
                  {open ? "▾" : "▸"}
                </span>
                {g.name}
              </span>
              {badge > 0 && (
                <span className="text-xs px-1.5 rounded-md bg-clear-hover border border-clear-normal">
                  {badge} on
                </span>
              )}
            </button>
            {open &&
              entries.map((a, i) => {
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
                      onChange={(v) => setOne(a.id, v)}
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

                    {isOn && !gated && a.actions && (
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
                        {a.actions.map((act) => (
                          <button
                            key={act.label}
                            className="underline decoration-dotted hover:opacity-70 disabled:opacity-40 disabled:no-underline"
                            title={
                              scene.errors.length > 0
                                ? "Fix the errors in the input first"
                                : act.hint
                            }
                            disabled={scene.errors.length > 0}
                            onClick={() => onApply(act.apply(scene, options))}
                          >
                            {act.label}
                          </button>
                        ))}
                      </div>
                    )}

                    {isOn && result && (
                      <>
                        <ul className="text-xs font-light text-border-hover">
                          {result.lines.map((l, k) => (
                            <li key={k}>{l}</li>
                          ))}
                        </ul>
                        <CopyResult text={resultText(result)} />
                      </>
                    )}
                  </div>
                );
              })}
          </section>
        );
      })}

      {visible.length === 0 && (
        <p className="text-xs font-light text-border-hover">No algorithm matches.</p>
      )}
    </>
  );
}

function CopyResult({ text }: { text: string }) {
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

export default AlgoPanel;
