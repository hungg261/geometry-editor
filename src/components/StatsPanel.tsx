import { useState } from "react";
import { TabStats, statsLine } from "../input/stats";
import { tabColor } from "../state/tabColors";
import { CARD } from "./styles";

export interface StatsRow {
  id: number;
  stats: TabStats;
}

interface Props {
  rows: StatsRow[];
  active: number;
  onSelect: (id: number) => void;
}

const KEY = "geometry-editor:stats";
const loadOpen = (): boolean => {
  try {
    return localStorage.getItem(KEY) !== "closed";
  } catch {
    return true;
  }
};

/* NOTE: a folding card with one line of facts per tab; a click on a line
 * opens that tab. Whether it is folded is remembered. */
function StatsPanel({ rows, active, onSelect }: Props) {
  const [open, setOpen] = useState(loadOpen);
  const toggle = () => {
    setOpen(!open);
    try {
      localStorage.setItem(KEY, open ? "closed" : "open");
    } catch {
      /* NOTE: nothing to do: it is only a convenience */
    }
  };
  return (
    <section className={`${CARD} !space-y-1`} aria-label="Stats">
      <button
        className="flex items-center justify-between text-sm font-semibold"
        aria-expanded={open}
        onClick={toggle}
      >
        <span>Stats</span>
        <span aria-hidden>{open ? "−" : "+"}</span>
      </button>
      {open && (
        <ul className="space-y-0.5 text-xs">
          {rows.map((r, i) => (
            <li key={r.id}>
              <button
                className={`flex w-full items-start gap-1.5 rounded-md px-1 py-0.5 text-left hover:bg-tab-hover ${
                  r.id === active ? "bg-clear-hover font-semibold" : ""
                }`}
                aria-current={r.id === active}
                onClick={() => onSelect(r.id)}
              >
                <span
                  aria-hidden
                  className="mt-1 inline-block h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: tabColor(r.id) }}
                />
                <span className="shrink-0">#{i + 1}</span>
                <span className={r.stats.errors > 0 ? "text-format-bad-border" : ""}>
                  {statsLine(r.stats)}
                </span>
              </button>
              {r.stats.tooBig && (
                <p className="px-1 text-format-bad-border">
                  Coordinates above 4.7e7: products of them may lose exactness.
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default StatsPanel;
