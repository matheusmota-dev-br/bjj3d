// Hypothesis check: bone-length drift sits in the interpolated in-between frames (catmull + keepLengths
// with lengths taken from the interpolated frame), not in the solved keyframes.
import { readFileSync } from "node:fs";
import { decodePose } from "../../packages/grapplemap/src/index.ts";
import { isReoriented } from "../../packages/core/src/index.ts";
const g = JSON.parse(readFileSync(new URL("../../apps/web/public/graph.json", import.meta.url), "utf8"));
const S = g.substeps;
const L = (p: any, a: string, b: string) => Math.hypot(p[a][0] - p[b][0], p[a][1] - p[b][1], p[a][2] - p[b][2]);
const bones: [string, string][] = [["LeftElbow", "LeftWrist"], ["RightElbow", "RightWrist"], ["LeftHip", "LeftKnee"], ["RightHip", "RightKnee"], ["LeftShoulder", "LeftElbow"], ["RightShoulder", "RightElbow"]];
let keyDev = 0, midDev = 0, nKey = 0, nMid = 0, keyMax = 0, midMax = 0;
for (const t of g.transitions) {
  const poses = t.poses.map(decodePose);
  for (const who of [0, 1]) for (const [a, b] of bones) {
    const ref = L(poses[0][who], a, b);
    poses.forEach((p: any, f: number) => { const d = Math.abs(L(p[who], a, b) - ref) / ref; if (f % S === 0) { keyDev += d; nKey++; keyMax = Math.max(keyMax, d); } else { midDev += d; nMid++; midMax = Math.max(midMax, d); } });
  }
}
console.log({ keyframes: { meanDevPct: +(100 * keyDev / nKey).toFixed(1), maxPct: +(100 * keyMax).toFixed(1) }, inBetween: { meanDevPct: +(100 * midDev / nMid).toFixed(1), maxPct: +(100 * midMax).toFixed(1) } });
// chain joins the viewer cannot match (isReoriented(..., 0.1) === null -> hard cut + camera jump)
const sample: number[] = JSON.parse(readFileSync(new URL("./sample.json", import.meta.url), "utf8"));
let pairs = 0, unmatched = 0; const bad: string[] = [];
for (const i of sample) {
  const t = g.transitions[i]; if (t.to === null) continue;
  const last = decodePose(t.poses[t.poses.length - 1]);
  g.transitions.forEach((n: any, k: number) => { if (n.from !== t.to) return; pairs++; if (!isReoriented(decodePose(n.poses[0]), last, 0.1)) { unmatched++; if (bad.length < 12) bad.push(`${i}→${k}`); } });
}
console.log({ chainPairs: pairs, unmatchedByViewer: unmatched, examples: bad });
