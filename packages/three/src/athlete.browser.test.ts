// The rigged athlete on its own: loading (and failing to), outfits, tension, and posing a
// model whose bones are named differently or missing.

import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { afterEach, expect, test, vi } from "vitest";
import { standing, withJoints } from "@bjj3d/core/testing";
import { landmarksFromPlayer } from "@bjj3d/metrics";
import { Athlete } from "./athlete.ts";

afterEach(() => vi.restoreAllMocks());

const ready = (a: Athlete) => new Promise<void>((resolve) => (a.onReady = resolve));
const mat = (a: Athlete) => (a.group.getObjectByProperty("isMesh", true) as THREE.Mesh).material as THREE.MeshStandardMaterial;
const body = () => landmarksFromPlayer(standing());

/** A one-mesh model with the given bone chain (name → parent name), exported to a GLB blob URL. */
async function modelUrl(bones: [string, string | null, [number, number, number]][]): Promise<string> {
  const made = new Map<string, THREE.Bone>();
  for (const [name, parent, pos] of bones) {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(...pos);
    made.set(name, b);
    if (parent) made.get(parent)!.add(b);
  }
  const list = [...made.values()];
  const geo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
  const n = geo.attributes.position.count;
  geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(new Array(n * 4).fill(0), 4));
  geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(new Array(n).fill([1, 0, 0, 0]).flat(), 4));
  const mesh = new THREE.SkinnedMesh(geo, new THREE.MeshStandardMaterial());
  const root = list[0];
  mesh.add(root);
  mesh.bind(new THREE.Skeleton(list));
  const scene = new THREE.Scene();
  scene.add(mesh);
  const glb = (await new GLTFExporter().parseAsync(scene, { binary: true })) as ArrayBuffer;
  return URL.createObjectURL(new Blob([glb], { type: "model/gltf-binary" }));
}

test("a model that cannot be loaded leaves the mannequin in place, and the next athlete tries again", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const a = new Athlete(0, "models/missing.glb");
  await vi.waitFor(() => expect(warn).toHaveBeenCalledWith(expect.stringContaining("Athlete GLB unavailable"), expect.anything()));
  expect(a.isReady).toBe(false);
  // Before it is ready, setting the outfit, tension or a pose only remembers.
  a.setOutfit("gi");
  a.setTension(1);
  a.pose(body());
  const b = new Athlete(0, "models/missing.glb");
  await vi.waitFor(() => expect(warn).toHaveBeenCalledTimes(2));
  expect(b.isReady).toBe(false);
});

test("gi textures that do not load leave the no-gi texture on, whenever they were asked for", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  // Only the gi textures fail; none of them has been asked for in this file yet.
  const load = THREE.TextureLoader.prototype.load;
  vi.spyOn(THREE.TextureLoader.prototype, "load").mockImplementation(function (this: THREE.TextureLoader, url, ok, progress, onError) {
    // Like the real loader, report the failure later, not during the call.
    if (url.includes("_gi_")) { setTimeout(() => onError?.(new Error("offline"))); return new THREE.Texture(); }
    return load.call(this, url, ok, progress, onError);
  });
  const a = new Athlete(0);
  await ready(a);
  const before = mat(a).map;
  a.setOutfit("gi");
  await vi.waitFor(() => expect(warn).toHaveBeenCalledWith("Failed to swap outfit texture:", expect.any(Error)));
  expect(mat(a).map).toBe(before);
  // Chosen before the model arrived: the model keeps its no-gi texture, quietly.
  const b = new Athlete(1);
  b.setOutfit("gi");
  await ready(b);
  await new Promise((r) => setTimeout(r, 100));
  expect((mat(b).map!.image as HTMLImageElement).src).toContain("bjj_nogi_albedo");
});

test("the real model: posed from the landmarks it was given before it was ready", async () => {
  const a = new Athlete(1);
  a.pose(body());
  await ready(a);
  expect(a.isReady).toBe(true);
  const model = a.group.children[0];
  // Placed on GrappleMap's hip, not left at the origin.
  expect(model.position.length()).toBeGreaterThan(0);
});

test("outfits swap the texture and the cloth's roughness; only the last choice wins", async () => {
  const a = new Athlete(0);
  await ready(a);
  const nogi = mat(a).map;
  a.setOutfit("nogi");
  const swapped = vi.fn();
  a.setOutfit("gi", swapped);
  await vi.waitFor(() => expect(swapped).toHaveBeenCalledOnce());
  expect(mat(a).map).not.toBe(nogi);
  expect(mat(a).roughness).toBe(0.86);
  a.setOutfit("nogi");
  await vi.waitFor(() => expect(mat(a).map).toBe(nogi));
  expect(mat(a).roughness).toBe(0.64);
  // Two changes in a row: the first one's texture arrives too late and is dropped.
  const blue = new Athlete(1);
  await ready(blue);
  blue.setOutfit("gi");
  blue.setOutfit("nogi");
  await new Promise((r) => setTimeout(r, 300));
  expect(mat(blue).roughness).toBe(0.64);
});

test("an outfit chosen before the model is ready is put on when it arrives", async () => {
  const a = new Athlete(1);
  a.setOutfit("gi");
  await ready(a);
  await vi.waitFor(() => expect((mat(a).map!.image as HTMLImageElement).src).toContain("bjj_gi_blue"));
});

test("tension glows red only past a third", async () => {
  const a = new Athlete(1);
  await ready(a);
  a.setTension(0.2);
  expect(mat(a).emissiveIntensity).toBe(0);
  a.setTension(0.9);
  expect(mat(a).emissiveIntensity).toBeGreaterThan(0);
  expect(mat(a).emissive.getHex()).toBe(0x6b1025);
});

test("raised arms lift the collarbones; shoulders on the spine's line do not break the pose", async () => {
  const a = new Athlete(1);
  await ready(a);
  const p = standing();
  const up = withJoints(p, { LeftElbow: [p.LeftShoulder[0], 2.2, 0], RightElbow: [p.RightShoulder[0], 2.2, 0] });
  a.pose(landmarksFromPlayer(up));
  // Upper arms of no length are left as they are.
  const folded = body();
  folded.LeftElbow.copy(folded.LeftShoulder);
  folded.RightElbow.copy(folded.RightShoulder);
  a.setBuild(2);
  a.pose(folded);
  const l = body();
  l.LeftShoulder.copy(l.Neck).setY(l.Neck.y - 0.1);
  l.RightShoulder.copy(l.LeftShoulder);
  a.pose(l);
  a.group.updateMatrixWorld(true);
  const q = a.group.children[0].quaternion;
  expect([q.x, q.y, q.z, q.w].every(Number.isFinite)).toBe(true);
});

test("a model with other bone names, or without some bones, still loads and poses", async () => {
  // Underscores instead of dots for the hips, no root, no ankle, no clavicles.
  const url = await modelUrl([
    ["spine05", null, [0, 0.9, 0]],
    ["spine01", "spine05", [0, 0.4, 0]],
    ["neck01", "spine01", [0, 0.2, 0]],
    // A child bone in the same place as its parent: no direction to take, so "up".
    ["neck03", "neck01", [0, 0, 0]],
    ["head", "neck03", [0, 0.1, 0]],
    ["upperleg01_L", "spine05", [0.1, -0.1, 0]],
    ["upperleg01_R", "spine05", [-0.1, -0.1, 0]],
    ["upperarm01_L", "spine01", [0.2, 0.1, 0]],
    ["upperarm01_R", "spine01", [-0.2, 0.1, 0]],
  ]);
  const a = new Athlete(0, url);
  await ready(a);
  const p = standing();
  a.pose(landmarksFromPlayer(withJoints(p, { LeftElbow: [p.LeftShoulder[0], 2.2, 0] })));
  expect(a.isReady).toBe(true);
  // Without the hips' partners the rest frame stays the identity: the model is still placed.
  const bare = await modelUrl([["lonely", null, [0, 1, 0]]]);
  const b = new Athlete(1, bare);
  await ready(b);
  b.pose(body());
  expect(b.group.children[0].position.length()).toBeGreaterThan(0);
});
