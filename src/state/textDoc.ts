import {
  HistoryEntry,
  canUndo,
  pushHistory,
  redo as redoHistory,
  undo as undoHistory,
  canRedo,
} from "./history";

/* NOTE: <<- Summary ->>
 * The editable input text plus its undo history.
 *
 * - typing is grouped: a history step is pushed once the user pauses
 * - `set` (examples, import) is always its own step
 * - a drag changes the text many times but is ONE step (pushed on drop)
 *
 * Every history entry just swaps between two whole text snapshots, so the text
 * can never disagree with what undo / redo restore.
 */

export class TextDoc {
  private current: string;
  private committed: string;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private dragFrom: string | null = null;

  constructor(
    initial: string,
    private readonly onChange: (text: string) => void,
    private readonly debounceMs = 600,
  ) {
    this.current = initial;
    this.committed = initial;
  }

  get text(): string {
    return this.current;
  }

  // NOTE: typed changes that have no history step yet
  get pending(): boolean {
    return this.current !== this.committed;
  }

  private swap(a: string, b: string): HistoryEntry {
    return {
      apply: () => {
        this.current = a;
        this.committed = a;
        this.onChange(a);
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

  /* NOTE: a typed change; grouped with the ones right after it */
  edit(text: string): void {
    if (text === this.current) return;
    this.current = text;
    this.onChange(text);
    this.clearTimer();
    this.timer = setTimeout(() => this.commit(), this.debounceMs);
  }

  /* NOTE: close the current group of typed changes as one history step */
  commit(): void {
    this.clearTimer();
    if (this.current === this.committed) return;
    pushHistory(this.swap(this.committed, this.current));
    this.committed = this.current;
  }

  /* NOTE: a programmatic change that is its own history step */
  set(text: string): void {
    this.commit();
    if (text === this.current) return;
    const prev = this.current;
    this.current = text;
    this.committed = text;
    this.onChange(text);
    pushHistory(this.swap(prev, text));
  }

  /* NOTE: replace the text and forget the past (a freshly opened share link) */
  reset(text: string): void {
    this.clearTimer();
    this.current = text;
    this.committed = text;
    this.dragFrom = null;
    this.onChange(text);
  }

  dragStart(): void {
    this.commit();
    this.dragFrom = this.current;
  }

  dragMove(text: string): void {
    if (this.dragFrom === null || text === this.current) return;
    this.current = text;
    this.onChange(text);
  }

  dragEnd(): void {
    const from = this.dragFrom;
    this.dragFrom = null;
    if (from === null || from === this.current) return;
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
