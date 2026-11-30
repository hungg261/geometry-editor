// @vitest-environment jsdom
import { useMemo, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import AlgoPanel from "./AlgoPanel";
import { resultText } from "./algoUi";
import { parseInput } from "../input/parseInput";
import {
  ALGOS,
  ALL_OFF,
  AlgoOn,
  DEFAULT_ALGO_OPTIONS,
  runAlgos,
} from "../algorithms/algoRegistry";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

/* NOTE: a small stand-in for App: it owns which algorithms are on, so that
 * switching, "On only", "Turn all off" and "Restore" can be followed through */
function Harness({
  text,
  initial = {},
  focusSearch = false,
  onFocused = () => undefined,
  onApply = () => undefined,
}: {
  text: string;
  initial?: Partial<AlgoOn>;
  focusSearch?: boolean;
  onFocused?: () => void;
  onApply?: (t: string) => void;
}) {
  const [on, setOn] = useState<AlgoOn>({ ...ALL_OFF, ...initial });
  const [options, setOptions] = useState(DEFAULT_ALGO_OPTIONS);
  const scene = useMemo(() => parseInput(text), [text]);
  const run = useMemo(() => runAlgos(scene, on, options), [scene, on, options]);
  return (
    <AlgoPanel
      scene={scene}
      on={on}
      options={options}
      results={run.results}
      onChange={setOn}
      onOptions={setOptions}
      onApply={onApply}
      focusSearch={focusSearch}
      onFocused={onFocused}
    />
  );
}

const box = (name: string) =>
  screen.getByRole("checkbox", { name: new RegExp(name) }) as HTMLInputElement;
const heading = (name: string) =>
  screen.getByRole("button", { name: new RegExp(name) }) as HTMLButtonElement;
const link = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;
const listed = (name: string) => screen.queryByText(name) !== null;

describe("the list", () => {
  it("shows the groups with a ▾ and every algorithm", () => {
    render(<Harness text="1 1" />);
    expect(screen.getByText("Hulls & polygons")).toBeTruthy();
    expect(screen.getByText("Pairs & intersections")).toBeTruthy();
    expect(heading("Hulls & polygons").textContent).toContain("▾");
    for (const n of ["Convex hull", "Polygon area", "Point in polygon", "Closest pair", "Segment intersections"]) {
      expect(listed(n)).toBe(true);
    }
  });

  it("an algorithm that cannot apply is locked and explains why", () => {
    render(<Harness text="1 1" />);
    const closest = box("Closest pair");
    expect(closest.disabled).toBe(true);
    expect(closest.closest("[title]")?.getAttribute("title")).toMatch(/at least 2 points/);
    expect(box("Convex hull").disabled).toBe(false);
  });

  it("a locked algorithm that is already on can still be switched off", () => {
    render(<Harness text="1 1" initial={{ closest: true }} />);
    const closest = box("Closest pair");
    expect(closest.disabled).toBe(false);
    fireEvent.click(closest);
    expect(closest.checked).toBe(false);
  });

  it("switching on shows the result next to the name and the lines below", () => {
    render(<Harness text={"3\n0 0\n4 0\n0 4"} />);
    fireEvent.click(box("Convex hull"));
    expect(screen.getByText("h=3")).toBeTruthy();
    expect(screen.getByText("3 vertices on the hull")).toBeTruthy();
    fireEvent.click(box("Convex hull"));
    expect(screen.queryByText("h=3")).toBeNull();
  });

  it("the hull option appears only while the hull is on", () => {
    render(<Harness text="1 1" />);
    expect(screen.queryByLabelText("Keep collinear points")).toBeNull();
    fireEvent.click(box("Convex hull"));
    fireEvent.click(screen.getByLabelText("Keep collinear points"));
    expect((screen.getByLabelText("Keep collinear points") as HTMLInputElement).checked).toBe(true);
  });

  it("the (i) holds the help text as a tooltip that shows on hover or focus", () => {
    render(<Harness text="1 1" />);
    const tip = within(screen.getByLabelText("About Convex hull")).getByRole("tooltip");
    expect(tip.textContent).toMatch(/Smallest convex polygon/);
    expect(tip.className).toContain("invisible");
    expect(tip.className).toContain("group-hover:visible");
  });

  it("a struck-through title for a locked algorithm, a switch labelled Hide | Show", () => {
    render(<Harness text="1 1" />);
    expect(screen.getByText("Closest pair").closest("s")).not.toBeNull();
    expect(screen.getByText("Convex hull").closest("s")).toBeNull();
    expect(screen.getAllByText("Hide").length).toBe(ALGOS.length);
  });
});

describe("search", () => {
  it("filters by name and by keyword, and says when nothing matches", () => {
    render(<Harness text="1 1" />);
    const search = screen.getByLabelText("Search algorithms");
    fireEvent.change(search, { target: { value: "shoelace" } });
    expect(listed("Polygon area")).toBe(true);
    expect(listed("Convex hull")).toBe(false);
    fireEvent.change(search, { target: { value: "zzzz" } });
    expect(screen.getByText("No algorithm matches.")).toBeTruthy();
  });

  it("a group with no match disappears", () => {
    render(<Harness text="1 1" />);
    fireEvent.change(screen.getByLabelText("Search algorithms"), { target: { value: "nearest" } });
    expect(screen.queryByText("Hulls & polygons")).toBeNull();
    expect(screen.getByText("Pairs & intersections")).toBeTruthy();
  });

  it("the placeholder mentions Ctrl+K", () => {
    render(<Harness text="1 1" />);
    expect(screen.getByLabelText("Search algorithms").getAttribute("placeholder")).toContain("Ctrl+K");
  });
});

describe("Ctrl+K", () => {
  it("focuses the search box, then says it is done", () => {
    const onFocused = vi.fn();
    render(<Harness text="1 1" focusSearch onFocused={onFocused} />);
    expect(document.activeElement).toBe(screen.getByLabelText("Search algorithms"));
    expect(onFocused).toHaveBeenCalledTimes(1);
  });

  it("does not steal the focus when it was not asked for", () => {
    render(<Harness text="1 1" />);
    expect(document.activeElement).not.toBe(screen.getByLabelText("Search algorithms"));
  });
});

describe("groups fold", () => {
  it("clicking a heading folds and unfolds its group", () => {
    render(<Harness text="1 1" />);
    fireEvent.click(heading("Hulls & polygons"));
    expect(listed("Convex hull")).toBe(false);
    expect(heading("Hulls & polygons").getAttribute("aria-expanded")).toBe("false");
    expect(heading("Hulls & polygons").textContent).toContain("▸");
    expect(listed("Closest pair")).toBe(true); // the other group is untouched
    fireEvent.click(heading("Hulls & polygons"));
    expect(listed("Convex hull")).toBe(true);
  });

  it("the folded state is remembered", () => {
    const first = render(<Harness text="1 1" />);
    fireEvent.click(heading("Pairs & intersections"));
    first.unmount();
    render(<Harness text="1 1" />);
    expect(listed("Closest pair")).toBe(false);
    expect(listed("Convex hull")).toBe(true);
  });

  it("one link says Collapse all or Expand all, whichever applies", () => {
    render(<Harness text="1 1" />);
    fireEvent.click(link("Collapse all"));
    expect(listed("Convex hull")).toBe(false);
    expect(listed("Closest pair")).toBe(false);
    fireEvent.click(link("Expand all"));
    expect(listed("Convex hull")).toBe(true);
    expect(listed("Closest pair")).toBe(true);
  });

  it("with one group folded the link offers Expand all", () => {
    render(<Harness text="1 1" />);
    fireEvent.click(heading("Hulls & polygons"));
    expect(link("Expand all")).toBeTruthy();
  });

  it("while searching, a folded group with a match is shown open and cannot be folded", () => {
    render(<Harness text="1 1" />);
    fireEvent.click(heading("Hulls & polygons"));
    fireEvent.change(screen.getByLabelText("Search algorithms"), { target: { value: "hull" } });
    expect(listed("Convex hull")).toBe(true);
    expect(heading("Hulls & polygons").disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Search algorithms"), { target: { value: "" } });
    expect(listed("Convex hull")).toBe(false); // folded again: its state was never changed
  });

  it("the badge counts the algorithms that are on and usable", () => {
    render(<Harness text="1 1" />);
    expect(within(heading("Hulls & polygons")).queryByText(/on$/)).toBeNull();
    fireEvent.click(box("Convex hull"));
    expect(within(heading("Hulls & polygons")).getByText("1 on")).toBeTruthy();
  });

  it("a struck-through algorithm that is still on is not counted in the badge", () => {
    render(<Harness text="1 1" initial={{ area: true }} />);
    expect(within(heading("Hulls & polygons")).queryByText(/on$/)).toBeNull();
    expect(link("On only · 1")).toBeTruthy(); // but it is on, and the filter knows
  });
});

describe("On only", () => {
  it("is offered only when something is on", () => {
    render(<Harness text="1 1" />);
    expect(screen.queryByText(/On only/)).toBeNull();
    fireEvent.click(box("Convex hull"));
    expect(link("On only · 1")).toBeTruthy();
  });

  it("lists only what is on, opens folded groups, and shows a locked one that is still on", () => {
    render(<Harness text="1 1" initial={{ area: true }} />);
    fireEvent.click(box("Convex hull"));
    fireEvent.click(link("Collapse all"));
    fireEvent.click(link("On only · 2"));
    expect(listed("Convex hull")).toBe(true);
    expect(listed("Polygon area")).toBe(true); // struck through but on
    expect(listed("Closest pair")).toBe(false);
    expect(listed("Point in polygon")).toBe(false);
    expect(link("On only · 2").getAttribute("aria-pressed")).toBe("true");
  });

  it("combines with the search box", () => {
    render(<Harness text="1 1" initial={{ area: true }} />);
    fireEvent.click(box("Convex hull"));
    fireEvent.click(link("On only · 2"));
    fireEvent.change(screen.getByLabelText("Search algorithms"), { target: { value: "hull" } });
    expect(listed("Convex hull")).toBe(true);
    expect(listed("Polygon area")).toBe(false);
  });

  it("lets go by itself when nothing is on any more", () => {
    render(<Harness text="1 1" />);
    fireEvent.click(box("Convex hull"));
    fireEvent.click(link("On only · 1"));
    expect(listed("Closest pair")).toBe(false);
    fireEvent.click(box("Convex hull")); // switch the last one off
    expect(listed("Closest pair")).toBe(true);
    expect(screen.queryByText(/On only/)).toBeNull();
    // and it does not come back when something is switched on again
    fireEvent.click(box("Convex hull"));
    expect(listed("Closest pair")).toBe(true);
    expect(link("On only · 1").getAttribute("aria-pressed")).toBe("false");
  });
});

describe("Turn all off and Restore", () => {
  const text = "3\n0 0\n4 0\n0 4";

  it("neither is offered when nothing is on", () => {
    render(<Harness text={text} />);
    expect(screen.queryByText("Turn all off")).toBeNull();
    expect(screen.queryByText(/Restore/)).toBeNull();
  });

  it("Turn all off switches everything off and offers Restore with the count", () => {
    render(<Harness text={text} />);
    fireEvent.click(box("Convex hull"));
    fireEvent.click(box("Closest pair"));
    fireEvent.click(link("Turn all off"));
    expect(box("Convex hull").checked).toBe(false);
    expect(box("Closest pair").checked).toBe(false);
    expect(screen.queryByText("Turn all off")).toBeNull();
    expect(link("Restore 2")).toBeTruthy();
  });

  it("Restore turns exactly those back on and goes away", () => {
    render(<Harness text={text} />);
    fireEvent.click(box("Convex hull"));
    fireEvent.click(box("Closest pair"));
    fireEvent.click(link("Turn all off"));
    fireEvent.click(link("Restore 2"));
    expect(box("Convex hull").checked).toBe(true);
    expect(box("Closest pair").checked).toBe(true);
    expect(box("Polygon area").checked).toBe(false);
    expect(screen.queryByText(/Restore/)).toBeNull();
  });

  it("turning any algorithm on by hand makes Restore forget", () => {
    render(<Harness text={text} />);
    fireEvent.click(box("Convex hull"));
    fireEvent.click(link("Turn all off"));
    expect(link("Restore 1")).toBeTruthy();
    fireEvent.click(box("Closest pair"));
    expect(screen.queryByText(/Restore/)).toBeNull();
  });

  it("a locked algorithm that was on is restored too (it wakes up when the input fits)", () => {
    render(<Harness text="1 1" initial={{ area: true }} />);
    fireEvent.click(link("Turn all off"));
    fireEvent.click(link("Restore 1"));
    expect(box("Polygon area").checked).toBe(true);
  });
});

describe("result buttons", () => {
  const square = "G 0 0 4 4 4 0 0 4";
  it("a button rewrites the input through onApply", () => {
    const onApply = vi.fn();
    render(<Harness text={"0 0\n4 0\n4 4\n0 4\n2 2"} initial={{ hull: true }} onApply={onApply} />);
    fireEvent.click(link("Keep only hull points"));
    expect(onApply).toHaveBeenCalledWith("0 0\n4 0\n4 4\n0 4");
  });

  it("only algorithms that are on show their buttons", () => {
    render(<Harness text={"0 0\n4 0\n4 4"} />);
    expect(screen.queryByText("Keep only hull points")).toBeNull();
  });

  it("buttons are disabled while the input has errors", () => {
    render(<Harness text={"0 0\n4 0\n4 4\nbad line"} initial={{ hull: true }} />);
    expect(link("Keep only hull points").disabled).toBe(true);
  });

  it("a struck-through algorithm offers no buttons", () => {
    render(<Harness text={square} initial={{ hull: true, triangulation: true }} />);
    expect(screen.queryByText("Replace with triangles")).toBeNull();
  });
});

describe("Copy result", () => {
  it("resultText joins the short result and the lines", async () => {
        expect(resultText({ title: "h=5", lines: ["a", "b"] })).toBe("h=5\na\nb");
    expect(resultText({ lines: ["a"] })).toBe("a");
  });

  it("Copy puts the result on the clipboard", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.assign(navigator, { clipboard: { writeText } });
    render(<Harness text={"3\n0 0\n4 0\n0 4"} initial={{ hull: true }} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(String((writeText.mock.calls as unknown[][])[0][0])).not.toBe("");
  });
});
