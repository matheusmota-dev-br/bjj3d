import { test } from "vitest";
import assert from "node:assert/strict";
import { Db, type GraphFile } from "./data.ts";
import { expandQuery, findShortestPath, isRestartOrTapTransition, searchPositions } from "./pathfinder.ts";

const pos = (name: string) => ({ name, description: [], tags: [], refs: [], line: 0, pose: "" });
const tr = (name: string, from: number | null, to: number | null, properties: string[] = [], kind: string | null = null) =>
  ({ name, description: [], tags: [], properties, refs: [], line: 0, from, to, kind, poses: [] });
const file = (): GraphFile => ({
  substeps: 1,
  positions: [pos("staredown"), pos("closed guard"), pos("mount"), pos("back mount"), pos("WIP corner"), pos("mount high"), pos("side control"), pos("s mount")],
  transitions: [
    tr("pull guard", 0, 1, ["bottom"]),
    tr("sweep", 1, 2, ["bottom"]),
    tr("take back", 2, 3, ["top"], "choke"),
    tr("tap", 3, 0),
    tr("begin", 0, 2),
    tr("shortcut (wip)", 1, 3),
    tr("bridge", 2, 6, ["bidirectional"]),
    tr("gets away", 6, null),
    tr("finish", 6, 0),
    tr("appears", null, 2),
    tr("finish", 6, 2),
  ],
  techniques: {},
} as unknown as GraphFile);
const db = new Db(file());

test("expandQuery: nothing for nothing, aliases both ways", () => {
  assert.deepEqual(expandQuery("  "), []);
  assert.ok(expandQuery("RNC").includes("rear naked choke"));
  assert.ok(expandQuery("honey hole").includes("411"));
  assert.ok(expandQuery("inside sankaku").includes("saddle"));
});

test("searchPositions: the first positions without a query, best and shortest first with one, never work in progress", () => {
  assert.deepEqual(searchPositions(db, "", 2).map((h) => h.index), [0, 1]);
  assert.deepEqual(searchPositions(db, "").map((h) => h.index), [0, 1, 2, 3, 5, 6, 7]);
  // "mount" exactly, then starting with it, then containing it (shorter names first).
  assert.deepEqual(searchPositions(db, "mount").map((h) => h.index), [2, 5, 7, 3]);
  assert.deepEqual(searchPositions(db, "corner"), []);
});

test("findShortestPath: the same position is a path of no steps", () => {
  assert.deepEqual(findShortestPath(db, 2, 2), { positions: [2], steps: [], usedRestarts: false });
});

test("findShortestPath: the fewest moves, with who moves and the lock", () => {
  const p = findShortestPath(db, 1, 3)!;
  assert.deepEqual(p.positions, [1, 2, 3]);
  assert.deepEqual(p.steps.map((s) => [s.name, s.mover, s.kind, s.isRestart]), [["sweep", 1, null, false], ["take back", 0, "choke", false]]);
  assert.equal(p.usedRestarts, false);
  // Two steps do not fit in one.
  assert.equal(findShortestPath(db, 1, 3, 1), null);
});

test("findShortestPath: work in progress only when asked for", () => {
  assert.deepEqual(findShortestPath(db, 1, 3, 12, { includeWip: true })!.positions, [1, 3]);
});

test("findShortestPath: a perspective skips the other fighter's moves", () => {
  assert.equal(findShortestPath(db, 1, 3, 12, { perspective: "top" }), null);
  assert.equal(findShortestPath(db, 1, 3, 12, { perspective: "bottom" }), null);
  assert.deepEqual(findShortestPath(db, 1, 2, 12, { perspective: "bottom" })!.positions, [1, 2]);
});

test("findShortestPath: a tap or a restart only when allowed, and then it says so", () => {
  assert.equal(findShortestPath(db, 3, 2), null);
  const p = findShortestPath(db, 3, 2, 12, { allowRestarts: true })!;
  assert.deepEqual(p.positions, [3, 0, 2]);
  assert.equal(p.usedRestarts, true);
});

test("findShortestPath: a bidirectional move goes both ways; dead ends and unknown starts lead nowhere", () => {
  assert.deepEqual(findShortestPath(db, 6, 3)!.positions, [6, 2, 3]);
  assert.equal(findShortestPath(db, 99, 2), null);
});

test("isRestartOrTapTransition: only for moves that end or restart the match", () => {
  assert.equal(isRestartOrTapTransition(db, { type: "p", i: 0 }), false);
  assert.equal(isRestartOrTapTransition(db, { type: "t", i: 3, reversed: false }), true);
  assert.equal(isRestartOrTapTransition(db, { type: "t", i: 8, reversed: false }), true);
  assert.equal(isRestartOrTapTransition(db, { type: "t", i: 0, reversed: false }), true);
  assert.equal(isRestartOrTapTransition(db, { type: "t", i: 1, reversed: false }), false);
  assert.equal(isRestartOrTapTransition(db, { type: "t", i: 7, reversed: false }), false);
  assert.equal(isRestartOrTapTransition(db, { type: "t", i: 9, reversed: false }), false);
  // "finish" alone is no restart; only into or out of the staredown.
  assert.equal(isRestartOrTapTransition(db, { type: "t", i: 10, reversed: false }), false);
});

test("isRestartOrTapTransition: a move into a position the file no longer has is no restart", () => {
  const short = new Db(file());
  short.file.positions.length = 2;
  assert.equal(isRestartOrTapTransition(short, { type: "t", i: 1, reversed: false }), false);
  assert.equal(isRestartOrTapTransition(short, { type: "t", i: 2, reversed: false }), false);
});
