import { useEffect, useState } from "react";
import ModalPortal from "./ModalPortal";
import {
  NO_PARTS,
  ShareData,
  ShareParts,
  encodeShare,
  shareLink,
} from "../state/shareState";
import { copyText, downloadText } from "../state/browser";

interface Props {
  getData: (parts: ShareParts) => ShareData;
  onClose: () => void;
}

const PARTS: { key: keyof ShareParts; label: string; hint: string }[] = [
  { key: "view", label: "View", hint: "The zoom and the part of the plane you are looking at" },
  { key: "algos", label: "Algorithms", hint: "Which algorithms are on, and their options" },
  { key: "settings", label: "Settings", hint: "Theme, sizes, grid and the other settings" },
];

const btn =
  "rounded border border-border bg-block px-2 py-1 text-sm hover:bg-tab-hover disabled:opacity-40";

function ShareScreen({ getData, onClose }: Props) {
  const [parts, setParts] = useState<ShareParts>(NO_PARTS);
  const [code, setCode] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    let live = true;
    encodeShare(getData(parts)).then((c) => live && setCode(c));
    return () => {
      live = false;
    };
    // NOTE: getData reads the latest state when called; only the parts matter here
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parts]);

  const link = code ? shareLink(code) : "";
  const say = (ok: boolean, what: string) => {
    setNote(ok ? `${what} copied` : "Could not copy: select the text and copy it by hand");
    setTimeout(() => setNote(""), 2500);
  };

  return (
    <ModalPortal title="Share" onClose={onClose}>
      <p className="text-xs text-placeholder">
        The link holds the input text. Everything is inside the link itself;
        nothing is uploaded. Tick what else to carry:
      </p>
      <div className="flex flex-wrap gap-4">
        {PARTS.map((p) => (
          <label key={p.key} className="flex cursor-pointer items-center gap-2 text-sm" title={p.hint}>
            <input
              type="checkbox"
              className="h-4 w-4 accent-toggle-check"
              checked={parts[p.key]}
              onChange={(e) => setParts({ ...parts, [p.key]: e.target.checked })}
            />
            {p.label}
          </label>
        ))}
      </div>

      <label className="flex flex-col gap-1 text-sm">
        Link
        <input
          readOnly
          value={link}
          onFocus={(e) => e.currentTarget.select()}
          className="rounded border border-border bg-block p-1 text-xs"
        />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <button className={btn} disabled={!link} onClick={async () => say(await copyText(link), "Link")}>
          Copy link
        </button>
        <button className={btn} disabled={!code} onClick={async () => say(await copyText(code), "Code")}>
          Copy code
        </button>
        <button
          className={btn}
          onClick={() => downloadText(JSON.stringify(getData(parts), null, 2), "geometry-editor.json", "application/json")}
        >
          Download file
        </button>
        <span className="text-xs text-placeholder" role="status">
          {note || (code ? `${code.length} characters` : "")}
        </span>
      </div>
    </ModalPortal>
  );
}

export default ShareScreen;
