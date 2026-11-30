import { useMemo, useState } from "react";
import ModalPortal from "./ModalPortal";
import { Scene } from "../types";
import {
  EXPORT_FORMATS,
  ExportFormat,
  MAX_DECIMALS,
  countFor,
  exportScene,
  exportTabs,
} from "../input/exportInput";
import { copyText, downloadText } from "../state/browser";
import { ShareData, encodeShare } from "../state/shareState";
import { BTN_CLEAR, BTN_GREEN, INPUT, TEXTAREA } from "./styles";
import { Chips } from "./ui";

interface Props {
  scene: Scene; // the active tab
  scenes?: Scene[]; // every tab, in order
  getShare?: () => ShareData; // what a share code of this workspace holds (the tabs)
  onClose: () => void;
}

function ExportScreen({ scene, scenes = [scene], getShare, onClose }: Props) {
  const many = scenes.length > 1;
  const [scope, setScope] = useState<"this" | "all">(many ? "all" : "this");
  const [format, setFormat] = useState<ExportFormat>("points");
  const [decimals, setDecimals] = useState(6);
  const [note, setNote] = useState("");

  const output = useMemo(
    () =>
      many && scope === "all"
        ? exportTabs(scenes, format, decimals)
        : exportScene(scene, format, decimals),
    [scene, scenes, many, scope, format, decimals],
  );
  const current = EXPORT_FORMATS.find((f) => f.id === format)!;

  return (
    <ModalPortal title="Export Input" onClose={onClose}>
      <Chips
        label="Format"
        value={format}
        onChange={setFormat}
        options={EXPORT_FORMATS.map((f) => ({
          id: f.id,
          text: `${f.name} · ${countFor(scene, f.id)}`,
        }))}
      />
      {many && (
        <Chips
          label="Which tabs"
          value={scope}
          onChange={setScope}
          options={[
            { id: "all", text: `All ${scenes.length} tabs (t first)` },
            { id: "this", text: "This tab" },
          ]}
        />
      )}
      <p className="text-xs font-light text-border-hover">
        Writes the shapes as input for a solution or a stress test. {current.hint}.
      </p>

      <label className="flex items-center justify-between text-sm">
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
          className={`${INPUT} w-16 border-border text-center`}
        />
      </label>

      <textarea
        readOnly
        value={output}
        aria-label="Exported text"
        onFocus={(e) => e.currentTarget.select()}
        className={`${TEXTAREA} h-40 border-border`}
      />
      {getShare && (
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-light text-border-hover">
            Or copy a share code of {scenes.length > 1 ? "all the tabs" : "this tab"}: Import takes it back.
          </p>
          <button
            className={BTN_CLEAR}
            onClick={async () => {
              const code = await encodeShare(getShare());
              setNote((await copyText(code)) ? "Share code copied" : "Could not copy: use Share instead");
              setTimeout(() => setNote(""), 2500);
            }}
          >
            Copy share code
          </button>
        </div>
      )}
      <div className="flex items-center justify-between">
        <span className="text-xs font-light text-border-hover" role="status">
          {note}
        </span>
        <div className="flex space-x-2">
          <button className={BTN_GREEN} onClick={() => downloadText(output + "\n", `${format}.txt`)}>
            Download file
          </button>
          <button
            className={BTN_CLEAR}
            onClick={async () => {
              setNote((await copyText(output)) ? "Copied" : "Could not copy: select the text by hand");
              setTimeout(() => setNote(""), 2500);
            }}
          >
            Copy
          </button>
        </div>
      </div>
    </ModalPortal>
  );
}

export default ExportScreen;
