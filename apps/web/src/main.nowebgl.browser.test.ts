// Without WebGL (?nowebgl=1): a direct link to a course move whose studio render has its own
// video, opened right after a language switch that left the panel open, by a visitor who
// has not seen the how-to-use card yet.

import { expect, test, vi } from "vitest";
import { $, $$, boot, go } from "./test/app-harness.ts";

vi.setConfig({ testTimeout: 120_000 });

const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
await boot({
  search: "?nowebgl=1",
  hash: "t/92",
  settings: { helpSeen: false },
  before: () => sessionStorage.setItem("bjjatlas.restore.v1", JSON.stringify({ ref: "t/92", panelOpen: true })),
});
const press = (key: string) => document.body.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
const open = () => document.body.classList.contains("open");

test("the boot: a warning, the 3D controls off, the panel still open, the move on the stage", () => {
  expect(warn).toHaveBeenCalledWith("3D viewer disabled via ?nowebgl=1 test flag.");
  expect($<HTMLButtonElement>("#cog-quick-btn").disabled).toBe(true);
  expect($<HTMLButtonElement>("#fighters-btn").disabled).toBe(true);
  expect($(".player").style.display).toBe("none");
  expect(open()).toBe(true);
  expect($("#stage-fallback").textContent).toContain("#t/92");
  expect($("#fb-watch-btn").textContent).toBe("▶ Video ansehen");
});

test("the direct-link hint opens the help; its OK starts nothing without 3D", () => {
  expect($("#direct-link-hint").style.display).toBe("inline-flex");
  $("#dlh-help").click();
  expect($("#help").hidden).toBe(false);
  $("#help-ok").click();
  expect($("#help").hidden).toBe(true);
  expect($("#oss").hidden).toBe(true);
});

test("the stage card opens the details in the panel, and the path finder", () => {
  $("#panel-close").click();
  expect(open()).toBe(false);
  $("#fb-details-btn").click();
  expect(open()).toBe(true);
  $("#fb-path-btn").click();
  expect($("#pathfinder-panel").style.display).toBe("flex");
  expect(open()).toBe(false);
  press("Escape");
  expect($("#pathfinder-panel").style.display).toBe("none");
});

test("without 3D, play, the arrows, a step and the fighters' done button change nothing", () => {
  const title = $("#title").textContent;
  $("#play").click();
  press("ArrowLeft");
  press("ArrowRight");
  $("#menu").click();
  $$("ol.steps li")[0].click();
  $("#cz-done").click();
  expect($("#title").textContent).toBe(title);
  expect(document.body.classList.contains("studio")).toBe(false);
});

test("rows show the studio picture of their move, or a dot", () => {
  expect($$<HTMLImageElement>("#panel-body img").some((img) => (img.getAttribute("src") ?? "").startsWith("studio/"))).toBe(true);
  $$<HTMLButtonElement>(".tabs button")[2].click();
  expect($$("#panel-body .rows span").some((s) => s.textContent === "·")).toBe(true);
  $$<HTMLButtonElement>(".tabs button")[0].click();
});

test("a position has no studio picture; an invalid address offers a valid move and the path finder", async () => {
  await go("p/0");
  expect($("#stage-fallback").textContent).not.toContain("#t/");
  await go("t/999999");
  expect($("#stage-fallback").textContent).toContain("Ungültiger Techniklink");
  $("#fb-open-path-invalid").click();
  expect($("#pathfinder-panel").style.display).toBe("flex");
  press("Escape");
  $("#fb-open-valid").click();
  await vi.waitFor(() => expect(location.hash).toBe("#t/94"));
});
