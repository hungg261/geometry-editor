import { Tab, MAX_TABS } from "../state/workspace";
import { tabColor } from "../state/tabColors";
import { PILL_OFF, PILL_ON } from "./styles";

interface Props {
  tabs: Tab[];
  active: number;
  hidden: ReadonlySet<number>;
  onSelect: (id: number) => void;
  onAdd: () => void;
  onDuplicate: (id: number) => void;
  onRemove: (id: number) => void;
  onToggleHidden: (id: number) => void;
}

const SMALL =
  "inline-flex h-5 w-5 items-center justify-center rounded-md text-xs hover:bg-tab-hover active:bg-tab-active";

/* NOTE: one pill per test case, like graph_editor's input tabs. Every tab is
 * drawn on the same plane; the dot is its colour there. A tab that is hidden
 * (eye) is left out of the picture, and the active tab can never be hidden. */
function TabBar({
  tabs,
  active,
  hidden,
  onSelect,
  onAdd,
  onDuplicate,
  onRemove,
  onToggleHidden,
}: Props) {
  const many = tabs.length > 1;
  return (
    <div role="tablist" aria-label="Test cases" className="flex flex-wrap items-center gap-1">
      {tabs.map((t, i) => {
        const isActive = t.id === active;
        const isHidden = hidden.has(t.id) && !isActive;
        const n = i + 1;
        return (
          <div key={t.id} className="group inline-flex items-center gap-0.5">
            <button
              role="tab"
              aria-selected={isActive}
              className={`${isActive ? PILL_ON : PILL_OFF} gap-1.5 ${isHidden ? "opacity-50" : ""}`}
              onClick={() => onSelect(t.id)}
            >
              <span
                aria-hidden
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: tabColor(t.id) }}
              />
              <span>#{n}</span>
            </button>
            <span
              className={`items-center ${isActive ? "inline-flex" : "hidden group-hover:inline-flex group-focus-within:inline-flex"}`}
            >
              {many && !isActive && (
                <button
                  className={SMALL}
                  aria-label={`${isHidden ? "Show" : "Hide"} tab ${n}`}
                  aria-pressed={isHidden}
                  title={isHidden ? "Show on the plane" : "Hide from the plane"}
                  onClick={() => onToggleHidden(t.id)}
                >
                  {isHidden ? "◌" : "◉"}
                </button>
              )}
              <button
                className={SMALL}
                aria-label={`Duplicate tab ${n}`}
                title="Duplicate"
                disabled={tabs.length >= MAX_TABS}
                onClick={() => onDuplicate(t.id)}
              >
                ⧉
              </button>
              {many && (
                <button
                  className={SMALL}
                  aria-label={`Delete tab ${n}`}
                  title="Delete"
                  onClick={() => onRemove(t.id)}
                >
                  ×
                </button>
              )}
            </span>
          </div>
        );
      })}
      <button
        className={`${PILL_OFF} disabled:opacity-40 disabled:pointer-events-none`}
        aria-label="Add tab"
        title={tabs.length >= MAX_TABS ? `At most ${MAX_TABS} tabs` : "Add a test case"}
        disabled={tabs.length >= MAX_TABS}
        onClick={onAdd}
      >
        +
      </button>
    </div>
  );
}

export default TabBar;
