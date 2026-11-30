// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import InputPanel from "./InputPanel";
import { parseInput } from "../input/parseInput";

afterEach(cleanup);

function setup(text: string) {
  const onEdit = vi.fn();
  const onClear = vi.fn();
  const onRandom = vi.fn();
  const onBuild = vi.fn();
  const onRandomSettings = vi.fn();
  const scene = parseInput(text);
  render(
    <InputPanel
      text={text}
      errors={scene.errors}
      shapeCount={scene.shapes.length}
      onEdit={onEdit}
      onClear={onClear}
      onBuild={onBuild}
      onRandom={onRandom}
      onRandomSettings={onRandomSettings}
    />,
  );
  return { onEdit, onClear, onBuild, onRandom, onRandomSettings };
}

describe("InputPanel Random", () => {
  it("Random and its gear sit beside Clear and call their own handlers", () => {
    const { onRandom, onRandomSettings } = setup("1 1");
    fireEvent.click(screen.getByRole("button", { name: "Random" }));
    expect(onRandom).toHaveBeenCalledTimes(1);
    expect(onRandomSettings).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Random settings" }));
    expect(onRandomSettings).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Clear" })).toBeTruthy();
  });

  it("Build… sits between Clear and Random", () => {
    const { onBuild } = setup("1 1");
    const names = screen.getAllByRole("button").map((b) => b.textContent);
    expect(names.indexOf("Clear")).toBeLessThan(names.indexOf("Build…"));
    expect(names.indexOf("Build…")).toBeLessThan(names.indexOf("Random"));
    fireEvent.click(screen.getByRole("button", { name: "Build…" }));
    expect(onBuild).toHaveBeenCalledTimes(1);
  });

  it("Random works on an empty box too", () => {
    const { onRandom } = setup("");
    fireEvent.click(screen.getByRole("button", { name: "Random" }));
    expect(onRandom).toHaveBeenCalled();
  });
});

describe("InputPanel", () => {
  it("shows the shape count when the text is fine", () => {
    setup("1 1\n2 2");
    expect(screen.getByText("2 shapes")).toBeTruthy();
    expect(screen.getByLabelText("Input text").getAttribute("aria-invalid")).toBe("false");
  });

  it("uses the singular for one shape", () => {
    setup("1 1");
    expect(screen.getByText("1 shape")).toBeTruthy();
  });

  it("names the first bad line (1-based) and marks the box invalid", () => {
    setup("1 1\n1 2 3");
    expect(screen.getByText(/Line 2:/)).toBeTruthy();
    expect(screen.getByLabelText("Input text").getAttribute("aria-invalid")).toBe("true");
  });

  it("reports typing through onEdit", () => {
    const { onEdit } = setup("");
    fireEvent.change(screen.getByLabelText("Input text"), { target: { value: "5 5" } });
    expect(onEdit).toHaveBeenCalledWith("5 5");
  });

  it("Clear empties the input, and is disabled when it is already empty", () => {
    const { onClear } = setup("1 1");
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(onClear).toHaveBeenCalledTimes(1);
    cleanup();
    setup("");
    expect((screen.getByRole("button", { name: "Clear" }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("InputPanel errors", () => {
  it("a click on an error selects that line in the box", () => {
    setup("1 1\nbad line\n2 2");
    fireEvent.click(screen.getByRole("button", { name: /^Line 2:/ }));
    const ta = screen.getByLabelText("Input text") as HTMLTextAreaElement;
    expect(ta.value.slice(ta.selectionStart, ta.selectionEnd)).toBe("bad line");
  });
});
