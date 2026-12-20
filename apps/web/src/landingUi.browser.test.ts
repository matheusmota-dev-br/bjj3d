// The landing page and the "about" dialog, on their own.

import { afterEach, expect, test, vi } from "vitest";
import { createLandingUi } from "./landingUi.ts";

afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); document.body.replaceChildren(); document.body.className = ""; });

const make = (lang = "de", withBefore = true) => {
  const calls = { course: vi.fn(), explore: vi.fn(), viewer: vi.fn(), before: vi.fn() };
  const ui = createLandingUi({
    getLang: () => lang as never,
    onStartCourse: calls.course,
    onExploreTechniques: calls.explore,
    onDismissToViewer: calls.viewer,
    ...(withBefore ? { onBeforeOpenAbout: calls.before } : {}),
  });
  return { ui, calls, $: (s: string) => ui.heroElement.querySelector<HTMLElement>(s)! };
};

test("the lead counts what the data holds, in the reader's numbers", () => {
  const de = make("de").ui;
  const lead = () => de.heroElement.querySelector(".atlas-hero-lead")!.textContent!;
  expect(lead()).not.toContain("Positionen");
  de.setCounts({ positions: 1234, transitions: 5678 });
  expect(lead()).toContain("1.234 Positionen, 5.678 Übergänge");
  const en = make("en").ui;
  en.setCounts({ positions: 1234, transitions: 5678 });
  expect(en.heroElement.textContent).toContain("1,234 positions, 5,678 transitions");
  const ar = make("ar").ui;
  expect(ar.heroElement.dir).toBe("rtl");
  expect(ar.aboutOverlayElement.dir).toBe("rtl");
  ar.setCounts({ positions: 1234, transitions: 5678 });
  expect(ar.heroElement.textContent).toContain("1,234 وضعية");
});

test("each way out hides the page, remembers the visit, and says where to go", () => {
  const { ui, calls, $ } = make();
  for (const [id, call] of [["#landing-course-btn", calls.course], ["#landing-explore-btn", calls.explore], ["#landing-viewer-btn", calls.viewer]] as const) {
    ui.showHero();
    expect(ui.isHeroVisible()).toBe(true);
    expect(document.body.classList.contains("landing-visible")).toBe(true);
    $(id).click();
    expect(call).toHaveBeenCalledOnce();
    expect(ui.isHeroVisible()).toBe(false);
    expect(document.body.classList.contains("landing-visible")).toBe(false);
  }
  expect(localStorage.getItem("bjjatlas.started.v1")).toBe("1");
});

test("a visit that cannot be stored still leaves the page", () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("denied"); });
  const { ui } = make();
  ui.showHero();
  ui.hideHero();
  expect(ui.isHeroVisible()).toBe(false);
});

test("\"about\" scrolls to the section on the page, or opens the dialog when the page is not shown", () => {
  const { ui, calls, $ } = make();
  // Not on the page: the dialog.
  $("#landing-about-btn").click();
  expect(ui.isAboutOpen()).toBe(true);
  expect(calls.before).toHaveBeenCalledOnce();
  ui.closeAbout();
  // On the page: the section scrolls into view.
  document.body.append(ui.heroElement);
  const scroll = vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(() => {});
  $("#landing-about-btn").click();
  expect(scroll).toHaveBeenCalledOnce();
  expect(ui.isAboutOpen()).toBe(false);
});

test("the about dialog toggles, closes from its button and from a click beside it, not inside", () => {
  const { ui } = make("en", false);
  document.body.append(ui.aboutOverlayElement);
  ui.toggleAbout();
  expect(ui.isAboutOpen()).toBe(true);
  ui.aboutOverlayElement.querySelector<HTMLElement>(".atlas-about-modal")!.click();
  expect(ui.isAboutOpen()).toBe(true);
  ui.aboutOverlayElement.click();
  expect(ui.isAboutOpen()).toBe(false);
  ui.openAbout();
  ui.aboutOverlayElement.querySelector<HTMLElement>("#about-close-btn")!.click();
  expect(ui.isAboutOpen()).toBe(false);
  ui.openAbout();
  ui.toggleAbout();
  expect(ui.isAboutOpen()).toBe(false);
});

test("the page's style is added once, however many pages are made", () => {
  make();
  make();
  expect(document.querySelectorAll("#atlas-landing-style")).toHaveLength(1);
});
