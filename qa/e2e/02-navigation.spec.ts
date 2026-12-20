// Navigation: next chip ("weiter →"), course "Weiter mit:" button, browser back/forward, reload.
import { test, expect, openApp, errorsOnly } from "./fixtures";

test("next chip moves to the following transition and plays it", async ({ page, logs }) => {
  await openApp(page, "t/94");
  const chip = page.locator("#next-chip");
  await expect(chip).toBeVisible();
  const href = await chip.getAttribute("href");
  await chip.click();
  await expect(page).toHaveURL(new RegExp(`${href!.replace("#", "#")}$`));
  await expect.poll(async () => page.evaluate(() => (window as any).viewer.playing)).toBe(true);
  expect(errorsOnly(logs)).toEqual([]);
});

test("course button 'Weiter mit: …' jumps to the next course technique", async ({ page, logs }) => {
  await openApp(page, "t/22");
  await page.locator("#menu").click();
  const next = page.locator("#panel-body button.atlas-btn-primary", { hasText: /Weiter mit/ });
  await expect(next).toBeVisible();
  await next.click();
  await expect(page).toHaveURL(/#t\/387$/);
  expect(errorsOnly(logs)).toEqual([]);
});

test("browser back/forward restores the previous transition and title", async ({ page, logs }) => {
  await openApp(page, "t/94");
  const t1 = await page.locator("#title").textContent();
  await page.evaluate(() => { location.hash = "#t/115"; });
  await expect(page.locator("#title")).not.toHaveText(t1!);
  const t2 = await page.locator("#title").textContent();
  await page.goBack();
  await expect(page.locator("#title")).toHaveText(t1!);
  await page.goForward();
  await expect(page.locator("#title")).toHaveText(t2!);
  expect(errorsOnly(logs)).toEqual([]);
});

test("reload on a deep link keeps the transition", async ({ page, logs }) => {
  await openApp(page, "t/458");
  const t1 = await page.locator("#title").textContent();
  await page.reload();
  await expect(page.locator("#thumbs .thumb").first()).toBeVisible();
  await expect(page.locator("#title")).toHaveText(t1!);
  expect(errorsOnly(logs)).toEqual([]);
});
