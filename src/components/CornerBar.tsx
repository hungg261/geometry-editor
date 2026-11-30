import Popover from "./Popover";

export const REPO_URL = "https://github.com/hungg261/geometry-editor";
export const AUTHOR_URL = "https://github.com/hungg261";
export const GRAPH_EDITOR_URL = "https://github.com/hungg261/graph-editor";
export const ORIGINAL_URL = "https://github.com/anAcc22/another_graph_editor";

interface Props {
  onShare: () => void;
  onShortcuts?: () => void;
}

const BOX =
  "flex items-center justify-center h-7 border-2 rounded-md bg-block hover:border-border-hover";

/* NOTE: the small bar in the bottom-left corner: GitHub, Share, Credits */
function CornerBar({ onShare, onShortcuts }: Props) {
  return (
    <div className="relative lg:fixed lg:bottom-2 lg:left-2 flex justify-center lg:justify-start space-x-2 z-20 font-jetbrains text-sm transition-opacity my-3 lg:my-0 opacity-70 hover:opacity-100">
      <a
        href={REPO_URL}
        target="_blank"
        rel="noreferrer"
        aria-label="GitHub"
        title="Source code on GitHub"
        className={`${BOX} w-7 border-border`}
      >
        <svg viewBox="0 0 16 16" className="h-4 w-4 fill-current text-text" aria-hidden>
          <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
        </svg>
      </a>
      <button className={`${BOX} px-2 border-border`} onClick={onShare}>
        Share
      </button>
      {onShortcuts && (
        <button className={`${BOX} px-2 border-border`} title="Keyboard shortcuts (Ctrl+/)" onClick={onShortcuts}>
          Shortcuts
        </button>
      )}
      <Popover
        label="Credits"
        up
        buttonClass={`${BOX} px-2 border-border`}
        openClass="!border-border-hover"
        panelClass="w-80 max-w-[90vw] max-h-[70vh] overflow-y-auto px-3 py-2 text-xs space-y-2"
      >
        <h4 className="font-semibold text-sm">Credits</h4>
        <p>
          Geometry Editor is made by{" "}
          <a className="underline" href={AUTHOR_URL} target="_blank" rel="noreferrer">
            hungg261
          </a>
          . It is the sister project of{" "}
          <a className="underline" href={GRAPH_EDITOR_URL} target="_blank" rel="noreferrer">
            graph-editor
          </a>
          , hungg261&apos;s personal fork of{" "}
          <a className="underline" href={ORIGINAL_URL} target="_blank" rel="noreferrer">
            another_graph_editor
          </a>{" "}
          by anAcc22. It borrows its look and stack from anAcc22&apos;s editor, and its undo history and
          share links from graph-editor.
        </p>
        <ul className="list-disc pl-4">
          <li>
            <a
              className="underline"
              href="https://csacademy.com/app/graph_editor/"
              target="_blank"
              rel="noreferrer"
            >
              CS Academy&apos;s Graph Editor
            </a>
          </li>
          <li>
            <a className="underline" href={REPO_URL} target="_blank" rel="noreferrer">
              Source code
            </a>
          </li>
        </ul>
      </Popover>
    </div>
  );
}

export default CornerBar;
