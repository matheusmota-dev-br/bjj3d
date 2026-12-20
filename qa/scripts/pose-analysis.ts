// QA Phase 7 (script part): anatomical plausibility of the solved poses in graph.json.
// node qa/scripts/pose-analysis.ts  -> qa/results/pose-analysis.json
// Per transition and frame: knee/elbow flexion and knee bending direction, bone-length drift,
// floor penetration / floating, cross-body overlap (same capsules as the contact solver),
// joint jumps between frames, sliding planted feet.
import { readFileSync, writeFileSync } from "node:fs";
import { decodePose } from "../../packages/grapplemap/src/index.ts";
import { deepestOverlap } from "../../packages/core/src/contact.ts";
import type { Player, Vec3 } from "../../packages/core/src/index.ts";

const root = new URL("../../", import.meta.url);
const g = JSON.parse(readFileSync(new URL("apps/web/public/graph.json", root), "utf8"));
const radii = JSON.parse(readFileSync(new URL("data/body/capsules.json", root), "utf8"));
const sample: number[] = JSON.parse(readFileSync(new URL("qa/scripts/sample.json", root), "utf8"));

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
const ang = (a: Vec3, b: Vec3) => (Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (len(a) * len(b) || 1)))) * 180) / Math.PI;
/** Flexion: 0 = straight. */
const flex = (p: Player, a: keyof Player, b: keyof Player, c: keyof Player) => ang(sub(p[b], p[a]), sub(p[c], p[b]));
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Sign of the knee's bending plane against the pelvis' left→right axis: a knee flexes so that
 *  (thigh × shin)·(RightHip−LeftHip) < 0; a clearly positive value means it bends backwards.
 *  Independent of the foot, valid sitting, standing and kneeling. Returns the normalised dot. */
function kneeSign(p: Player, s: "Left" | "Right") {
  const n = cross(sub(p[`${s}Knee`], p[`${s}Hip`]), sub(p[`${s}Ankle`], p[`${s}Knee`]));
  const lat = sub(p.RightHip, p.LeftHip);
  return dot(n, lat) / ((len(n) * len(lat)) || 1);
}
const BONES: [keyof Player, keyof Player, string][] = [["LeftHip", "LeftKnee", "thighL"], ["RightHip", "RightKnee", "thighR"], ["LeftKnee", "LeftAnkle", "shinL"], ["RightKnee", "RightAnkle", "shinR"], ["LeftShoulder", "LeftElbow", "upperArmL"], ["RightShoulder", "RightElbow", "upperArmR"], ["LeftElbow", "LeftWrist", "foreArmL"], ["RightElbow", "RightWrist", "foreArmR"], ["Core", "Neck", "spine"]];
const JOINTS = Object.keys(decodePose(g.positions[0].pose)[0]) as (keyof Player)[];

function analyse(i: number) {
  const t = g.transitions[i];
  const poses = t.poses.map(decodePose);
  const issues: Record<string, { n: number; worst: number; frames: number[] }> = {};
  const flag = (k: string, v: number, f: number) => { const e = (issues[k] ??= { n: 0, worst: 0, frames: [] }); e.n++; e.worst = Math.max(e.worst, +v.toFixed(3)); if (e.frames.length < 8) e.frames.push(f); };
  const boneLen: Record<string, number[]> = {};
  let maxOverlap = 0, minY = 9, maxJump = 0;
  poses.forEach((pose, f) => {
    const ov = deepestOverlap(pose, radii); maxOverlap = Math.max(maxOverlap, ov);
    if (ov > 0.05) flag("overlap>5cm", ov, f);
    const lowestBoth = Math.min(...pose.flatMap((pl) => JOINTS.map((j) => pl[j][1])));
    if (lowestBoth > 0.12) flag("bothFloating>12cm", lowestBoth, f);
    pose.forEach((pl, who) => {
      const lo = Math.min(...JOINTS.map((j) => pl[j][1])); minY = Math.min(minY, lo);
      if (lo < -0.04) flag(`p${who}:underFloor>4cm`, -lo, f);
      for (const s of ["Left", "Right"] as const) {
        const kf = flex(pl, `${s}Hip`, `${s}Knee`, `${s}Ankle`);
        if (kf > 25 && kneeSign(pl, s) > 0.5) flag(`p${who}:knee${s}Backward`, kf, f);
        if (kf > 160) flag(`p${who}:knee${s}Flex>160`, kf, f);
        const ef = flex(pl, `${s}Shoulder`, `${s}Elbow`, `${s}Wrist`);
        if (ef > 155) flag(`p${who}:elbow${s}Flex>155`, ef, f);
      }
      for (const [a, b, n] of BONES) (boneLen[`p${who}:${n}`] ??= []).push(len(sub(pl[a], pl[b])));
      if (f > 0) {
        const prev = poses[f - 1][who];
        for (const j of JOINTS) { const d = len(sub(pl[j], prev[j])); maxJump = Math.max(maxJump, d); if (d > 0.3) flag(`p${who}:jump>30cm`, d, f); }
        for (const s of ["Left", "Right"] as const) {
          const h = pl[`${s}Heel`], ph = prev[`${s}Heel`];
          if (h[1] < 0.04 && ph[1] < 0.04 && Math.hypot(h[0] - ph[0], h[2] - ph[2]) > 0.12) flag(`p${who}:foot${s}Slide>12cm`, Math.hypot(h[0] - ph[0], h[2] - ph[2]), f);
        }
      }
    });
  });
  const drift: Record<string, number> = {};
  for (const [k, v] of Object.entries(boneLen)) { const d = (Math.max(...v) - Math.min(...v)) / (v.reduce((a, b) => a + b) / v.length); if (d > 0.08) drift[k] = +d.toFixed(3); }
  return { i, name: t.name, frames: poses.length, maxOverlapCm: +(maxOverlap * 100).toFixed(1), minYcm: +(minY * 100).toFixed(1), maxJumpCm: +(maxJump * 100).toFixed(1), boneDrift: drift, issues };
}

// Raw GrappleMap keyframes (before the contact solver), same order as graph.json.
import { buildGraph, parse } from "../../packages/grapplemap/src/index.ts";
const raw = buildGraph(parse(readFileSync(new URL("data/grapplemap/GrappleMap.txt", root), "utf8")));
function rawDrift(i: number) {
  const poses = raw.transitions[i].block.poses; const out: Record<string, number> = {};
  for (const who of [0, 1]) for (const [a, b, n] of BONES) { const v = poses.map((p: any) => len(sub(p[who][a], p[who][b]))); out[`p${who}:${n}`] = +((Math.max(...v) - Math.min(...v)) / (v.reduce((x: number, y: number) => x + y) / v.length)).toFixed(3); }
  return out;
}
const all = g.transitions.map((_: unknown, i: number) => analyse(i));
const count = (pred: (a: ReturnType<typeof analyse>) => boolean) => all.filter(pred).length;
const summary = {
  transitions: all.length,
  overlapOver5cm: count((a) => a.maxOverlapCm > 5),
  overlapOver10cm: count((a) => a.maxOverlapCm > 10),
  underFloor: count((a) => Object.keys(a.issues).some((k) => k.includes("underFloor"))),
  bothFloating: count((a) => !!a.issues["bothFloating>12cm"]),
  kneeBackward: count((a) => Object.keys(a.issues).some((k) => k.includes("Backward"))),
  elbowOverflex: count((a) => Object.keys(a.issues).some((k) => k.includes("elbow"))),
  jumps: count((a) => Object.keys(a.issues).some((k) => k.includes("jump"))),
  footSlide: count((a) => Object.keys(a.issues).some((k) => k.includes("Slide"))),
  boneDrift: count((a) => Object.keys(a.boneDrift).length > 0),
};
// position switch: last frame of t/i vs first frame of each outgoing transition (should be identical)
const ends: { i: number; next: number; gapCm: number }[] = [];
for (const i of sample) {
  const t = g.transitions[i]; if (t.to === null) continue;
  const last = decodePose(t.poses[t.poses.length - 1]);
  g.transitions.forEach((n: any, k: number) => { if (n.from !== t.to) return; const first = decodePose(n.poses[0]); const gap = Math.max(...[0, 1].flatMap((p) => JOINTS.map((j) => len(sub(first[p][j], last[p][j]))))); ends.push({ i, next: k, gapCm: +(gap * 100).toFixed(1) }); });
}
const driftCompare = sample.map((i) => { const a = all[i]; const r = rawDrift(i); const keys = Object.keys(a.boneDrift); return { i, name: a.name, solvedMax: Math.max(0, ...Object.values(a.boneDrift)), rawMax: Math.max(0, ...Object.values(r)), worstBone: keys.sort((x, y) => a.boneDrift[y] - a.boneDrift[x])[0] ?? null }; });
const out = { summary, driftCompare, sample: all.filter((a: any) => sample.includes(a.i)), chainGaps: { checked: ends.length, over5cm: ends.filter((e) => e.gapCm > 5).length, worst: ends.sort((a, b) => b.gapCm - a.gapCm).slice(0, 10) }, worstOverlap: [...all].sort((a, b) => b.maxOverlapCm - a.maxOverlapCm).slice(0, 15).map((a) => ({ i: a.i, name: a.name, cm: a.maxOverlapCm })) };
writeFileSync(new URL("qa/results/pose-analysis.json", root), JSON.stringify(out, null, 2));
console.log(JSON.stringify({ driftCompare }, null, 0));
console.log(JSON.stringify({ summary, chainGaps: out.chainGaps, worstOverlap: out.worstOverlap }, null, 1));
for (const a of out.sample) console.log(a.i, a.name, "ov", a.maxOverlapCm, "minY", a.minYcm, "jump", a.maxJumpCm, Object.entries(a.issues).map(([k, v]: any) => `${k}×${v.n}(${v.worst})`).join(" "), Object.keys(a.boneDrift).length ? "drift:" + JSON.stringify(a.boneDrift) : "");
