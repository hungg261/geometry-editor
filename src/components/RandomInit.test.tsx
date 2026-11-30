// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RandomScreen from "./RandomScreen";
import InitScreen from "./InitScreen";
import { previewUrl } from "./preview";
import { EXAMPLES } from "./examples";
import { DEFAULT_SETTINGS } from "../state/settings";
import { parseInput } from "../input/parseInput";
import { generateRandom, DEFAULT_RANDOM } from "../random/generator";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const field = (name: string) => screen.getByRole("textbox", { name }) as HTMLInputElement;
const generate = () => screen.getByRole("button", { name: "Generate" }) as HTMLButtonElement;

describe("RandomScreen", () => {
  it("Generate gives text that matches the configuration, into this tab", async () => {
    const onGenerate = vi.fn();
    const onClose = vi.fn();
    render(<RandomScreen onGenerate={onGenerate} onClose={onClose} />);
    await userEvent.click(generate());
    const want = generateRandom(DEFAULT_RANDOM);
    expect(want.ok && onGenerate).toBeTruthy();
    expect(onGenerate).toHaveBeenCalledWith(want.ok ? want.text : "", "this");
    expect(onClose).toHaveBeenCalled();
  });

  it("can put the result in a new tab", async () => {
    const onGenerate = vi.fn();
    render(<RandomScreen onGenerate={onGenerate} onClose={() => {}} />);
    await userEvent.click(screen.getByRole("radio", { name: "A new tab" }));
    await userEvent.click(generate());
    expect(onGenerate.mock.calls[0][1]).toBe("new");
  });

  it("remembers where the result goes", async () => {
    const first = render(<RandomScreen onGenerate={() => {}} onClose={() => {}} />);
    await userEvent.click(screen.getByRole("radio", { name: "A new tab" }));
    await userEvent.click(generate());
    first.unmount();
    render(<RandomScreen onGenerate={() => {}} onClose={() => {}} />);
    expect(screen.getByRole("radio", { name: "A new tab" }).getAttribute("aria-checked")).toBe("true");
  });

  it("shows the notice it was opened with", () => {
    render(<RandomScreen onGenerate={() => {}} onClose={() => {}} notice="Could not do it" />);
    expect(screen.getByRole("alert").textContent).toBe("Could not do it");
  });

  it("a wrong value shows the error and disables Generate", async () => {
    render(<RandomScreen onGenerate={() => {}} onClose={() => {}} />);
    await userEvent.clear(field("Points"));
    await userEvent.type(field("Points"), "0");
    expect(screen.getByRole("alert").textContent).toMatch(/whole number from 1 to 10000/);
    expect(generate().disabled).toBe(true);
    await userEvent.clear(field("Points"));
    await userEvent.type(field("Points"), "5");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(generate().disabled).toBe(false);
  });

  it("an empty field is an error, not a crash", async () => {
    render(<RandomScreen onGenerate={() => {}} onClose={() => {}} />);
    await userEvent.clear(field("Seed"));
    expect(screen.getByRole("alert")).toBeTruthy();
  });

  it("New seed changes the seed field", async () => {
    render(<RandomScreen onGenerate={() => {}} onClose={() => {}} />);
    const before = field("Seed").value;
    vi.spyOn(Math, "random").mockReturnValue(0.123456789);
    await userEvent.click(screen.getByRole("button", { name: "New seed" }));
    expect(field("Seed").value).not.toBe(before);
    vi.restoreAllMocks();
  });

  it("shows only the options of the chosen kind", async () => {
    render(<RandomScreen onGenerate={() => {}} onClose={() => {}} />);
    expect(screen.getByLabelText("All points different")).toBeTruthy();
    expect(screen.queryByLabelText("No two segments meet")).toBeNull();
    await userEvent.click(screen.getByRole("radio", { name: "Segments" }));
    expect(screen.getByLabelText("No two segments meet")).toBeTruthy();
    expect(screen.queryByRole("radiogroup", { name: "Layout" })).toBeNull();
    await userEvent.click(screen.getByRole("radio", { name: "Circles" }));
    expect(field("Min radius")).toBeTruthy();
  });

  it("an impossible case is reported after Generate, and nothing is applied", async () => {
    const onGenerate = vi.fn();
    render(<RandomScreen onGenerate={onGenerate} onClose={() => {}} />);
    await userEvent.click(screen.getByRole("radio", { name: "Convex polygon" }));
    await userEvent.clear(field("Corners"));
    await userEvent.type(field("Corners"), "60");
    await userEvent.clear(field("Max x"));
    await userEvent.type(field("Max x"), "3");
    await userEvent.clear(field("Max y"));
    await userEvent.type(field("Max y"), "3");
    await userEvent.click(generate());
    expect(screen.getByRole("alert").textContent).toMatch(/convex polygon/i);
    expect(onGenerate).not.toHaveBeenCalled();
  });

  it("remembers the configuration for the next time", async () => {
    const { unmount } = render(<RandomScreen onGenerate={() => {}} onClose={() => {}} />);
    await userEvent.clear(field("Points"));
    await userEvent.type(field("Points"), "17");
    await userEvent.click(generate());
    unmount();
    render(<RandomScreen onGenerate={() => {}} onClose={() => {}} />);
    expect(field("Points").value).toBe("17");
  });
});

describe("InitScreen", () => {
  it("lists every sample with a preview and picks one into this tab, then closes", async () => {
    const onPick = vi.fn();
    const onClose = vi.fn();
    render(<InitScreen settings={DEFAULT_SETTINGS} onPick={onPick} onClose={onClose} />);
    for (const ex of EXAMPLES) expect(screen.getByText(ex.name)).toBeTruthy();
    expect(document.querySelectorAll("img")).toHaveLength(EXAMPLES.length);
    await userEvent.click(screen.getByText("Segments"));
    expect(onPick).toHaveBeenCalledWith(EXAMPLES.find((e) => e.name === "Segments")!.text, "this");
    expect(onClose).toHaveBeenCalled();
  });

  it("can open the sample in a new tab", async () => {
    const onPick = vi.fn();
    render(<InitScreen settings={DEFAULT_SETTINGS} onPick={onPick} onClose={() => {}} />);
    await userEvent.click(screen.getByRole("radio", { name: "A new tab" }));
    await userEvent.click(screen.getByText("Points"));
    expect(onPick.mock.calls[0][1]).toBe("new");
  });

  it("every sample is valid input and its preview is an SVG", () => {
    for (const ex of EXAMPLES) {
      expect(parseInput(ex.text).errors).toEqual([]);
      const url = previewUrl(ex.text, DEFAULT_SETTINGS);
      expect(url.startsWith("data:image/svg+xml")).toBe(true);
      expect(decodeURIComponent(url.split(",")[1])).toContain("<svg");
    }
  });

  it("the preview follows the theme", () => {
    const light = previewUrl(EXAMPLES[0].text, DEFAULT_SETTINGS);
    const dark = previewUrl(EXAMPLES[0].text, { ...DEFAULT_SETTINGS, theme: "dark" });
    expect(light).not.toBe(dark);
  });

  it("names are unique", () => {
    expect(new Set(EXAMPLES.map((e) => e.name)).size).toBe(EXAMPLES.length);
    fireEvent.click(document.body);
  });
});
