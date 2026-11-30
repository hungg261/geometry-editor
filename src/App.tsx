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
import InputPanel from "./components/InputPanel";
import SettingsPanel from "./components/SettingsPanel";
import {
  ALL_OFF,
  AlgoOn,
  AlgoOptions,
  DEFAULT_ALGO_OPTIONS,
  runAlgos,
} from "./algorithms/algoRegistry";
import { DEFAULT_TEXT } from "./components/examples";
import { parseInput } from "./input/parseInput";
import { setVertex } from "./input/serializeInput";
import { getHistoryVersion, subscribeHistory } from "./state/history";
import { Settings, loadSettings, saveSettings } from "./state/settings";
import { TextDoc } from "./state/textDoc";
import { Point, SrcRef } from "./types";

function App() {
  const [text, setText] = useState(DEFAULT_TEXT);
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [viewport, setViewport] = useState<Viewport>(DEFAULT_VIEWPORT);
  const canvas = useRef<GeoCanvasHandle>(null);

  const doc = useRef<TextDoc>();
  if (!doc.current) doc.current = new TextDoc(DEFAULT_TEXT, setText);
  const d = doc.current;

  // NOTE: re-render when the history changes (the Undo / Redo buttons)
  useSyncExternalStore(subscribeHistory, getHistoryVersion);

  const scene = useMemo(() => parseInput(text), [text]);

  const [algoOn, setAlgoOn] = useState<AlgoOn>(ALL_OFF);
  const [algoOptions, setAlgoOptions] = useState<AlgoOptions>(
    DEFAULT_ALGO_OPTIONS,
  );
  const run = useMemo(
    () => runAlgos(scene, algoOn, algoOptions),
    [scene, algoOn, algoOptions],
  );

  useEffect(() => {
    document.documentElement.className = settings.theme;
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) {
        e.preventDefault();
        d.undo();
      } else if (k === "y" || (k === "z" && e.shiftKey)) {
        e.preventDefault();
        d.redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [d]);

  const onMoveVertex = useCallback(
    (ref: SrcRef, p: Point) => d.dragMove(setVertex(d.text, ref, p)),
    [d],
  );

  const btn =
    "rounded border border-border bg-block px-2 py-1 text-sm hover:bg-tab-hover disabled:opacity-40 disabled:hover:bg-block";

  return (
    <div className="flex h-screen flex-col bg-ovr font-jetbrains text-text lg:flex-row">
      <aside className="flex max-h-[45vh] shrink-0 flex-col gap-3 border-b border-border p-3 lg:max-h-none lg:w-80 lg:border-b-0 lg:border-r">
        <h1 className="text-lg font-bold">Geometry Editor</h1>
        <InputPanel
          text={text}
          errors={scene.errors}
          shapeCount={scene.shapes.length}
          onEdit={(t) => d.edit(t)}
          onExample={(t) => d.set(t)}
        />
      </aside>

      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-2">
          <button className={btn} onClick={() => canvas.current?.fit()}>
            Fit
          </button>
          <button className={btn} disabled={!d.canUndo} onClick={() => d.undo()}>
            Undo
          </button>
          <button className={btn} disabled={!d.canRedo} onClick={() => d.redo()}>
            Redo
          </button>
          <span className="ml-auto text-xs text-placeholder">
            Drag a vertex to move it · drag empty space to pan · wheel to zoom
          </span>
        </div>
        <div className="min-h-0 flex-1">
          <GeoCanvas
            ref={canvas}
            scene={scene}
            viewport={viewport}
            onViewport={setViewport}
            settings={settings}
            overlay={run.overlay}
            onDragStart={() => d.dragStart()}
            onMoveVertex={onMoveVertex}
            onDragEnd={() => d.dragEnd()}
          />
        </div>
      </main>

      <aside className="max-h-[35vh] shrink-0 overflow-y-auto border-t border-border p-3 thin-scrollbar lg:max-h-none lg:w-72 lg:border-l lg:border-t-0">
        <SettingsPanel
          settings={settings}
          onChange={setSettings}
          algosOn={Object.values(algoOn).filter(Boolean).length}
          algos={
            <AlgoPanel
              scene={scene}
              on={algoOn}
              options={algoOptions}
              results={run.results}
              onToggle={(id, v) => setAlgoOn((o) => ({ ...o, [id]: v }))}
              onOptions={setAlgoOptions}
              onAllOff={() => setAlgoOn(ALL_OFF)}
            />
          }
        />
      </aside>
    </div>
  );
}

export default App;
