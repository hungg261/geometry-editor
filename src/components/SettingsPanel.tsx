import { useState } from "react";
import { RANGES, Settings } from "../state/settings";

interface Props {
  settings: Settings;
  onChange: (s: Settings) => void;
}

type Tab = "modes" | "appearance";

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label
      className="flex cursor-pointer items-center justify-between gap-2 text-sm"
      title={hint}
    >
      <span>{label}</span>
      <input
        type="checkbox"
        className="h-4 w-4 accent-toggle-check"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
}

function Slider({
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
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="flex justify-between">
        <span>{label}</span>
        <span className="text-placeholder">{value}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="accent-slider-thumb"
      />
    </label>
  );
}

function SettingsPanel({ settings, onChange }: Props) {
  const [tab, setTab] = useState<Tab>("modes");
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) =>
    onChange({ ...settings, [k]: v });

  const tabBtn = (id: Tab, label: string) => (
    <button
      key={id}
      className={`flex-1 rounded px-2 py-1 text-sm ${
        tab === id ? "bg-tab-active font-semibold" : "hover:bg-tab-hover"
      }`}
      onClick={() => setTab(id)}
      aria-pressed={tab === id}
    >
      {label}
    </button>
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-1">
        {tabBtn("modes", "Modes")}
        {tabBtn("appearance", "Appearance")}
      </div>

      {tab === "modes" && (
        <div className="flex flex-col gap-2">
          <Toggle
            label="Snap to integers"
            hint="Dragging puts a vertex on whole coordinates (hold Alt to drag freely)"
            checked={settings.snap}
            onChange={(v) => set("snap", v)}
          />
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
          <Toggle
            label="Point coordinates"
            hint="Print (x, y) next to every point"
            checked={settings.showCoords}
            onChange={(v) => set("showCoords", v)}
          />
          <Toggle
            label="Labels"
            checked={settings.showLabels}
            onChange={(v) => set("showLabels", v)}
          />
        </div>
      )}

      {tab === "appearance" && (
        <div className="flex flex-col gap-3">
          <Toggle
            label="Dark theme"
            checked={settings.theme === "dark"}
            onChange={(v) => set("theme", v ? "dark" : "light")}
          />
          <Slider
            label="Point radius"
            value={settings.pointRadius}
            {...RANGES.pointRadius}
            onChange={(v) => set("pointRadius", v)}
          />
          <Slider
            label="Line width"
            value={settings.lineWidth}
            {...RANGES.lineWidth}
            onChange={(v) => set("lineWidth", v)}
          />
          <Slider
            label="Font size"
            value={settings.fontSize}
            {...RANGES.fontSize}
            onChange={(v) => set("fontSize", v)}
          />
        </div>
      )}
    </div>
  );
}

export default SettingsPanel;
