// Dialogs: Grundkurs (incl. one full quiz run), Pfad (A → B), Studio (card → 3D), Einstellungen, About.
// Each: close via ×, Escape, click outside; focus returns to the trigger.
// Grundkurs and Pfad are side panels next to the 3D stage (it shrinks for them on desktop): a click on the
// stage is meant to work the 3D view, so they stay open. Studio is a modal overlay and Einstellungen a popover: they close.
import { writeFileSync } from "node:fs";
import { test, expect, openApp, errorsOnly, type Log } from "./fixtures";
import type { Page } from "@playwright/test";

type D = { name: string; trigger: string; panel: string; close: string; mobileTrigger?: string; outside: "closes" | "stays"; modal?: boolean };
const DIALOGS: D[] = [
  { name: "Grundkurs", trigger: "#fund-quick-btn", panel: "#fundamentals-panel", close: "#fundamentals-panel .atlas-close-btn", outside: "stays" },
  { name: "Pfad", trigger: "#pf-quick-btn", panel: "#pathfinder-panel", close: "#pathfinder-panel .atlas-close-btn", mobileTrigger: "Pfad", outside: "stays" },
  { name: "Studio", trigger: "#studio-quick-btn", panel: "#studio-gallery-panel", close: "#studio-close-btn", mobileTrigger: "Studio", outside: "closes", modal: true },
  { name: "Einstellungen", trigger: "#settings-btn", panel: "#settings", close: "", outside: "closes" },
];
const results: Record<string, unknown> = {};

async function openDialog(page: Page, d: D, mobile: boolean) {
  if (mobile && d.mobileTrigger) {
    await page.locator("#atlas-more-btn").click();
    await page.locator("#atlas-more-menu [role=menuitem]", { hasText: d.mobileTrigger }).click();
    return "#atlas-more-btn";
  }
  await page.locator(d.trigger).click();
  return d.trigger;
}

for (const d of DIALOGS) {
  test(`${d.name}: close via ×, Escape, outside click; focus returns`, async ({ page, logs }, info) => {
    const mobile = info.project.name === "mobile";
    await openApp(page, "t/94");
    const r: Record<string, unknown> = {};
    // ×
    let trig = await openDialog(page, d, mobile);
    await expect(page.locator(d.panel)).toBeVisible();
    r.role = await page.locator(d.panel).getAttribute("role");
    r.ariaModal = await page.locator(d.panel).getAttribute("aria-modal");
    r.focusInsideAfterOpen = await page.evaluate((sel) => document.querySelector(sel)?.contains(document.activeElement) ?? false, d.panel);
    if (d.close) {
      await page.locator(d.close).click();
      r.closeX = await page.locator(d.panel).isHidden();
      r.focusAfterX = await page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName);
    }
    // Escape
    trig = await openDialog(page, d, mobile);
    await page.keyboard.press("Escape");
    r.closeEsc = await page.locator(d.panel).isHidden();
    r.focusAfterEsc = await page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName);
    // outside click (top-left corner of the stage, away from the panel)
    if (await page.locator(d.panel).isHidden()) await openDialog(page, d, mobile);
    // a point on the stage that is outside the dialog and its trigger
    const pt = await page.evaluate((sel) => {
      const panel = document.querySelector(sel)!;
      for (const [fx, fy] of [[0.5, 0.45], [0.5, 0.3], [0.85, 0.5], [0.15, 0.5], [0.5, 0.15], [0.01, 0.5], [0.99, 0.5]]) {
        const x = Math.round(innerWidth * fx), y = Math.round(innerHeight * fy);
        const e = document.elementFromPoint(x, y);
        if (e && !panel.contains(e) && !e.closest("button, a, input, select")) return { x, y, el: e.id || e.tagName };
      }
      return null;
    }, d.panel);
    r.outsidePoint = pt;
    if (pt) await page.mouse.click(pt.x, pt.y);
    r.closeOutside = await page.locator(d.panel).isHidden();
    results[`${info.project.name}:${d.name}`] = { trigger: trig, ...r };
    writeFileSync(`results/dialogs-${info.project.name}-${d.name}.json`, JSON.stringify(r, null, 2));
    if (d.close) expect.soft(r.closeX, "× closes").toBe(true);
    if (d.close) expect.soft(r.focusAfterX, "focus back after ×").toBe(trig.replace("#", ""));
    expect.soft(r.closeEsc, "Escape closes").toBe(true);
    expect.soft(r.focusAfterEsc, "focus back after Escape").toBe(trig.replace("#", ""));
    if (pt) expect.soft(r.closeOutside, d.outside === "closes" ? "outside click closes" : "side panel stays open on a stage click").toBe(d.outside === "closes");
    else info.annotations.push({ type: "untestable", description: `${d.name}: no free point outside the dialog on this screen` });
    if (d.close) expect.soft(r.focusInsideAfterOpen, "focus moves into the dialog when it opens").toBe(true);
    if (d.modal) expect.soft(r.ariaModal, "modal overlay says aria-modal").toBe("true");
    expect.soft(r.role, "role=dialog").toBe("dialog");
    expect(errorsOnly(logs)).toEqual([]);
  });
}

test("Grundkurs: course list, a course item opens 3D, quiz played once to the end", async ({ page, logs }) => {
  await openApp(page, "t/94");
  await page.locator("#fund-quick-btn").click();
  const panel = page.locator("#fundamentals-panel");
  await expect(panel).toBeVisible();
  const tabs = panel.locator(".atlas-tab");
  await expect(tabs).toHaveCount(2);
  // quiz
  await tabs.nth(1).click();
  let answered = 0, guard = 0;
  const q: { situation: string; options: string[]; feedback: string }[] = [];
  while (guard++ < 40) {
    const opts = panel.locator(".atlas-quiz-opt:not([disabled])");
    if ((await opts.count()) === 0) break;
    const situation = await panel.evaluate((p) => {
      let e = p.querySelector(".atlas-quiz-opt")?.previousElementSibling;
      while (e && e.classList.contains("atlas-quiz-opt")) e = e.previousElementSibling;
      return e?.textContent ?? "";
    });
    const options = await panel.locator(".atlas-quiz-opt").allTextContents();
    await opts.first().click();
    answered++;
    const feedback = (await panel.locator(".atlas-quiz-feedback").textContent()) ?? "";
    q.push({ situation: situation.slice(0, 160), options, feedback: feedback.slice(0, 200) });
    const next = panel.locator("button.atlas-btn-secondary, button.atlas-btn-primary").filter({ hasText: /Nächste|Ergebnis/ });
    if ((await next.count()) === 0) break;
    await next.last().click();
  }
  writeFileSync("results/quiz-run.json", JSON.stringify({ answered, q }, null, 2));
  expect(answered).toBeGreaterThan(3);
  await expect(panel).toContainText(/richtig/);
  // back to the course, open first item in 3D
  await tabs.nth(0).click();
  const open3d = panel.locator("button", { hasText: /In 3D|3D/ });
  if (await open3d.count()) { await open3d.first().click(); await expect(page).toHaveURL(/#t\/22$/); }
  expect(errorsOnly(logs)).toEqual([]);
});

test("Pfad: A → B computes a route and can play it", async ({ page, logs }, info) => {
  await openApp(page, "t/94");
  if (info.project.name === "mobile") { await page.locator("#atlas-more-btn").click(); await page.locator("#atlas-more-menu [role=menuitem]", { hasText: "Pfad" }).click(); }
  else await page.locator("#pf-quick-btn").click();
  const panel = page.locator("#pathfinder-panel");
  await expect(panel).toBeVisible();
  await page.locator("#pf-from-input").fill("mount");
  await page.locator("#pf-from-list > *").first().click();
  await page.locator("#pf-to-input").fill("closed guard");
  await page.locator("#pf-to-list > *").first().click();
  await expect(page.locator("#pf-result")).not.toBeEmpty();
  const text = await page.locator("#pf-result").innerText();
  writeFileSync(`results/path-${info.project.name}.txt`, text);
  expect(text).not.toMatch(/undefined|NaN|null/);
  const play = page.locator("#pf-result button.atlas-btn-primary").first();
  if (await play.count()) { await play.click(); await expect(page).toHaveURL(/#t\/\d+/); }
  expect(errorsOnly(logs)).toEqual([]);
});

test("Studio: card opens the technique in 3D", async ({ page, logs }, info) => {
  await openApp(page, "t/94");
  if (info.project.name === "mobile") { await page.locator("#atlas-more-btn").click(); await page.locator("#atlas-more-menu [role=menuitem]", { hasText: "Studio" }).click(); }
  else await page.locator("#studio-quick-btn").click();
  const panel = page.locator("#studio-gallery-panel");
  await expect(panel).toBeVisible();
  const cards = panel.locator("button.atlas-card");
  expect(await cards.count()).toBe(12);
  const broken = await panel.evaluate(async (p) => {
    const imgs = [...p.querySelectorAll("img")] as HTMLImageElement[];
    imgs.forEach((i) => (i.loading = "eager"));
    await Promise.all(imgs.map((i) => (i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; }))));
    return imgs.filter((i) => !i.naturalWidth).map((i) => i.src);
  });
  expect(broken).toEqual([]);
  await cards.nth(2).click();
  await expect(panel).toBeHidden();
  await expect(page).toHaveURL(/#t\/\d+/);
  await expect(page.locator("#thumbs .thumb").first()).toBeVisible();
  expect(errorsOnly(logs)).toEqual([]);
});

test("Einstellungen: every option toggled once without errors", async ({ page, logs }) => {
  await openApp(page, "t/458");
  await page.locator("#settings-btn").click();
  const settings = page.locator("#settings");
  await expect(settings).toBeVisible();
  const segs = settings.locator(".seg button");
  const n = await segs.count();
  // a disabled button (outfit while the look is wood or hologram) is skipped: that state has its own test
  for (let k = 0; k < n; k++) { if (await segs.nth(k).isDisabled()) continue; await segs.nth(k).click(); await page.waitForTimeout(120); if (await settings.isHidden()) await page.locator("#settings-btn").click(); }
  const opts = settings.locator("#options button, #options input");
  const m = await opts.count();
  for (let k = 0; k < m; k++) { await opts.nth(k).click().catch(() => {}); await page.waitForTimeout(80); if (await settings.isHidden()) await page.locator("#settings-btn").click(); }
  writeFileSync("results/settings-toggled.json", JSON.stringify({ segButtons: n, optionControls: m, saved: await page.evaluate(() => localStorage.getItem("bjj3d.settings.v2")) }, null, 2));
  expect(n).toBeGreaterThan(10);
  expect(errorsOnly(logs)).toEqual([]);
});

test("About dialog opens from settings and closes", async ({ page, logs }) => {
  await openApp(page, "t/94");
  await page.locator("#settings-btn").click();
  await page.locator("#about-project-btn").click();
  await expect(page.locator("#about-project-overlay")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#about-project-overlay")).toBeHidden();
  expect(errorsOnly(logs)).toEqual([]);
});

test("opening help from the settings closes the settings popover", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "desktop only");
  await openApp(page, "t/94");
  await page.locator("#settings-btn").click();
  await expect(page.locator("#settings")).toBeVisible();
  await page.locator("#help-btn").click();
  await expect(page.locator(".help")).toBeVisible();
  await expect(page.locator("#settings")).toBeHidden();
});

test("jumping from a studio card returns focus to the studio button", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "desktop only");
  await openApp(page, "t/94");
  await page.locator("#studio-quick-btn").click();
  await page.locator("#studio-gallery-panel img").first().click();
  await expect(page.locator("#studio-gallery-panel")).toBeHidden();
  expect(await page.evaluate(() => document.activeElement?.id)).toBe("studio-quick-btn");
});

test("the outfit switch is only active for the look it changes (solid)", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "desktop only");
  await openApp(page, "t/94");
  await page.locator("#settings-btn").click();
  await page.locator("#look button").nth(1).click(); // wood
  await expect(page.locator("#outfit button").first()).toBeDisabled();
  await page.locator("#look button").nth(0).click(); // solid
  await expect(page.locator("#outfit button").first()).toBeEnabled();
});

// QA Q-01: one right answer is not mastery; right again in a second run is.
test("quiz: a technique is mastered only after right answers in two runs", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "desktop only");
  const { QUIZ_QUESTIONS } = await import("../../apps/web/src/quizData.ts");
  const right = new Set(QUIZ_QUESTIONS.de.map((q) => q.options[q.correct].text));
  await openApp(page, "t/94");
  await page.locator("#fund-quick-btn").click();
  const panel = page.locator("#fundamentals-panel");
  await panel.locator(".atlas-tab").nth(1).click();
  const playRun = async () => {
    for (let guard = 0; guard < 20; guard++) {
      const opts = panel.locator(".atlas-quiz-opt:not([disabled])");
      if ((await opts.count()) === 0) break;
      const texts = await opts.allTextContents();
      await opts.nth(Math.max(0, texts.findIndex((x) => right.has(x.trim())))).click();
      const next = panel.locator("button").filter({ hasText: /Nächste|Ergebnis/ });
      if ((await next.count()) === 0) break;
      await next.last().click();
    }
  };
  const mastered = () => page.evaluate(() => JSON.parse(localStorage.getItem("bjjatlas.grundkurs.mastered.v2") ?? "[]").length);
  await playRun();
  expect(await mastered(), "after one run").toBe(0);
  await panel.locator("button", { hasText: "Nochmal" }).click();
  await playRun();
  expect(await mastered(), "after two runs").toBe(QUIZ_QUESTIONS.de.length);
});
