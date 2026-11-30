// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import SmartPasteHint, { HINT_MS } from "./SmartPasteHint";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const s = { note: "a polygon, n = 3", texts: ["G 3"] };

describe("SmartPasteHint", () => {
  it("Enter applies and is swallowed", () => {
    const onApply = vi.fn();
    const onDismiss = vi.fn();
    render(<SmartPasteHint suggestion={s} onApply={onApply} onDismiss={onDismiss} />);
    const ev = new KeyboardEvent("keydown", { key: "Enter", cancelable: true, bubbles: true });
    window.dispatchEvent(ev);
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(ev.defaultPrevented).toBe(true);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("another key or a click elsewhere dismisses, a modifier alone does not", () => {
    const onDismiss = vi.fn();
    render(<SmartPasteHint suggestion={s} onApply={() => undefined} onDismiss={onDismiss} />);
    fireEvent.keyDown(window, { key: "Shift" });
    expect(onDismiss).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: "a" });
    expect(onDismiss).toHaveBeenCalledTimes(1);
    fireEvent.mouseDown(document.body);
    expect(onDismiss).toHaveBeenCalledTimes(2);
  });

  it("a click on the line itself does not dismiss; the Convert button applies", () => {
    const onApply = vi.fn();
    const onDismiss = vi.fn();
    render(<SmartPasteHint suggestion={s} onApply={onApply} onDismiss={onDismiss} />);
    fireEvent.mouseDown(screen.getByRole("status"));
    expect(onDismiss).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Convert" }));
    expect(onApply).toHaveBeenCalled();
  });

  it("goes away by itself after 15 seconds", () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    render(<SmartPasteHint suggestion={s} onApply={() => undefined} onDismiss={onDismiss} />);
    act(() => void vi.advanceTimersByTime(HINT_MS - 1));
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(2));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
