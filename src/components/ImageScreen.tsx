import { useState } from "react";
import ModalPortal from "./ModalPortal";
import { Overlay, Scene } from "../types";
import { Settings } from "../state/settings";
import { Viewport } from "../canvas/viewport";
import {
  DEFAULT_IMAGE_OPTIONS,
  ImageOptions,
  imageViewport,
  renderPng,
  toSvg,
} from "../canvas/exportImage";
import { downloadBlob, downloadText } from "../state/browser";

interface Props {
  scene: Scene;
  viewport: Viewport;
  size: { w: number; h: number };
  settings: Settings;
  overlay: Overlay;
  onClose: () => void;
}

function ImageScreen({ scene, viewport, size, settings, overlay, onClose }: Props) {
  const [opts, setOpts] = useState<ImageOptions>(DEFAULT_IMAGE_OPTIONS);
  const [error, setError] = useState("");
  const ready = size.w > 0 && size.h > 0;
  const vp = () => imageViewport(scene, viewport, size.w, size.h, opts);
  const btn =
    "rounded border border-border bg-block px-2 py-1 text-sm hover:bg-tab-hover disabled:opacity-40";

  return (
    <ModalPortal title="Download image" onClose={onClose}>
      <p className="text-xs text-placeholder">
        Saves the picture as {size.w} × {size.h} pixels (PNG is saved at twice
        that). In SVG the text stays real text.
      </p>
      <label className="flex cursor-pointer items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="h-4 w-4 accent-toggle-check"
          checked={opts.fit}
          onChange={(e) => setOpts({ ...opts, fit: e.target.checked })}
        />
        Frame the whole drawing
      </label>
      <label className="flex cursor-pointer items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="h-4 w-4 accent-toggle-check"
          checked={opts.transparent}
          onChange={(e) => setOpts({ ...opts, transparent: e.target.checked })}
        />
        Transparent background
      </label>
      {error && (
        <p className="text-xs text-format-bad-border" role="alert">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button
          className={btn}
          disabled={!ready}
          onClick={async () => {
            const blob = await renderPng(scene, vp(), size.w, size.h, settings, overlay, opts);
            if (blob) {
              setError("");
              downloadBlob(blob, "geometry.png");
            } else {
              setError("The browser could not make the PNG.");
            }
          }}
        >
          Download PNG
        </button>
        <button
          className={btn}
          disabled={!ready}
          onClick={() =>
            downloadText(
              toSvg(scene, vp(), size.w, size.h, settings, overlay, opts),
              "geometry.svg",
              "image/svg+xml",
            )
          }
        >
          Download SVG
        </button>
      </div>
    </ModalPortal>
  );
}

export default ImageScreen;
