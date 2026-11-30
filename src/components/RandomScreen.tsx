import { useEffect, useState } from "react";
import ModalPortal from "./ModalPortal";
import {
  KINDS,
  MAX_DECIMALS,
  RandConfig,
  RandKind,
  RandTarget,
  generateRandom,
  summarize,
  validateRandom,
  warnings,
} from "../random/generator";
import { loadRandom, saveRandom } from "../random/storage";
import { newSeed } from "../random/prng";
import { BTN_CLEAR, BTN_GREEN, INPUT } from "./styles";
import { Chips } from "./ui";

export type Target = RandTarget;

interface Props {
  onGenerate: (text: string, target: Target) => void;
  onClose: () => void;
  notice?: string; // why the quick Random button opened the dialog instead
}

/* NOTE: a number box that keeps what is being typed ("-", "1.") even while the
 * value it stands for is not a number yet */
function NumField({
  label,
  value,
  onChange,
  width = "w-24",
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  width?: string;
}) {
  const [text, setText] = useState(String(value));
  useEffect(() => {
    // NOTE: follow the value when it was changed from outside (New seed)
    setText((t) => (Number(t) === value ? t : Number.isFinite(value) ? String(value) : ""));
  }, [value]);
  return (
    <label className="flex items-center justify-between gap-2 text-sm">
      <span>{label}</span>
      <input
        type="text"
        inputMode="decimal"
        aria-label={label}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          onChange(e.target.value.trim() === "" ? NaN : Number(e.target.value));
        }}
        className={`${INPUT} ${width} border-border text-right`}
      />
    </label>
  );
}

function RandomScreen({ onGenerate, onClose, notice = "" }: Props) {
  const [cfg, setCfg] = useState<RandConfig>(loadRandom);
  const set = (patch: Partial<RandConfig>) => setCfg((c) => ({ ...c, ...patch }));

  const kind = KINDS.find((k) => k.id === cfg.kind)!;
  const error = validateRandom(cfg);
  const [failure, setFailure] = useState(notice);
  const pointLike = !["segments", "circles"].includes(cfg.kind);

  const generate = () => {
    const r = generateRandom(cfg);
    if (!r.ok) {
      setFailure(r.error.message);
      return;
    }
    setFailure("");
    saveRandom(cfg);
    onGenerate(r.text, cfg.target);
    onClose();
  };

  return (
    <ModalPortal title="Random" onClose={onClose}>
      <Chips
        label="Kind"
        value={cfg.kind}
        onChange={(k: RandKind) => {
          set({ kind: k });
          setFailure("");
        }}
        options={KINDS.map((k) => ({ id: k.id, text: k.name }))}
      />
      <p className="text-xs font-light text-border-hover">{kind.hint}.</p>

      <NumField label={kind.countLabel} value={cfg.count} onChange={(v) => set({ count: v })} />
      <div className="grid grid-cols-2 gap-x-4 gap-y-2">
        <NumField label="Min x" value={cfg.minX} onChange={(v) => set({ minX: v })} />
        <NumField label="Max x" value={cfg.maxX} onChange={(v) => set({ maxX: v })} />
        <NumField label="Min y" value={cfg.minY} onChange={(v) => set({ minY: v })} />
        <NumField label="Max y" value={cfg.maxY} onChange={(v) => set({ maxY: v })} />
      </div>
      {cfg.kind === "circles" && (
        <div className="grid grid-cols-2 gap-x-4">
          <NumField label="Min radius" value={cfg.minR} onChange={(v) => set({ minR: v })} />
          <NumField label="Max radius" value={cfg.maxR} onChange={(v) => set({ maxR: v })} />
        </div>
      )}
      <NumField
        label={`Decimals (0 to ${MAX_DECIMALS})`}
        value={cfg.decimals}
        onChange={(v) => set({ decimals: v })}
        width="w-16"
      />

      <div className="flex items-end justify-between gap-2">
        <NumField label="Seed" value={cfg.seed} onChange={(v) => set({ seed: v })} width="w-32" />
        <button className={BTN_CLEAR} onClick={() => set({ seed: newSeed() })}>
          New seed
        </button>
      </div>

      {cfg.kind === "points" && (
        <label className="flex items-center space-x-2 text-sm cursor-pointer">
          <input type="checkbox" checked={cfg.distinct} onChange={(e) => set({ distinct: e.target.checked })} />
          <span>All points different</span>
        </label>
      )}
      {cfg.kind === "segments" && (
        <label className="flex items-center space-x-2 text-sm cursor-pointer">
          <input type="checkbox" checked={cfg.noCross} onChange={(e) => set({ noCross: e.target.checked })} />
          <span>No two segments meet</span>
        </label>
      )}
      {pointLike && (
        <Chips
          label="Layout"
          value={cfg.layout}
          onChange={(v) => set({ layout: v })}
          options={[
            { id: "block", text: "Count line first" },
            { id: "lines", text: "One per line" },
          ]}
        />
      )}
      <Chips
        label="Put it in"
        value={cfg.target}
        onChange={(v) => set({ target: v })}
        options={[
          { id: "this", text: "This tab" },
          { id: "new", text: "A new tab" },
        ]}
      />

      <p className="text-xs font-light text-border-hover">
        {error ? "" : summarize(cfg)}
      </p>
      {(error || failure) && (
        <p className="text-xs text-format-bad-border" role="alert">
          {error ? error.message : failure}
        </p>
      )}
      {!error &&
        warnings(cfg).map((w) => (
          <p key={w} className="text-xs text-border-hover" role="status">
            {w}
          </p>
        ))}
      <div className="flex justify-end">
        <button className={BTN_GREEN} disabled={error !== null} onClick={generate}>
          Generate
        </button>
      </div>
    </ModalPortal>
  );
}

export default RandomScreen;
