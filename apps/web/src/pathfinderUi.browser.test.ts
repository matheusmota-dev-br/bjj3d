// The path finder panel on its own, over a small hand-made graph.

import { afterEach, expect, test, vi } from "vitest";
import { Db, type GraphFile } from "@bjj3d/data";
import { createPathfinderOverlay } from "./pathfinderUi.ts";

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  document.body.replaceChildren();
  document.documentElement.dir = "ltr";
});

const pos = (name: string) => ({ name, description: [], tags: [], refs: [], line: 0, pose: "" });
const tr = (name: string, from: number, to: number, properties: string[] = [], kind: string | null = null) =>
  ({ name, description: [], tags: [], properties, refs: [], line: 0, from, to, kind, poses: [] });
// 0 staredown, 1 and 2 without names, 3 closed guard, 4 mount, 5 back mount.
const db = new Db({
  substeps: 1,
  positions: [pos("staredown"), pos(""), pos(""), pos("closed guard"), pos("mount"), pos("back mount"), pos("side control"), pos("half guard")],
  transitions: [
    tr("pull guard", 0, 3, ["bottom"]),
    tr("sweep", 3, 4, ["bottom"]),
    tr("...", 4, 5, ["top"], "choke"),
    tr("tap", 5, 0),
    tr("begin", 0, 4),
    tr("   ", 4, 1),
    tr("…", 1, 2),
  ],
  techniques: {
    0: { id: "pull", names: { en: "Pull Guard" } },
    1: { id: "bump", names: { en: "Hip bump", de: "Hüftstoß" } },
    2: { id: "take", names: { en: "Back take" } },
  },
} as unknown as GraphFile);

function make(o: { play?: boolean; kindLabel?: boolean; hooks?: boolean } = {}) {
  let lang = "de";
  const calls = { jump: vi.fn(), play: vi.fn(), before: vi.fn(), close: vi.fn() };
  const ui = createPathfinderOverlay({
    getDb: () => db,
    getLang: () => lang,
    onJump: calls.jump,
    ...(o.kindLabel ? { getKindLabel: (k: string) => `Art: ${k}` } : {}),
    ...(o.play === false ? {} : { onPlayPath: calls.play }),
    ...(o.hooks === false ? {} : { onBeforeOpen: calls.before, onClose: calls.close }),
  });
  document.body.append(ui.element);
  const $ = (s: string) => ui.element.querySelector<HTMLElement>(s)!;
  const $$ = (s: string) => Array.from(ui.element.querySelectorAll<HTMLElement>(s));
  /** Types into a field and picks the n-th position offered. */
  const pick = (field: "from" | "to", query: string, n = 0) => {
    const input = $(`#pf-${field}-input`) as HTMLInputElement;
    input.value = query;
    input.dispatchEvent(new Event("input"));
    $$(`#pf-${field}-list button`)[n].click();
  };
  const result = () => $("#pf-result").textContent!;
  return { ui, calls, $, $$, pick, result, setLang: (l: string) => { lang = l; ui.refresh(); } };
}

test("opened with nothing typed: the example positions are looked up; none here, so it asks for a choice", () => {
  const { ui, calls, $, result } = make();
  ui.toggle();
  expect(ui.isOpen()).toBe(true);
  expect(calls.before).toHaveBeenCalledOnce();
  expect(($("#pf-from-input") as HTMLInputElement).value).toBe("distance closed guard w/ 2-on-1");
  expect(result()).toContain("Wähle Start und Ziel");
  expect(document.activeElement).toBe($(".atlas-close-btn"));
  $(".atlas-close-btn").click();
  expect(ui.isOpen()).toBe(false);
  expect(calls.close).toHaveBeenCalledOnce();
});

test("opened with positions typed: they are found and the path is drawn at once", () => {
  const { ui, $, result } = make({ hooks: false });
  ($("#pf-from-input") as HTMLInputElement).value = "closed guard";
  ($("#pf-to-input") as HTMLInputElement).value = "back mount";
  ui.toggle();
  expect(result()).toContain("Kürzester Weg (2 Schritte)");
  ui.toggle();
  ui.close();
  expect(ui.isOpen()).toBe(false);
});

test("a path of two steps: localized names, the original under them, the lock, both ends as links", () => {
  const { calls, $, $$, pick, result } = make({ kindLabel: true });
  pick("from", "closed guard");
  pick("to", "back mount");
  expect(result()).toContain("Kürzester Weg (2 Schritte)");
  const rows = $$("#pf-result .atlas-card a");
  expect(rows[0].textContent).toContain("1. Hüftstoß");
  expect(rows[0].textContent).toContain("sweep");
  // A placeholder name is replaced by where the move goes.
  expect(rows[1].textContent).toContain("2. Back take");
  expect(rows[1].textContent).toContain("mount → back mount");
  expect(rows[1].textContent).toContain("Art: choke");
  $$("#pf-result > div:first-child a")[1].click();
  expect(calls.jump).toHaveBeenCalledWith({ type: "p", i: 5 });
  expect(location.hash).toBe("#p/5");
  // Picking an offered position marks it.
  expect($("#pf-to-list button.active").textContent).toBe("back mount");
});

test("a lock without a label getter shows its own name; a technique named like its move shows it once", () => {
  const { $, $$, pick, result } = make();
  pick("from", "staredown");
  pick("to", "closed guard");
  // Starting from the staredown is a restart: allowed only on request.
  expect(result()).toContain("Kein realistischer Pfad");
  ($("#pf-allow-restarts") as HTMLInputElement).click();
  const row = $$("#pf-result .atlas-card a")[0];
  expect(row.textContent).toContain("1. Pull Guard");
  expect(row.querySelectorAll("span")).toHaveLength(1);
  expect(result()).toContain("Match-Neustart");
  pick("from", "mount");
  pick("to", "back mount");
  expect($$("#pf-result .kind")[0].textContent).toBe("choke");
});

test("no path, then one through a restart; swapping the ends; the same position twice", () => {
  const { $, pick, result } = make();
  pick("from", "back mount");
  pick("to", "mount");
  expect(result()).toContain("Kein realistischer Pfad");
  ($("#pf-allow-restarts") as HTMLInputElement).click();
  expect(result()).toContain("Kürzester Weg (2 Schritte)");
  expect(result()).toContain("Match-Neustart");
  $("button.atlas-btn-secondary").click();
  expect(($("#pf-from-input") as HTMLInputElement).value).toBe("mount");
  expect(result()).toContain("Kürzester Weg (1 Schritt)");
  pick("to", "mount");
  expect(result()).toContain("Start und Ziel sind identisch.");
});

test("a perspective leaves out the other fighter's moves", () => {
  const { $$, pick, result } = make();
  pick("from", "closed guard");
  pick("to", "back mount");
  const [any, top, bottom] = $$("button[aria-pressed]");
  top.click();
  expect(result()).toContain("Kein realistischer Pfad");
  expect($$("button[aria-pressed=true]")[0].textContent).toBe("Oben (Bernstein)");
  $$("button[aria-pressed]")[2].click();
  expect(result()).toContain("Kein realistischer Pfad");
  $$("button[aria-pressed]")[0].click();
  expect(result()).toContain("Kürzester Weg");
  // The buttons are drawn anew on every choice.
  expect(any.isConnected || bottom.isConnected).toBe(false);
});

test("moves without names are called by their ends, or simply a move", () => {
  const { $$, pick } = make();
  pick("from", "mount");
  // With nothing typed the first positions are offered, the unnamed ones among them.
  pick("to", "", 2);
  const rows = $$("#pf-result .atlas-card a").map((a) => a.querySelector("span")!.textContent);
  expect(rows).toEqual(["1. mount", "2. Übergang"]);
});

test("playing the whole path hands over its moves and closes; without a player there is no button", () => {
  const { ui, calls, $, pick, result } = make();
  ui.toggle();
  pick("from", "closed guard");
  pick("to", "back mount");
  $("#pf-result .atlas-btn-primary").click();
  expect(calls.play).toHaveBeenCalledWith([{ type: "t", i: 1, reversed: false }, { type: "t", i: 2, reversed: false }]);
  expect(ui.isOpen()).toBe(false);
  expect(calls.close).not.toHaveBeenCalled();
  // Opened again, it keeps both ends.
  ui.toggle();
  expect(result()).toContain("Kürzester Weg (2 Schritte)");
  const bare = make({ play: false });
  bare.pick("from", "closed guard");
  bare.pick("to", "back mount");
  expect(bare.ui.element.querySelector("#pf-result .atlas-btn-primary")).toBeNull();
});

test("a step's link goes there and closes; its copy button copies, or at least says so, then resets", async () => {
  const { ui, $$, pick } = make();
  ui.toggle();
  pick("from", "closed guard");
  pick("to", "back mount");
  vi.useFakeTimers();
  const write = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("denied"));
  Object.defineProperty(navigator, "clipboard", { value: { writeText: write }, configurable: true });
  const copy = $$("#pf-result .atlas-card button")[0];
  copy.click();
  await vi.waitFor(() => expect(copy.textContent).toBe("Kopiert ✓"));
  expect(write).toHaveBeenCalledWith(`${location.origin}${location.pathname}#t/1`);
  vi.advanceTimersByTime(1400);
  expect(copy.textContent).toBe("Link kopieren");
  copy.click();
  await vi.waitFor(() => expect(copy.textContent).toBe("Kopiert ✓"));
  $$("#pf-result .atlas-card a")[0].click();
  expect(location.hash).toBe("#t/1");
  expect(ui.isOpen()).toBe(false);
});

test("English and Arabic, one step and more, and arrows that follow the reading direction", () => {
  const { $$, pick, result, setLang } = make();
  pick("from", "closed guard");
  pick("to", "back mount");
  setLang("en");
  expect(result()).toContain("Shortest path (2 steps)");
  setLang("ar");
  expect(result()).toContain("(2 خطوات)");
  document.documentElement.dir = "rtl";
  setLang("ar");
  expect($$("#pf-result .atlas-card a")[1].textContent).toContain("mount ← back mount");
  pick("from", "mount");
  expect(result()).toContain("(1 خطوة)");
  setLang("en");
  expect(result()).toContain("Shortest path (1 step)");
});
