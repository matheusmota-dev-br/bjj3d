// Timeline: play/pause, clicking step 1/2/3, keyboard (space, arrows).
import { test, expect, openApp, viewer, errorsOnly } from "./fixtures";

test("play/pause button and step thumbnails", async ({ page, logs }) => {
  await openApp(page, "t/458");
  const play = page.locator("#play");
  // The app autoplays on open (also with the Oss greeting off), so the first press pauses.
  const start = (await viewer(page))!.playing;
  await play.click();
  await expect.poll(async () => (await viewer(page))!.playing).toBe(!start);
  await expect(play).toHaveAttribute("aria-label", /.+/);
  await page.waitForTimeout(500);
  await play.click();
  await expect.poll(async () => (await viewer(page))!.playing).toBe(start);
  const thumbs = page.locator("#thumbs .thumb");
  const n = await thumbs.count();
  expect(n).toBeGreaterThanOrEqual(3);
  const times: number[] = [];
  for (let k = 0; k < Math.min(3, n); k++) {
    await thumbs.nth(k).click();
    await expect(thumbs.nth(k)).toHaveClass(/now/);
    times.push((await viewer(page))!.time);
  }
  expect(times[0]).toBeLessThan(times[1]);
  expect(times[1]).toBeLessThan(times[2]);
  expect(errorsOnly(logs)).toEqual([]);
});

test("keyboard: space plays, arrows step", async ({ page, logs }) => {
  await openApp(page, "t/458");
  await page.keyboard.press("ArrowRight");
  const t1 = (await viewer(page))!.time;
  await page.keyboard.press("ArrowRight");
  const t2 = (await viewer(page))!.time;
  expect(t2).toBeGreaterThan(t1);
  await page.keyboard.press("ArrowLeft");
  expect((await viewer(page))!.time).toBeLessThan(t2);
  const before = (await viewer(page))!.playing;
  await page.keyboard.press(" ");
  await expect.poll(async () => (await viewer(page))!.playing).toBe(!before);
  expect(errorsOnly(logs)).toEqual([]);
});
