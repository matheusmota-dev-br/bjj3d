import { test } from "vitest";
import assert from "node:assert/strict";
import * as THREE from "three";
import { centerOfGravity, computeBalance } from "./balance.ts";
import type { Landmarks } from "./landmarks.ts";

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const marks = (m: Partial<Landmarks>) => m as Landmarks;

test("the center of gravity weighs only the joints that are there", () => {
  const cog = centerOfGravity(marks({ Head: v(0, 2, 0), Core: v(0, 1, 0) }));
  // Head 0.08 and Core 0.34: the core pulls it down.
  assert.ok(Math.abs(cog.y - (0.08 * 2 + 0.34 * 1) / 0.42) < 1e-9);
});

test("without any weighted joint the center of gravity stays at the origin", () => {
  assert.deepEqual(centerOfGravity(marks({ LeftToe: v(3, 3, 3) })).toArray(), [0, 0, 0]);
});

test("standing on four points over the center: a closed base, stable", () => {
  const r = computeBalance(marks({
    Core: v(0, 1, 0),
    LeftAnkle: v(-0.3, 0, -0.3), RightAnkle: v(0.3, 0, -0.3), LeftWrist: v(-0.3, 0, 0.3), RightWrist: v(0.3, 0, 0.3),
  }));
  assert.equal(r.base.length, 4);
  assert.ok(r.base.every((p) => p.y === 0.008));
  assert.equal(r.stable, true);
});

test("floating with only two low points: the three lowest joints make the base", () => {
  const r = computeBalance(marks({
    Core: v(0, 2, 0.5), Head: v(0, 2.5, 1),
    LeftAnkle: v(-1, 0.5, 0), RightAnkle: v(1, 0.5, 0),
  }));
  assert.equal(r.base.length, 3);
});

test("two joints are no base to stand on", () => {
  const r = computeBalance(marks({ Core: v(0, 0, 0), Head: v(1, 0, 0) }));
  assert.equal(r.base.length, 2);
  assert.equal(r.stable, false);
});
