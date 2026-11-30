// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import PaintBar from "./PaintBar";
import { COLOR_NAMES } from "../state/colors";

afterEach(cleanup);

describe("PaintBar", () => {
  it("twelve colours and a none swatch, the chosen one checked", () => {
    render(<PaintBar color="teal" theme="light" onColor={() => {}} />);
    expect(screen.getAllByRole("radio")).toHaveLength(13);
    expect(screen.getByRole("radio", { name: "teal" }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("radio", { name: "red" }).getAttribute("aria-checked")).toBe("false");
  });
  it("clicking a swatch picks it; none picks null", () => {
    const onColor = vi.fn();
    render(<PaintBar color="red" theme="dark" onColor={onColor} />);
    fireEvent.click(screen.getByRole("radio", { name: "blue" }));
    expect(onColor).toHaveBeenLastCalledWith("blue");
    fireEvent.click(screen.getByRole("radio", { name: "no colour" }));
    expect(onColor).toHaveBeenLastCalledWith(null);
  });
  it("the swatches follow the theme", () => {
    const style = (theme: "light" | "dark") => {
      const { unmount } = render(<PaintBar color={null} theme={theme} onColor={() => {}} />);
      const s = (screen.getByRole("radio", { name: "red" }) as HTMLElement).style.backgroundColor;
      unmount();
      return s;
    };
    expect(style("light")).not.toBe(style("dark"));
    expect(COLOR_NAMES.length).toBe(12);
  });
});
