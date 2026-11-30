import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  MAX_TEXT,
  ShareData,
  buildShareData,
  decodeShare,
  encodeShare,
  extractCode,
  fromBase64Url,
  parseImport,
  sanitizeShare,
  shareLink,
  toBase64Url,
  NO_PARTS,
} from "./shareState";
import { ALL_OFF, DEFAULT_ALGO_OPTIONS } from "../algorithms/algoRegistry";
import { DEFAULT_SETTINGS } from "./settings";
import { NO_DRAWINGS, drawingsForShare, sanitizeDrawings } from "./drawings";

describe("base64url", () => {
  it("round-trips any bytes and never uses + / =", () => {
    fc.assert(
      fc.property(fc.uint8Array({ maxLength: 300 }), (bytes) => {
        const s = toBase64Url(bytes);
        expect(s).toMatch(/^[A-Za-z0-9_-]*$/);
        expect(fromBase64Url(s)).toEqual(bytes);
      }),
    );
  });

  it("rejects characters outside the alphabet", () => {
    expect(fromBase64Url("ab+/")).toBeNull();
    expect(fromBase64Url("a b")).toBeNull();
    expect(fromBase64Url("====")).toBeNull();
  });
});

describe("encode / decode", () => {
  it("round-trips just the text (with unicode and newlines)", async () => {
    const data: ShareData = { text: "3\n0 0\n1 1\n2 0\nP 1 1 điểm ✓" };
    const code = await encodeShare(data);
    expect(code.startsWith("z=")).toBe(true);
    expect(await decodeShare(code)).toEqual(data);
  });

  it("round-trips every optional part", async () => {
    const data: ShareData = {
      text: "1 1",
      viewport: { cx: 1.5, cy: -2, scale: 25 },
      settings: { ...DEFAULT_SETTINGS, theme: "dark", snap: false },
      algos: {
        on: { ...ALL_OFF, hull: true },
        options: { hullKeepCollinear: true, convexAllowCollinear: false },
      },
    };
    expect(await decodeShare(await encodeShare(data))).toEqual(data);
  });

  it("round-trips arbitrary text (property)", async () => {
    await fc.assert(
      fc.asyncProperty(fc.string({ maxLength: 500 }), async (text) => {
        expect(await decodeShare(await encodeShare({ text }))).toEqual({ text });
      }),
      { numRuns: 100 },
    );
  });

  it("a big input stays much smaller than the text", async () => {
    const text = Array.from({ length: 5000 }, (_, i) => `${i} ${i * 2}`).join("\n");
    const code = await encodeShare({ text });
    expect(code.length).toBeLessThan(text.length);
  });

  it("reads the plain g= form", async () => {
    const json = new TextEncoder().encode(JSON.stringify({ text: "5 5" }));
    expect(await decodeShare("g=" + toBase64Url(json))).toEqual({ text: "5 5" });
  });

  it("returns null for garbage, never throws", async () => {
    for (const bad of [
      "",
      "z=",
      "z=!!!",
      "z=AAAA",
      "g=AAAA",
      "x=abc",
      "hello",
      "z=" + toBase64Url(new Uint8Array([1, 2, 3, 4, 5])),
    ]) {
      expect(await decodeShare(bad)).toBeNull();
    }
  });

  it("returns null for valid JSON of the wrong shape", async () => {
    for (const json of ["[]", "null", "42", '"x"', "{}", '{"text":5}']) {
      const code = "g=" + toBase64Url(new TextEncoder().encode(json));
      expect(await decodeShare(code)).toBeNull();
    }
  });

  it("refuses a decompression bomb", async () => {
    // NOTE: ~6 MB of text compresses to a few KB but must not be inflated
    const cs = new CompressionStream("deflate-raw");
    const w = cs.writable.getWriter();
    const chunk = new Uint8Array(1 << 20).fill(32);
    for (let i = 0; i < 6; i++) w.write(chunk);
    w.close();
    const parts: Uint8Array[] = [];
    const r = cs.readable.getReader();
    for (;;) {
      const { done, value } = await r.read();
      if (done) break;
      parts.push(value);
    }
    const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of parts) {
      all.set(p, at);
      at += p.length;
    }
    expect(all.length).toBeLessThan(100_000);
    expect(await decodeShare("z=" + toBase64Url(all))).toBeNull();
  });
});

describe("sanitizeShare", () => {
  it("drops unknown fields and bad parts but keeps the text", () => {
    const s = sanitizeShare({
      text: "1 1",
      evil: "<script>",
      viewport: { cx: "a", cy: 0, scale: 1 },
      settings: 5,
      algos: "yes",
    });
    expect(s).toEqual({ text: "1 1" });
  });

  it("clamps the viewport scale and checks numbers", () => {
    expect(sanitizeShare({ text: "", viewport: { cx: 0, cy: 0, scale: 1e30 } })?.viewport?.scale).toBe(1e6);
    expect(sanitizeShare({ text: "", viewport: { cx: NaN, cy: 0, scale: 1 } })?.viewport).toBeUndefined();
    expect(sanitizeShare({ text: "", viewport: { cx: Infinity, cy: 0, scale: 1 } })?.viewport).toBeUndefined();
  });

  it("sanitizes settings and algorithm flags", () => {
    const s = sanitizeShare({
      text: "",
      settings: { pointRadius: 9999, theme: "dark" },
      algos: { on: { hull: true, nope: true, area: "yes" }, options: { hullKeepCollinear: "x" } },
    })!;
    expect(s.settings?.pointRadius).toBe(12);
    expect(s.settings?.theme).toBe("dark");
    expect(s.algos?.on.hull).toBe(true);
    expect(s.algos?.on.area).toBe(false);
    expect("nope" in s.algos!.on).toBe(false);
    expect(s.algos?.options).toEqual(DEFAULT_ALGO_OPTIONS);
  });

  it("keeps known options of the right type, and nothing else", () => {
    const keep = sanitizeShare({ text: "", algos: { on: {}, options: { hullKeepCollinear: true, junk: 1 } } })!;
    expect(keep.algos?.options).toEqual({ ...DEFAULT_ALGO_OPTIONS, hullKeepCollinear: true });
    expect("junk" in keep.algos!.options).toBe(false);
    const wrong = sanitizeShare({ text: "", algos: { on: {}, options: { hullKeepCollinear: "yes" } } })!;
    expect(wrong.algos?.options).toEqual(DEFAULT_ALGO_OPTIONS);
    const missing = sanitizeShare({ text: "", algos: { on: {} } })!;
    expect(missing.algos?.options).toEqual(DEFAULT_ALGO_OPTIONS);
  });

  it("rejects text that is too long", () => {
    expect(sanitizeShare({ text: "x".repeat(MAX_TEXT + 1) })).toBeNull();
    expect(sanitizeShare({ text: "x".repeat(MAX_TEXT) })).not.toBeNull();
  });
});

describe("links and codes", () => {
  it("builds a link with the code in the hash", () => {
    expect(shareLink("z=abc", { origin: "https://x.dev", pathname: "/app/" })).toBe(
      "https://x.dev/app/#z=abc",
    );
  });

  it("extracts a code from a link, a hash or the bare code", () => {
    expect(extractCode("https://x.dev/#z=abc_-9")).toBe("z=abc_-9");
    expect(extractCode("  #g=QQ  ")).toBe("g=QQ");
    expect(extractCode("z=abc")).toBe("z=abc");
    expect(extractCode("z=")).toBeNull();
    expect(extractCode("hello")).toBeNull();
    expect(extractCode("https://x.dev/#other")).toBeNull();
    expect(extractCode("z=ab c")).toBeNull();
  });
});

describe("parseImport", () => {
  it("accepts a link, a bare code and a downloaded file", async () => {
    const data: ShareData = { text: "1 1\n2 2" };
    const code = await encodeShare(data);
    expect(await parseImport(`https://x.dev/app/#${code}`)).toEqual(data);
    expect(await parseImport(code)).toEqual(data);
    expect(await parseImport(JSON.stringify(data, null, 2))).toEqual(data);
  });

  it("rejects everything else", async () => {
    expect(await parseImport("")).toBeNull();
    expect(await parseImport("just some words")).toBeNull();
    expect(await parseImport("{not json")).toBeNull();
    expect(await parseImport('{"text": 1}')).toBeNull();
  });

  it("a file whose text contains # is still read as a file", async () => {
    const data: ShareData = { text: "# comment\n1 1" };
    expect(await parseImport(JSON.stringify(data))).toEqual(data);
  });
});

describe("buildShareData", () => {
  const state = {
    text: "1 1",
    viewport: { cx: 1, cy: 2, scale: 3 },
    settings: DEFAULT_SETTINGS,
    algoOn: ALL_OFF,
    algoOptions: DEFAULT_ALGO_OPTIONS,
  };

  it("carries only the text by default", () => {
    expect(buildShareData(state, NO_PARTS)).toEqual({ text: "1 1" });
  });

  it("adds exactly the ticked parts", () => {
    const d = buildShareData(state, { view: true, algos: false, settings: true, drawings: false });
    expect(d.viewport).toEqual(state.viewport);
    expect(d.settings).toEqual(DEFAULT_SETTINGS);
    expect(d.algos).toBeUndefined();
  });
});

describe("tabs in a share link", () => {
  it("round-trips several tabs and the active one", async () => {
    const data: ShareData = { text: "b", tabs: ["a", "b", "c"], active: 1 };
    expect(await decodeShare(await encodeShare(data))).toEqual(data);
  });

  it("text always follows the active tab", () => {
    const d = sanitizeShare({ text: "wrong", tabs: ["a", "b"], active: 1 })!;
    expect(d.text).toBe("b");
  });

  it("a link without tabs is a single tab", () => {
    const d = sanitizeShare({ text: "1 1" })!;
    expect(d.tabs).toBeUndefined();
  });

  it("bad tabs are ignored: one tab, not strings, too many, too big", () => {
    expect(sanitizeShare({ text: "x", tabs: ["a"] })!.tabs).toBeUndefined();
    expect(sanitizeShare({ text: "x", tabs: ["a", 2] })!.tabs).toBeUndefined();
    expect(sanitizeShare({ text: "x", tabs: Array(51).fill("a") })!.tabs).toBeUndefined();
    expect(sanitizeShare({ text: "x", tabs: ["a", "b".repeat(MAX_TEXT)] })!.tabs).toBeUndefined();
  });

  it("active is clamped into range", () => {
    expect(sanitizeShare({ text: "x", tabs: ["a", "b"], active: 99 })!.active).toBe(1);
    expect(sanitizeShare({ text: "x", tabs: ["a", "b"], active: -5 })!.active).toBe(0);
    expect(sanitizeShare({ text: "x", tabs: ["a", "b"], active: "z" })!.active).toBe(0);
  });

  it("buildShareData adds tabs only when there are two or more", () => {
    const base = { viewport: { cx: 0, cy: 0, scale: 10 }, settings: DEFAULT_SETTINGS, algoOn: ALL_OFF, algoOptions: DEFAULT_ALGO_OPTIONS };
    expect(buildShareData({ ...base, text: "a", tabs: ["a"] }, NO_PARTS).tabs).toBeUndefined();
    const d = buildShareData({ ...base, text: "b", tabs: ["a", "b"], active: 1 }, NO_PARTS);
    expect(d.tabs).toEqual(["a", "b"]);
    expect(d.active).toBe(1);
  });
});

describe("drawings in a share link", () => {
  const drawings = sanitizeDrawings({
    strokes: [{ pts: [0, 0, 1, 2], color: "red", width: 4, alpha: 0.5 }],
    notes: [{ x: 3, y: 4, text: "hi", color: "blue", size: 20, bold: true }],
  })!;
  const strip = (d: typeof drawings) => ({
    strokes: d.strokes.map(({ id, ...r }) => (void id, r)),
    notes: d.notes.map(({ id, ...r }) => (void id, r)),
  });

  it("round-trips, without ids in the link", async () => {
    const code = await encodeShare({ text: "1 1", drawings });
    const back = await decodeShare(code);
    expect(strip(back!.drawings!)).toEqual(strip(drawings));
    const json = JSON.stringify(drawingsForShare(drawings));
    expect(json).not.toContain("\"id\"");
  });
  it("buildShareData adds them only when ticked and not empty", () => {
    const base = { text: "x", viewport: { cx: 0, cy: 0, scale: 10 }, settings: DEFAULT_SETTINGS, algoOn: ALL_OFF, algoOptions: DEFAULT_ALGO_OPTIONS, drawings };
    expect(buildShareData(base, NO_PARTS).drawings).toBeUndefined();
    expect(buildShareData(base, { ...NO_PARTS, drawings: true }).drawings).toBe(drawings);
    expect(buildShareData({ ...base, drawings: NO_DRAWINGS }, { ...NO_PARTS, drawings: true }).drawings).toBeUndefined();
  });
  it("a link from someone else is checked field by field", () => {
    const d = sanitizeShare({ text: "", drawings: { strokes: [{ pts: [0, 0, NaN, 1], color: "red" }], notes: [{ x: 0, y: 0, text: "ok", color: "red", evil: 1 }] } })!;
    expect(d.drawings!.strokes).toHaveLength(0);
    expect(d.drawings!.notes).toHaveLength(1);
    expect("evil" in d.drawings!.notes[0]).toBe(false);
    expect(sanitizeShare({ text: "", drawings: "no" })!.drawings).toBeUndefined();
  });
});
