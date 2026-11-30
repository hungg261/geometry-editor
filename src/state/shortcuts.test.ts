import { describe, expect, it } from "vitest";
import { KeyInfo, neighbourTab, resolveShortcut } from "./shortcuts";

const k = (key: string, over: Partial<KeyInfo> = {}): KeyInfo => ({
  key,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  ...over,
});
const free = { typing: false, dialog: false };

describe("resolveShortcut", () => {
  it("letters pick the tools", () => {
    expect(resolveShortcut(k("v"), free)).toEqual({ type: "tool", tool: "move" });
    expect(resolveShortcut(k("b"), free)).toEqual({ type: "tool", tool: "paint" });
    expect(resolveShortcut(k("P"), free)).toEqual({ type: "tool", tool: "pen" });
    expect(resolveShortcut(k("e"), free)).toEqual({ type: "tool", tool: "eraser" });
    expect(resolveShortcut(k("t"), free)).toEqual({ type: "tool", tool: "text" });
    expect(resolveShortcut(k("Escape"), free)).toEqual({ type: "tool", tool: "move" });
  });
  it("F fits and the brackets walk the tabs", () => {
    expect(resolveShortcut(k("f"), free)).toEqual({ type: "fit" });
    expect(resolveShortcut(k("["), free)).toEqual({ type: "prevTab" });
    expect(resolveShortcut(k("]"), free)).toEqual({ type: "nextTab" });
  });
  it("+ and - zoom, but not while typing", () => {
    expect(resolveShortcut(k("+"), free)).toEqual({ type: "zoom", factor: 1.25 });
    expect(resolveShortcut(k("="), free)).toEqual({ type: "zoom", factor: 1.25 });
    expect(resolveShortcut(k("-"), free)).toEqual({ type: "zoom", factor: 0.8 });
    expect(resolveShortcut(k("-"), { typing: true, dialog: false })).toBeNull();
  });
  it("plain keys are text while typing, Ctrl and Alt keys are not", () => {
    const typing = { typing: true, dialog: false };
    for (const key of ["v", "f", "[", "Escape"]) expect(resolveShortcut(k(key), typing)).toBeNull();
    expect(resolveShortcut(k("z", { ctrlKey: true }), typing)).toEqual({ type: "undo" });
    expect(resolveShortcut(k("/", { ctrlKey: true }), typing)).toEqual({ type: "help" });
    expect(resolveShortcut(k("3", { altKey: true }), typing)).toEqual({ type: "tool", tool: "pen" });
  });
  it("Ctrl keys", () => {
    expect(resolveShortcut(k("z", { ctrlKey: true }), free)).toEqual({ type: "undo" });
    expect(resolveShortcut(k("Z", { ctrlKey: true, shiftKey: true }), free)).toEqual({ type: "redo" });
    expect(resolveShortcut(k("y", { metaKey: true }), free)).toEqual({ type: "redo" });
    expect(resolveShortcut(k("k", { ctrlKey: true }), free)).toEqual({ type: "search" });
    expect(resolveShortcut(k("/", { ctrlKey: true }), free)).toEqual({ type: "help" });
    expect(resolveShortcut(k("c", { ctrlKey: true }), free)).toBeNull();
    expect(resolveShortcut(k("v", { ctrlKey: true }), free)).toBeNull(); // paste stays paste
  });
  it("Alt+1..5 are the five tools", () => {
    const tools = ["move", "paint", "pen", "eraser", "text"];
    tools.forEach((t, i) => expect(resolveShortcut(k(String(i + 1), { altKey: true }), free)).toEqual({ type: "tool", tool: t }));
    expect(resolveShortcut(k("6", { altKey: true }), free)).toBeNull();
  });
  it("nothing works while a dialog is open", () => {
    const open = { typing: false, dialog: true };
    expect(resolveShortcut(k("v"), open)).toBeNull();
    expect(resolveShortcut(k("z", { ctrlKey: true }), open)).toBeNull();
  });
});

describe("neighbourTab", () => {
  it("wraps around", () => {
    expect(neighbourTab([4, 5, 6], 5, 1)).toBe(6);
    expect(neighbourTab([4, 5, 6], 6, 1)).toBe(4);
    expect(neighbourTab([4, 5, 6], 4, -1)).toBe(6);
    expect(neighbourTab([4], 4, 1)).toBe(4);
    expect(neighbourTab([4, 5], 9, 1)).toBe(9);
  });
});
