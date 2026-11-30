import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import GeoCanvas, { GeoCanvasHandle } from "./canvas/GeoCanvas";
import { DEFAULT_VIEWPORT, Viewport } from "./canvas/viewport";
import AlgoPanel from "./components/AlgoPanel";
import CanvasToolbar, { Tool } from "./components/CanvasToolbar";
import ToolOptions from "./components/ToolOptions";
import { DEFAULT_ERASER, DEFAULT_PEN, DEFAULT_TEXT_STYLE } from "./canvas/tools";
import { NO_DRAWINGS, addNote, addStroke, editNote, removeIds } from "./state/drawings";
import { ColorName } from "./state/colors";
import { paintShape } from "./input/paint";
import CornerBar from "./components/CornerBar";
import ExportScreen from "./components/ExportScreen";
import ImageScreen, { ImageFormat } from "./components/ImageScreen";
import ImportScreen from "./components/ImportScreen";
import BuildScreen from "./components/BuildScreen";
import InitScreen from "./components/InitScreen";
import RandomScreen, { Target } from "./components/RandomScreen";
import InputPanel from "./components/InputPanel";
import SettingsPanel, { SettingsTab } from "./components/SettingsPanel";
import TabBar from "./components/TabBar";
import ShareScreen from "./components/ShareScreen";
import { DEFAULT_TEXT } from "./components/examples";
import { BTN_OUTLINE, PILL_OFF } from "./components/styles";
import { generateRandom, validateRandom } from "./random/generator";
import { hasSavedRandom, loadRandom } from "./random/storage";
import {
  ALL_OFF,
  AlgoOn,
  AlgoOptions,
  DEFAULT_ALGO_OPTIONS,
  runAlgos,
} from "./algorithms/algoRegistry";
import { parseInput } from "./input/parseInput";
import { setVertex } from "./input/serializeInput";
import { getHistoryVersion, subscribeHistory } from "./state/history";
import { Settings, loadSettings, saveSettings } from "./state/settings";
import {
  ShareData,
  NO_PARTS,
  ShareParts,
  buildShareData,
  decodeShare,
  extractCode,
  getShared,
} from "./state/shareState";
import { WorkspaceDoc } from "./state/workspaceDoc";
import {
  Workspace,
  activeIndex,
  activeTab,
  addTab,
  duplicateTab,
  makeWorkspace,
  putTexts,
  removeTab,
  texts,
} from "./state/workspace";
import { Point, Scene, SrcRef, mergeOverlays } from "./types";
import { Pick, resolvePicks, togglePick } from "./state/picks";
import { inspect } from "./geometry/inspect";
import PickCard from "./components/PickCard";
import { Suggestion, detectPaste } from "./input/smartPaste";
import { tabStats } from "./input/stats";
import { neighbourTab, resolveShortcut } from "./state/shortcuts";
import ShortcutsScreen from "./components/ShortcutsScreen";
import SmartPasteHint from "./components/SmartPasteHint";
import StatsPanel from "./components/StatsPanel";

type Modal = "shortcuts" | "share" | "import" | "export" | "image" | "init" | "random" | "build" | null;

const COLUMN =
  "flex w-full flex-col space-y-3 lg:order-none lg:w-1/4 lg:overflow-y-auto lg:pr-1 xl:w-1/5 thin-scrollbar [&>*]:shrink-0";

function App() {
  const [initial] = useState(getShared);
  const [ws, setWs] = useState<Workspace>(() =>
    makeWorkspace(initial?.tabs ?? [initial?.text ?? DEFAULT_TEXT], initial?.active ?? 0, initial?.drawings),
  );
  // NOTE: tabs left out of the picture (the eye); the active tab is always drawn
  const [hidden, setHidden] = useState<ReadonlySet<number>>(new Set());
  const [settings, setSettings] = useState<Settings>(
    () => initial?.settings ?? loadSettings(),
  );
  const [viewport, setViewport] = useState<Viewport>(
    initial?.viewport ?? DEFAULT_VIEWPORT,
  );
  const [algoOn, setAlgoOn] = useState<AlgoOn>(initial?.algos?.on ?? ALL_OFF);
  const [algoOptions, setAlgoOptions] = useState<AlgoOptions>(
    initial?.algos?.options ?? DEFAULT_ALGO_OPTIONS,
  );
  const [modal, setModal] = useState<Modal>(null);
  const [randomNotice, setRandomNotice] = useState("");
  const [tool, setTool] = useState<Tool>("move");
  const [paintColor, setPaintColor] = useState<ColorName | null>("red");
  const [pen, setPen] = useState(DEFAULT_PEN);
  const [textStyle, setTextStyle] = useState(DEFAULT_TEXT_STYLE);
  const [eraser, setEraser] = useState(DEFAULT_ERASER);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("modes");
  const [focusSearch, setFocusSearch] = useState(false);
  const onSearchFocused = useCallback(() => setFocusSearch(false), []);
  const [imageFormat, setImageFormat] = useState<ImageFormat>("png");
  const canvas = useRef<GeoCanvasHandle>(null);

  // NOTE: settings that came with a link are used for this visit only; they
  // are saved only once the user changes something
  const linkSettings = useRef<Settings | undefined>(initial?.settings);

  const doc = useRef<WorkspaceDoc>();
  if (!doc.current) doc.current = new WorkspaceDoc(ws, setWs);
  const d = doc.current;
  const text = activeTab(ws).text;

  // NOTE: re-render when the history changes (the Undo / Redo buttons)
  useSyncExternalStore(subscribeHistory, getHistoryVersion);

  // NOTE: every tab is parsed once per distinct text, so typing in one tab does
  // not re-parse the others
  const cache = useRef(new Map<string, Scene>());
  const sceneOf = (t: string): Scene => {
    let sc = cache.current.get(t);
    if (!sc) {
      sc = parseInput(t);
      cache.current.set(t, sc);
    }
    return sc;
  };
  const scene = useMemo(() => sceneOf(text), [text]);
  const allTexts = texts(ws);
  const otherKey = ws.tabs
    .filter((t) => t.id !== ws.active && !hidden.has(t.id))
    .map((t) => `${t.id}:${t.text.length}:${t.text}`)
    .join("\u0000");
  const others = useMemo(
    () => {
      const keep = new Set<string>([text]);
      const list = ws.tabs
        .filter((t) => t.id !== ws.active && !hidden.has(t.id))
        .map((t) => {
          keep.add(t.text);
          return { id: t.id, scene: sceneOf(t.text) };
        });
      for (const k of [...cache.current.keys()]) if (!keep.has(k) && cache.current.size > 100) cache.current.delete(k);
      return list;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [otherKey, text],
  );
  // NOTE: Shift+click picks: view state only, dropped on a tab switch or when the shape is gone
  const [picks, setPicks] = useState<Pick[]>([]);
  const picksRef = useRef(picks);
  picksRef.current = picks;
  useEffect(() => setPicks([]), [ws.active]);
  const picked = useMemo(() => resolvePicks(scene, picks), [scene, picks]);
  const inspection = useMemo(() => inspect(picked.items), [picked]);
  const run = useMemo(
    () => runAlgos(scene, algoOn, algoOptions),
    [scene, algoOn, algoOptions],
  );
  // NOTE: the picks are drawn on the screen only, not in a saved image
  const shownOverlay = useMemo(() => mergeOverlays(run.overlay, inspection?.overlay), [run.overlay, inspection]);

  useEffect(() => {
    document.documentElement.className = settings.theme;
    if (settings !== linkSettings.current) saveSettings(settings);
  }, [settings]);

  // NOTE: an opened link or import replaces the input as one undo step
  const applyData = useCallback(
    (data: ShareData) => {
      // NOTE: a link without drawings keeps the ones you have
      const base = data.tabs
        ? makeWorkspace(data.tabs, data.active)
        : { ...d.workspace, tabs: d.workspace.tabs.map((t) => (t.id === d.workspace.active ? { ...t, text: data.text } : t)) };
      d.replace({ ...base, drawings: data.drawings ?? d.workspace.drawings });
      if (data.settings) {
        linkSettings.current = data.settings;
        setSettings(data.settings);
      }
      if (data.algos) {
        setAlgoOn(data.algos.on);
        setAlgoOptions(data.algos.options);
      }
      if (data.viewport) setViewport(data.viewport);
      else setTimeout(() => canvas.current?.fit(), 0);
    },
    [d],
  );

  useEffect(() => {
    const onHash = async () => {
      const code = extractCode(location.hash.slice(1));
      if (code === null) return;
      const data = await decodeShare(code);
      history.replaceState(null, "", location.pathname + location.search);
      if (data) applyData(data);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [applyData]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable);
      // NOTE: a dialog is open: its own text boxes keep their own undo and keys
      const dialog = document.querySelector('[role="dialog"]') !== null;
      const act = resolveShortcut(e, { typing, dialog });
      if (act === null) return;
      e.preventDefault();
      switch (act.type) {
        case "search":
          // NOTE: Ctrl+K opens the Algos tab and puts the cursor in its search box
          setSettingsTab("algos");
          setFocusSearch(true);
          break;
        case "undo":
          d.undo();
          break;
        case "redo":
          d.redo();
          break;
        case "help":
          setModal("shortcuts");
          break;
        case "tool":
          setTool(act.tool);
          break;
        case "fit":
          canvas.current?.fit();
          break;
        case "escape":
          if (picksRef.current.length > 0) setPicks([]);
          else setTool("move");
          break;
        case "zoom":
          canvas.current?.zoom(act.factor);
          break;
        case "prevTab":
        case "nextTab": {
          const ids = d.workspace.tabs.map((t) => t.id);
          d.select(neighbourTab(ids, d.workspace.active, act.type === "nextTab" ? 1 : -1));
          break;
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [d]);

  // NOTE: smart paste: what a paste into an empty (or fully selected) box looks like
  const [paste, setPaste] = useState<Suggestion | null>(null);
  const dismissPaste = useCallback(() => setPaste(null), []);
  const pasteRef = useRef(paste);
  pasteRef.current = paste;
  const applyPaste = useCallback(() => {
    const s = pasteRef.current;
    setPaste(null);
    if (!s) return;
    d.replace(putTexts(d.workspace, s.texts));
    setTimeout(() => canvas.current?.fit(), 0);
  }, [d]);

  const onMoveVertex = useCallback(
    (ref: SrcRef, p: Point) => d.dragMove(setVertex(d.text, ref, p)),
    [d],
  );

  const close = useCallback(() => setModal(null), []);
  const getShareData = (parts: ShareParts): ShareData =>
    buildShareData(
      {
        text: d.text,
        tabs: texts(d.workspace),
        active: activeIndex(d.workspace),
        viewport,
        settings,
        algoOn,
        algoOptions,
        drawings: d.workspace.drawings,
      },
      parts,
    );

  // NOTE: a sample or a random case goes into this tab or a new one, as one undo step
  const startFrom = (text: string, target: Target) => {
    if (target === "new") d.replace(addTab(d.workspace, text));
    else d.set(text);
    setTimeout(() => canvas.current?.fit(), 0);
  };

  // NOTE: the Random button: once the settings exist it makes a new case at once;
  // the gear opens the settings. Nothing saved or unusable: open the dialog.
  const quickRandom = () => {
    const open = (notice = "") => {
      setRandomNotice(notice);
      setModal("random");
    };
    if (!hasSavedRandom()) return open();
    const saved = loadRandom();
    if (validateRandom(saved)) return open();
    const r = generateRandom(saved);
    if (!r.ok) return open(r.error.message);
    startFrom(r.text, saved.target);
  };

  const toggleHidden = (id: number) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const openImage = (format: ImageFormat) => {
    setImageFormat(format);
    setModal("image");
  };
  const chip = "inline rounded-md px-1 py-0.5 cursor-pointer";

  return (
    <div className="flex min-h-screen flex-col gap-4 overflow-x-hidden bg-ovr p-3 font-jetbrains text-text lg:h-screen lg:flex-row lg:overflow-hidden lg:p-4">
      <aside aria-label="Input column" className={`order-2 lg:pb-12 ${COLUMN}`}>
        <div className="flex items-start space-x-3">
          <button className={PILL_OFF} aria-label="Init: load a sample" onClick={() => setModal("init")}>
            Init
          </button>
        </div>
        <TabBar
          tabs={ws.tabs}
          active={ws.active}
          hidden={hidden}
          onSelect={(id) => d.select(id)}
          onAdd={() => d.replace(addTab(d.workspace))}
          onDuplicate={(id) => d.replace(duplicateTab(d.workspace, id))}
          onRemove={(id) => d.replace(removeTab(d.workspace, id))}
          onToggleHidden={toggleHidden}
        />
        <InputPanel
          text={text}
          errors={scene.errors}
          shapeCount={scene.shapes.length}
          onEdit={(t) => d.edit(t)}
          onClear={() => d.set("")}
          onBuild={() => setModal("build")}
          onRandom={quickRandom}
          onPasted={(pasted, all) => setPaste(all ? detectPaste(pasted) : null)}
          hint={paste && <SmartPasteHint suggestion={paste} onApply={applyPaste} onDismiss={dismissPaste} />}
          onRandomSettings={() => {
            setRandomNotice("");
            setModal("random");
          }}
        />
        <StatsPanel
          rows={ws.tabs.map((t) => ({ id: t.id, stats: tabStats(t.text, sceneOf(t.text)) }))}
          active={ws.active}
          onSelect={(id) => d.select(id)}
        />
      </aside>

      <main className="order-first flex h-[80vh] min-h-[28rem] min-w-0 flex-col lg:order-none lg:flex-1 lg:h-auto">
        <CanvasToolbar
          tool={tool}
          onTool={setTool}
          canUndo={d.canUndo}
          canRedo={d.canRedo}
          onUndo={() => d.undo()}
          onRedo={() => d.redo()}
          onFit={() => canvas.current?.fit()}
          onZoom={(f) => canvas.current?.zoom(f)}
        />
        <ToolOptions
          tool={tool}
          theme={settings.theme}
          paintColor={paintColor}
          onPaintColor={setPaintColor}
          pen={pen}
          onPen={setPen}
          text={textStyle}
          onText={setTextStyle}
          eraser={eraser}
          onEraser={setEraser}
          drawingCount={ws.drawings.strokes.length + ws.drawings.notes.length}
          onClearDrawings={() => d.setDrawings(NO_DRAWINGS)}
        />
        <div className="relative min-h-0 flex-1 select-none overflow-hidden rounded-lg border-2 border-border bg-block shadow shadow-shadow hover:border-border-hover">
          <GeoCanvas
            ref={canvas}
            scene={scene}
            tabId={ws.active}
            others={others}
            onActivate={(id) => d.select(id)}
            tool={tool}
            drawings={ws.drawings}
            pen={pen}
            eraserRadius={eraser}
            text={textStyle}
            onStroke={(pts) => d.setDrawings(addStroke(d.workspace.drawings, { pts, color: pen.color, width: pen.width, alpha: pen.alpha }))}
            onErase={(ids) => d.setDrawings(removeIds(d.workspace.drawings, ids))}
            onNote={(n) =>
              d.setDrawings(
                n.id !== undefined
                  ? editNote(d.workspace.drawings, n.id, n.text)
                  : addNote(d.workspace.drawings, { x: n.x, y: n.y, text: n.text, ...textStyle }),
              )
            }
            onPaint={(shape, alt) => {
              const next = paintShape(d.text, parseInput(d.text), shape, paintColor, alt || paintColor === null);
              if (next !== null) d.set(next);
            }}
            viewport={viewport}
            onViewport={setViewport}
            settings={settings}
            overlay={shownOverlay}
            onPick={(p) => setPicks((prev) => togglePick(prev, p))}
            skipInitialFit={initial?.viewport !== undefined}
            onDragStart={() => d.dragStart()}
            onMoveVertex={onMoveVertex}
            onDragEnd={() => d.dragEnd()}
          />
          {inspection && <PickCard title={inspection.title} lines={inspection.lines} onClear={() => setPicks([])} />}
        </div>
        <div className="flex justify-end space-x-3">
          <button className={`${BTN_OUTLINE} mt-3`} onClick={() => setModal("import")}>
            Import
          </button>
          <button className={`${BTN_OUTLINE} mt-3`} onClick={() => setModal("export")}>
            Export
          </button>
          <div className={`${BTN_OUTLINE} mt-3 flex items-center justify-between`}>
            <span>Download</span>
            <button
              className={`${chip} ml-2 bg-clear-normal hover:bg-clear-hover active:bg-clear-active`}
              onClick={() => openImage("png")}
            >
              PNG
            </button>
            <button
              className={`${chip} ml-2 bg-randomize hover:bg-randomize-hover active:bg-randomize-active`}
              onClick={() => openImage("svg")}
            >
              SVG
            </button>
          </div>
        </div>
      </main>

      <aside aria-label="Settings column" className={`order-3 ${COLUMN}`}>
        <SettingsPanel
          settings={settings}
          onChange={setSettings}
          tab={settingsTab}
          onTab={setSettingsTab}
          algos={
            <AlgoPanel
              scene={scene}
              on={algoOn}
              options={algoOptions}
              results={run.results}
              onChange={setAlgoOn}
              onOptions={setAlgoOptions}
              onApply={(t) => d.set(t)}
              focusSearch={focusSearch}
              onFocused={onSearchFocused}
            />
          }
        />
      </aside>

      <div className="order-last">
        <CornerBar onShare={() => setModal("share")} onShortcuts={() => setModal("shortcuts")} />
      </div>

      {modal === "shortcuts" && <ShortcutsScreen onClose={close} />}
      {modal === "init" && <InitScreen settings={settings} onPick={startFrom} onClose={close} />}
      {modal === "build" && (
        <BuildScreen
          scene={scene}
          settings={settings}
          onCreate={(t) => startFrom(t, "new")}
          onReplace={(t) => startFrom(t, "this")}
          onClose={close}
        />
      )}
      {modal === "random" && <RandomScreen onGenerate={startFrom} onClose={close} notice={randomNotice} />}
      {modal === "share" && <ShareScreen getData={getShareData} onClose={close} />}
      {modal === "import" && <ImportScreen onImport={applyData} onClose={close} />}
      {modal === "export" && (
        <ExportScreen
          scene={scene}
          scenes={allTexts.map(sceneOf)}
          getShare={() => getShareData(NO_PARTS)}
          onClose={close}
        />
      )}
      {modal === "image" && (
        <ImageScreen
          scene={scene}
          others={others}
          drawings={ws.drawings}
          viewport={viewport}
          size={canvas.current?.size() ?? { w: 0, h: 0 }}
          settings={settings}
          overlay={run.overlay}
          format={imageFormat}
          onClose={close}
        />
      )}
    </div>
  );
}

export default App;
