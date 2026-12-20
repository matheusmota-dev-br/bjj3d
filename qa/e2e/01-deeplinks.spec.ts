// Deep links: every transition via hashchange (fast), >=100 full page loads spread over all ids,
// and invalid ids. Checks: scene loads, the title is a real name (no "..."), no errors.
import { writeFileSync } from "node:fs";
import { test, expect, openApp, GRAPH, isPlaceholder, errorsOnly, desktopOnly } from "./fixtures";

const N = GRAPH.transitions.length;

test("all transitions via hash: real title, scene, no errors", async ({ page, logs }, info) => {
  desktopOnly(info.project.name);
  test.setTimeout(900_000);
  await openApp(page, "t/0");
  const bad: { i: number; title: string; thumbs: number; last: number }[] = [];
  for (let i = 0; i < N; i++) {
    const r = await page.evaluate(async (i) => {
      location.hash = `#t/${i}`;
      await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
      const v = (window as any).viewer;
      return { title: document.querySelector("#title")?.textContent ?? "", thumbs: document.querySelectorAll("#thumbs .thumb").length, last: v?.last ?? -1 };
    }, i);
    if (isPlaceholder(r.title) || r.thumbs === 0 || r.last <= 0) bad.push({ i, ...r });
  }
  writeFileSync("results/deeplinks-hash.json", JSON.stringify({ total: N, bad }, null, 2));
  const errs = errorsOnly(logs);
  expect.soft(errs, "errors while walking all transitions").toEqual([]);
  expect(bad, `transitions without a readable title or scene (${bad.length})`).toEqual([]);
});

test("full page loads: >=100 deep links spread over all ids", async ({ page, logs }, info) => {
  desktopOnly(info.project.name);
  test.setTimeout(900_000);
  const ids = Array.from({ length: 110 }, (_, k) => Math.round((k * (N - 1)) / 109));
  const out: { i: number; ms: number; title: string; errors: number }[] = [];
  for (const i of ids) {
    const before = errorsOnly(logs).length;
    const t0 = Date.now();
    await page.goto(`/?debug=1#t/${i}`);
    await page.waitForFunction(() => document.querySelectorAll("#thumbs .thumb").length > 0, null, { timeout: 30_000 });
    const title = (await page.locator("#title").textContent()) ?? "";
    out.push({ i, ms: Date.now() - t0, title, errors: errorsOnly(logs).length - before });
  }
  writeFileSync("results/deeplinks-load.json", JSON.stringify(out, null, 2));
  expect.soft(out.filter((o) => isPlaceholder(o.title))).toEqual([]);
  expect(out.filter((o) => o.errors > 0)).toEqual([]);
});

for (const hash of ["t/999999", "t/abc", "t/-1", "p/99999", "x/1", `t/${N}`, "t/1.5", "t/%3Cscript%3E"]) {
  test(`invalid deep link #${hash} shows the invalid-link card`, async ({ page, logs }, info) => {
    desktopOnly(info.project.name);
    await openApp(page, hash);
    await expect(page.locator("#stage-fallback")).toBeVisible();
    await expect(page.locator("#title")).toContainText(/Ungültig|ungültig/);
    expect(logs.filter((l) => l.type === "pageerror")).toEqual([]);
    // the "open a valid technique" button must lead back to a working scene
    await page.locator("#fb-open-valid").click();
    await expect(page.locator("#thumbs .thumb").first()).toBeVisible();
    await expect(page.locator("#stage-fallback")).toBeHidden();
  });
}

test("switching from a scene to an invalid link leaves nothing of the old scene playable", async ({ page }, info) => {
  desktopOnly(info.project.name);
  await openApp(page, "t/94");
  await expect(page.locator("#next-chip")).toBeVisible();
  await page.evaluate(() => { location.hash = "#t/999999"; });
  await expect(page.locator("#stage-fallback")).toBeVisible();
  await expect(page.locator("#play")).toBeHidden();
  await expect(page.locator("#next-chip")).toBeHidden();
  await expect(page.locator("#thumbs .thumb")).toHaveCount(0);
  await page.locator("#fb-open-valid").click();
  await expect(page.locator("#play")).toBeVisible();
});

test("reversed deep link #t/<i>r of a bidirectional transition loads", async ({ page, logs }, info) => {
  desktopOnly(info.project.name);
  const i = GRAPH.transitions.findIndex((t) => t.properties.includes("bidirectional"));
  await openApp(page, `t/${i}r`);
  await expect(page.locator("#thumbs .thumb").first()).toBeVisible();
  expect(errorsOnly(logs)).toEqual([]);
});
