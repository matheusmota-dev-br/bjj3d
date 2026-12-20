// Accessibility: axe on main view and every dialog (DE + AR), keyboard walk, icon-only buttons.
import { writeFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { test, expect, openApp, desktopOnly } from "./fixtures";
import type { Page } from "@playwright/test";

const STATES: [string, (p: Page) => Promise<void>][] = [
  ["main", async () => {}],
  ["sidebar", async (p) => { await p.locator("#menu").click(); }],
  ["grundkurs", async (p) => { await p.locator("#fund-quick-btn").click(); }],
  ["quiz", async (p) => { await p.locator("#fund-quick-btn").click(); await p.locator("#fundamentals-panel .atlas-tab").nth(1).click(); }],
  ["pfad", async (p) => { await p.locator("#pf-quick-btn").click(); }],
  ["studio", async (p) => { await p.locator("#studio-quick-btn").click(); }],
  ["settings", async (p) => { await p.locator("#settings-btn").click(); }],
  ["about", async (p) => { await p.locator("#settings-btn").click(); await p.locator("#about-project-btn").click(); }],
  ["help", async (p) => { await p.locator("#settings-btn").click(); await p.locator("#help-btn").click(); }],
  ["invalid", async (p) => { await p.evaluate(() => { location.hash = "#t/999999"; }); }],
];

for (const [lang, theme] of [["de", "light"], ["ar", "light"], ["de", "dark"]] as const) {
  test(`axe: all states (${lang}${theme === "dark" ? ", dark" : ""})`, async ({ page }, ti) => {
    desktopOnly(ti.project.name);
    test.setTimeout(300_000);
    const out: Record<string, { violations: { id: string; impact: string | null; nodes: number; help: string; targets: string[]; detail?: string[] }[] }> = {};
    for (const [name, go] of STATES) {
      await openApp(page, "t/94", { lang, theme });
      await go(page);
      await page.waitForTimeout(400);
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      out[name] = { violations: r.violations.map((v) => ({ id: v.id, impact: v.impact ?? null, nodes: v.nodes.length, help: v.help, targets: v.nodes.slice(0, 6).map((n) => n.target.join(" ")), detail: v.nodes.slice(0, 3).map((n) => n.failureSummary ?? "") })) };
    }
    writeFileSync(`results/axe-${lang}${theme === "dark" ? "-dark" : ""}.json`, JSON.stringify(out, null, 2));
    const total = Object.values(out).reduce((a, s) => a + s.violations.reduce((b, v) => b + v.nodes, 0), 0);
    expect.soft(total, "axe violations (nodes)").toBe(0);
  });
}

test("keyboard only: tab order, visible focus, unnamed buttons", async ({ page }, ti) => {
  desktopOnly(ti.project.name);
  await openApp(page, "t/94");
  const seq: { el: string; name: string; outline: string; visible: boolean; x: number; y: number }[] = [];
  for (let k = 0; k < 45; k++) {
    await page.keyboard.press("Tab");
    seq.push(await page.evaluate(() => {
      const e = document.activeElement as HTMLElement;
      const r = e.getBoundingClientRect(); const s = getComputedStyle(e);
      return { el: `${e.tagName.toLowerCase()}#${e.id}`, name: (e.getAttribute("aria-label") ?? e.textContent ?? "").trim().slice(0, 30), outline: `${s.outlineStyle} ${s.outlineWidth}`, visible: r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth, x: Math.round(r.x), y: Math.round(r.y) };
    }));
  }
  const unnamed = await page.evaluate(() => [...document.querySelectorAll("button")].filter((b) => {
    const name = (b.getAttribute("aria-label") ?? b.getAttribute("title") ?? b.textContent ?? "").trim();
    return !name || /^[^\p{L}\p{N}]+$/u.test(name) && !b.getAttribute("aria-label");
  }).map((b) => ({ id: b.id, text: b.textContent?.trim(), title: b.title })));
  writeFileSync("results/keyboard.json", JSON.stringify({ seq, unnamed }, null, 2));
  expect.soft(seq.filter((s) => !s.visible).map((s) => s.el), "focus on invisible elements").toEqual([]);
  // Focus on <body> means the tab order wrapped past the page into the browser chrome: not a stop of the page.
  expect.soft(seq.filter((s) => s.el !== "body#" && s.outline.startsWith("none")).map((s) => s.el), "focus without outline").toEqual([]);
  expect.soft(unnamed, "symbol-only buttons without aria-label").toEqual([]);
});
