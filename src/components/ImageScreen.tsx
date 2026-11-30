import { useMemo, useState } from "react";
import ModalPortal from "./ModalPortal";
import { Overlay, Scene } from "../types";
import { tabColor } from "../state/tabColors";
import { OtherTab } from "../canvas/GeoCanvas";
import { Drawings } from "../state/drawings";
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
import { BTN_GREEN } from "./styles";
import { Chips } from "./ui";

export type ImageFormat = "png" | "svg";

interface Props {
  scene: Scene;
  others?: OtherTab[]; // the other tabs that are shown on the plane
  drawings?: Drawings; // pen strokes and text notes
  viewport: Viewport;
  size: { w: number; h: number };
  settings: Settings;
  overlay: Overlay;
  format: ImageFormat; // which one was clicked; can be switched here
  onClose: () => void;
}

function ImageScreen({
  scene,
  others = [],
  drawings,
  viewport,
  size,
  settings,
  overlay,
  format: first,
  onClose,
}: Props) {
  const [format, setFormat] = useState<ImageFormat>(first);
  const [opts, setOpts] = useState<ImageOptions>(DEFAULT_IMAGE_OPTIONS);
  const [error, setError] = useState("");
  const ready = size.w > 0 && size.h > 0;
  // NOTE: the picture is what is on screen: the other shown tabs are faded in too
  const ghosts = others.map((o) => ({ scene: o.scene, color: tabColor(o.id) }));
  const extent: Scene = {
    shapes: [...scene.shapes, ...others.flatMap((o) => o.scene.shapes)],
    errors: [],
  };
  const vp = () => imageViewport(extent, viewport, size.w, size.h, opts);
  // NOTE: with the box ticked off the picture is just the shapes
  const hasDrawings = drawings !== undefined && (drawings.strokes.length > 0 || drawings.notes.length > 0);
  const shownDrawings = opts.drawings ? drawings : undefined;
  // NOTE: the preview is the SVG itself (PNG is the same drawing), so what you
  // see is what the file will contain
  const preview = useMemo(
    () =>
      ready
        ? "data:image/svg+xml;charset=utf-8," +
          encodeURIComponent(
            toSvg(scene, imageViewport(extent, viewport, size.w, size.h, opts), size.w, size.h, settings, overlay, opts, ghosts, shownDrawings),
          )
        : "",
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, scene, others, shownDrawings, viewport, size.w, size.h, settings, overlay, opts],
  );

  const download = async () => {
    if (format === "svg") {
      downloadText(
        toSvg(scene, vp(), size.w, size.h, settings, overlay, opts, ghosts, shownDrawings),
        "geometry.svg",
        "image/svg+xml",
      );
      return;
    }
    const blob = await renderPng(scene, vp(), size.w, size.h, settings, overlay, opts, ghosts, shownDrawings);
    if (blob) {
      setError("");
      downloadBlob(blob, "geometry.png");
    } else {
      setError("The browser could not make the PNG.");
    }
  };

  const row = "flex items-start space-x-2 text-sm cursor-pointer";
  return (
    <ModalPortal title="Download Image" onClose={onClose}>
      <Chips
        label="Image format"
        value={format}
        onChange={setFormat}
        options={[
          { id: "png", text: "PNG" },
          { id: "svg", text: "SVG" },
        ]}
      />
      {preview && (
        <img
          src={preview}
          alt="Preview of the image"
          className="w-full max-h-72 object-contain rounded-md border-2 border-border"
          style={
            opts.transparent
              ? {
                  backgroundImage:
                    "conic-gradient(#8884 25%, transparent 0 50%, #8884 0 75%, transparent 0)",
                  backgroundSize: "16px 16px",
                }
              : undefined
          }
        />
      )}
      <p className="text-xs font-light text-border-hover">
        {size.w} × {size.h} pixels
        {format === "png" ? " (the PNG is saved at twice that)" : "; the text stays real text"}.
      </p>
      {hasDrawings && (
        <label className={row}>
          <input
            type="checkbox"
            className="mt-1"
            checked={opts.drawings}
            onChange={(e) => setOpts({ ...opts, drawings: e.target.checked })}
          />
          <span className="flex flex-col">
            <span>Include drawings</span>
            <span className="text-xs opacity-70">The pen strokes and text notes. Untick to save only the shapes.</span>
          </span>
        </label>
      )}
      <label className={row}>
        <input
          type="checkbox"
          className="mt-1"
          checked={opts.fit}
          onChange={(e) => setOpts({ ...opts, fit: e.target.checked })}
        />
        <span className="flex flex-col">
          <span>Frame the whole drawing</span>
          <span className="text-xs opacity-70">Instead of the part you are looking at.</span>
        </span>
      </label>
      <label className={row}>
        <input
          type="checkbox"
          className="mt-1"
          checked={opts.transparent}
          onChange={(e) => setOpts({ ...opts, transparent: e.target.checked })}
        />
        <span className="flex flex-col">
          <span>Transparent background</span>
          <span className="text-xs opacity-70">Leaves the background colour out.</span>
        </span>
      </label>
      {error && (
        <p className="text-xs text-format-bad-border" role="alert">
          {error}
        </p>
      )}
      <div className="flex justify-end">
        <button className={BTN_GREEN} disabled={!ready} onClick={download}>
          Download {format.toUpperCase()}
        </button>
      </div>
    </ModalPortal>
  );
}

export default ImageScreen;
