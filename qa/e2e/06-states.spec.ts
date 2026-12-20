// CoG toggle during playback, direct-link toast, all 16 languages (+RTL), light/dark, mobile layout.
import { writeFileSync } from "node:fs";
import { test, expect, openApp, errorsOnly, LANGS, desktopOnly } from "./fixtures";

test("CoG on/off during playback: no errors, BufferGeometry warnings counted", async ({ page, logs }) => {
  await openApp(page, "t/458");
  await page.evaluate(() => { (window as any).viewer.loop = true; (window as any).viewer.playing = true; });
  const btn = (await page.locator("#cog-quick-btn").isVisible()) ? page.locator("#cog-quick-btn") : null;
  const states: string[] = [];
  for (let k = 0; k < 6; k++) {
    if (btn) await btn.click();
    else { await page.locator("#atlas-more-btn").click(); await page.locator("#atlas-more-menu [role=menuitem]").last().click(); }
    await page.waitForTimeout(700);
    states.push((await page.evaluate(() => JSON.parse(localStorage.getItem("bjj3d.settings.v2")!).balance)) ? "on" : "off");
  }
  const warn = logs.filter((l) => /Buffer size too small/.test(l.text)).length;
  writeFileSync(`results/cog-${test.info().project.name}.json`, JSON.stringify({ states, bufferWarnings: warn }, null, 2));
  expect(new Set(states).size).toBe(2);
  expect(errorsOnly(logs)).toEqual([]);
});

test("direct-link toast: 'Überspringen' persists across reload and language change; mobile overlap", async ({ page, logs }, info) => {
  await page.addInitScript(() => { if (!sessionStorage.getItem("qa.init")) { localStorage.clear(); sessionStorage.setItem("qa.init", "1"); } });
  await page.goto("/#t/10");
  await expect(page.locator("#thumbs .thumb").first()).toBeVisible();
  const hint = page.locator("#direct-link-hint");
  await expect(hint).toBeVisible();
  const r: Record<string, unknown> = {};
  const box = await hint.boundingBox();
  const strip = await page.locator(".strip").boundingBox();
  const caption = await page.locator("#caption").boundingBox();
  const intersects = (a: any, b: any) => a && b && a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  r.hintBox = box; r.overlapsStrip = intersects(box, strip); r.overlapsCaption = intersects(box, caption);
  await page.screenshot({ path: `screenshots/toast-${info.project.name}.png` });
  await page.locator("#dlh-skip").click();
  await expect(hint).toBeHidden();
  await page.reload();
  await expect(page.locator("#thumbs .thumb").first()).toBeVisible();
  r.visibleAfterReload = await hint.isVisible();
  // language change
  await page.locator("#menu").click();
  await page.locator("#lang").selectOption("en");
  await page.waitForLoadState("load");
  await expect(page.locator("#thumbs .thumb").first()).toBeVisible();
  r.visibleAfterLang = await hint.isVisible();
  r.helpVisibleAfterLang = await page.locator("#help").isVisible();
  writeFileSync(`results/toast-${info.project.name}.json`, JSON.stringify(r, null, 2));
  expect.soft(r.visibleAfterReload, "toast stays dismissed after reload").toBe(false);
  expect.soft(r.visibleAfterLang, "toast stays dismissed after language change").toBe(false);
  expect.soft(r.overlapsStrip, "toast must not cover the filmstrip").toBeFalsy();
  expect.soft(r.overlapsCaption, "toast must not cover the caption").toBeFalsy();
  expect(errorsOnly(logs)).toEqual([]);
});

test("all 16 languages: no crash, html lang/dir, RTL mirrored for Arabic", async ({ page, logs }, info) => {
  desktopOnly(info.project.name);
  test.setTimeout(300_000);
  await openApp(page, "t/94");
  const out: Record<string, unknown> = {};
  for (const l of LANGS) {
    await page.locator("#menu").click();
    await page.locator("#lang").selectOption(l);
    await page.waitForLoadState("load");
    await expect(page.locator("#thumbs .thumb").first()).toBeVisible();
    out[l] = await page.evaluate(() => {
      const m = document.querySelector("#menu")!.getBoundingClientRect();
      return {
        lang: document.documentElement.lang, dir: document.documentElement.dir, menuX: Math.round(m.x),
        menuLabel: document.querySelector("#menu")?.textContent, fund: document.querySelector("#fund-quick-btn")?.textContent,
        tabs: [...document.querySelectorAll("#panel-body .tabs button")].map((b) => b.textContent),
        panelOpen: document.body.classList.contains("open"),
      };
    });
    if (await page.locator("body.open").count()) await page.keyboard.press("Escape");
  }
  writeFileSync("results/languages.json", JSON.stringify(out, null, 2));
  expect((out.ar as any).dir).toBe("rtl");
  expect((out.ar as any).menuX, "Arabic: menu button mirrored to the right").toBeGreaterThan(640);
  for (const l of LANGS) expect.soft((out[l] as any).lang).toBe(l);
  expect(logs.filter((x) => x.type === "pageerror")).toEqual([]);
});

test("light/dark theme toggle", async ({ page, logs }) => {
  await openApp(page, "t/94", { theme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.locator("#menu").click();
  await page.locator("#theme").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.locator("#theme").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(errorsOnly(logs)).toEqual([]);
});

test("mobile layout: no horizontal scroll, no overlap, touch targets >= 44px", async ({ page, logs }, info) => {
  test.skip(info.project.name !== "mobile", "mobile only");
  const out: Record<string, unknown> = {};
  for (const lang of ["de", "ar"]) {
    await openApp(page, "t/458", { lang });
    await page.waitForTimeout(800);
    out[lang] = await page.evaluate(() => {
      const vis = (e: Element) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth && !(e as HTMLElement).closest("[hidden]"); };
      const small = [...document.querySelectorAll("button, a[href], select, input, [role=menuitem]")].filter(vis).map((e) => { const r = e.getBoundingClientRect(); return { el: `${e.tagName.toLowerCase()}#${e.id || e.className.toString().slice(0, 30)}`, text: (e.textContent ?? "").trim().slice(0, 20), w: Math.round(r.width), h: Math.round(r.height) }; }).filter((b) => b.w < 44 || b.h < 44);
      const pick = (s: string) => { const e = document.querySelector(s); return e && vis(e) ? e.getBoundingClientRect() : null; };
      const boxes: Record<string, DOMRect | null> = { menu: pick("#menu"), title: pick("#title-card"), fund: pick("#fund-quick-btn"), more: pick("#atlas-more-btn"), settings: pick("#settings-btn"), caption: pick("#caption"), play: pick("#play"), thumbs: pick("#thumbs"), risk: pick("#risk"), next: pick("#next-chip") };
      const ov: string[] = []; const k = Object.keys(boxes);
      for (let i = 0; i < k.length; i++) for (let j = i + 1; j < k.length; j++) { const a = boxes[k[i]], b = boxes[k[j]]; if (a && b && a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 && a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1) ov.push(`${k[i]}×${k[j]}`); }
      return { scrollWidth: document.documentElement.scrollWidth, innerWidth, overlaps: ov, smallTargets: small };
    });
    await page.screenshot({ path: `screenshots/mobile-layout-${lang}.png` });
  }
  writeFileSync("results/mobile-layout.json", JSON.stringify(out, null, 2));
  for (const lang of ["de", "ar"]) {
    const o = out[lang] as any;
    expect.soft(o.scrollWidth, `${lang}: horizontal scroll`).toBeLessThanOrEqual(o.innerWidth);
    expect.soft(o.overlaps, `${lang}: overlaps`).toEqual([]);
    expect.soft(o.smallTargets, `${lang}: touch targets < 44px`).toEqual([]);
  }
  expect(errorsOnly(logs)).toEqual([]);
});

// QA V-04: in portrait the camera may not crop the fighters (every joint inside the picture).
test("mobile portrait: the directed camera keeps both fighters in the picture", async ({ page }, info) => {
  test.skip(info.project.name !== "mobile", "mobile only");
  const out: Record<string, number> = {};
  for (const id of ["115", "22", "458"]) {
    await openApp(page, `t/${id}`);
    for (const at of [0, 0.5, 1]) {
      const worst = await page.evaluate(async (at) => {
        const v = (window as any).viewer;
        v.playing = false; v.time = v.last * at;
        for (let k = 0; k < 90; k++) await new Promise((r) => requestAnimationFrame(r)); // let the eased camera arrive
        let m = 0;
        for (const p of [0, 1]) for (const j of Object.values(v.landmarksAt(v.time, p)) as any[]) { const n = j.clone().project(v.camera); m = Math.max(m, Math.abs(n.x)); }
        return m;
      }, at);
      out[`t/${id}@${at}`] = +worst.toFixed(3);
    }
  }
  writeFileSync("results/mobile-framing.json", JSON.stringify(out, null, 2));
  expect(Object.entries(out).filter(([, x]) => x > 1).map(([k, x]) => `${k}: ${x}`), "joints outside the picture (|x| > 1)").toEqual([]);
});

// QA D-05: the landing page counts what the data holds, not numbers written into the code.
test("landing page shows the counts of the loaded data", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "desktop only");
  await page.route("**/graph.json", async (route) => {
    const g = await (await route.fetch()).json();
    g.positions.push({ ...g.positions[0], name: "qa extra position" });
    await route.fulfill({ json: g });
  });
  await openApp(page, "", { query: "landing=1" });
  await expect(page.locator("#landing-hero")).toContainText("602 Positionen");
  await expect(page.locator("#landing-hero")).toContainText("1.485 Übergänge");
});
