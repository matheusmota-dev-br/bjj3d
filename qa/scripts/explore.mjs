// Exploratory probe: WebGL renderer, DOM ids, console output on a deep link.
import { chromium } from "playwright";
import { launchOptions } from "./browser.mjs";
const url = process.argv[2] ?? "http://localhost:5173/#t/10";
const browser = await chromium.launch(launchOptions());
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const logs = [];
page.on("console", (m) => logs.push(`${m.type()}: ${m.text().slice(0, 200)}`));
page.on("pageerror", (e) => logs.push(`PAGEERROR: ${e.message}`));
await page.goto(url);
await page.waitForTimeout(4000);
const info = await page.evaluate(() => {
  const c = document.createElement("canvas").getContext("webgl2");
  const ext = c?.getExtension("WEBGL_debug_renderer_info");
  return {
    renderer: ext ? c.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null,
    dpr: devicePixelRatio,
    title: document.title,
    card: document.querySelector("#title-card")?.textContent,
    ids: [...document.querySelectorAll("[id]")].filter((e) => e.offsetParent !== null || getComputedStyle(e).position === "fixed").map((e) => `${e.tagName.toLowerCase()}#${e.id}${e.hidden ? "(hidden)" : ""}`).join(" "),
    hint: document.querySelector("#direct-link-hint")?.outerHTML.slice(0, 300),
  };
});
console.log(JSON.stringify(info, null, 1));
await page.screenshot({ path: process.argv[3] ?? "qa/screenshots/_explore.png" });
const counts = {}; logs.forEach((l) => { const k = l.slice(0, 90); counts[k] = (counts[k] ?? 0) + 1; });
console.log(counts);
await browser.close();
