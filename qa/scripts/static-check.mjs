// QA Phase 1: unreferenced public assets, missing referenced assets, unused exports.
// node qa/scripts/static-check.mjs  -> writes qa/results/static.json
import { readdirSync, readFileSync, statSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, relative, basename } from "node:path";

const root = new URL("../../", import.meta.url).pathname;
const walk = (d, out = []) => {
  for (const f of readdirSync(d)) {
    if (["node_modules", "dist", ".git", "coverage", ".cache"].includes(f)) continue;
    const p = join(d, f);
    statSync(p).isDirectory() ? walk(p, out) : out.push(p);
  }
  return out;
};
const src = [...walk(join(root, "apps/web/src")), ...walk(join(root, "packages")), join(root, "apps/web/index.html")]
  .filter((p) => /\.(ts|html|css)$/.test(p));
const prodSrc = src.filter((p) => !/\.test\.ts$/.test(p) && !p.includes("/src/test/") && !p.includes("/testing/"));
const allText = prodSrc.map((p) => readFileSync(p, "utf8")).join("\n");

// 1) public assets: referenced by production code?
const pub = join(root, "apps/web/public");
const assets = walk(pub).map((p) => relative(pub, p)).filter((p) => !p.endsWith(".DS_Store") && !p.startsWith("e2e/"));
const unreferenced = [];
for (const a of assets) {
  const name = basename(a);
  const dir = a.split("/")[0];
  const isFrame = a.includes("armbar_frames/");
  if (isFrame) { if (!allText.includes("armbar_frames")) unreferenced.push(a); continue; }
  if (!allText.includes(name)) unreferenced.push(a);
}
// 2) referenced asset paths that do not exist
const refRe = /["'`(]((?:studio|models|images)\/[\w./-]+\.(?:webp|png|mp4|glb|jpg|svg))/g;
const missing = [];
for (const p of prodSrc) {
  const txt = readFileSync(p, "utf8");
  for (const m of txt.matchAll(refRe)) if (!existsSync(join(pub, m[1]))) missing.push({ file: relative(root, p), ref: m[1] });
}
// 3) exported names never imported/used elsewhere (production code only)
const unusedExports = [];
for (const p of prodSrc.filter((f) => f.endsWith(".ts"))) {
  const txt = readFileSync(p, "utf8");
  for (const m of txt.matchAll(/^export\s+(?:async\s+)?(?:const|function|class|let|type|interface)\s+(\w+)/gm)) {
    const name = m[1];
    const others = prodSrc.filter((o) => o !== p).map((o) => readFileSync(o, "utf8")).join("\n");
    const re = new RegExp(`\\b${name}\\b`);
    const usedInside = (txt.match(new RegExp(`\\b${name}\\b`, "g")) ?? []).length > 1;
    if (!re.test(others)) unusedExports.push({ file: relative(root, p), name, usedInsideFile: usedInside });
  }
}
const sizes = Object.fromEntries(unreferenced.map((a) => [a, statSync(join(pub, a)).size]));
mkdirSync(join(root, "qa/results"), { recursive: true });
const result = { unreferenced, unreferencedBytes: Object.values(sizes).reduce((a, b) => a + b, 0), sizes, missing, unusedExports };
writeFileSync(join(root, "qa/results/static.json"), JSON.stringify(result, null, 2));
console.log(JSON.stringify({ ...result, sizes: undefined }, null, 1));
