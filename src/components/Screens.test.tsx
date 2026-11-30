// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import ExportScreen from "./ExportScreen";
import ImageScreen from "./ImageScreen";
import ImportScreen from "./ImportScreen";
import ShareScreen from "./ShareScreen";
import ModalPortal from "./ModalPortal";
import { parseInput } from "../input/parseInput";
import {
  ShareData,
  ShareParts,
  buildShareData,
  decodeShare,
  encodeShare,
  extractCode,
} from "../state/shareState";
import { ALL_OFF, DEFAULT_ALGO_OPTIONS } from "../algorithms/algoRegistry";
import { emptyOverlay } from "../types";
import { DEFAULT_SETTINGS } from "../state/settings";
import { NO_DRAWINGS, addNote, addStroke } from "../state/drawings";
import * as browser from "../state/browser";

afterEach(cleanup);

describe("ModalPortal", () => {
  it("closes on Escape, on the close button and on a click outside", () => {
    const onClose = vi.fn();
    render(
      <ModalPortal title="Hello" onClose={onClose}>
        <p>body</p>
      </ModalPortal>,
    );
    expect(screen.getByRole("dialog", { name: "Hello" })).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByLabelText("Close"));
    expect(onClose).toHaveBeenCalledTimes(2);
    fireEvent.mouseDown(screen.getByRole("dialog").parentElement!);
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it("does not close when the click is inside the dialog", () => {
    const onClose = vi.fn();
    render(
      <ModalPortal title="Hello" onClose={onClose}>
        <p>body</p>
      </ModalPortal>,
    );
    fireEvent.mouseDown(screen.getByText("body"));
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("ExportScreen", () => {
  const scene = parseInput("1 2\n3 4\nS 0 0 5 5\nG 0 0 4 0 4 3");
  const out = () => (screen.getByLabelText("Exported text") as HTMLTextAreaElement).value;

  it("starts with the points", () => {
    render(<ExportScreen scene={scene} onClose={() => undefined} />);
    expect(out()).toBe("2\n1 2\n3 4");
  });

  it("switches format and shows how many shapes each has", () => {
    render(<ExportScreen scene={scene} onClose={() => undefined} />);
    fireEvent.click(screen.getByRole("radio", { name: /Segments/ }));
    expect(out()).toBe("1\n0 0 5 5");
    fireEvent.click(screen.getByRole("radio", { name: /Polygons/ }));
    expect(out()).toBe("1\n3\n0 0\n4 0\n4 3");
    expect(screen.getByRole("radio", { name: "Points · 2" })).toBeTruthy();
  });

  it("applies the decimals", () => {
    render(<ExportScreen scene={parseInput("1.256 2")} onClose={() => undefined} />);
    fireEvent.change(screen.getByLabelText("Decimals"), { target: { value: "1" } });
    expect(out()).toBe("1\n1.3 2");
  });
});

describe("ImportScreen", () => {
  it("imports a valid code and closes", async () => {
    const onImport = vi.fn();
    const onClose = vi.fn();
    render(<ImportScreen onImport={onImport} onClose={onClose} />);
    const code = await encodeShare({ text: "7 7" });
    fireEvent.change(screen.getByLabelText("Link or code"), {
      target: { value: `https://x.dev/#${code}` },
    });
    fireEvent.click(screen.getByRole("button", { name: "Import" }));
    await waitFor(() => expect(onImport).toHaveBeenCalledWith({ text: "7 7" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("says so for something that is not a code, and keeps the dialog open", async () => {
    const onImport = vi.fn();
    const onClose = vi.fn();
    render(<ImportScreen onImport={onImport} onClose={onClose} />);
    fireEvent.change(screen.getByLabelText("Link or code"), { target: { value: "nonsense" } });
    fireEvent.click(screen.getByRole("button", { name: "Import" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/not a valid/);
    expect(onImport).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("Import is disabled while the box is empty, and the error goes away when you type", async () => {
    render(<ImportScreen onImport={vi.fn()} onClose={vi.fn()} />);
    const button = screen.getByRole("button", { name: "Import" }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Link or code"), { target: { value: "nonsense" } });
    expect(button.disabled).toBe(false);
    fireEvent.click(button);
    await screen.findByRole("alert");
    fireEvent.change(screen.getByLabelText("Link or code"), { target: { value: "nonsense2" } });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("reads a downloaded file", async () => {
    const onImport = vi.fn();
    render(<ImportScreen onImport={onImport} onClose={vi.fn()} />);
    const data: ShareData = { text: "3 3" };
    const file = new File([JSON.stringify(data)], "x.json", { type: "application/json" });
    fireEvent.change(screen.getByLabelText("Choose a file"), { target: { files: [file] } });
    await waitFor(() => expect(onImport).toHaveBeenCalledWith(data));
  });
});

describe("ShareScreen", () => {
  const state = {
    text: "5\n1 1",
    viewport: { cx: 1, cy: 2, scale: 30 },
    settings: DEFAULT_SETTINGS,
    algoOn: { ...ALL_OFF, hull: true },
    algoOptions: DEFAULT_ALGO_OPTIONS,
  };
  const getData = (p: ShareParts) => buildShareData(state, p);
  const linkValue = () => (screen.getByLabelText("Link") as HTMLInputElement).value;

  it("shows a link that decodes to the input text", async () => {
    render(<ShareScreen getData={getData} onClose={() => undefined} />);
    await waitFor(() => expect(linkValue()).toContain("#z="));
    const code = extractCode(linkValue())!;
    expect(await decodeShare(code)).toEqual({ text: "5\n1 1" });
  });

  it("ticking View and Algorithms adds them to the link", async () => {
    render(<ShareScreen getData={getData} onClose={() => undefined} />);
    await waitFor(() => expect(linkValue()).toContain("#z="));
    fireEvent.click(screen.getByLabelText("View"));
    fireEvent.click(screen.getByLabelText("Algorithms"));
    await waitFor(async () => {
      const d = await decodeShare(extractCode(linkValue())!);
      expect(d?.viewport).toEqual(state.viewport);
      expect(d?.algos?.on.hull).toBe(true);
      expect(d?.settings).toBeUndefined();
    });
  });

  it("shows the number of characters", async () => {
    render(<ShareScreen getData={getData} onClose={() => undefined} />);
    expect(await screen.findByText(/\d+ characters/)).toBeTruthy();
  });
});

describe("ImageScreen preview", () => {
  const show = (size: { w: number; h: number }) =>
    render(
      <ImageScreen
        scene={parseInput("0 0\n4 3")}
        viewport={{ cx: 0, cy: 0, scale: 20 }}
        size={size}
        settings={DEFAULT_SETTINGS}
        overlay={emptyOverlay()}
        format="png"
        onClose={() => {}}
      />,
    );

  it("shows a preview of the drawing that will be saved", () => {
    show({ w: 400, h: 300 });
    const img = screen.getByAltText("Preview of the image") as HTMLImageElement;
    expect(img.src.startsWith("data:image/svg+xml")).toBe(true);
    expect(decodeURIComponent(img.src.split(",")[1])).toContain("<svg");
  });

  it("follows the options (transparent background leaves the rectangle out)", () => {
    show({ w: 400, h: 300 });
    const img = () => screen.getByAltText("Preview of the image") as HTMLImageElement;
    const before = decodeURIComponent(img().src.split(",")[1]);
    fireEvent.click(screen.getByLabelText(/Transparent background/));
    expect(decodeURIComponent(img().src.split(",")[1])).not.toBe(before);
  });

  it("has no preview before the canvas has a size", () => {
    show({ w: 0, h: 0 });
    expect(screen.queryByAltText("Preview of the image")).toBeNull();
  });
});

describe("ImageScreen without the drawings", () => {
  const withDrawings = addNote(
    addStroke(NO_DRAWINGS, { pts: [0, 0, 1, 1], color: "red", width: 4, alpha: 1 }),
    { x: 0, y: 0, text: "secret note", color: "blue", size: 16, bold: false },
  );
  const show = (drawings: typeof NO_DRAWINGS | undefined) =>
    render(
      <ImageScreen
        scene={parseInput("0 0\n4 3")}
        drawings={drawings}
        viewport={{ cx: 0, cy: 0, scale: 20 }}
        size={{ w: 400, h: 300 }}
        settings={DEFAULT_SETTINGS}
        overlay={emptyOverlay()}
        format="svg"
        onClose={() => {}}
      />,
    );
  const preview = () => decodeURIComponent((screen.getByAltText("Preview of the image") as HTMLImageElement).src.split(",")[1]);

  it("the preview has the drawings, and unticking the box takes them out", () => {
    show(withDrawings);
    expect(preview()).toContain("secret note");
    expect(preview()).toContain("stroke-linecap=\"round\"");
    const box = screen.getByLabelText(/Include drawings/) as HTMLInputElement;
    expect(box.checked).toBe(true);
    fireEvent.click(box);
    expect(preview()).not.toContain("secret note");
    expect(preview()).not.toContain("stroke-linecap=\"round\"");
    fireEvent.click(box);
    expect(preview()).toContain("secret note");
  });

  it("the downloaded SVG follows the box too", () => {
    const saved: string[] = [];
    const spy = vi.spyOn(browser, "downloadText").mockImplementation((t: string) => void saved.push(t));
    show(withDrawings);
    fireEvent.click(screen.getByLabelText(/Include drawings/));
    fireEvent.click(screen.getByRole("button", { name: "Download SVG" }));
    expect(saved).toHaveLength(1);
    expect(saved[0]).not.toContain("secret note");
    spy.mockRestore();
  });

  it("there is no box when there is nothing drawn", () => {
    show(NO_DRAWINGS);
    expect(screen.queryByLabelText(/Include drawings/)).toBeNull();
    cleanup();
    show(undefined);
    expect(screen.queryByLabelText(/Include drawings/)).toBeNull();
  });
});

describe("ExportScreen share code", () => {
  const scene = parseInput("1 2");
  it("Copy share code copies a code that Import reads back (every tab)", async () => {
    const copied: string[] = [];
    const spy = vi.spyOn(browser, "copyText").mockImplementation(async (t: string) => (copied.push(t), true));
    const data: ShareData = { text: "b", tabs: ["a", "b"], active: 1 };
    render(<ExportScreen scene={scene} scenes={[scene, scene]} getShare={() => data} onClose={() => undefined} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy share code" }));
    await waitFor(() => expect(copied).toHaveLength(1));
    expect(copied[0]).toMatch(/^[zg]=/);
    expect(await decodeShare(copied[0])).toEqual(data);
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Share code copied"));
    spy.mockRestore();
  });

  it("says so when the copy fails", async () => {
    const spy = vi.spyOn(browser, "copyText").mockResolvedValue(false);
    render(<ExportScreen scene={scene} getShare={() => ({ text: "x" })} onClose={() => undefined} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy share code" }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/Could not copy/));
    spy.mockRestore();
  });

  it("is not offered without a way to make the code", () => {
    render(<ExportScreen scene={scene} onClose={() => undefined} />);
    expect(screen.queryByRole("button", { name: "Copy share code" })).toBeNull();
  });

  it("the text export and its Copy button still work", () => {
    render(<ExportScreen scene={scene} getShare={() => ({ text: "x" })} onClose={() => undefined} />);
    expect(screen.getByRole("button", { name: "Copy" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Download file" })).toBeTruthy();
  });
});
