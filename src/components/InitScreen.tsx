import { useMemo, useState } from "react";
import ModalPortal from "./ModalPortal";
import { EXAMPLES } from "./examples";
import { Chips } from "./ui";
import { Settings } from "../state/settings";
import { PREVIEW_H as H, PREVIEW_W as W, previewUrl } from "./preview";
import type { Target } from "./RandomScreen";

interface Props {
  settings: Settings; // only its theme is used, so the previews match the page
  onPick: (text: string, target: Target) => void;
  onClose: () => void;
}

function InitScreen({ settings, onPick, onClose }: Props) {
  const [target, setTarget] = useState<Target>("this");
  const previews = useMemo(
    () => EXAMPLES.map((e) => previewUrl(e.text, settings)),
    [settings],
  );
  return (
    <ModalPortal title="Init" onClose={onClose}>
      <p className="text-xs font-light text-border-hover">
        Pick a sample to start from. Undo brings the old text back.
      </p>
      <Chips
        label="Put it in"
        value={target}
        onChange={setTarget}
        options={[
          { id: "this", text: "This tab" },
          { id: "new", text: "A new tab" },
        ]}
      />
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {EXAMPLES.map((ex, i) => (
          <li key={ex.name}>
            <button
              className="flex w-full flex-col items-stretch gap-1 rounded-md border-2 border-border p-1 text-left hover:border-border-hover hover:bg-tab-hover"
              onClick={() => {
                onPick(ex.text, target);
                onClose();
              }}
            >
              <img
                src={previews[i]}
                alt=""
                width={W}
                height={H}
                className="h-auto w-full rounded-sm"
              />
              <span className="text-sm font-semibold">{ex.name}</span>
              <span className="text-xs font-light text-border-hover">{ex.hint}</span>
            </button>
          </li>
        ))}
      </ul>
    </ModalPortal>
  );
}

export default InitScreen;
