import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { Overlay, Point, Scene, SrcRef } from "../types";
import type { Pick } from "../state/picks";
import { Settings } from "../state/settings";
import { degenerateMove, sceneBBox, shapeVertices } from "../geometry/shapes";
import { VertexHit, hitGhost, hitShape, hitVertex } from "./hitTest";
import { drawingsAt, noteAt } from "./drawingHit";
import { DEFAULT_ERASER, DEFAULT_PEN, DEFAULT_TEXT_STYLE, PenStyle, TextStyle, Tool } from "./tools";
import { Drawings, NO_DRAWINGS, roundCoords, simplify } from "../state/drawings";
import { colorHex } from "../state/colors";
import { drawScene } from "./render";
import { tabColor } from "../state/tabColors";
import {
  Viewport,
  fitBBox,
  shouldAutoFit,
  panBy,
  snapPoint,
  toScreen,
  toWorld,
  zoomAt,
} from "./viewport";

/* NOTE: <<- Summary ->>
 * The drawing surface. It owns no scene data: it draws what it is given and
 * reports interactions (wheel zoom, drag-to-pan, drag a vertex) upward.
 */

export interface GeoCanvasHandle {
  fit: () => void;
  zoom: (factor: number) => void; // about the middle of the canvas
  element: () => HTMLCanvasElement | null;
  size: () => { w: number; h: number };
}

export interface OtherTab {
  id: number;
  scene: Scene;
}

interface Props {
  scene: Scene; // the active tab
  tabId?: number; // which tab it is: opening another tab keeps the view
  others?: OtherTab[]; // the other tabs that are shown, faded
  onActivate?: (id: number) => void; // a click on a vertex of another tab
  tool?: Tool;
  drawings?: Drawings;
  pen?: PenStyle;
  eraserRadius?: number;
  text?: TextStyle;
  onStroke?: (pts: number[]) => void; // Pen: a finished stroke, world units
  onErase?: (ids: number[]) => void; // Eraser: everything it passed over
  // Text: a note was written (id set when an old one was edited; empty text deletes it)
  onNote?: (n: { id?: number; x: number; y: number; text: string }) => void;
  onPaint?: (shape: number, alt: boolean) => void; // Paint tool: a click on a shape
  onPick?: (p: Pick) => void; // Move tool, Shift+click: a vertex or a shape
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
  | { kind: "vertex"; ref: SrcRef; shape: number; vertex: number }
  | { kind: "pen"; last: Point }
  | { kind: "erase"; ids: Set<number> };

interface Editing {
  id?: number;
  x: number; // world position of the top-left corner
  y: number;
  text: string;
  color: TextStyle["color"];
  size: number;
  bold: boolean;
}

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
  const [liveStroke, setLiveStroke] = useState<number[] | null>(null);
  const strokeRef = useRef<number[]>([]);
  const [erased, setErased] = useState<number[]>([]);
  const [editing, setEditingState] = useState<Editing | null>(null);
  const editingRef = useRef<Editing | null>(null);
  const setEditing = (e: Editing | null) => {
    editingRef.current = e;
    setEditingState(e);
  };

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

  const zoom = (factor: number) => {
    const { viewport: vp, size: sz, onViewport: set } = live.current;
    set(zoomAt(vp, sz.w, sz.h, { x: sz.w / 2, y: sz.h / 2 }, factor));
  };

  useImperativeHandle(handle, () => ({
    fit,
    zoom,
    element: () => canvasRef.current,
    size: () => live.current.size,
  }));

  // NOTE: fit once when the size is first known, and when the first shape appears
  const fitted = useRef(props.skipInitialFit ?? false);
  const hadShapes = useRef(false);
  const lastTab = useRef(props.tabId);
  useEffect(() => {
    if (size.w <= 0 || size.h <= 0) return;
    const has = scene.shapes.length > 0;
    const tabChanged = lastTab.current !== props.tabId;
    lastTab.current = props.tabId;
    if (shouldAutoFit({ fitted: fitted.current, had: hadShapes.current, has, tabChanged })) {
      fitted.current = true;
      onViewport(fitBBox(sceneBBox(extent()), size.w, size.h));
    }
    hadShapes.current = has;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size, scene.shapes.length, props.tabId]);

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

  // NOTE: what is painted: the drawings without the strokes being erased and the
  // note being edited, plus the stroke that is being drawn
  const pen = props.pen ?? DEFAULT_PEN;
  const shownDrawings = useMemo(() => {
    const base = props.drawings ?? NO_DRAWINGS;
    const hide = new Set(erased);
    if (editing?.id !== undefined) hide.add(editing.id);
    const strokes = base.strokes.filter((s) => !hide.has(s.id));
    if (liveStroke) strokes.push({ id: -1, pts: liveStroke, color: pen.color, width: pen.width, alpha: pen.alpha });
    return { strokes, notes: base.notes.filter((n) => !hide.has(n.id)) };
  }, [props.drawings, erased, editing?.id, liveStroke, pen.color, pen.width, pen.alpha]);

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
      drawings: shownDrawings,
      hover: dragging ? null : hover,
    });
  }, [scene, others, viewport, settings, overlay, hover, dragging, size, shownDrawings]);

  const localPoint = (e: React.PointerEvent): Point => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const commitEditing = () => {
    const ed = editingRef.current;
    if (!ed) return;
    setEditing(null);
    live.current.onNote?.({ id: ed.id, x: ed.x, y: ed.y, text: ed.text });
  };

  const eraseAt = (d: Extract<Drag, { kind: "erase" }>, s: Point) => {
    const { viewport: vp, size: sz } = live.current;
    const ids = drawingsAt(live.current.drawings ?? NO_DRAWINGS, vp, sz.w, sz.h, s.x, s.y, live.current.eraserRadius ?? DEFAULT_ERASER);
    let added = false;
    for (const id of ids) {
      if (!d.ids.has(id)) {
        d.ids.add(id);
        added = true;
      }
    }
    if (added) setErased([...d.ids]);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const { scene: sc, viewport: vp, size: sz } = live.current;
    const s = localPoint(e);
    // NOTE: a click elsewhere finishes the note being written first
    commitEditing();
    const tool = live.current.tool;
    if (tool === "pen") {
      canvasRef.current!.setPointerCapture(e.pointerId);
      setDragging(true);
      const w = toWorld(vp, sz.w, sz.h, s);
      strokeRef.current = [w.x, w.y];
      setLiveStroke([w.x, w.y]);
      drag.current = { kind: "pen", last: s };
      return;
    }
    if (tool === "eraser") {
      canvasRef.current!.setPointerCapture(e.pointerId);
      setDragging(true);
      const d = { kind: "erase" as const, ids: new Set<number>() };
      drag.current = d;
      eraseAt(d, s);
      return;
    }
    if (tool === "text") {
      const style = live.current.text ?? DEFAULT_TEXT_STYLE;
      const note = noteAt((live.current.drawings ?? NO_DRAWINGS).notes, vp, sz.w, sz.h, s.x, s.y);
      if (note) {
        setEditing({ id: note.id, x: note.x, y: note.y, text: note.text, color: note.color, size: note.size, bold: note.bold });
      } else {
        const w = toWorld(vp, sz.w, sz.h, s);
        setEditing({ x: w.x, y: w.y, text: "", ...style });
      }
      e.preventDefault(); // NOTE: keep the focus for the box that opens
      return;
    }
    if (e.shiftKey && (tool === "move" || tool === undefined)) {
      // NOTE: Shift+click picks (a vertex, else a shape); it never drags or pans
      const v = hitVertex(sc, vp, sz.w, sz.h, s.x, s.y);
      if (v) {
        live.current.onPick?.({ shape: v.shape, kind: sc.shapes[v.shape].kind, n: sc.shapes.length, vertex: v.vertex });
        return;
      }
      const body = hitShape(sc, vp, sz.w, sz.h, s.x, s.y);
      if (body !== null) {
        const kind = sc.shapes[body].kind;
        live.current.onPick?.({ shape: body, kind, n: sc.shapes.length, vertex: kind === "point" ? 0 : undefined });
      }
      return;
    }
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
      drag.current = { kind: "vertex", ref: v.ref, shape: hit.shape, vertex: hit.vertex };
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
    if (d.kind === "pen") {
      // NOTE: a point only when the pen has moved a pixel or two
      if (Math.hypot(s.x - d.last.x, s.y - d.last.y) >= 1.5) {
        const w = toWorld(vp, sz.w, sz.h, s);
        strokeRef.current.push(w.x, w.y);
        setLiveStroke(strokeRef.current.slice());
        drag.current = { kind: "pen", last: s };
      }
    } else if (d.kind === "erase") {
      eraseAt(d, s);
    } else if (d.kind === "pan") {
      live.current.onViewport(panBy(vp, s.x - d.x, s.y - d.y));
      drag.current = { kind: "pan", x: s.x, y: s.y };
    } else {
      let w = toWorld(vp, sz.w, sz.h, s);
      if (live.current.settings.snap && !e.altKey) w = snapPoint(w);
      // NOTE: a line or ray end never lands on its other end (it would stop parsing)
      const moved = sc.shapes[d.shape];
      if (moved && degenerateMove(moved, d.vertex, w)) return;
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
    if (d?.kind === "pen") {
      const tol = 0.6 / live.current.viewport.scale;
      const pts = roundCoords(simplify(strokeRef.current, tol));
      strokeRef.current = [];
      setLiveStroke(null);
      live.current.onStroke?.(pts);
    }
    if (d?.kind === "erase") {
      setErased([]);
      live.current.onErase?.([...d.ids]);
    }
  };

  const tool = props.tool;
  const cursor =
    tool === "pen"
      ? "crosshair"
      : tool === "eraser"
        ? "cell"
        : tool === "text"
          ? "text"
          : dragging
            ? "grabbing"
            : hover && tool !== "paint"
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
        onMouseDown={(e) => {
          // NOTE: the Text tool opens a box that must keep the focus
          if (props.tool === "text") e.preventDefault();
        }}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={() => !drag.current && setHover(null)}
      />
      {editing && (
        <textarea
          aria-label="Note text"
          autoFocus
          value={editing.text}
          rows={Math.max(1, editing.text.split("\n").length)}
          spellCheck={false}
          onChange={(e) => setEditing({ ...editing, text: e.target.value })}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Escape") {
              e.preventDefault();
              setEditing(null);
            } else if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              commitEditing();
            }
          }}
          onBlur={commitEditing}
          className="absolute resize-none overflow-hidden whitespace-pre rounded-sm border border-dashed border-border-active bg-transparent p-0 leading-tight outline-none"
          style={{
            ...(() => {
              const at = toScreen(viewport, size.w, size.h, { x: editing.x, y: editing.y });
              return { left: at.x, top: at.y };
            })(),
            minWidth: "6ch",
            width: `${Math.max(6, ...editing.text.split("\n").map((l) => l.length + 1))}ch`,
            fontSize: editing.size,
            fontWeight: editing.bold ? "bold" : "normal",
            lineHeight: 1.25,
            color: colorHex(editing.color, settings.theme),
          }}
        />
      )}
    </div>
  );
});

export default GeoCanvas;
