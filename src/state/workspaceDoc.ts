import {
  HistoryEntry,
  canRedo,
  canUndo,
  pushHistory,
  redo as redoHistory,
  undo as undoHistory,
} from "./history";
import {
  Workspace,
  activeTab,
  sameContent,
  selectTab,
  setActiveText,
} from "./workspace";

/* NOTE: <<- Summary ->>
 * The workspace (all tabs) plus its undo history.
 *
 * - typing in the active tab is grouped: a step is pushed once the user pauses
 * - `set` (examples, algorithm buttons) replaces the active text as its own step
 * - `replace` (add / delete / duplicate a tab, import) is its own step
 * - a drag changes the text many times but is ONE step (pushed on drop)
 * - `select` only changes which tab is active; it is not a step
 *
 * Every history entry swaps between two whole Workspace snapshots, so what
 * undo / redo restore can never disagree with what is shown. A snapshot also
 * remembers which tab was active, so undo returns to the tab that was changed.
 */

export class WorkspaceDoc {
  private current: Workspace;
  private committed: Workspace;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private dragFrom: Workspace | null = null;

  constructor(
    initial: Workspace,
    private readonly onChange: (ws: Workspace) => void,
    private readonly debounceMs = 600,
  ) {
    this.current = initial;
    this.committed = initial;
  }

  get workspace(): Workspace {
    return this.current;
  }

  // NOTE: the text of the active tab
  get text(): string {
    return activeTab(this.current).text;
  }

  // NOTE: changes that have no history step yet
  get pending(): boolean {
    return !sameContent(this.current, this.committed);
  }

  private show(ws: Workspace): void {
    this.current = ws;
    this.onChange(ws);
  }

  private swap(a: Workspace, b: Workspace): HistoryEntry {
    return {
      apply: () => {
        this.committed = a;
        this.show(a);
        return this.swap(b, a);
      },
    };
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  /* NOTE: a typed change in the active tab; grouped with the ones right after */
  edit(text: string): void {
    if (text === this.text) return;
    this.show(setActiveText(this.current, text));
    this.clearTimer();
    this.timer = setTimeout(() => this.commit(), this.debounceMs);
  }

  /* NOTE: close the current group of typed changes as one history step */
  commit(): void {
    this.clearTimer();
    if (!this.pending) return;
    pushHistory(this.swap(this.committed, this.current));
    this.committed = this.current;
  }

  /* NOTE: a programmatic change of the active text, its own step */
  set(text: string): void {
    this.replace(setActiveText(this.current, text));
  }

  /* NOTE: any change of the workspace, its own step */
  replace(ws: Workspace): void {
    this.commit();
    if (sameContent(ws, this.current) && ws.active === this.current.active) return;
    const prev = this.current;
    this.committed = ws;
    this.show(ws);
    pushHistory(this.swap(prev, ws));
  }

  /* NOTE: new pen strokes / notes, its own step */
  setDrawings(drawings: Workspace["drawings"]): void {
    this.replace({ ...this.current, drawings });
  }

  /* NOTE: switch tab. Not a step; but the "last saved" snapshot moves with it
   * so that the next edit's undo returns to the tab that was edited */
  select(id: number): void {
    this.commit();
    const next = selectTab(this.current, id);
    if (next === this.current) return;
    this.committed = selectTab(this.committed, id);
    this.show(next);
  }

  /* NOTE: replace everything and forget the past (a freshly opened share link) */
  reset(ws: Workspace): void {
    this.clearTimer();
    this.committed = ws;
    this.dragFrom = null;
    this.show(ws);
  }

  dragStart(): void {
    this.commit();
    this.dragFrom = this.current;
  }

  dragMove(text: string): void {
    if (this.dragFrom === null || text === this.text) return;
    this.show(setActiveText(this.current, text));
  }

  dragEnd(): void {
    const from = this.dragFrom;
    this.dragFrom = null;
    if (from === null || sameContent(from, this.current)) return;
    pushHistory(this.swap(from, this.current));
    this.committed = this.current;
  }

  undo(): void {
    this.commit();
    undoHistory();
  }

  redo(): void {
    this.commit();
    redoHistory();
  }

  get canUndo(): boolean {
    return this.pending || canUndo();
  }

  get canRedo(): boolean {
    return canRedo();
  }
}
