// Simplified anthropometric Center of Gravity (CoG) and support-base polygon
// computed purely from GrappleMap's 23 joints. This is a geometric approximation
// (no mass distribution or ground-reaction force sensors are in the input data).

import * as THREE from "three";
import { JOINTS, type Joint } from "@bjj3d/core";
import type { Landmarks } from "./landmarks.ts";

/** Standard Winter/Dempster-inspired relative mass weights summing to 1.0. */
const WEIGHTS: Partial<Record<Joint, number>> = {
  Head: 0.08,
  Neck: 0.05,
  Core: 0.34,
  LeftShoulder: 0.03,
  RightShoulder: 0.03,
  LeftElbow: 0.025,
  RightElbow: 0.025,
  LeftWrist: 0.015,
  RightWrist: 0.015,
  LeftHip: 0.09,
  RightHip: 0.09,
  LeftKnee: 0.06,
  RightKnee: 0.06,
  LeftAnkle: 0.025,
  RightAnkle: 0.025,
};

export interface BalanceReading {
  /** Weighted 3D center of gravity (segment approximation). */
  cog: THREE.Vector3;
  /** Projected convex-hull polygon of mat-contacting joints (XZ plane, y = 0.008). */
  base: THREE.Vector3[];
  /** True if the horizontal CoG projection sits inside the support base polygon. */
  stable: boolean;
}

/** Weighted Center of Gravity across a fighter's landmarks. */
export function centerOfGravity(l: Landmarks, target = new THREE.Vector3()): THREE.Vector3 {
  target.set(0, 0, 0);
  let sum = 0;
  for (const [joint, w] of Object.entries(WEIGHTS) as [Joint, number][]) {
    const p = l[joint];
    if (!p) continue;
    target.addScaledVector(p, w);
    sum += w;
  }
  return sum > 0 ? target.divideScalar(sum) : target;
}

/** Monotone-chain 2D convex hull on (x, z) points. */
function convexHullXZ(pts: THREE.Vector3[]): THREE.Vector3[] {
  if (pts.length <= 2) return pts.map((p) => new THREE.Vector3(p.x, 0.008, p.z));
  const sorted = [...pts].sort((a, b) => a.x - b.x || a.z - b.z);
  const cross = (o: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3) =>
    (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x);

  const lower: THREE.Vector3[] = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: THREE.Vector3[] = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  upper.pop();
  lower.pop();
  return [...lower, ...upper].map((p) => new THREE.Vector3(p.x, 0.008, p.z));
}

function pointInPolygonXZ(x: number, z: number, poly: THREE.Vector3[]): boolean {
  if (poly.length < 3) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, zi = poly[i].z;
    const xj = poly[j].x, zj = poly[j].z;
    const intersect = (zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Computes Center of Gravity, mat support base polygon, and stability flag.
 * Contact threshold defaults to 0.16 m above mat height (0).
 */
export function computeBalance(l: Landmarks, contactThreshold = 0.16): BalanceReading {
  const cog = centerOfGravity(l);
  const all = JOINTS.map((j) => l[j]).filter(Boolean);
  const minY = Math.min(...all.map((p) => p.y));
  const cutoff = Math.max(contactThreshold, minY + 0.08);
  const contacts = all.filter((p) => p.y <= cutoff);
  const source = contacts.length >= 3 ? contacts : [...all].sort((a, b) => a.y - b.y).slice(0, 3);
  const base = convexHullXZ(source);
  const stable = pointInPolygonXZ(cog.x, cog.z, base);
  return { cog, base, stable };
}
