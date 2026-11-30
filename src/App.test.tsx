// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import App from "./App";
import { resetHistory } from "./state/history";
import { EXAMPLES } from "./components/examples";

/* NOTE: jsdom has no ResizeObserver and no 2D canvas; the canvas is not what
 * these tests look at, the wiring around it is */
beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  localStorage.clear();
  resetHistory();
  document.documentElement.className = "";
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const box = () => screen.getByLabelText("Input text") as HTMLTextAreaElement;
const button = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;

describe("App", () => {
  it("starts with the first sample, its shape count and the three columns", () => {
    render(<App />);
    expect(box().value).toBe(EXAMPLES[0].text);
    expect(screen.getByText("10 shapes")).toBeTruthy();
    expect(screen.getByLabelText("Input column")).toBeTruthy();
    expect(screen.getByLabelText("Settings column")).toBeTruthy();
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual(["#1", "Modes", "Algos", "Appearance"]);
  });

  it("has the toolbar, the Import / Export / Download row and the corner bar", () => {
    render(<App />);
    for (const name of ["Fit", "Undo", "Redo", "Import", "Export", "PNG", "SVG", "Share", "Credits", "Init"]) {
      expect(screen.getAllByRole("button", { name: new RegExp(`^${name}`) }).length).toBeGreaterThan(0);
    }
    expect(screen.getByRole("link", { name: "GitHub" })).toBeTruthy();
  });

  it("typing updates the shape count and shows errors by line", () => {
    render(<App />);
    fireEvent.change(box(), { target: { value: "1 1\n2 2\n3 3 3" } });
    expect(screen.getByText(/Line 3:/)).toBeTruthy();
    expect(box().getAttribute("aria-invalid")).toBe("true");
    fireEvent.change(box(), { target: { value: "1 1\n2 2" } });
    expect(screen.getByText("2 shapes")).toBeTruthy();
  });

  it("Clear empties the input and Undo brings it back", () => {
    render(<App />);
    expect(button("Undo").disabled).toBe(true);
    fireEvent.click(button("Clear"));
    expect(box().value).toBe("");
    expect(screen.getByText("0 shapes")).toBeTruthy();
    expect(button("Undo").disabled).toBe(false);
    fireEvent.click(button("Undo"));
    expect(box().value).toBe(EXAMPLES[0].text);
    expect(button("Redo").disabled).toBe(false);
    fireEvent.click(button("Redo"));
    expect(box().value).toBe("");
  });

  it("Ctrl+Z and Ctrl+Y work from the keyboard", () => {
    render(<App />);
    fireEvent.click(button("Clear"));
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    expect(box().value).toBe(EXAMPLES[0].text);
    fireEvent.keyDown(window, { key: "y", ctrlKey: true });
    expect(box().value).toBe("");
  });

  it("Init loads a sample", () => {
    render(<App />);
    fireEvent.click(button("Init: load a sample"));
    fireEvent.click(screen.getByText("Polygon and points"));
    expect(box().value).toBe(EXAMPLES[1].text);
  });

  it("turning an algorithm on shows its result, and Turn all off clears it", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("tab", { name: "Algos" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Convex hull" }));
    expect(screen.getByText(/^h=\d+$/)).toBeTruthy();
    fireEvent.click(screen.getByText("Turn all off"));
    expect(screen.queryByText(/^h=\d+$/)).toBeNull();
  });

  it("Ctrl+K opens the Algos tab and puts the cursor in its search box", () => {
    render(<App />);
    expect(screen.getByRole("tab", { name: "Modes" }).getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(screen.getByRole("tab", { name: "Algos" }).getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(screen.getByLabelText("Search algorithms"));
  });

  it("Ctrl+K works again later, and does not grab the focus when the tab is opened by hand", () => {
    render(<App />);
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    fireEvent.click(screen.getByRole("tab", { name: "Modes" }));
    fireEvent.click(screen.getByRole("tab", { name: "Algos" }));
    expect(document.activeElement).not.toBe(screen.getByLabelText("Search algorithms"));
    fireEvent.click(screen.getByRole("tab", { name: "Modes" }));
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(document.activeElement).toBe(screen.getByLabelText("Search algorithms"));
  });

  it("Ctrl+K is left alone inside a dialog", () => {
    render(<App />);
    fireEvent.click(button("Export"));
    fireEvent.keyDown(screen.getByLabelText("Exported text"), { key: "k", ctrlKey: true });
    expect(screen.getByRole("tab", { name: "Modes" }).getAttribute("aria-selected")).toBe("true");
  });

  it("Turn all off and Restore work through the whole app", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("tab", { name: "Algos" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Convex hull" }));
    fireEvent.click(screen.getByText("Turn all off"));
    expect(screen.queryByText(/^h=\d+$/)).toBeNull();
    fireEvent.click(screen.getByText("Restore 1"));
    expect(screen.getByText(/^h=\d+$/)).toBeTruthy();
  });

  it("the theme switch sets the theme on the page and remembers it", () => {
    render(<App />);
    expect(document.documentElement.className).toBe("light");
    fireEvent.click(screen.getByRole("tab", { name: "Appearance" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Theme" }));
    expect(document.documentElement.className).toBe("dark");
    expect(JSON.parse(localStorage.getItem("geometry-editor:settings")!).theme).toBe("dark");
  });

  it("opens and closes the Export, Import and Share dialogs", async () => {
    render(<App />);
    fireEvent.click(button("Export"));
    const exportBox = screen.getByRole("dialog", { name: "Export Input" });
    expect((within(exportBox).getByLabelText("Exported text") as HTMLTextAreaElement).value).toContain("10\n1 1");
    fireEvent.click(within(exportBox).getByLabelText("Close"));
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(button("Import"));
    expect(screen.getByRole("dialog", { name: "Import" })).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(button("Share"));
    expect(await screen.findByRole("dialog", { name: "Share" })).toBeTruthy();
  });

  it("PNG and SVG both open the image dialog, with the clicked format chosen", () => {
    render(<App />);
    fireEvent.click(button("SVG"));
    const dialog = screen.getByRole("dialog", { name: "Download Image" });
    expect(within(dialog).getByRole("radio", { name: "SVG" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(within(dialog).getByLabelText("Close"));
    fireEvent.click(button("PNG"));
    expect(
      within(screen.getByRole("dialog", { name: "Download Image" }))
        .getByRole("radio", { name: "PNG" })
        .getAttribute("aria-checked"),
    ).toBe("true");
  });
});

describe("tabs", () => {
  const tab = (n: number) => screen.getByRole("tab", { name: new RegExp(`#${n}$`) });

  it("starts with one tab, which cannot be deleted", () => {
    render(<App />);
    expect(screen.getAllByRole("tab", { name: /^#/ })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /Delete tab/ })).toBeNull();
  });

  it("Add tab makes an empty active tab; each tab keeps its own text", () => {
    render(<App />);
    const first = box().value;
    fireEvent.click(button("Add tab"));
    expect(screen.getAllByRole("tab", { name: /^#/ })).toHaveLength(2);
    expect(tab(2).getAttribute("aria-selected")).toBe("true");
    expect(box().value).toBe("");
    fireEvent.change(box(), { target: { value: "5 5" } });
    fireEvent.click(tab(1));
    expect(box().value).toBe(first);
    fireEvent.click(tab(2));
    expect(box().value).toBe("5 5");
  });

  it("Undo removes an added tab and Redo brings it back", () => {
    render(<App />);
    fireEvent.click(button("Add tab"));
    fireEvent.click(button("Undo"));
    expect(screen.getAllByRole("tab", { name: /^#/ })).toHaveLength(1);
    fireEvent.click(button("Redo"));
    expect(screen.getAllByRole("tab", { name: /^#/ })).toHaveLength(2);
  });

  it("Duplicate copies the text; Delete removes a tab (and Undo restores it)", () => {
    render(<App />);
    const first = box().value;
    fireEvent.click(button("Duplicate tab 1"));
    expect(screen.getAllByRole("tab", { name: /^#/ })).toHaveLength(2);
    expect(box().value).toBe(first);
    fireEvent.click(button("Delete tab 2"));
    expect(screen.getAllByRole("tab", { name: /^#/ })).toHaveLength(1);
    fireEvent.click(button("Undo"));
    expect(screen.getAllByRole("tab", { name: /^#/ })).toHaveLength(2);
  });

  it("the eye hides a tab that is not active, and the active tab has none", () => {
    render(<App />);
    fireEvent.click(button("Add tab"));
    expect(screen.queryByRole("button", { name: "Hide tab 2" })).toBeNull();
    const hide = button("Hide tab 1");
    fireEvent.click(hide);
    expect(button("Show tab 1").getAttribute("aria-pressed")).toBe("true");
  });

  it("the Export dialog offers all tabs with t first", () => {
    render(<App />);
    fireEvent.change(box(), { target: { value: "1 1\n2 2" } });
    fireEvent.click(button("Add tab"));
    fireEvent.change(box(), { target: { value: "3 3" } });
    fireEvent.click(button("Export"));
    const out = screen.getByLabelText("Exported text") as HTMLTextAreaElement;
    expect(out.value).toBe("2\n2\n1 1\n2 2\n1\n3 3");
  });
});

describe("Init and Random", () => {
  it("Random generates into this tab as one undo step", () => {
    render(<App />);
    const before = box().value;
    fireEvent.click(button("Random"));
    fireEvent.click(screen.getByRole("button", { name: "Generate" }));
    expect(box().value).not.toBe(before);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(button("Undo"));
    expect(box().value).toBe(before);
  });

  it("Random into a new tab adds a tab and keeps the first", () => {
    render(<App />);
    const before = box().value;
    fireEvent.click(button("Random"));
    fireEvent.click(screen.getByRole("radio", { name: "A new tab" }));
    fireEvent.click(screen.getByRole("button", { name: "Generate" }));
    expect(screen.getAllByRole("tab", { name: /^#/ })).toHaveLength(2);
    expect(box().value).not.toBe(before);
    fireEvent.click(screen.getByRole("tab", { name: /#1$/ }));
    expect(box().value).toBe(before);
  });

  it("Init into a new tab does the same", () => {
    render(<App />);
    fireEvent.click(button("Init: load a sample"));
    fireEvent.click(screen.getByRole("radio", { name: "A new tab" }));
    fireEvent.click(screen.getByText("Segments"));
    expect(screen.getAllByRole("tab", { name: /^#/ })).toHaveLength(2);
    expect(box().value).toBe(EXAMPLES.find((e) => e.name === "Segments")!.text);
  });
});

describe("quick Random and its gear", () => {
  const SAVED = "geometry-editor:random";

  it("the first press opens the settings (nothing is set up yet)", () => {
    render(<App />);
    fireEvent.click(button("Random"));
    expect(screen.getByRole("dialog", { name: "Random" })).toBeTruthy();
  });

  it("once set up, Random makes a new case at once, no dialog, and Undo goes back", () => {
    render(<App />);
    fireEvent.click(button("Random"));
    fireEvent.click(screen.getByRole("button", { name: "Generate" }));
    const first = box().value;
    fireEvent.click(button("Random"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(box().value).not.toBe(first);
    fireEvent.click(button("Undo"));
    expect(box().value).toBe(first);
  });

  it("the gear opens the settings that were saved", () => {
    render(<App />);
    fireEvent.click(button("Random"));
    fireEvent.change(screen.getByRole("textbox", { name: "Points" }), { target: { value: "17" } });
    fireEvent.click(screen.getByRole("button", { name: "Generate" }));
    fireEvent.click(button("Random settings"));
    expect((screen.getByRole("textbox", { name: "Points" }) as HTMLInputElement).value).toBe("17");
  });

  it("Random and its gear are under the input box, beside Clear, not at the top", () => {
    render(<App />);
    const input = screen.getByRole("region", { name: "Input" });
    expect(within(input).getByRole("button", { name: "Random" })).toBeTruthy();
    expect(within(input).getByRole("button", { name: "Random settings" })).toBeTruthy();
    expect(within(input).getByRole("button", { name: "Clear" })).toBeTruthy();
    expect(within(screen.getByLabelText("Input column")).getByRole("button", { name: "Init: load a sample" })).toBeTruthy();
  });

  it("the quick press follows the saved destination", () => {
    render(<App />);
    fireEvent.click(button("Random"));
    fireEvent.click(screen.getByRole("radio", { name: "A new tab" }));
    fireEvent.click(screen.getByRole("button", { name: "Generate" }));
    fireEvent.click(button("Random"));
    expect(screen.getAllByRole("tab", { name: /^#/ })).toHaveLength(3);
  });

  it("settings that cannot be used open the dialog instead", () => {
    localStorage.setItem(SAVED, JSON.stringify({ count: 0 }));
    render(<App />);
    fireEvent.click(button("Random"));
    expect(screen.getByRole("dialog", { name: "Random" })).toBeTruthy();
    expect(screen.getByRole("alert")).toBeTruthy();
  });

  it("a case that cannot be made opens the dialog with the reason", () => {
    localStorage.setItem(
      SAVED,
      JSON.stringify({ kind: "convex", count: 60, minX: 0, maxX: 3, minY: 0, maxY: 3 }),
    );
    render(<App />);
    const before = box().value;
    fireEvent.click(button("Random"));
    expect(screen.getByRole("dialog", { name: "Random" })).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toMatch(/convex polygon/i);
    expect(box().value).toBe(before);
  });
});

describe("Build…", () => {
  const NLX = String.fromCharCode(10);
  it("is beside Clear under the input box and opens the dialog", () => {
    render(<App />);
    fireEvent.click(button("Build…"));
    expect(screen.getByRole("dialog", { name: "Build from…" })).toBeTruthy();
  });

  it("Open in new tab makes a tab with the result and leaves the first alone", () => {
    render(<App />);
    const first = box().value;
    fireEvent.click(button("Build…"));
    fireEvent.click(screen.getByRole("button", { name: "Open in new tab" }));
    expect(screen.getAllByRole("tab", { name: /^#/ })).toHaveLength(2);
    expect(box().value).toMatch(/^G /);
    fireEvent.click(screen.getByRole("tab", { name: /#1$/ }));
    expect(box().value).toBe(first);
  });

  it("Replace this tab changes the text and Undo brings it back", () => {
    render(<App />);
    fireEvent.change(box(), { target: { value: ["0 0", "4 0", "4 4"].join(NLX) } });
    fireEvent.click(button("Build…"));
    fireEvent.change(screen.getByLabelText("Transformation"), { target: { value: "mirrorX" } });
    fireEvent.click(screen.getByRole("button", { name: "Replace this tab" }));
    expect(box().value).toBe(["0 0", "4 -0".replace("-0", "0"), "4 -4"].join(NLX));
    fireEvent.click(button("Undo"));
    expect(box().value).toBe(["0 0", "4 0", "4 4"].join(NLX));
  });
});

describe("Paint tool", () => {
  it("Paint shows the colours, Move hides them", () => {
    render(<App />);
    expect(screen.queryByRole("radiogroup", { name: "Paint colour" })).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: "Paint" }));
    expect(screen.getByRole("radiogroup", { name: "Paint colour" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "red" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("radio", { name: "Move" }));
    expect(screen.queryByRole("radiogroup", { name: "Paint colour" })).toBeNull();
  });

  it("a colour written in the text is accepted without errors", () => {
    render(<App />);
    fireEvent.change(box(), { target: { value: "1 1 @red\nS 0 0 1 1 @blue" } });
    expect(screen.getByText("2 shapes")).toBeTruthy();
    expect(box().getAttribute("aria-invalid")).toBe("false");
  });

  it("an unknown colour on a line of numbers is reported", () => {
    render(<App />);
    fireEvent.change(box(), { target: { value: "1 1 @nope" } });
    expect(screen.getByText(/Unknown colour @nope/)).toBeTruthy();
  });
});

describe("Pen, Eraser and Text on the canvas", () => {
  const canvas = () => document.querySelector("canvas") as HTMLCanvasElement;
  const tool = (name: string) => fireEvent.click(screen.getByRole("radio", { name }));
  const clearButton = () => screen.queryByRole("button", { name: /^Clear drawings/ }) as HTMLButtonElement | null;
  const pointer = (type: "pointerDown" | "pointerMove" | "pointerUp", x: number, y: number) =>
    fireEvent[type](canvas(), { clientX: x, clientY: y, button: 0, pointerId: 1 });
  const draw = (...pts: [number, number][]) => {
    pointer("pointerDown", pts[0][0], pts[0][1]);
    for (const [x, y] of pts.slice(1)) pointer("pointerMove", x, y);
    pointer("pointerUp", pts[pts.length - 1][0], pts[pts.length - 1][1]);
  };

  beforeEach(() => {
    // NOTE: jsdom has no PointerEvent: a mouse event with a pointer id will do
    class FakePointerEvent extends MouseEvent {
      pointerId: number;
      constructor(type: string, init: MouseEventInit & { pointerId?: number } = {}) {
        super(type, { bubbles: true, cancelable: true, ...init });
        this.pointerId = init.pointerId ?? 1;
      }
    }
    vi.stubGlobal("PointerEvent", FakePointerEvent);
    HTMLElement.prototype.setPointerCapture = vi.fn();
    HTMLElement.prototype.releasePointerCapture = vi.fn();
    HTMLElement.prototype.hasPointerCapture = vi.fn(() => true);
  });

  it("Pen draws a stroke (one undo step); Clear drawings and Undo bring it back and forth", () => {
    render(<App />);
    tool("Pen");
    expect(clearButton()!.disabled).toBe(true);
    draw([10, 10], [20, 25], [40, 30], [60, 70]);
    expect(clearButton()!.textContent).toBe("Clear drawings · 1");
    fireEvent.click(button("Undo"));
    expect(clearButton()!.disabled).toBe(true);
    fireEvent.click(button("Redo"));
    expect(clearButton()!.textContent).toBe("Clear drawings · 1");
    fireEvent.click(clearButton()!);
    expect(clearButton()!.disabled).toBe(true);
    fireEvent.click(button("Undo"));
    expect(clearButton()!.textContent).toBe("Clear drawings · 1");
  });

  it("a single click with the pen leaves a dot", () => {
    render(<App />);
    tool("Pen");
    draw([30, 30]);
    expect(clearButton()!.textContent).toBe("Clear drawings · 1");
  });

  it("Eraser deletes what it passes over, in one step", () => {
    render(<App />);
    tool("Pen");
    draw([100, 100], [140, 100], [180, 100]);
    draw([100, 200], [140, 200], [180, 200]);
    expect(clearButton()!.textContent).toBe("Clear drawings · 2");
    tool("Eraser");
    draw([100, 100], [140, 100], [180, 100]);
    expect(clearButton()!.textContent).toBe("Clear drawings · 1");
    fireEvent.click(button("Undo"));
    expect(clearButton()!.textContent).toBe("Clear drawings · 2");
  });

  it("Text opens a box; Enter makes the note; Escape cancels; an empty note is not made", () => {
    render(<App />);
    tool("Text");
    pointer("pointerDown", 50, 50);
    fireEvent.change(screen.getByLabelText("Note text"), { target: { value: "hello" } });
    fireEvent.keyDown(screen.getByLabelText("Note text"), { key: "Enter" });
    expect(screen.queryByLabelText("Note text")).toBeNull();
    expect(clearButton()!.textContent).toBe("Clear drawings · 1");

    pointer("pointerDown", 300, 300);
    fireEvent.change(screen.getByLabelText("Note text"), { target: { value: "never" } });
    fireEvent.keyDown(screen.getByLabelText("Note text"), { key: "Escape" });
    expect(screen.queryByLabelText("Note text")).toBeNull();
    expect(clearButton()!.textContent).toBe("Clear drawings · 1");

    pointer("pointerDown", 400, 400);
    fireEvent.keyDown(screen.getByLabelText("Note text"), { key: "Enter" });
    expect(clearButton()!.textContent).toBe("Clear drawings · 1");
  });

  it("clicking a note with the Text tool edits it; emptying it deletes it", () => {
    render(<App />);
    tool("Text");
    pointer("pointerDown", 50, 50);
    fireEvent.change(screen.getByLabelText("Note text"), { target: { value: "abc" } });
    fireEvent.keyDown(screen.getByLabelText("Note text"), { key: "Enter" });
    pointer("pointerDown", 52, 55);
    expect((screen.getByLabelText("Note text") as HTMLTextAreaElement).value).toBe("abc");
    fireEvent.change(screen.getByLabelText("Note text"), { target: { value: "" } });
    fireEvent.keyDown(screen.getByLabelText("Note text"), { key: "Enter" });
    expect(clearButton()!.disabled).toBe(true);
  });

  it("Shift+Enter is a new line, not the end of the note", () => {
    render(<App />);
    tool("Text");
    pointer("pointerDown", 50, 50);
    fireEvent.keyDown(screen.getByLabelText("Note text"), { key: "Enter", shiftKey: true });
    expect(screen.getByLabelText("Note text")).toBeTruthy();
  });

  it("drawings are not part of the input text and do not change the shape count", () => {
    render(<App />);
    const before = box().value;
    tool("Pen");
    draw([10, 10], [60, 60]);
    expect(box().value).toBe(before);
    expect(screen.getByText("10 shapes")).toBeTruthy();
  });

  it("the Share dialog offers Drawings", () => {
    render(<App />);
    fireEvent.click(button("Share"));
    expect(screen.getByRole("checkbox", { name: "Drawings" })).toBeTruthy();
  });
});

describe("opening a share link with drawings", () => {
  it("the page shows the strokes and notes that came in the link", async () => {
    const { encodeShare, loadShared } = await import("./state/shareState");
    const code = await encodeShare({
      text: "1 1",
      drawings: {
        strokes: [{ id: 1, pts: [0, 0, 5, 5], color: "red", width: 3, alpha: 1 }],
        notes: [{ id: 2, x: 1, y: 1, text: "hi", color: "blue", size: 16, bold: false }],
      },
    });
    location.hash = "#" + code;
    await loadShared();
    render(<App />);
    fireEvent.click(screen.getByRole("radio", { name: "Pen" }));
    expect(screen.getByRole("button", { name: "Clear drawings · 2" })).toBeTruthy();
  });
});

describe("shortcuts, Stats and smart paste", () => {
  const radio = (name: string) => screen.getByRole("radio", { name }) as HTMLButtonElement;
  const press = (key: string, over: KeyboardEventInit = {}) =>
    fireEvent.keyDown(document.body, { key, ...over });

  it("letters pick tools, Ctrl+/ opens the list, Esc closes it", () => {
    render(<App />);
    press("p");
    expect(radio("Pen").getAttribute("aria-checked")).toBe("true");
    press("b");
    expect(radio("Paint").getAttribute("aria-checked")).toBe("true");
    press("3", { altKey: true });
    expect(radio("Pen").getAttribute("aria-checked")).toBe("true");
    press("Escape");
    expect(radio("Move").getAttribute("aria-checked")).toBe("true");
    press("/", { ctrlKey: true });
    expect(screen.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeTruthy();
    press("e"); // a dialog is open: no tool change
    expect(radio("Move").getAttribute("aria-checked")).toBe("true");
  });

  it("letters typed in the input box are just text", () => {
    render(<App />);
    fireEvent.keyDown(box(), { key: "p" });
    expect(radio("Move").getAttribute("aria-checked")).toBe("true");
  });

  it("[ and ] walk the tabs", () => {
    render(<App />);
    fireEvent.click(button("Add tab"));
    const second = box().value;
    fireEvent.change(box(), { target: { value: "9 9" } });
    press("[");
    expect(box().value).not.toBe("9 9");
    press("]");
    expect(box().value).toBe("9 9");
    expect(second).toBe("");
  });

  it("Stats lists each tab and a click opens it", () => {
    render(<App />);
    fireEvent.change(box(), { target: { value: "1 2\n3 4" } });
    const stats = screen.getByRole("region", { name: "Stats" });
    expect(within(stats).getByText(/2 pts/)).toBeTruthy();
    fireEvent.click(within(stats).getByRole("button", { name: "Stats" }));
    expect(within(stats).queryByText(/2 pts/)).toBeNull();
  });

  const paste = (text: string) =>
    fireEvent.paste(box(), { clipboardData: { getData: () => text } });

  it("pasting a polygon offers G n; Enter converts it in one undo step", () => {
    render(<App />);
    fireEvent.change(box(), { target: { value: "" } });
    paste("3\n0 0\n4 0\n0 4");
    fireEvent.change(box(), { target: { value: "3\n0 0\n4 0\n0 4" } });
    expect(screen.getByText(/Looks like a polygon, n = 3/)).toBeTruthy();
    press("Enter");
    expect(box().value).toBe("G 3\n0 0\n4 0\n0 4");
    expect(screen.queryByText(/Looks like/)).toBeNull();
    fireEvent.click(button("Undo"));
    expect(box().value).toBe("3\n0 0\n4 0\n0 4");
  });

  it("pasting t test cases makes a tab for each", () => {
    render(<App />);
    fireEvent.change(box(), { target: { value: "" } });
    paste("2\n1\n5 5\n1\n6 6");
    fireEvent.change(box(), { target: { value: "2\n1\n5 5\n1\n6 6" } });
    press("Enter");
    expect(box().value).toBe("1\n5 5");
    press("]");
    expect(box().value).toBe("1\n6 6");
  });

  it("any other key dismisses the line and leaves the text", () => {
    render(<App />);
    fireEvent.change(box(), { target: { value: "" } });
    paste("(1, 2)\n(3, 4)");
    expect(screen.getByText(/Looks like numbers in brackets/)).toBeTruthy();
    press("x");
    expect(screen.queryByText(/Looks like/)).toBeNull();
  });

  it("nothing is offered when the paste goes into the middle of existing text", () => {
    render(<App />);
    fireEvent.change(box(), { target: { value: "1 1" } });
    box().setSelectionRange(1, 1);
    paste("(1, 2)\n(3, 4)");
    expect(screen.queryByText(/Looks like/)).toBeNull();
  });
});
