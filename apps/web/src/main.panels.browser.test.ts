// A returning visitor who asks for reduced motion, without an address: the side panels, the
// overlays and how they hand over to each other, the coach card with fields left out, and the
// search groups. One boot; the tests run in order.

import { expect, test, vi } from "vitest";
import { $, $$, boot, frame, SETTINGS_KEY, sleep } from "./test/app-harness.ts";

vi.setConfig({ testTimeout: 120_000 });

type Tech = Record<string, unknown>;
const OPTIONAL = ["belt", "giMode", "variantNote", "perspective", "prerequisites", "grip", "timing", "pressure", "rules"];
const only = (tech: Tech, fields: Tech) => { for (const f of OPTIONAL) delete tech[f]; Object.assign(tech, fields); };
const note = { en: "Rules note." };

const { main, viewer } = await boot({
  settings: { helpSeen: true, outfit: "kimono" },
  graph: (g) => {
    const tech = g.techniques as unknown as Record<number, Tech>;
    Object.assign(tech[22], { giMode: ["gi", "nogi"], rules: { whiteBeltGi: true, whiteBeltNoGi: false, asOf: "2026", note } });
    only(tech[387], { perspective: { top: { en: "From on top." } }, rules: { whiteBeltGi: false, whiteBeltNoGi: true, asOf: "", note } });
    only(tech[89], { pressure: { en: "Heavy hips." } });
    only(tech[92], {});
  },
  before: () => {
    localStorage.setItem("bjjatlas.started.v1", "1");
    window.matchMedia = ((q: string) => ({ matches: q.includes("reduce"), media: q })) as unknown as typeof matchMedia;
  },
});
const saved = () => JSON.parse(localStorage.getItem(SETTINGS_KEY)!);
const press = (key: string, target: EventTarget = document.body) =>
  target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
const shown = (id: string) => $(`#${id}`).style.display !== "none";
const sidebar = () => document.body.classList.contains("open");
/** Runs an action that changes the address and waits until the page has followed. */
async function navigates(action: () => void) {
  const done = new Promise((r) => addEventListener("hashchange", r, { once: true }));
  action();
  await done;
}

test("returning without an address: no landing page, the first technique, the unknown outfit put right", () => {
  expect($("#landing-hero").hidden).toBe(true);
  expect(location.hash).toBe("");
  expect(document.title).toContain("Upa Escape");
  expect(saved().outfit).toBe("nogi");
});

test("a new language at the start page keeps the move on screen for after the reload", () => {
  main.page.reload = vi.fn();
  const lang = $<HTMLSelectElement>("#lang");
  lang.value = "de";
  lang.dispatchEvent(new Event("change"));
  expect(JSON.parse(sessionStorage.getItem("bjjatlas.restore.v1")!)).toEqual({ ref: "t/22", panelOpen: false, skipLanding: true });
  sessionStorage.removeItem("bjjatlas.restore.v1");
});

test("with reduced motion the help's OK starts the move at once, without Oss!", () => {
  viewer.playing = false;
  $("#help-btn").click();
  $("#help-ok").click();
  expect(viewer.playing).toBe(true);
  expect($("#oss").hidden).toBe(true);
  viewer.playing = false;
});

test("the quick buttons open course, path finder, studio and about; Escape closes the top one and hands focus back", () => {
  const cases: [string, () => boolean][] = [
    ["fund-quick-btn", () => shown("fundamentals-panel")],
    ["pf-quick-btn", () => shown("pathfinder-panel")],
    ["studio-quick-btn", () => shown("studio-gallery-panel")],
    ["about-project-btn", () => !$("#about-project-overlay").hidden],
  ];
  for (const [id, isOpen] of cases) {
    // "About" lives in the ⚙ popover, which has to be open to reach it (and to take the focus back).
    if (id === "about-project-btn") $("#settings-btn").click();
    $(`#${id}`).click();
    expect(isOpen()).toBe(true);
    press("Escape");
    expect(isOpen()).toBe(false);
    expect(document.activeElement!.id).toBe(id);
  }
  expect(document.body.classList.contains("fund-open")).toBe(false);
  $("#menu").click();
  expect(sidebar()).toBe(true);
  press("Escape");
  expect(sidebar()).toBe(false);
  press("Escape"); // nothing open: nothing happens
  press("x");
});

test("a panel's own close button and a second press of its button hand focus back too", () => {
  $("#fund-quick-btn").click();
  expect(document.body.classList.contains("fund-open")).toBe(true);
  $("#fundamentals-panel .atlas-close-btn").click();
  expect(document.activeElement!.id).toBe("fund-quick-btn");
  $("#pf-quick-btn").click();
  expect(document.body.classList.contains("pf-open")).toBe(true);
  $("#pathfinder-panel .atlas-close-btn").click();
  expect(document.activeElement!.id).toBe("pf-quick-btn");
  $("#studio-quick-btn").click();
  $("#studio-close-btn").click();
  expect(document.activeElement!.id).toBe("studio-quick-btn");
});

test("on a wide screen a panel lets the layout settle, then the 3D view is resized", async () => {
  Object.defineProperty(window, "innerWidth", { value: 1280, configurable: true });
  const resized = new Promise((r) => addEventListener("resize", r, { once: true }));
  $("#fund-quick-btn").click();
  await resized;
  $("#fund-quick-btn").click();
  delete (window as { innerWidth?: number }).innerWidth;
});

test("the ⋯ menu: Escape or a click elsewhere closes it; its items open path finder and studio and switch the balance", () => {
  const menu = $("#atlas-more-menu");
  const more = $("#atlas-more-btn");
  more.click();
  expect(menu.hidden).toBe(false);
  expect(more.getAttribute("aria-expanded")).toBe("true");
  press("Escape");
  expect(menu.hidden).toBe(true);
  // (The ⋯ button is only shown on narrow screens, so here it cannot take the focus.)
  more.click();
  menu.click(); // inside: stays
  expect(menu.hidden).toBe(false);
  document.body.click();
  expect(menu.hidden).toBe(true);
  more.click();
  more.click();
  expect(menu.hidden).toBe(true);
  const items = () => $$<HTMLButtonElement>("#atlas-more-menu button");
  more.click();
  items()[0].click();
  expect(menu.hidden).toBe(true);
  expect(shown("pathfinder-panel")).toBe(true);
  press("Escape");
  more.click();
  items()[1].click();
  expect(shown("studio-gallery-panel")).toBe(true);
  press("Escape");
  const before = saved().balance;
  more.click();
  items()[2].click();
  expect(saved().balance).toBe(!before);
});

test("the studio closes on a click beside it, not inside it or on its buttons", () => {
  document.body.click(); // closed: nothing to do
  $("#studio-quick-btn").click();
  $("#studio-gallery-panel").click();
  expect(shown("studio-gallery-panel")).toBe(true);
  $("#atlas-more-btn").click();
  expect(shown("studio-gallery-panel")).toBe(true);
  $("#atlas-more-btn").click();
  document.body.click();
  expect(shown("studio-gallery-panel")).toBe(false);
  expect(document.activeElement!.id).toBe("studio-quick-btn");
});

test("the landing page's buttons open the course, the techniques, or just the 3D view", () => {
  $("#landing-course-btn").click();
  expect(shown("fundamentals-panel")).toBe(true);
  $("#landing-explore-btn").click();
  expect(shown("fundamentals-panel")).toBe(false);
  expect(sidebar()).toBe(true);
  $("#landing-viewer-btn").click();
  expect(sidebar()).toBe(false);
});

test("jumps from the overlays: a course row, a studio card, the start of a path", async () => {
  $("#fund-quick-btn").click();
  await navigates(() => $$("#fundamentals-panel .atlas-card button:not([aria-label])")[1].click());
  expect(location.hash).toBe("#t/387");
  $("#studio-quick-btn").click();
  await navigates(() => $$("#studio-gallery-panel button.atlas-card")[0].click());
  expect(location.hash).toBe("#t/22");
  $("#pf-quick-btn").click();
  await navigates(() => $$("#pf-result a")[0].click());
  expect(location.hash).toBe("#p/68");
});

test("a whole path played: its first move, then the next one when the move ends; the lock is named", async () => {
  $("#pf-quick-btn").click();
  expect($$("#pf-result .kind").map((k) => k.textContent)).toContain("Würger");
  await navigates(() => $("#pf-result .atlas-btn-primary").click());
  expect(location.hash).toBe("#t/425");
  expect(shown("pathfinder-panel")).toBe(false);
  viewer.playing = true;
  await navigates(() => viewer.onFrame(frame({ time: viewer.last, last: viewer.last })));
  expect(location.hash).toBe("#t/757");
  // Any other jump drops the rest of the path.
  await navigates(() => { location.hash = "#t/22"; });
});

test("the coach card: belt, gi and no-gi, the rules, and the next course move", async () => {
  const body = () => $("#panel-body");
  expect(body().querySelector(".atlas-pill.active")).not.toBeNull();
  expect(body().textContent).toContain("Gi / No-Gi");
  expect(body().textContent).toContain("✓ Gi · ✗ No-Gi");
  expect(body().textContent).toContain("2026");
  await navigates(() => $("#panel-body .atlas-btn-primary").click());
  expect(location.hash).toBe("#t/387");
});

test("the coach card with fields left out: only what is there is shown", async () => {
  // 387: no belt, no gi line; details with only the top's view; rules without a date.
  expect($("#panel-body .atlas-pill.active")).toBeNull();
  expect($$("#panel-body .atlas-accordion")).toHaveLength(3);
  expect($("#panel-body .atlas-accordion-body").textContent).toBe("Oben: From on top.");
  expect($("#panel-body").textContent).toContain("✗ Gi · ✓ No-Gi");
  // 89: details with only the pressure, no rules.
  await navigates(() => { location.hash = "#t/89"; });
  expect($$("#panel-body .atlas-accordion")).toHaveLength(2);
  expect($("#panel-body .atlas-accordion-body").textContent).toContain("Heavy hips.");
  // 92: no details at all; 115, the last course move, has no next one.
  await navigates(() => { location.hash = "#t/92"; });
  expect($$("#panel-body .atlas-accordion")).toHaveLength(1);
  await navigates(() => { location.hash = "#t/115"; });
  expect($("#panel-body .atlas-btn-primary")).toBeNull();
});

test("search groups: course only, no positions, and suggestions when nothing is found", () => {
  const search = $<HTMLInputElement>("#search");
  const type = (q: string) => { search.value = q; search.dispatchEvent(new Event("input")); };
  const groups = () => $$("#panel-body .eyebrow").map((e) => e.textContent);
  type("Konter");
  expect(groups()).toHaveLength(1);
  type("shrimp");
  expect(groups()).toHaveLength(2);
  type("zzzqqqxx");
  $$<HTMLButtonElement>("#panel-body .chips button")[0].click();
  expect(search.value).toBe("Würger");
  expect(groups()).toHaveLength(3);
  type("");
});

test("'/' opens the panel and puts the cursor in the search box, except while typing", async () => {
  press("/");
  expect(sidebar()).toBe(true);
  await sleep(80);
  expect(document.activeElement!.id).toBe("search");
  press("/", $("#search"));
  $("#panel-close").click();
});

test("unnamed moves are called by their ends (read right to left in Arabic), between unnamed ends simply a move", async () => {
  document.documentElement.dir = "rtl";
  await navigates(() => { location.hash = "#t/1"; });
  expect($("#title").textContent).toContain(" ← ");
  document.documentElement.dir = "ltr";
  await navigates(() => { location.hash = "#t/1396"; });
  expect($("#title").textContent).toBe("Bewegung");
});

test("the balance button and the outfit apply and are remembered", () => {
  const before = saved().balance;
  $("#cog-quick-btn").click();
  expect(saved().balance).toBe(!before);
  expect($("#cog-quick-btn").getAttribute("aria-pressed")).toBe(String(!before));
  $('#outfit [data-value="gi"]').click();
  expect(viewer.outfit).toBe("gi");
  expect(saved().outfit).toBe("gi");
});
