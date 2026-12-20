// Screenshots that check the visual fixes (V-01 light+night caption, V-08 light+studio thumbnails, V-04 portrait framing).
import { chromium } from "playwright";
import { launchOptions } from "./browser.mjs";
const base = "http://localhost:5173/";
const browser = await chromium.launch({ ...launchOptions(), headless: false });
async function shot(name, settings, hash, viewport, at = 0.5) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: viewport.width < 500 ? 2 : 1 });
  const page = await ctx.newPage();
  await page.addInitScript((s) => { localStorage.setItem("bjj3d.settings.v2", s); localStorage.setItem("bjjatlas.started.v1", "1"); },
    JSON.stringify({ helpSeen: true, oss: false, lang: "de", ...settings }));
  await page.goto(`${base}?debug=1#${hash}`);
  await page.evaluate(() => window.viewer?.showSticks(false));
  await page.waitForFunction(() => document.querySelectorAll("#thumbs .thumb img").length > 0);
  await page.evaluate(async (at) => { const v = window.viewer; if (v) { v.playing = false; v.time = v.last * at; } for (let k = 0; k < 90; k++) await new Promise((r) => requestAnimationFrame(r)); }, at);
  await page.screenshot({ path: `qa/screenshots/after/${name}.png` });
  await ctx.close();
}
await shot("v01-light-night", { theme: "light", place: "night" }, "t/94", { width: 1280, height: 720 });
await shot("v08-light-studio", { theme: "light", place: "studio" }, "t/94", { width: 1280, height: 720 });
await shot("v04-mobile-t115", { theme: "dark", place: "gym" }, "t/115", { width: 390, height: 844 });
await shot("v04-mobile-t115-impact", { theme: "dark", place: "gym", impact: true }, "t/115", { width: 390, height: 844 }, 1);
await shot("v04-mobile-t22", { theme: "dark", place: "gym" }, "t/22", { width: 390, height: 844 });
await browser.close();
