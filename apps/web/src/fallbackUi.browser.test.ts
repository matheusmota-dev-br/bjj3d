// The stage's fallback card (loading, invalid link, no WebGL) and the direct-link hint, on their own.

import { afterEach, expect, test, vi } from "vitest";
import { createDirectLinkHint, createStageFallback, dismissDirectHint, isDirectHintDismissed } from "./fallbackUi.ts";

afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); localStorage.clear(); document.body.replaceChildren(); });

const make = (lang = "de") => {
  const calls = { details: vi.fn(), path: vi.fn(), valid: vi.fn() };
  const f = createStageFallback({ getLang: () => lang, onOpenDetails: calls.details, onOpenPath: calls.path, onOpenValid: calls.valid });
  document.body.append(f.element);
  return { f, calls, $: (s: string) => f.element.querySelector<HTMLElement>(s)! };
};

test("loading, then hidden", () => {
  const { f } = make();
  f.showLoading();
  expect(f.element.style.display).toBe("flex");
  expect(f.element.textContent).toContain("Wird geladen…");
  f.hide();
  expect(f.element.style.display).toBe("none");
});

test("an invalid link names itself in each of the three languages, and offers a way on", () => {
  for (const [lang, title, sub] of [["de", "Ungültiger Techniklink", "„#t/x“"], ["ar", "رابط تقنية غير صالح", "«#t/x»"], ["pl", "Invalid technique link", "\"#t/x\""]]) {
    const { f, calls, $ } = make(lang);
    f.showInvalid("#t/x");
    expect(f.element.textContent).toContain(title);
    expect(f.element.textContent).toContain(sub);
    $("#fb-open-valid").click();
    $("#fb-open-path-invalid").click();
    expect(calls.valid).toHaveBeenCalledOnce();
    expect(calls.path).toHaveBeenCalledOnce();
  }
});

test("no WebGL, a move with its own video: the video button plays it in place", () => {
  const { f, calls, $ } = make();
  f.showNoWebGL({ transitionIndex: 92, title: "Armbar", endsText: "closed guard → armbar" });
  expect(f.element.textContent).toContain("#t/92");
  expect(f.element.textContent).toContain("closed guard → armbar");
  expect($("#fb-watch-btn").textContent).toBe("▶ Video ansehen");
  expect($("#fb-show-demo-video").textContent).toBe("▶ Video starten");
  $("#fb-watch-btn").click();
  expect($("#fb-media-slot video").getAttribute("src")).toBe("studio/axis_jj_mpfb2_armbar_demo.mp4");
  expect($("#fb-media-slot").textContent).toContain("Technik-Demo");
  $("#fb-details-btn").click();
  $("#fb-path-btn").click();
  expect(calls.details).toHaveBeenCalledOnce();
  expect(calls.path).toHaveBeenCalledOnce();
});

test("no WebGL, a move with only an image: the image first, the general demo on request", () => {
  const { f, $ } = make("en");
  f.showNoWebGL({ transitionIndex: 22, title: "Upa", endsText: "" });
  expect($("#fb-watch-btn").textContent).toBe("▶ View Studio Render");
  expect($("#fb-media-slot img").getAttribute("src")).toBe("studio/upa.webp");
  const scroll = vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(() => {});
  $("#fb-watch-btn").click();
  expect(scroll).toHaveBeenCalledOnce();
  $("#fb-show-demo-video").click();
  expect($("#fb-media-slot").textContent).toContain("General Demo (Armbar)");
});

test("no WebGL, nothing of its own (or not a move at all): a note, and the general demo", () => {
  const { f, $ } = make("ar");
  f.showNoWebGL({ transitionIndex: null, title: "Mount", endsText: "" });
  expect(f.element.textContent).not.toContain("#t/");
  expect($("#fb-media-slot").textContent).toContain("لا توجد صورة");
  $("#fb-watch-btn").click();
  expect($("#fb-media-slot video")).not.toBeNull();
  f.showNoWebGL({ transitionIndex: 5, title: "x", endsText: "" });
  expect($("#fb-watch-btn").textContent).toBe("▶ عرض عام (Armbar)");
});

test("the direct-link hint sits above the player, hides by itself, and stays away once skipped", () => {
  vi.useFakeTimers();
  const onOpenHelp = vi.fn();
  const h = createDirectLinkHint({ getLang: () => "de", onOpenHelp });
  document.body.append(h.element);
  // Without a player on the page it keeps its place.
  h.show();
  expect(h.element.style.bottom).toBe("116px");
  const player = document.body.appendChild(document.createElement("div"));
  player.className = "player";
  player.style.cssText = "position:fixed;bottom:0;height:100px;width:10px";
  h.show();
  expect(h.element.style.bottom).toBe("108px");
  vi.advanceTimersByTime(5000);
  expect(h.element.style.display).toBe("none");
  h.hide();
  h.show();
  h.element.querySelector<HTMLElement>("#dlh-help")!.click();
  expect(onOpenHelp).toHaveBeenCalledOnce();
  expect(h.element.style.display).toBe("none");
  h.show();
  h.element.querySelector<HTMLElement>("#dlh-skip")!.click();
  expect(h.isDismissed()).toBe(true);
  h.show();
  expect(h.element.style.display).toBe("none");
});

test("storage that cannot be read or written: the hint is simply not remembered", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("denied"); });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("denied"); });
  dismissDirectHint();
  expect(isDirectHintDismissed()).toBe(false);
});
