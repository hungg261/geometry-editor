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
import { BTN_CLEAR, BTN_GREEN, INPUT } from "./styles";

interface Props {
  getData: (parts: ShareParts) => ShareData;
  onClose: () => void;
}

const PARTS: { key: keyof ShareParts; label: string; hint: string }[] = [
  { key: "view", label: "View", hint: "The zoom and the part of the plane you are looking at." },
  { key: "algos", label: "Algorithms", hint: "Which algorithms are on, and their options." },
  { key: "settings", label: "Settings", hint: "Theme, sizes, grid and the other settings." },
  { key: "drawings", label: "Drawings", hint: "The pen strokes and text notes drawn on the plane." },
];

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
      <p className="text-xs">
        The link always holds the input text, and everything is inside the link
        itself; nothing is uploaded. Plus:
      </p>
      <div className="flex flex-col space-y-2">
        {PARTS.map((p) => (
          <label key={p.key} className="flex items-start space-x-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              className="mt-1"
              aria-label={p.label}
              checked={parts[p.key]}
              onChange={(e) => setParts({ ...parts, [p.key]: e.target.checked })}
            />
            <span className="flex flex-col">
              <span>{p.label}</span>
              <span className="text-xs opacity-70">{p.hint}</span>
            </span>
          </label>
        ))}
      </div>

      <label className="flex flex-col gap-1 text-sm">
        Link
        <input
          readOnly
          value={link}
          onFocus={(e) => e.currentTarget.select()}
          className={`${INPUT} border-border text-xs`}
        />
      </label>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-light text-border-hover" role="status">
          {note || (code ? `${code.length} characters` : "")}
        </span>
        <div className="flex space-x-2">
          <button
            className={BTN_GREEN}
            onClick={() =>
              downloadText(
                JSON.stringify(getData(parts), null, 2),
                "geometry-editor.json",
                "application/json",
              )
            }
          >
            Download file
          </button>
          <button className={BTN_CLEAR} disabled={!code} onClick={async () => say(await copyText(code), "Code")}>
            Copy code
          </button>
          <button className={BTN_CLEAR} disabled={!link} onClick={async () => say(await copyText(link), "Link")}>
            Copy link
          </button>
        </div>
      </div>
    </ModalPortal>
  );
}

export default ShareScreen;
