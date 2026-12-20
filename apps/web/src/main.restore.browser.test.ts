// Back from a language switch on the start page: the page reloaded without an address, and a
// note in sessionStorage says which move was on screen and that the panel was open. On top:
// WebGL that cannot start, and storage that refuses to say whether this is a first visit.

import { expect, test, vi } from "vitest";
import { $, boot } from "./test/app-harness.ts";

vi.setConfig({ testTimeout: 120_000 });

const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
await boot({
  search: "",
  settings: { helpSeen: true },
  before: () => {
    sessionStorage.setItem("bjjatlas.restore.v1", JSON.stringify({ ref: "t/387", panelOpen: true, skipLanding: true }));
    // No WebGL: every canvas refuses its context.
    HTMLCanvasElement.prototype.getContext = () => null;
    const getItem = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key: string) {
      if (key === "bjjatlas.started.v1") throw new Error("denied");
      return getItem.call(this, key);
    };
  },
});

test("the move on screen before comes back, and the panel stays open", async () => {
  await vi.waitFor(() => expect(location.hash).toBe("#t/387"));
  await vi.waitFor(() => expect(document.title).toContain("Shrimp"));
  expect(document.body.classList.contains("open")).toBe(true);
  expect(sessionStorage.getItem("bjjatlas.restore.v1")).toBeNull();
});

test("WebGL that cannot start: a warning, the 3D controls off, the stage explains", () => {
  expect(warn.mock.calls.some(([m]) => String(m).includes("3D viewer unavailable (WebGL failed)"))).toBe(true);
  expect($<HTMLButtonElement>("#cog-quick-btn").disabled).toBe(true);
  expect($<HTMLButtonElement>("#fighters-btn").disabled).toBe(true);
  expect($("#stage-fallback").textContent).toContain("3D nicht verfügbar");
});

test("the note skips the landing page, though the visit itself could not be read", () => {
  expect($("#landing-hero").hidden).toBe(true);
});
