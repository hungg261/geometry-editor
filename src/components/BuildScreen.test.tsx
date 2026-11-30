// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BuildScreen from "./BuildScreen";
import { DEFAULT_SETTINGS } from "../state/settings";
import { parseInput } from "../input/parseInput";

afterEach(cleanup);

const NL = String.fromCharCode(10);
const setup = (text: string) => {
  const fns = { onCreate: vi.fn(), onReplace: vi.fn(), onClose: vi.fn() };
  render(<BuildScreen scene={parseInput(text)} settings={DEFAULT_SETTINGS} {...fns} />);
  return fns;
};
const pick = (name: string) => fireEvent.change(screen.getByLabelText("Transformation"), { target: { value: name } });

describe("BuildScreen", () => {
  const points = ["0 0", "4 0", "4 4", "0 4", "2 2"].join(NL);

  it("starts on the hull, shows a preview and the number of vertices", () => {
    setup(points);
    expect(screen.getByAltText("Preview of the result")).toBeTruthy();
    expect(screen.getByText("4 vertices")).toBeTruthy();
  });

  it("Open in new tab hands over the text and closes; Replace does the other", async () => {
    const a = setup(points);
    await userEvent.click(screen.getByRole("button", { name: "Open in new tab" }));
    expect(a.onCreate).toHaveBeenCalledTimes(1);
    expect(a.onCreate.mock.calls[0][0]).toMatch(/^G /);
    expect(a.onReplace).not.toHaveBeenCalled();
    expect(a.onClose).toHaveBeenCalled();
    cleanup();
    const b = setup(points);
    await userEvent.click(screen.getByRole("button", { name: "Replace this tab" }));
    expect(b.onReplace).toHaveBeenCalledTimes(1);
    expect(b.onCreate).not.toHaveBeenCalled();
  });

  it("a transformation that cannot work shows why and disables both buttons", () => {
    setup(points);
    pick("minkowski");
    expect(screen.getByRole("alert").textContent).toMatch(/two polygons/i);
    expect((screen.getByRole("button", { name: "Open in new tab" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Replace this tab" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("a transformation with numbers shows its boxes, and typing changes the result", async () => {
    const fns = setup("1 1");
    pick("translate");
    await userEvent.clear(screen.getByLabelText("dx"));
    await userEvent.type(screen.getByLabelText("dx"), "10");
    await userEvent.click(screen.getByRole("button", { name: "Open in new tab" }));
    expect(fns.onCreate).toHaveBeenCalledWith("11 2");
  });

  it("an empty number box is an error, not a broken text", async () => {
    setup("1 1");
    pick("rotate");
    await userEvent.clear(screen.getByLabelText("Degrees"));
    expect(screen.getByRole("alert").textContent).toMatch(/Degrees: enter a number/);
  });

  it("an empty or broken tab says so", () => {
    setup("");
    expect(screen.getByText(/no shapes yet/)).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toMatch(/empty/);
    cleanup();
    setup("1 2 3");
    expect(screen.getByRole("alert").textContent).toMatch(/Fix the errors/);
  });

  it("offers every transformation", () => {
    setup(points);
    expect(screen.getByLabelText("Transformation").querySelectorAll("option").length).toBeGreaterThanOrEqual(14);
  });
});
