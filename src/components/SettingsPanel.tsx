import { ReactNode } from "react";
import { RANGES, Settings } from "../state/settings";
import { CARD, HR, PILL_OFF, PILL_ON } from "./styles";
import { Slider, Toggle } from "./ui";

interface Props {
  settings: Settings;
  onChange: (s: Settings) => void;
  algos: ReactNode; // content of the Algos tab
  tab: SettingsTab;
  onTab: (t: SettingsTab) => void;
}

export type SettingsTab = "modes" | "algos" | "appearance";

const TABS: { id: SettingsTab; label: string }[] = [
  { id: "modes", label: "Modes" },
  { id: "algos", label: "Algos" },
  { id: "appearance", label: "Appearance" },
];

/* NOTE: the right column: three pill tabs above one card */
function SettingsPanel({ settings, onChange, algos, tab, onTab }: Props) {
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) =>
    onChange({ ...settings, [k]: v });

  return (
    <>
      <div className="no-scrollbar overflow-x-auto" role="tablist" aria-label="Settings">
        <div className="flex space-x-3">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              className={tab === t.id ? PILL_ON : PILL_OFF}
              onClick={() => onTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <section className={CARD} role="tabpanel">
        {tab === "modes" && (
          <>
            <Toggle
              label="Snap to integers"
              info={"Dragging puts a vertex on whole coordinates.\nHold Alt to drag freely."}
              checked={settings.snap}
              onChange={(v) => set("snap", v)}
            />
            <hr className={HR} />
            <Toggle
              label="Grid"
              checked={settings.showGrid}
              onChange={(v) => set("showGrid", v)}
            />
            <Toggle
              label="Axes and numbers"
              checked={settings.showAxes}
              onChange={(v) => set("showAxes", v)}
            />
            <hr className={HR} />
            <Toggle
              label="Point coordinates"
              info="Print (x, y) next to every point."
              checked={settings.showCoords}
              onChange={(v) => set("showCoords", v)}
            />
            <Toggle
              label="Labels"
              info="Show the labels typed after P, S, L, R and C."
              checked={settings.showLabels}
              onChange={(v) => set("showLabels", v)}
            />
          </>
        )}

        {tab === "algos" && algos}

        {tab === "appearance" && (
          <>
            <Toggle
              label="Theme"
              labels={["Light", "Dark"]}
              checked={settings.theme === "dark"}
              onChange={(v) => set("theme", v ? "dark" : "light")}
            />
            <hr className={HR} />
            <Slider
              label="Point Radius"
              value={settings.pointRadius}
              {...RANGES.pointRadius}
              onChange={(v) => set("pointRadius", v)}
            />
            <Slider
              label="Line Width"
              value={settings.lineWidth}
              {...RANGES.lineWidth}
              onChange={(v) => set("lineWidth", v)}
            />
            <Slider
              label="Font Size"
              value={settings.fontSize}
              {...RANGES.fontSize}
              onChange={(v) => set("fontSize", v)}
            />
          </>
        )}
      </section>
    </>
  );
}

export default SettingsPanel;
