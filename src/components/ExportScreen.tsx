import { useMemo, useState } from "react";
import ModalPortal from "./ModalPortal";
import { Scene } from "../types";
import {
  EXPORT_FORMATS,
  ExportFormat,
  MAX_DECIMALS,
  countFor,
  exportScene,
} from "../input/exportInput";
import { copyText, downloadText } from "../state/browser";

interface Props {
  scene: Scene;
  onClose: () => void;
}

function ExportScreen({ scene, onClose }: Props) {
  const [format, setFormat] = useState<ExportFormat>("points");
  const [decimals, setDecimals] = useState(6);
  const [note, setNote] = useState("");

  const output = useMemo(
    () => exportScene(scene, format, decimals),
    [scene, format, decimals],
  );
  const current = EXPORT_FORMATS.find((f) => f.id === format)!;
  const btn =
    "rounded border border-border bg-block px-2 py-1 text-sm hover:bg-tab-hover";

  return (
    <ModalPortal title="Export" onClose={onClose}>
      <p className="text-xs text-placeholder">
        Writes the shapes as input for a solution or a stress test.
      </p>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Format">
        {EXPORT_FORMATS.map((f) => (
          <button
            key={f.id}
            role="radio"
            aria-checked={format === f.id}
            onClick={() => setFormat(f.id)}
            className={`rounded border px-2 py-1 text-sm ${
              format === f.id
                ? "border-border-active bg-tab-active font-semibold"
                : "border-border bg-block hover:bg-tab-hover"
            }`}
          >
            {f.name} · {countFor(scene, f.id)}
          </button>
        ))}
      </div>
      <p className="text-xs text-placeholder">{current.hint}</p>

      <label className="flex items-center gap-2 text-sm">
        Decimals
        <input
          type="number"
          min={0}
          max={MAX_DECIMALS}
          value={decimals}
          onChange={(e) => {
            const v = Number(e.target.value);
            if (Number.isFinite(v)) setDecimals(Math.min(MAX_DECIMALS, Math.max(0, Math.round(v))));
          }}
          className="w-16 rounded border border-border bg-block p-1 text-sm"
        />
      </label>

      <textarea
        readOnly
        value={output}
        aria-label="Exported text"
        onFocus={(e) => e.currentTarget.select()}
        className="h-40 resize-none rounded border border-border bg-block p-2 text-sm"
      />
      <div className="flex flex-wrap items-center gap-2">
        <button
          className={btn}
          onClick={async () => {
            setNote((await copyText(output)) ? "Copied" : "Could not copy: select the text by hand");
            setTimeout(() => setNote(""), 2500);
          }}
        >
          Copy
        </button>
        <button className={btn} onClick={() => downloadText(output + "\n", `${format}.txt`)}>
          Download .txt
        </button>
        <span className="text-xs text-placeholder" role="status">
          {note}
        </span>
      </div>
    </ModalPortal>
  );
}

export default ExportScreen;
