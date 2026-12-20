// Screenshots of every main state, desktop + mobile, DE + AR -> qa/screenshots/states/.
import { mkdirSync } from "node:fs";
import { test, openApp } from "./fixtures";
import type { Page } from "@playwright/test";

mkdirSync("screenshots/states", { recursive: true });
const more = async (p: Page, label: RegExp) => { await p.locator("#atlas-more-btn").click(); await p.locator("#atlas-more-menu [role=menuitem]", { hasText: label }).click(); };
const STATES: [string, string, (p: Page, mobile: boolean) => Promise<void>][] = [
  ["01-main", "t/458", async (p) => { await p.evaluate(() => { const v = (window as any).viewer; v.playing = false; v.time = v.last * 0.6; }); }],
  ["02-sidebar", "t/458", async (p) => { await p.locator("#menu").click(); }],
  ["03-sidebar-submissions", "t/458", async (p) => { await p.locator("#menu").click(); await p.locator("#panel-body .tabs button").nth(1).click(); }],
  ["04-search-none", "t/458", async (p) => { await p.locator("#menu").click(); await p.locator("#search").fill("xyzqwv"); }],
  ["05-grundkurs", "t/94", async (p) => { await p.locator("#fund-quick-btn").click(); }],
  ["06-quiz", "t/94", async (p) => { await p.locator("#fund-quick-btn").click(); await p.locator("#fundamentals-panel .atlas-tab").nth(1).click(); await p.locator(".atlas-quiz-opt").first().click(); }],
  ["07-pfad", "t/94", async (p, m) => { if (m) await more(p, /Pfad|Path|المسار|⇄/); else await p.locator("#pf-quick-btn").click(); await p.locator("#pf-from-input").fill("mount"); await p.locator("#pf-from-list > *").first().click(); await p.locator("#pf-to-input").fill("back"); await p.locator("#pf-to-list > *").first().click(); }],
  ["08-studio", "t/94", async (p, m) => { if (m) await more(p, /Studio|الأستوديو|🎬/); else await p.locator("#studio-quick-btn").click(); await p.waitForTimeout(600); }],
  ["09-settings", "t/94", async (p) => { await p.locator("#settings-btn").click(); }],
  ["10-about", "t/94", async (p) => { await p.locator("#settings-btn").click(); await p.locator("#about-project-btn").click(); await p.waitForTimeout(500); }],
  ["11-invalid", "t/999999", async () => {}],
  ["12-light", "t/458", async (p) => { await p.locator("#menu").click(); await p.locator("#theme").click(); await p.keyboard.press("Escape"); }],
  ["13-help", "t/94", async (p) => { await p.locator("#settings-btn").click(); await p.locator("#help-btn").click(); }],
  ["14-more-menu", "t/94", async (p, m) => { if (m) await p.locator("#atlas-more-btn").click(); }],
];

for (const lang of ["de", "ar"]) {
  test(`screenshots ${lang}`, async ({ page }, ti) => {
    test.setTimeout(300_000);
    const m = ti.project.name === "mobile";
    for (const [name, hash, go] of STATES) {
      await openApp(page, hash, { lang, theme: "dark" });
      await page.waitForTimeout(700);
      try { await go(page, m); } catch (e) { console.log(`${name}: ${(e as Error).message.split("\n")[0]}`); }
      await page.waitForTimeout(500);
      await page.screenshot({ path: `screenshots/states/${ti.project.name}-${lang}-${name}.png` });
    }
    // landing for first-time visitors
    await page.context().clearCookies();
    await page.evaluate(() => localStorage.clear());
    await page.goto(`/?landing=1`);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `screenshots/states/${ti.project.name}-${lang}-00-landing.png` });
  });
}
