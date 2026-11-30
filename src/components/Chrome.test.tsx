// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Chips, InfoTitle, Slider, Toggle } from "./ui";
import Popover from "./Popover";
import CornerBar, { REPO_URL } from "./CornerBar";
import CanvasToolbar from "./CanvasToolbar";
import SettingsPanel, { SettingsTab } from "./SettingsPanel";
import { DEFAULT_SETTINGS, Settings } from "../state/settings";

afterEach(cleanup);

describe("Toggle", () => {
  it("shows Off | On with the current side highlighted", () => {
    const { rerender } = render(<Toggle label="Grid" checked={false} onChange={() => undefined} />);
    expect(screen.getByText("Off").className).toContain("text-selected");
    expect(screen.getByText("On").className).not.toContain("text-selected");
    rerender(<Toggle label="Grid" checked onChange={() => undefined} />);
    expect(screen.getByText("On").className).toContain("text-selected");
    expect(screen.getByText("Off").className).not.toContain("text-selected");
  });

  it("calls back with the new value, and is a real checkbox named after the label", () => {
    const onChange = vi.fn();
    render(<Toggle label="Grid" checked={false} onChange={onChange} />);
    fireEvent.click(screen.getByRole("checkbox", { name: "Grid" }));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("custom side labels and a result value", () => {
    render(<Toggle label="Hull" labels={["Hide", "Show"]} value="h=5" checked onChange={() => undefined} />);
    expect(screen.getByText("Hide")).toBeTruthy();
    expect(screen.getByText("Show")).toBeTruthy();
    expect(screen.getByText("h=5")).toBeTruthy();
  });

  it("locked: disabled, with the reason as a native tooltip; dimmed: struck through", async () => {
    const onChange = vi.fn();
    render(<Toggle label="Pair" dimmed locked title="Needs 2 points" checked={false} onChange={onChange} />);
    const box = screen.getByRole("checkbox", { name: "Pair" }) as HTMLInputElement;
    expect(box.disabled).toBe(true);
    expect(box.closest("[title]")?.getAttribute("title")).toBe("Needs 2 points");
    expect(screen.getByText("Pair").closest("s")).not.toBeNull();
    // NOTE: user-event, like a real browser, does not click a disabled control
    await userEvent.click(box);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("the checkbox is visually hidden but still reachable (sr-only, not invisible)", () => {
    render(<Toggle label="Grid" checked={false} onChange={() => undefined} />);
    const cls = screen.getByRole("checkbox", { name: "Grid" }).className;
    expect(cls).toContain("sr-only");
    expect(cls).not.toContain("invisible");
  });
});

describe("InfoTitle", () => {
  it("has a tooltip only when there is info", () => {
    const { rerender } = render(<InfoTitle title="Grid" />);
    expect(screen.queryByRole("tooltip")).toBeNull();
    rerender(<InfoTitle title="Grid" info="Lines every step" />);
    expect(screen.getByRole("tooltip").textContent).toBe("Lines every step");
    expect(screen.getByLabelText("About Grid")).toBeTruthy();
  });
});

describe("Slider", () => {
  it("shows the value and three ticks, and reports a change as a number", () => {
    const onChange = vi.fn();
    render(<Slider label="Radius" value={4} min={2} max={12} onChange={onChange} />);
    expect(screen.getByText("4")).toBeTruthy();
    expect(screen.getByText("2")).toBeTruthy();
    expect(screen.getByText("7")).toBeTruthy();
    expect(screen.getByText("12")).toBeTruthy();
    fireEvent.change(screen.getByRole("slider", { name: "Radius" }), { target: { value: "9" } });
    expect(onChange).toHaveBeenCalledWith(9);
  });
});

describe("Chips", () => {
  it("marks the selected chip and reports a click", () => {
    const onChange = vi.fn();
    render(
      <Chips
        label="Format"
        value="a"
        onChange={onChange}
        options={[
          { id: "a", text: "Alpha" },
          { id: "b", text: "Beta" },
        ]}
      />,
    );
    expect(screen.getByRole("radio", { name: "Alpha" }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("radio", { name: "Beta" }).getAttribute("aria-checked")).toBe("false");
    fireEvent.click(screen.getByRole("radio", { name: "Beta" }));
    expect(onChange).toHaveBeenCalledWith("b");
  });
});

describe("Popover", () => {
  it("opens on click, closes on Esc and on a click outside, not on a click inside", () => {
    render(
      <div>
        <button>outside</button>
        <Popover label="Menu" buttonClass="b">
          <p>inside</p>
        </Popover>
      </div>,
    );
    expect(screen.queryByText("inside")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    expect(screen.getByText("inside")).toBeTruthy();
    fireEvent.mouseDown(screen.getByText("inside"));
    expect(screen.getByText("inside")).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByText("inside")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    fireEvent.mouseDown(screen.getByText("outside"));
    expect(screen.queryByText("inside")).toBeNull();
  });

  it("reports its state to assistive technology and passes close() to its children", () => {
    render(
      <Popover label="Menu" buttonClass="b">
        {(close) => <button onClick={close}>done</button>}
      </Popover>,
    );
    const button = screen.getByRole("button", { name: "Menu" });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(screen.getByText("done"));
    expect(screen.queryByText("done")).toBeNull();
  });
});

describe("CornerBar", () => {
  it("Share calls back, GitHub links to the repository, Credits opens a panel", () => {
    const onShare = vi.fn();
    render(<CornerBar onShare={onShare} />);
    fireEvent.click(screen.getByRole("button", { name: "Share" }));
    expect(onShare).toHaveBeenCalled();
    const link = screen.getByRole("link", { name: "GitHub" });
    expect(link.getAttribute("href")).toBe(REPO_URL);
    expect(link.getAttribute("rel")).toContain("noreferrer");
    fireEvent.click(screen.getByRole("button", { name: "Credits" }));
    expect(screen.queryByText("Tips")).toBeNull();
    expect(screen.getByRole("link", { name: "graph_editor" })).toBeTruthy();
  });

  it("Credits name hungg261 as the author, graph_editor as hungg261's fork, anAcc22's as the original", () => {
    render(<CornerBar onShare={() => undefined} />);
    fireEvent.click(screen.getByRole("button", { name: "Credits" }));
    expect(screen.getByRole("link", { name: "hungg261" }).getAttribute("href")).toBe("https://github.com/hungg261");
    expect(screen.getByRole("link", { name: "graph_editor" }).getAttribute("href")).toBe(
      "https://github.com/hungg261/another_graph_editor",
    );
    expect(screen.getByRole("link", { name: "another_graph_editor" }).getAttribute("href")).toBe(
      "https://github.com/anAcc22/another_graph_editor",
    );
    expect(screen.getByRole("link", { name: "Source code" }).getAttribute("href")).toBe(
      "https://github.com/hungg261/geometry-editor",
    );
    expect(document.body.textContent).toContain("personal fork");
    expect(document.body.textContent).not.toContain("sister project of graph_editor by anAcc22");
  });
});

describe("CanvasToolbar tools", () => {
  it("Move and Paint are a radio group, the current one is checked, a click switches", () => {
    const onTool = vi.fn();
    render(
      <CanvasToolbar tool="paint" canUndo={false} canRedo={false} onUndo={vi.fn()} onRedo={vi.fn()} onFit={vi.fn()} onZoom={vi.fn()} onTool={onTool} />,
    );
    expect(screen.getAllByRole("radio").map((r) => r.textContent)).toEqual(["Move", "Paint", "Pen", "Eraser", "Text"]);
    expect(screen.getByRole("radio", { name: "Paint" }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("radio", { name: "Move" }).getAttribute("aria-checked")).toBe("false");
    fireEvent.click(screen.getByRole("radio", { name: "Move" }));
    expect(onTool).toHaveBeenCalledWith("move");
  });
});

describe("CanvasToolbar", () => {
  const setup = (canUndo: boolean, canRedo: boolean) => {
    const fns = { onUndo: vi.fn(), onRedo: vi.fn(), onFit: vi.fn(), onZoom: vi.fn(), onTool: vi.fn() };
    render(<CanvasToolbar tool="move" canUndo={canUndo} canRedo={canRedo} {...fns} />);
    return fns;
  };

  it("buttons call back", () => {
    const fns = setup(true, true);
    fireEvent.click(screen.getByRole("button", { name: "Fit" }));
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    fireEvent.click(screen.getByRole("button", { name: "Redo" }));
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    fireEvent.click(screen.getByRole("button", { name: "Zoom out" }));
    expect(fns.onZoom).toHaveBeenNthCalledWith(1, 1.25);
    expect(fns.onZoom).toHaveBeenNthCalledWith(2, 0.8);
    expect(fns.onFit).toHaveBeenCalledTimes(1);
    expect(fns.onUndo).toHaveBeenCalledTimes(1);
    expect(fns.onRedo).toHaveBeenCalledTimes(1);
  });

  it("Undo and Redo are disabled when there is nothing to do", () => {
    setup(false, false);
    expect((screen.getByRole("button", { name: "Undo" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Redo" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Fit" }) as HTMLButtonElement).disabled).toBe(false);
  });
});

describe("SettingsPanel", () => {
  // NOTE: the tab is owned by App, so the test keeps it in a little state of its own
  function Host({ onChange }: { onChange: (s: Settings) => void }) {
    const [tab, setTab] = useState<SettingsTab>("modes");
    return (
      <SettingsPanel
        settings={DEFAULT_SETTINGS}
        onChange={onChange}
        algos={<p>algo content</p>}
        tab={tab}
        onTab={setTab}
      />
    );
  }
  const setup = () => {
    const onChange = vi.fn();
    render(<Host onChange={onChange} />);
    return onChange;
  };

  it("three pill tabs, Modes first", () => {
    setup();
    const tabs = screen.getAllByRole("tab").map((t) => t.textContent);
    expect(tabs).toEqual(["Modes", "Algos", "Appearance"]);
    expect(screen.getByRole("tab", { name: "Modes" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("checkbox", { name: "Snap to integers" })).toBeTruthy();
  });

  it("switching tabs swaps the card", () => {
    setup();
    fireEvent.click(screen.getByRole("tab", { name: "Algos" }));
    expect(screen.getByText("algo content")).toBeTruthy();
    expect(screen.queryByRole("checkbox", { name: "Snap to integers" })).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Appearance" }));
    expect(screen.getByRole("slider", { name: "Point Radius" })).toBeTruthy();
  });

  it("a mode toggle changes just that setting", () => {
    const onChange = setup();
    fireEvent.click(screen.getByRole("checkbox", { name: "Grid" }));
    expect(onChange).toHaveBeenCalledWith({ ...DEFAULT_SETTINGS, showGrid: false });
  });

  it("the theme switch reads Light | Dark and sets the theme", () => {
    const onChange = setup();
    fireEvent.click(screen.getByRole("tab", { name: "Appearance" }));
    const card = screen.getByRole("tabpanel");
    expect(within(card).getByText("Light")).toBeTruthy();
    fireEvent.click(within(card).getByRole("checkbox", { name: "Theme" }));
    expect(onChange).toHaveBeenCalledWith({ ...DEFAULT_SETTINGS, theme: "dark" });
  });

  it("a slider changes just that size", () => {
    const onChange = setup();
    fireEvent.click(screen.getByRole("tab", { name: "Appearance" }));
    fireEvent.change(screen.getByRole("slider", { name: "Line Width" }), { target: { value: "5" } });
    expect(onChange).toHaveBeenCalledWith({ ...DEFAULT_SETTINGS, lineWidth: 5 });
  });
});
