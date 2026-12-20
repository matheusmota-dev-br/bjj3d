// Finds a locally cached Chromium when the one pinned by this Playwright version is missing
// (no download needed). Override with QA_CHROMIUM=/path/to/binary.
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";
export function chromiumPath() {
  if (process.env.QA_CHROMIUM) return process.env.QA_CHROMIUM;
  try { if (existsSync(chromium.executablePath())) return undefined; } catch { /* fallthrough */ }
  const cache = join(homedir(), "Library/Caches/ms-playwright");
  const dirs = existsSync(cache) ? readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => +b.split("-")[1] - +a.split("-")[1]) : [];
  for (const d of dirs) {
    const p = join(cache, d, "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing");
    if (existsSync(p)) return p;
    const l = join(cache, d, "chrome-linux/chrome");
    if (existsSync(l)) return l;
  }
  return undefined;
}
export const launchOptions = () => ({ executablePath: chromiumPath(), args: ["--enable-gpu", "--ignore-gpu-blocklist", "--enable-precise-memory-info", "--js-flags=--expose-gc"] });
