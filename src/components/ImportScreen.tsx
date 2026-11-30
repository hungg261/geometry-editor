import { useState } from "react";
import ModalPortal from "./ModalPortal";
import { ShareData, parseImport } from "../state/shareState";
import { readFileText } from "../state/browser";
import { BTN_CLEAR, BTN_GREEN, TEXTAREA } from "./styles";

interface Props {
  onImport: (data: ShareData) => void;
  onClose: () => void;
}

function ImportScreen({ onImport, onClose }: Props) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  const run = async (source: string) => {
    const data = await parseImport(source);
    if (data === null) {
      setError("This is not a valid link, code or file.");
      return;
    }
    onImport(data);
    onClose();
  };

  return (
    <ModalPortal title="Import" onClose={onClose}>
      <p className="text-xs">
        Paste a share link or code, or pick a downloaded file. It replaces the
        current input (Undo brings it back).
      </p>
      <textarea
        className={`${TEXTAREA} h-28 text-xs border-border focus:border-border-active`}
        spellCheck={false}
        placeholder="https://…#z=…   or   z=…"
        aria-label="Link or code"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setError("");
        }}
      />
      {error && (
        <p className="text-xs text-format-bad-border" role="alert">
          {error}
        </p>
      )}
      <div className="flex justify-end space-x-2">
        <label className={`${BTN_CLEAR} cursor-pointer`}>
          Choose file…
          <input
            type="file"
            accept=".json,.txt,application/json,text/plain"
            className="hidden"
            aria-label="Choose a file"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (file) {
                try {
                  await run(await readFileText(file));
                } catch {
                  setError("This file could not be read.");
                }
              }
              e.target.value = "";
            }}
          />
        </label>
        <button className={BTN_GREEN} disabled={text.trim() === ""} onClick={() => run(text)}>
          Import
        </button>
      </div>
    </ModalPortal>
  );
}

export default ImportScreen;
