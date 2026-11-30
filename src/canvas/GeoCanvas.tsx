import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { Overlay, Point, Scene, SrcRef } from "../types";
import { Settings } from "../state/settings";
import { sceneBBox, shapeVertices } from "../geometry/shapes";
import { VertexHit, hitGhost, hitShape, hitVertex } from "./hitTest";
import { drawScene } from "./render";
import { tabColor } from "../state/tabColors";
import {
  Viewport,
  fitBBox,
  panBy,
  snapPoint,
  toWorld,
  zoomAt,
} from "./viewport";

/* NOTE: <<- Summary ->>
 * The drawing surface. It owns no scene data: it draws what it is given and
 * reports interactions (wheel zoom, drag-to-pan, drag a vertex) upward.
 */

export interface GeoCanvasHandle {
  fit: () => void;
  element: () => HTMLCanvasElement | null;
  size: () => { w: number; h: number };
}

export interface OtherTab {
  id: number;
  scene: Scene;
}

interface Props {
  scene: Scene; // the active tab
  others?: OtherTab[]; // the other tabs that are shown, faded
  onActivate?: (id: number) => void; // a click on a vertex of another tab
  tool?: "move" | "paint";
  onPaint?: (shape: number, alt: boolean) => void; // Paint tool: a click on a shape
  viewport: Viewport;
  onViewport: (vp: Viewport) => void;
  settings: Settings;
  overlay?: Overlay;
  skipInitialFit?: boolean; // the given viewport is wanted (a shared link)
  onDragStart: () => void;
  onMoveVertex: (ref: SrcRef, p: Point) => void;
  onDragEnd: () => void;
}

type Drag =
  | { kind: "pan"; x: number; y: number }
  | { kind: "vertex"; ref: SrcRef };

const GeoCanvas = forwardRef<GeoCanvasHandle, Props>(function GeoCanvas(
  props,
  handle,
) {
  const { scene, viewport, onViewport, settings, overlay } = props;
  const others = props.others;
  const [overOther, setOverOther] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [hover, setHover] = useState<VertexHit | null>(null);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<Drag | null>(null);

  // NOTE: handlers read the latest values through refs, never stale closures
  const live = useRef({ ...props, size });
  live.current = { ...props, size };

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setSize({ w: Math.floor(r.width), h: Math.floor(r.height) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // NOTE: the extent of every shown tab, as one scene
  const extent = (): Scene => ({
    shapes: [
      ...live.current.scene.shapes,
      ...(live.current.others ?? []).flatMap((o) => o.scene.shapes),
    ],
    errors: [],
  });

  const fit = () => {
    const { size: sz, onViewport: set } = live.current;
    set(fitBBox(sceneBBox(extent()), sz.w, sz.h));
  };

  useImperativeHandle(handle, () => ({
    fit,
    element: () => canvasRef.current,
    size: () => live.current.size,
  }));

  // NOTE: fit once when the size is first known, and when the first shape appears
  const fitted = useRef(props.skipInitialFit ?? false);
  const hadShapes = useRef(false);
  useEffect(() => {
    if (size.w <= 0 || size.h <= 0) return;
    const has = scene.shapes.length > 0;
    if (!fitted.current || (has && !hadShapes.current)) {
      fitted.current = true;
      onViewport(fitBBox(sceneBBox(extent()), size.w, size.h));
    }
    hadShapes.current = has;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size, scene.shapes.length]);

  // NOTE: wheel needs a non-passive listener to stop the page from scrolling
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const { viewport: vp, size: sz, onViewport: set } = live.current;
      const r = el.getBoundingClientRect();
      const cursor = { x: e.clientX - r.left, y: e.clientY - r.top };
      const factor = Math.exp(-e.deltaY * 0.0015);
      set(zoomAt(vp, sz.w, sz.h, cursor, factor));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || size.w <= 0 || size.h <= 0) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(size.w * dpr);
    canvas.height = Math.round(size.h * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawScene(ctx, size.w, size.h, viewport, scene, {
      settings,
      overlay,
      ghosts: (others ?? []).map((o) => ({ scene: o.scene, color: tabColor(o.id) })),
      hover: dragging ? null : hover,
    });
  }, [scene, others, viewport, settings, overlay, hover, dragging, size]);

  const localPoint = (e: React.PointerEvent): Point => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const { scene: sc, viewport: vp, size: sz } = live.current;
    const s = localPoint(e);
    if (live.current.tool === "paint") {
      const shape = hitShape(sc, vp, sz.w, sz.h, s.x, s.y);
      if (shape !== null) {
        live.current.onPaint?.(shape, e.altKey);
        return;
      }
    }
    const hit = hitVertex(sc, vp, sz.w, sz.h, s.x, s.y);
    if (!hit) {
      // NOTE: a vertex of another tab: just switch to that tab, no drag
      const o = live.current.others ?? [];
      const other = hitGhost(o, vp, sz.w, sz.h, s.x, s.y);
      if (other !== null) {
        live.current.onActivate?.(other);
        return;
      }
    }
    canvasRef.current!.setPointerCapture(e.pointerId);
    setDragging(true);
    if (hit) {
      const v = shapeVertices(sc.shapes[hit.shape])[hit.vertex];
      drag.current = { kind: "vertex", ref: v.ref };
      live.current.onDragStart();
    } else {
      drag.current = { kind: "pan", x: s.x, y: s.y };
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const { scene: sc, viewport: vp, size: sz } = live.current;
    const s = localPoint(e);
    const d = drag.current;
    if (!d) {
      const hit = hitVertex(sc, vp, sz.w, sz.h, s.x, s.y);
      setHover((prev) =>
        prev?.shape === hit?.shape && prev?.vertex === hit?.vertex ? prev : hit,
      );
      setOverOther(
        live.current.tool === "paint"
          ? hitShape(sc, vp, sz.w, sz.h, s.x, s.y) !== null
          : !hit && hitGhost(live.current.others ?? [], vp, sz.w, sz.h, s.x, s.y) !== null,
      );
      return;
    }
    if (d.kind === "pan") {
      live.current.onViewport(panBy(vp, s.x - d.x, s.y - d.y));
      drag.current = { kind: "pan", x: s.x, y: s.y };
    } else {
      let w = toWorld(vp, sz.w, sz.h, s);
      if (live.current.settings.snap && !e.altKey) w = snapPoint(w);
      live.current.onMoveVertex(d.ref, w);
    }
  };

  const endDrag = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    setDragging(false);
    if (canvasRef.current?.hasPointerCapture(e.pointerId)) {
      canvasRef.current.releasePointerCapture(e.pointerId);
    }
    if (d?.kind === "vertex") live.current.onDragEnd();
  };

  const cursor = dragging
    ? "grabbing"
    : hover
      ? "move"
      : overOther
        ? "pointer"
        : "grab";

  return (
    <div ref={wrapRef} className="relative h-full w-full overflow-hidden">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 block"
        style={{
          width: size.w,
          height: size.h,
          cursor,
          touchAction: "none",
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={() => !drag.current && setHover(null)}
      />
    </div>
  );
});

export default GeoCanvas;
