// Performance & stability: load time, BufferGeometry warning rate + origin, 30 s FPS, heap, leak test.
import { writeFileSync } from "node:fs";
import { test, expect, openApp, desktopOnly } from "./fixtures";
import type { Page } from "@playwright/test";

const info = (page: Page) => page.evaluate(() => {
  (window as any).gc?.();
  const v = (window as any).viewer;
  const m = (performance as any).memory;
  return { heapMB: m ? +(m.usedJSHeapSize / 1048576).toFixed(1) : null, geometries: v.renderer.info.memory.geometries, textures: v.renderer.info.memory.textures, calls: v.renderer.info.render.calls, triangles: v.renderer.info.render.triangles, programs: v.renderer.info.programs?.length ?? null };
});

test("load time until the first visible scene", async ({ page }, ti) => {
  const runs: Record<string, number>[] = [];
  for (let k = 0; k < 3; k++) {
    await page.goto("/?debug=1#t/458");
    await page.waitForFunction(() => document.querySelectorAll("#thumbs .thumb").length > 0);
    runs.push(await page.evaluate(() => {
      const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
      const graph = performance.getEntriesByType("resource").find((r) => r.name.includes("graph.json")) as PerformanceResourceTiming | undefined;
      return { domContentLoaded: Math.round(nav.domContentLoadedEventEnd), graphJsonMs: Math.round(graph?.responseEnd ?? -1), graphKB: Math.round((graph?.transferSize ?? 0) / 1024), firstSceneMs: Math.round(performance.now()) };
    }));
  }
  writeFileSync(`results/perf-load-${ti.project.name}.json`, JSON.stringify(runs, null, 2));
  expect(runs.length).toBe(3);
});

test("BufferGeometry warning: rate per second of playback and its origin", async ({ page }, ti) => {
  desktopOnly(ti.project.name);
  await page.addInitScript(() => {
    const orig = console.warn;
    (window as any).__bufWarn = [] as { t: number; stack: string }[];
    console.warn = (...a: unknown[]) => { if (String(a[0]).includes("Buffer size too small")) (window as any).__bufWarn.push({ t: performance.now(), stack: new Error().stack }); orig.apply(console, a); };
  });
  const res: Record<string, unknown> = {};
  for (const balance of [true, false]) {
    await openApp(page, "t/458", { extra: { balance } });
    await page.evaluate(() => { (window as any).__bufWarn.length = 0; const v = (window as any).viewer; v.loop = true; v.time = 0; v.playing = true; });
    await page.waitForTimeout(10_000);
    const w = await page.evaluate(() => (window as any).__bufWarn as { t: number; stack: string }[]);
    res[`balance=${balance}`] = { count10s: w.length, perSecond: +(w.length / 10).toFixed(1), firstStack: w[0]?.stack?.split("\n").slice(0, 8) };
  }
  writeFileSync("results/perf-bufferwarning.json", JSON.stringify(res, null, 2));
});

test("30 s playback: FPS and heap before/after", async ({ page }, ti) => {
  test.setTimeout(120_000);
  await openApp(page, "t/458");
  const before = await info(page);
  const fps = await page.evaluate(async () => {
    const v = (window as any).viewer; v.loop = true; v.playing = true;
    const samples: number[] = []; let frames = 0; let last = performance.now();
    await new Promise<void>((done) => {
      const start = performance.now();
      const tick = (now: number) => { frames++; if (now - last >= 1000) { samples.push(frames); frames = 0; last = now; } if (now - start < 30_000) requestAnimationFrame(tick); else done(); };
      requestAnimationFrame(tick);
    });
    return { avg: +(samples.reduce((a, b) => a + b, 0) / samples.length).toFixed(1), min: Math.min(...samples), max: Math.max(...samples), samples };
  });
  const after = await info(page);
  writeFileSync(`results/perf-fps-${ti.project.name}.json`, JSON.stringify({ fps, before, after, dpr: await page.evaluate(() => devicePixelRatio), pixelRatio: await page.evaluate(() => (window as any).viewer.renderer.getPixelRatio()) }, null, 2));
  expect(fps.avg).toBeGreaterThan(20);
});

test("leak test: 30× switching between two transitions", async ({ page }, ti) => {
  desktopOnly(ti.project.name);
  test.setTimeout(240_000);
  await openApp(page, "t/94");
  const series = [await info(page)];
  for (let k = 0; k < 30; k++) {
    await page.evaluate((h) => { location.hash = h; }, k % 2 ? "#t/94" : "#t/458");
    await page.waitForTimeout(400);
    if (k % 5 === 4) series.push(await info(page));
  }
  await page.waitForTimeout(1500);
  series.push(await info(page));
  writeFileSync("results/perf-leak.json", JSON.stringify(series, null, 2));
  const first = series[0], last = series[series.length - 1];
  expect.soft(last.geometries - first.geometries, "geometries growth").toBeLessThan(20);
  expect.soft(last.textures - first.textures, "textures growth").toBeLessThan(10);
  expect.soft((last.heapMB ?? 0) - (first.heapMB ?? 0), "heap growth MB").toBeLessThan(30);
});
