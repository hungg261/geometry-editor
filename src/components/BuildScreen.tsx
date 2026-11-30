import { useMemo, useState } from "react";
import ModalPortal from "./ModalPortal";
import { Scene } from "../types";
import { Settings } from "../state/settings";
import { BUILDS, BuildId, build, defaultParams } from "../input/buildFrom";
import { previewUrl } from "./preview";
import { BTN_CLEAR, BTN_GREEN, INPUT } from "./styles";

interface Props {
  scene: Scene; // the active tab
  settings: Settings; // only its theme is used, for the preview
  onCreate: (text: string) => void; // into a new tab
  onReplace: (text: string) => void; // in place of this tab
  onClose: () => void;
}

/* NOTE: "Build from…": a new case made out of this tab. The result is shown
 * before anything is changed; it goes into a new tab (this one stays as it is)
 * or in place of this tab (Undo brings the old text back). */
function BuildScreen({ scene, settings, onCreate, onReplace, onClose }: Props) {
  const [id, setId] = useState<BuildId>("hull");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const info = BUILDS.find((b) => b.id === id)!;

  // NOTE: what is typed, as numbers; an empty or bad box is NaN (an error below)
  const params = useMemo(() => {
    const out = defaultParams(id);
    for (const p of info.params ?? []) {
      const d = drafts[`${id}.${p.key}`];
      if (d !== undefined) out[p.key] = d.trim() === "" ? NaN : Number(d);
    }
    return out;
  }, [id, info, drafts]);

  const result = useMemo(() => build(id, scene, params), [id, scene, params]);
  const url = useMemo(
    () => (result.ok ? previewUrl(result.text, settings) : ""),
    [result, settings],
  );

  const count = scene.shapes.length;
  return (
    <ModalPortal title="Build from…" onClose={onClose}>
      <p className="text-xs font-light text-border-hover">
        {count === 0
          ? "This tab has no shapes yet."
          : `This tab: ${count} ${count === 1 ? "shape" : "shapes"}.`}{" "}
        The result is a new input made from it.
      </p>

      <label className="flex items-center gap-2 text-sm">
        <span className="font-light">Make</span>
        <select
          aria-label="Transformation"
          value={id}
          onChange={(e) => setId(e.target.value as BuildId)}
          className={`${INPUT} min-w-0 flex-1 border-border`}
        >
          {BUILDS.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </label>
      <p className="text-xs font-light">{info.hint}</p>

      {(info.params ?? []).map((p) => (
        <label key={p.key} className="flex items-center justify-between gap-2 text-sm">
          <span>{p.label}</span>
          <input
            type="text"
            inputMode="decimal"
            aria-label={p.label}
            value={drafts[`${id}.${p.key}`] ?? String(p.default)}
            onChange={(e) => setDrafts({ ...drafts, [`${id}.${p.key}`]: e.target.value })}
            className={`${INPUT} w-28 border-border text-right`}
          />
        </label>
      ))}

      {result.ok ? (
        <div className="flex flex-col gap-1">
          <img
            src={url}
            alt="Preview of the result"
            width={200}
            height={140}
            className="h-auto w-full max-w-sm rounded-md border-2 border-border"
          />
          {result.notes.map((n) => (
            <p key={n} className="text-xs font-light text-border-hover">
              {n}
            </p>
          ))}
        </div>
      ) : (
        <p className="text-xs text-format-bad-border" role="alert">
          {result.error}
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-2">
        <button
          className={BTN_GREEN}
          disabled={!result.ok}
          title="Put the result into a new tab; this tab stays as it is"
          onClick={() => {
            if (result.ok) {
              onCreate(result.text);
              onClose();
            }
          }}
        >
          Open in new tab
        </button>
        <button
          className={BTN_CLEAR}
          disabled={!result.ok}
          title="Put the result in place of this tab; Undo brings the old text back"
          onClick={() => {
            if (result.ok) {
              onReplace(result.text);
              onClose();
            }
          }}
        >
          Replace this tab
        </button>
      </div>
    </ModalPortal>
  );
}

export default BuildScreen;
