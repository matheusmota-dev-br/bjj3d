// The viewer once the rigged athletes have loaded: outfits, thumbnails and the customizing
// screen drawn with them, the joint glow on the athlete, balance hidden again, a portrait lens.

import * as THREE from "three";
import { afterEach, expect, test } from "vitest";
import { ARMBAR, clip, disposeViewers, inside, loadDb, makeViewer, run } from "./test/viewer-fixtures.ts";
import type { Viewer } from "./viewer.ts";

afterEach(disposeViewers);

const STANDING = { type: "p", i: 94 } as const;
type WithAthletes = { fighters: { athlete: { group: THREE.Group; isReady: boolean } }[] };
const athletes = (v: Viewer) => (v as unknown as WithAthletes).fighters.map((f) => f.athlete);
const glow = (v: Viewer, i: number) =>
  ((athletes(v)[i].group.getObjectByProperty("isMesh", true) as THREE.Mesh).material as THREE.MeshStandardMaterial).emissiveIntensity;
const athletesReady = (v: Viewer) => new Promise<void>((resolve) => (v.onAthletesReady = resolve));

test("a new outfit is put on both athletes, then the viewer says so; the same outfit changes nothing", async () => {
  const v = makeViewer();
  await athletesReady(v);
  const swapped = athletesReady(v);
  v.setOutfit("gi");
  await swapped;
  expect(v.outfit).toBe("gi");
  let again = false;
  v.onAthletesReady = () => { again = true; };
  v.setOutfit("gi");
  await new Promise((r) => setTimeout(r, 50));
  expect(again).toBe(false);
});

test("with the athletes in solid: thumbnails and the customizing screen show them, not the mannequins", async () => {
  const db = await loadDb();
  const v = makeViewer();
  await athletesReady(v);
  v.setLook("solid");
  v.show(clip(db, ARMBAR));
  v.setShowBalance(true);
  run(v, 2);
  const [thumb] = v.thumbnails([0], 64, 36);
  expect(thumb.startsWith("data:image/jpeg")).toBe(true);
  expect(athletes(v).every((a) => a.group.visible)).toBe(true);
  expect(inside(v).fighters.every((f) => !f.mannequin.group.visible)).toBe(true);
  v.studioPose = db.poses(STANDING)[0];
  v.setStudio(0);
  run(v, 2);
  expect(athletes(v)[0].group.visible).toBe(true);
  expect(athletes(v)[1].group.visible).toBe(false);
  v.setStudio(null);
});

test("the attacked athlete glows while shown, and goes dark when hidden", async () => {
  const db = await loadDb();
  const v = makeViewer();
  await athletesReady(v);
  v.setLook("solid");
  v.show(clip(db, ARMBAR));
  v.time = v.last;
  run(v, 1);
  const player = inside(v).target!.player;
  expect(glow(v, player)).toBeGreaterThan(0);
  v.visible = player === 0 ? [false, true] : [true, false];
  run(v, 1);
  expect(glow(v, player)).toBe(0);
});

test("balance: drawn only for the fighters shown, and hidden again when turned off", async () => {
  const db = await loadDb();
  const v = makeViewer();
  v.show(clip(db, ARMBAR));
  v.setShowBalance(true);
  v.visible = [true, false];
  run(v, 1);
  const groups = (v as unknown as { balanceVisuals: { group: THREE.Group }[] }).balanceVisuals.map((b) => b.group);
  expect(groups.map((g) => g.visible)).toEqual([true, false]);
  // Turned off by the setting alone (without setShowBalance), the next frame hides them.
  (v as unknown as { showBalance: boolean }).showBalance = false;
  groups[0].visible = true;
  run(v, 1);
  expect(groups.every((g) => !g.visible)).toBe(true);
  // Turned on and off by the setting: shown at once, hidden at once.
  v.setShowBalance(true);
  expect(groups.every((g) => g.visible)).toBe(true);
  v.setShowBalance(false);
  expect(groups.every((g) => !g.visible)).toBe(true);
});

test("on a portrait screen the lens opens vertically instead of backing off", () => {
  const v = makeViewer(90, 160);
  expect(v.camera.aspect).toBeLessThan(1);
  expect(v.camera.fov).toBeGreaterThan(40);
});
