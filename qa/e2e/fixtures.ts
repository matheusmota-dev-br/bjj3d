// Shared fixture: records console errors/warnings, page errors and failed requests per test,
// attaches them to the report and appends a line to qa/results/e2e-console.jsonl.
import { test as base, expect, type Page } from "@playwright/test";
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export type Log = { type: string; text: string; url?: string };
const RESULTS = fileURLToPath(new URL("../results/", import.meta.url));
// Specs write to "results/..." and "screenshots/..." relative to qa/, wherever playwright was started.
process.chdir(fileURLToPath(new URL("..", import.meta.url)));
mkdirSync(RESULTS, { recursive: true });

export const GRAPH = JSON.parse(readFileSync(fileURLToPath(new URL("../../apps/web/public/graph.json", import.meta.url)), "utf8")) as {
  positions: { name: string }[];
  transitions: { name: string; from: number | null; to: number | null; kind: string | null; properties: string[] }[];
  techniques: Record<string, { names: Record<string, string> }>;
};
export const LANGS = ["pt-BR", "en", "es", "fr", "de", "it", "ru", "zh", "ja", "ko", "hi", "ar", "id", "tr", "nl", "pl"];
export const COURSE = [22, 387, 389, 314, 94, 89, 92, 101, 74, 419, 458, 115];

export const test = base.extend<{ logs: Log[] }>({
  logs: [async ({ page }, use, info) => {
    const logs: Log[] = [];
    page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") logs.push({ type: m.type(), text: m.text().slice(0, 400) }); });
    page.on("pageerror", (e) => logs.push({ type: "pageerror", text: `${e.message}\n${(e.stack ?? "").split("\n").slice(0, 4).join("\n")}` }));
    page.on("requestfailed", (r) => { if (!/fonts\.(googleapis|gstatic)/.test(r.url())) logs.push({ type: "requestfailed", text: r.failure()?.errorText ?? "", url: r.url() }); });
    page.on("response", (r) => { if (r.status() >= 400) logs.push({ type: `http${r.status()}`, text: r.statusText(), url: r.url() }); });
    await use(logs);
    const summary: Record<string, number> = {};
    for (const l of logs) { const k = `${l.type}: ${l.text.split("\n")[0].slice(0, 140)}`; summary[k] = (summary[k] ?? 0) + 1; }
    await info.attach("console.json", { body: JSON.stringify({ summary, logs: logs.slice(0, 200) }, null, 2), contentType: "application/json" });
    appendFileSync(`${RESULTS}e2e-console.jsonl`, JSON.stringify({ test: info.titlePath.join(" › "), project: info.project.name, status: info.status, summary }) + "\n");
  }, { auto: true }],
});
export { expect };

/** Opens the app like a returning visitor (help seen, no Oss pause) unless told otherwise.
 * The settings are written once per openApp call (a generation counter in localStorage), so a
 * later reload (e.g. after a language change in the test) keeps what the app saved. */
let gen = 0;
export async function openApp(page: Page, hash = "", o: { lang?: string; firstVisit?: boolean; query?: string; theme?: "dark" | "light"; extra?: Record<string, unknown> } = {}) {
  gen++;
  await page.addInitScript(([s, first, g]) => {
    if (location.protocol === "about:") return; // no storage on about:blank
    if (Number(localStorage.getItem("qa.gen") ?? 0) >= (g as number)) return;
    localStorage.setItem("qa.gen", String(g));
    if (first) { localStorage.removeItem("bjj3d.settings.v2"); localStorage.removeItem("bjjatlas.started.v1"); return; }
    localStorage.setItem("bjj3d.settings.v2", s as string);
    localStorage.setItem("bjjatlas.started.v1", "1");
  }, [JSON.stringify({ helpSeen: true, oss: false, lang: o.lang ?? "de", ...(o.theme ? { theme: o.theme } : {}), ...(o.extra ?? {}) }), !!o.firstVisit, gen + Date.now() / 1e3] as const);
  // Same URL with only another hash would not reload the page (and not run the init script).
  if (page.url() !== "about:blank") await page.goto("about:blank");
  await page.goto(`/?debug=1${o.query ? `&${o.query}` : ""}${hash ? `#${hash}` : ""}`);
  if (hash.startsWith("t/") || hash.startsWith("p/")) await page.waitForFunction(() => document.querySelectorAll("#thumbs .thumb").length > 0 || document.querySelector("#stage-fallback")?.getAttribute("style")?.includes("flex"));
  // ?debug=1 also draws GrappleMap's white stick figures (main.ts:1404); hide them so screenshots show what users see.
  await page.evaluate(() => (window as any).viewer?.showSticks(false));
}

export const viewer = (page: Page) => page.evaluate(() => {
  const v = (window as any).viewer;
  return v ? { time: v.time, last: v.last, playing: v.playing, camera: v.cameraMode } : null;
});
/** Real errors. A media request aborted by Chrome after reading the metadata (net::ERR_ABORTED on .mp4) is not one. */
export const errorsOnly = (logs: Log[]) => logs.filter((l) => l.type === "pageerror" || l.type === "error" || l.type.startsWith("http") || (l.type === "requestfailed" && !(/ERR_ABORTED/.test(l.text) && /\.mp4$/.test(l.url ?? ""))));
/** A name that is no name: "...", "…", or GrappleMap's placeholder positions "...A", "...B", "...C". */
export const isPlaceholder = (s: string) => !s.trim() || /^(\.{2,}|…)[A-Z]?$/.test(s.trim()) || /(^|\s)(\.\.\.|…)[A-Z]?(\s|$)/.test(s);
export const desktopOnly = (name: string) => base.skip(name !== "desktop", "desktop only");
