// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import PickCard from "./PickCard";

afterEach(cleanup);

describe("PickCard", () => {
  it("shows the title and lines, Clear calls back, Copy copies it all", () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.assign(navigator, { clipboard: { writeText } });
    const onClear = vi.fn();
    render(<PickCard title="2 points" lines={["y = 2x", "d = 5"]} onClear={onClear} />);
    expect(screen.getByText("2 points")).toBeTruthy();
    expect(screen.getByText("y = 2x")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    expect(writeText).toHaveBeenCalledWith("2 points\ny = 2x\nd = 5");
    fireEvent.click(screen.getByRole("button", { name: "Clear picks" }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });
});
