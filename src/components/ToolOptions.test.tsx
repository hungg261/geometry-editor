// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import ToolOptions from "./ToolOptions";
import { DEFAULT_ERASER, DEFAULT_PEN, DEFAULT_TEXT_STYLE, Tool } from "../canvas/tools";

afterEach(cleanup);

const setup = (tool: Tool, count = 0) => {
  const fns = {
    onPaintColor: vi.fn(),
    onPen: vi.fn(),
    onText: vi.fn(),
    onEraser: vi.fn(),
    onClearDrawings: vi.fn(),
  };
  render(
    <ToolOptions
      tool={tool}
      theme="light"
      paintColor="red"
      pen={DEFAULT_PEN}
      text={DEFAULT_TEXT_STYLE}
      eraser={DEFAULT_ERASER}
      drawingCount={count}
      {...fns}
    />,
  );
  return fns;
};

describe("ToolOptions", () => {
  it("Move shows only a hint", () => {
    setup("move");
    expect(document.body.textContent).toMatch(/Drag a vertex/);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("Paint: the colours with none, no Clear drawings", () => {
    setup("paint");
    expect(screen.getByRole("radio", { name: "no colour" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Clear drawings/ })).toBeNull();
  });

  it("Pen: colours without none, width and opacity change the pen", () => {
    const { onPen } = setup("pen");
    expect(screen.queryByRole("radio", { name: "no colour" })).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: "green" }));
    expect(onPen).toHaveBeenLastCalledWith({ ...DEFAULT_PEN, color: "green" });
    fireEvent.change(screen.getByLabelText("Pen width"), { target: { value: "9" } });
    expect(onPen).toHaveBeenLastCalledWith({ ...DEFAULT_PEN, width: 9 });
    fireEvent.change(screen.getByLabelText("Pen opacity"), { target: { value: "0.4" } });
    expect(onPen).toHaveBeenLastCalledWith({ ...DEFAULT_PEN, alpha: 0.4 });
    expect(screen.getByText("100%")).toBeTruthy();
  });

  it("Text: colour, size and bold", () => {
    const { onText } = setup("text");
    fireEvent.click(screen.getByRole("radio", { name: "pink" }));
    expect(onText).toHaveBeenLastCalledWith({ ...DEFAULT_TEXT_STYLE, color: "pink" });
    fireEvent.change(screen.getByLabelText("Text size"), { target: { value: "30" } });
    expect(onText).toHaveBeenLastCalledWith({ ...DEFAULT_TEXT_STYLE, size: 30 });
    fireEvent.click(screen.getByLabelText("Bold"));
    expect(onText).toHaveBeenLastCalledWith({ ...DEFAULT_TEXT_STYLE, bold: true });
  });

  it("Eraser: its size", () => {
    const { onEraser } = setup("eraser");
    fireEvent.change(screen.getByLabelText("Eraser size"), { target: { value: "30" } });
    expect(onEraser).toHaveBeenCalledWith(30);
    expect(screen.queryByRole("radiogroup", { name: "Paint colour" })).toBeNull();
  });

  it("Clear drawings shows the count and is off when there is nothing", () => {
    setup("pen", 0);
    expect((screen.getByRole("button", { name: "Clear drawings" }) as HTMLButtonElement).disabled).toBe(true);
    cleanup();
    const { onClearDrawings } = setup("eraser", 3);
    fireEvent.click(screen.getByRole("button", { name: "Clear drawings · 3" }));
    expect(onClearDrawings).toHaveBeenCalled();
  });
});
