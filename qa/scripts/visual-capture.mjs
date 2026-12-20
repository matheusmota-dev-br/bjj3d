// QA Phase 7: frames of the sample transitions (0/25/50/75/100 %, two cameras), every look/outfit/
// place/theme, CoG overlay and a phone viewport. Canvas-only PNGs -> qa/screenshots/visual/.
// node qa/scripts/visual-capture.mjs [--only=transitions|settings|cog|mobile]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { launchOptions } from "./browser.mjs";

const BASE = process.env.QA_BASE ?? "http://localhost:5173";
const root = new URL("../../", import.meta.url).pathname;
const OUT = `${root}qa/screenshots/visual`;
mkdirSync(OUT, { recursive: true });
const sample = JSON.parse(readFileSync(`${root}qa/scripts/sample.json`, "utf8"));
const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7);
const FRACS = [0, 0.25, 0.5, 0.75, 1];
const CAMS = ["directed", "side"];

const browser = await chromium.launch(launchOptions());
async function newPage(viewport, settings) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  await ctx.addInitScript((s) => { localStorage.setItem("bjj3d.settings.v2", s); localStorage.setItem("bjjatlas.started.v1", "1"); }, JSON.stringify({ helpSeen: true, oss: false, lang: "de", balance: false, theme: "dark", place: "gym", look: "solid", outfit: "nogi", ...settings }));
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
  return page;
}
async function frame(page, i, frac, cam) {
  return page.evaluate(async ([frac, cam]) => {
    const v = window.viewer; v.playing = false; v.setCamera(cam); v.time = v.last * frac;
    for (let k = 0; k < 45; k++) { v.showSticks(false); await new Promise((r) => requestAnimationFrame(r)); } // let the eased camera settle; keep the ?debug=1 stick figures hidden (main.ts:1404)
    return { last: v.last, dpr: v.renderer.getPixelRatio(), cam: v.cameraMode };
  }, [frac, cam]);
}
const meta = {};
if (!only || only === "transitions") {
  const page = await newPage({ width: 960, height: 600 });
  for (const i of sample) {
    await page.goto(`${BASE}/?debug=1#t/${i}`);
    await page.waitForFunction(() => window.viewer && document.querySelectorAll("#thumbs .thumb").length > 0); await page.evaluate(() => window.viewer.showSticks(false)); // ?debug=1 draws GrappleMap stick figures (main.ts:1404); users never see them
    await page.waitForTimeout(600);
    meta[i] = { title: await page.locator("#title").textContent() };
    for (const cam of CAMS) for (const f of FRACS) {
      meta[i].info = await frame(page, i, f, cam);
      await page.locator("#view").screenshot({ path: `${OUT}/t${i}-${cam}-${String(f * 100).padStart(3, "0")}.png` });
    }
    console.log("t", i, meta[i].title);
  }
  writeFileSync(`${root}qa/results/visual-meta.json`, JSON.stringify(meta, null, 2));
}
if (!only || only === "settings") {
  // every look × outfit × place × theme on the knee-on-belly armbar at 60 %
  for (const theme of ["dark", "light"]) for (const place of ["mat", "gym", "studio", "night"]) for (const look of ["solid", "wood", "hologram"]) for (const outfit of ["nogi", "gi"]) {
    const page = await newPage({ width: 640, height: 400 }, { theme, place, look, outfit });
    await page.goto(`${BASE}/?debug=1#t/458`);
    await page.waitForFunction(() => window.viewer && document.querySelectorAll("#thumbs .thumb").length > 0); await page.evaluate(() => window.viewer.showSticks(false)); // ?debug=1 draws GrappleMap stick figures (main.ts:1404); users never see them
    await page.waitForTimeout(1500); // GLB + textures
    await frame(page, 458, 0.6, "side");
    await page.locator("#view").screenshot({ path: `${OUT}/set-${theme}-${place}-${look}-${outfit}.png` });
    await page.context().close();
  }
  console.log("settings done");
}
if (!only || only === "cog") {
  const page = await newPage({ width: 960, height: 600 }, { balance: true });
  for (const i of [22, 94, 458, 115]) {
    await page.goto(`${BASE}/?debug=1#t/${i}`);
    await page.waitForFunction(() => window.viewer && document.querySelectorAll("#thumbs .thumb").length > 0); await page.evaluate(() => window.viewer.showSticks(false)); // ?debug=1 draws GrappleMap stick figures (main.ts:1404); users never see them
    // CoG continuity: sample the CoG sphere position every frame step
    const track = await page.evaluate(async () => {
      const v = window.viewer; v.playing = false; v.setCamera("side");
      const pts = [];
      for (let t = 0; t <= v.last + 1e-6; t += 0.1) {
        v.time = t; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const bv = v.balanceVisuals ?? [];
        pts.push(bv.map((b) => [+b.cog.position.x.toFixed(3), +b.cog.position.y.toFixed(3), +b.cog.position.z.toFixed(3), b.hull.geometry.drawRange.count]));
      }
      return pts;
    });
    const jumps = []; for (let k = 1; k < track.length; k++) for (const p of [0, 1]) { if (!track[k][p] || !track[k - 1][p]) continue; const d = Math.hypot(...[0, 1, 2].map((c) => track[k][p][c] - track[k - 1][p][c])); if (d > 0.08) jumps.push({ step: k, player: p, cm: +(d * 100).toFixed(1) }); }
    meta[`cog${i}`] = { samples: track.length, jumps, hullCounts: [...new Set(track.flatMap((s) => s.map((x) => x[3])))] };
    for (const f of [0, 0.5, 1]) { await frame(page, i, f, "side"); await page.locator("#view").screenshot({ path: `${OUT}/cog-t${i}-${f * 100}.png` }); }
  }
  writeFileSync(`${root}qa/results/visual-cog.json`, JSON.stringify(Object.fromEntries(Object.entries(meta).filter(([k]) => k.startsWith("cog"))), null, 2));
  console.log("cog done");
}
if (!only || only === "mobile") {
  for (const lang of ["de", "ar"]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    await ctx.addInitScript((s) => { localStorage.setItem("bjj3d.settings.v2", s); localStorage.setItem("bjjatlas.started.v1", "1"); }, JSON.stringify({ helpSeen: true, oss: false, lang, theme: "dark" }));
    const page = await ctx.newPage();
    for (const i of [458, 22, 115]) {
      await page.goto(`${BASE}/?debug=1#t/${i}`);
      await page.waitForFunction(() => window.viewer && document.querySelectorAll("#thumbs .thumb").length > 0); await page.evaluate(() => window.viewer.showSticks(false)); // ?debug=1 draws GrappleMap stick figures (main.ts:1404); users never see them
      await page.waitForTimeout(2500);
      await page.evaluate(async () => { window.viewer.showSticks(false); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); });
      await page.screenshot({ path: `${OUT}/mobile-${lang}-t${i}.png` });
    }
    const fps = await page.evaluate(async () => { let n = 0; const t0 = performance.now(); await new Promise((r) => { const f = () => { n++; performance.now() - t0 < 5000 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); }); return { fps: +(n / 5).toFixed(1), pixelRatio: window.viewer.renderer.getPixelRatio(), canvas: [window.viewer.canvas.width, window.viewer.canvas.height] }; });
    meta[`mobile-${lang}`] = fps;
    await ctx.close();
  }
  writeFileSync(`${root}qa/results/visual-mobile.json`, JSON.stringify(Object.fromEntries(Object.entries(meta).filter(([k]) => k.startsWith("mobile"))), null, 2));
  console.log("mobile done");
}
await browser.close();
