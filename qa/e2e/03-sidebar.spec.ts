// Sidebar: open/close, search (hits, no hits, special characters, Arabic), the three tabs.
import { writeFileSync } from "node:fs";
import { test, expect, openApp, errorsOnly, GRAPH } from "./fixtures";

test("menu opens and closes the sidebar (button, ✕, Escape)", async ({ page, logs }) => {
  await openApp(page, "t/94");
  const menu = page.locator("#menu");
  await menu.click();
  await expect(page.locator("body")).toHaveClass(/\bopen\b/);
  await page.locator("#panel-close").click();
  await expect(page.locator("body")).not.toHaveClass(/\bopen\b/);
  await expect(menu).toBeFocused();
  await menu.click();
  await page.keyboard.press("Escape");
  await expect(page.locator("body")).not.toHaveClass(/\bopen\b/);
  await expect(menu).toBeFocused();
  expect(errorsOnly(logs)).toEqual([]);
});

const queries: [string, "hits" | "none"][] = [
  ["armbar", "hits"], ["Würger", "hits"], ["kimura", "hits"], ["RNC", "hits"], ["SLX", "hits"], ["DLR", "hits"], ["411", "hits"], ["honey hole", "hits"],
  ["xyzqwv", "none"], ["<script>alert(1)</script>", "none"], ["\"'%&;", "none"], ["(.*[", "none"], ["   ", "none"], ["خنق", "hits"], ["مفتاح", "hits"],
];
test("search: hits, no hits, special characters, Arabic", async ({ page, logs }) => {
  await openApp(page, "t/94");
  await page.locator("#menu").click();
  const out: Record<string, { rows: number; empty: boolean; first: string }> = {};
  for (const [q] of queries) {
    await page.locator("#search").fill(q);
    await page.waitForTimeout(150);
    out[q] = await page.evaluate(() => ({
      rows: document.querySelectorAll("#panel-body .rows a, #panel-body .rows li").length,
      empty: !!document.querySelector("#panel-body .empty"),
      first: document.querySelector("#panel-body .rows a, #panel-body .rows li")?.textContent?.slice(0, 80) ?? "",
    }));
  }
  writeFileSync(`results/search-${test.info().project.name}.json`, JSON.stringify(out, null, 2));
  expect(page.locator("text=alert(1)").first()).toBeTruthy();
  expect(await page.evaluate(() => (window as any).__xss)).toBeUndefined();
  for (const [q, want] of queries) {
    if (q.trim() === "") continue;
    if (want === "hits") expect.soft(out[q].rows, `search "${q}" should find something`).toBeGreaterThan(0);
    else expect.soft(out[q].rows, `search "${q}" should find nothing`).toBe(0);
  }
  expect(errorsOnly(logs)).toEqual([]);
});

test("tabs Techniken / Aufgabegriffe / Positionen list entries", async ({ page, logs }) => {
  await openApp(page, "t/94");
  await page.locator("#menu").click();
  const tabs = page.locator("#panel-body .tabs button");
  await expect(tabs).toHaveCount(3);
  const counts: Record<string, number> = {};
  for (let k = 0; k < 3; k++) {
    await tabs.nth(k).click();
    const label = (await page.locator("#panel-body .tabs button").nth(k).textContent()) ?? String(k);
    counts[label] = await page.locator("#panel-body .tab-hint + .rows > *").count();
  }
  writeFileSync(`results/tabs-${test.info().project.name}.json`, JSON.stringify(counts, null, 2));
  const values = Object.values(counts);
  expect(values[0]).toBe(Object.keys(GRAPH.techniques).length);
  expect(values[1], "submissions tab").toBeGreaterThan(0);
  expect(values[2], "positions tab").toBeGreaterThan(500);
  expect(errorsOnly(logs)).toEqual([]);
});
