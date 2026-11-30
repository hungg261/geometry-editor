// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import AlgoPanel from "./AlgoPanel";
import { parseInput } from "../input/parseInput";
import {
  ALL_OFF,
  AlgoOn,
  DEFAULT_ALGO_OPTIONS,
  runAlgos,
} from "../algorithms/algoRegistry";

afterEach(cleanup);

function setup(text: string, on: Partial<AlgoOn> = {}) {
  const scene = parseInput(text);
  const state = { ...ALL_OFF, ...on };
  const run = runAlgos(scene, state, DEFAULT_ALGO_OPTIONS);
  const fns = {
    onToggle: vi.fn(),
    onOptions: vi.fn(),
    onAllOff: vi.fn(),
  };
  render(
    <AlgoPanel
      scene={scene}
      on={state}
      options={DEFAULT_ALGO_OPTIONS}
      results={run.results}
      {...fns}
    />,
  );
  return fns;
}

const box = (name: string) =>
  screen.getByRole("checkbox", { name: new RegExp(name) }) as HTMLInputElement;

describe("AlgoPanel", () => {
  it("lists the algorithms in their groups", () => {
    setup("1 1");
    expect(screen.getByText("Hulls & polygons")).toBeTruthy();
    expect(screen.getByText("Pairs & intersections")).toBeTruthy();
    expect(screen.getByText("Convex hull")).toBeTruthy();
  });

  it("an algorithm that cannot apply is locked and explains why", () => {
    setup("1 1");
    const closest = box("Closest pair");
    expect(closest.disabled).toBe(true);
    expect(closest.closest("[title]")?.getAttribute("title")).toMatch(/at least 2 points/);
    expect(box("Convex hull").disabled).toBe(false);
  });

  it("a locked algorithm that is already on can still be switched off", () => {
    const fns = setup("1 1", { closest: true });
    const closest = box("Closest pair");
    expect(closest.disabled).toBe(false);
    fireEvent.click(closest);
    expect(fns.onToggle).toHaveBeenCalledWith("closest", false);
  });

  it("toggling calls back with the id", () => {
    const fns = setup("1 1");
    fireEvent.click(box("Convex hull"));
    expect(fns.onToggle).toHaveBeenCalledWith("hull", true);
  });

  it("shows the result next to the name and the lines below", () => {
    setup("3\n0 0\n4 0\n0 4", { hull: true });
    expect(screen.getByText("h=3")).toBeTruthy();
    expect(screen.getByText("3 vertices on the hull")).toBeTruthy();
  });

  it("the hull option appears only while the hull is on", () => {
    setup("1 1");
    expect(screen.queryByText("Keep collinear points")).toBeNull();
    cleanup();
    const fns = setup("1 1", { hull: true });
    fireEvent.click(screen.getByLabelText("Keep collinear points"));
    expect(fns.onOptions).toHaveBeenCalledWith({ hullKeepCollinear: true });
  });

  it("searches by name and by keyword", () => {
    setup("1 1");
    const search = screen.getByLabelText("Search algorithms");
    fireEvent.change(search, { target: { value: "shoelace" } });
    expect(screen.getByText("Polygon area")).toBeTruthy();
    expect(screen.queryByText("Convex hull")).toBeNull();
    fireEvent.change(search, { target: { value: "zzzz" } });
    expect(screen.getByText("No algorithm matches.")).toBeTruthy();
  });

  it("the (i) holds the help text as a tooltip that shows on hover or focus", () => {
    setup("1 1");
    const tip = within(screen.getByLabelText("About Convex hull")).getByRole("tooltip");
    expect(tip.textContent).toMatch(/Smallest convex polygon/);
    expect(tip.className).toContain("invisible");
    expect(tip.className).toContain("group-hover:visible");
  });

  it("a struck-through title for a locked algorithm, a switch labelled Hide | Show", () => {
    setup("1 1");
    expect(screen.getByText("Closest pair").closest("s")).not.toBeNull();
    expect(screen.getByText("Convex hull").closest("s")).toBeNull();
    expect(screen.getAllByText("Hide").length).toBe(5);
  });

  it("Turn all off is disabled until something is on", () => {
    setup("1 1");
    expect((screen.getByText("Turn all off") as HTMLButtonElement).disabled).toBe(true);
    cleanup();
    const fns = setup("1 1", { hull: true });
    fireEvent.click(screen.getByText("Turn all off"));
    expect(fns.onAllOff).toHaveBeenCalled();
  });
});
