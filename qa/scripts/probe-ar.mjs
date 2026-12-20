import { chromium } from "playwright";
import { launchOptions } from "./browser.mjs";
const b = await chromium.launch(launchOptions());
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
await p.addInitScript(() => { localStorage.setItem("bjj3d.settings.v2", JSON.stringify({ helpSeen: true, oss: false, lang: "ar" })); localStorage.setItem("bjjatlas.started.v1", "1"); });
await p.goto("http://localhost:5173/?debug=1#t/458");
await p.waitForTimeout(2500);
console.log(await p.evaluate(() => ({ dir: document.documentElement.dir, lang: document.documentElement.lang, menu: document.querySelector("#menu").textContent, fund: document.querySelector("#fund-quick-btn").textContent })));
await b.close();
