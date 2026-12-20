import { readFileSync } from "node:fs";
import { test } from "vitest";
import assert from "node:assert/strict";
import { ContactSolver, deepestOverlap, SUBSTEPS } from "./contact.ts";
import { basicallySame, isReoriented, JOINTS, mirror, type Pose } from "./pose.ts";
import { apart, overlapping, standing, withJoints } from "./testing/poses.ts";

const radii = JSON.parse(readFileSync(new URL("../../../data/body/capsules.json", import.meta.url), "utf8"));
const solver = new ContactSolver(radii);
test("bodies that do not touch are left where they are", () => {
  const p = apart();
  assert.equal(deepestOverlap(p, radii), 0);
  assert.ok(basicallySame(solver.pose(p), p, 0.002));
});

test("two bodies in the same place are pushed apart, and stay above the mat", () => {
  const p = overlapping();
  assert.ok(deepestOverlap(p, radii) > 0.15);
  const q = solver.pose(p);
  assert.ok(deepestOverlap(q, radii) < 0.03);
  for (const pl of q) for (const j of JOINTS) assert.ok(pl[j][1] > 0.02, j);
});

test("bodies exactly on top of each other are still separated (vertically)", () => {
  // Every pair of matching capsules is at distance zero: the push has no direction of its
  // own, so it goes up.
  const p: Pose = [standing(), standing()];
  const q = solver.pose(p);
  assert.ok(Math.abs(q[0].Head[1] - q[1].Head[1]) > 0.01);
  assert.ok(deepestOverlap(q, radii) < deepestOverlap(p, radii));
});

test("solving keeps the bones at their length", () => {
  const p = overlapping();
  const q = solver.pose(p);
  const len = (pl: Pose[0]) => Math.hypot(...pl.LeftHip.map((v, i) => v - pl.LeftKnee[i]));
  assert.ok(Math.abs(len(q[0]) - len(p[0])) < 0.01);
});

test("a bone of zero length is left alone rather than divided by zero", () => {
  const folded = withJoints(standing(-0.5), { LeftHand: [...standing(-0.5).LeftWrist] });
  const q = solver.pose([folded, standing(0.5)]);
  for (const pl of q) for (const j of JOINTS) assert.ok(pl[j].every(Number.isFinite), j);
  assert.ok(Math.hypot(...q[0].LeftHand.map((v, i) => v - q[0].LeftWrist[i])) < 0.01);
});

test("a mirrored pose solves to the mirrored result", () => {
  const p = overlapping();
  assert.ok(basicallySame(solver.pose(mirror(p)), mirror(solver.pose(p)), 0.001));
});

test("a two-frame transition keeps both ends exactly as single poses solve them", () => {
  const keys = [apart(), overlapping()];
  const t = solver.transition(keys);
  assert.equal(t.length, SUBSTEPS + 1);
  assert.ok(basicallySame(t[0], solver.pose(keys[0]), 1e-9));
  assert.ok(basicallySame(t.at(-1)!, solver.pose(keys[1]), 1e-9));
});

// QA D-02: in-between frames are interpolated point by point, which shortens a bone that turns; the solver must
// restore the keyframes' lengths, not keep the interpolated (shortened) ones.
test("a turning forearm keeps its length in the frames between keyframes", () => {
  const swing = (deg: number): Pose => {
    const p = standing(-1.5), e = p.LeftElbow, a = (deg * Math.PI) / 180;
    const turn = (v: readonly number[]) => {
      const dy = v[1] - e[1], dz = v[2] - e[2];
      return [v[0], e[1] + dy * Math.cos(a) - dz * Math.sin(a), e[2] + dy * Math.sin(a) + dz * Math.cos(a)] as [number, number, number];
    };
    return [withJoints(p, { LeftWrist: turn(p.LeftWrist), LeftHand: turn(p.LeftHand), LeftFingers: turn(p.LeftFingers) }), standing(1.5)];
  };
  const keys = [swing(0), swing(90), swing(180)];
  const forearm = (q: Pose) => Math.hypot(...q[0].LeftElbow.map((v, i) => v - q[0].LeftWrist[i]));
  const want = forearm(keys[0]);
  for (const [i, f] of solver.transition(keys).entries()) assert.ok(Math.abs(forearm(f) / want - 1) < 0.02, `frame ${i}: ${forearm(f).toFixed(3)} vs ${want.toFixed(3)}`);
});

test("a bone whose length changes between keyframes (a bending spine) moves between those lengths", () => {
  const spine = (y: number): Pose => [withJoints(standing(-1.5), { Neck: [-1.5, y, 0], Head: [-1.5, y + 0.2, 0] }), standing(1.5)];
  const keys = [spine(1.45), spine(1.45), spine(1.35)]; // Core–Neck: 0.30, 0.30, then 0.20
  const len = (q: Pose) => Math.hypot(...q[0].Core.map((v, i) => v - q[0].Neck[i]));
  const t = solver.transition(keys);
  // the frames between the first two keys keep 0.30; the ones between the last two lie between 0.30 and 0.20
  for (let i = 0; i <= SUBSTEPS; i++) assert.ok(Math.abs(len(t[i]) - 0.3) < 0.006, `frame ${i}: ${len(t[i]).toFixed(3)}`);
  for (let i = SUBSTEPS + 1; i < t.length - 1; i++) assert.ok(len(t[i]) < 0.3 && len(t[i]) > 0.2, `frame ${i}: ${len(t[i]).toFixed(3)}`);
});
