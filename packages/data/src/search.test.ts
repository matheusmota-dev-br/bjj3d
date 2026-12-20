import { test } from "vitest";
import assert from "node:assert/strict";
import type { Db } from "./data.ts";
import { isWipName, normalizeText, searchGrouped } from "./search.ts";

// A tiny graph: three moves (one of them a course technique, one work in progress), three positions.
const db = {
  file: {
    substeps: 1,
    positions: [
      { name: "back mount", tags: ["back"] },
      { name: "WIP corner", tags: [] },
      { name: "of choke", tags: [] },
      { name: "choke defense", tags: ["strangle"] },
    ],
    transitions: [
      { name: "choke from back", from: 0, to: null, tags: [], properties: [], kind: "choke" },
      { name: "roll (wip)", from: 1, to: 0, tags: [], properties: [], kind: null },
      { name: "twister", from: 0, to: 0, tags: [], properties: ["bottom"], kind: "spine" },
      { name: "hip bump", from: 0, to: null, tags: ["sweep"], properties: [], kind: null },
    ],
    techniques: {
      3: { id: "hip-bump", names: { en: "Hip bump sweep", de: "Hüftstoß" }, defensive: false },
      0: { id: "rnc", names: { en: "Rear naked choke" }, belt: "white", giMode: ["nogi"], defensive: true },
    },
  },
} as unknown as Db;
const ids = (refs: { i: number }[]) => refs.map((r) => r.i);

test("an empty query finds nothing", () => {
  assert.deepEqual(searchGrouped(db, "   "), { course: [], moves: [], positions: [] });
});

test("work in progress is hidden unless asked for", () => {
  assert.equal(isWipName("WIP"), true);
  assert.deepEqual(ids(searchGrouped(db, "corner").positions), []);
  assert.deepEqual(ids(searchGrouped(db, "roll").moves), []);
  assert.deepEqual(ids(searchGrouped(db, "corner", { includeWip: true }).positions), [1]);
  assert.deepEqual(ids(searchGrouped(db, "roll", { includeWip: true }).moves), [1]);
});

test("a word from a synonym group finds the others, a little below the word itself", () => {
  // Two words, so no whole-phrase match: "strangle" reaches "choke" through its group.
  const hit = searchGrouped(db, "strangle back");
  assert.deepEqual(ids(hit.course), [0]);
  assert.deepEqual(ids(searchGrouped(db, "choke back").course), [0]);
});

test("a typo of one letter still finds a word; short and far-off words are passed over", () => {
  assert.deepEqual(ids(searchGrouped(db, "chokr").positions), [2, 3]);
  assert.deepEqual(ids(searchGrouped(db, "qqqqq").positions), []);
});

test("course techniques are found by every name, their id, belt, gi mode and defensive words", () => {
  assert.deepEqual(ids(searchGrouped(db, "Hüftstoß").course), [3]);
  assert.deepEqual(ids(searchGrouped(db, "nogi white").course), [0]);
  assert.deepEqual(ids(searchGrouped(db, "verteidigung").course), [0]);
});

test("a kind without search terms is still found by its own name and label", () => {
  assert.deepEqual(ids(searchGrouped(db, "spine").moves), [2]);
  assert.deepEqual(ids(searchGrouped(db, "wirbelsaeule", { kindLabel: () => "Wirbelsäule" }).moves), [2]);
});

test("a whole query from a synonym group scores below the query itself; results come best first", () => {
  // "strangle" is a tag of position 3 (exact) and, through its group, the "choke" of position 2.
  assert.deepEqual(ids(searchGrouped(db, "strangle").positions), [3, 2]);
});

test("a query of punctuation only finds nothing", () => {
  assert.deepEqual(searchGrouped(db, "?!"), { course: [], moves: [], positions: [] });
});

test("normalizeText folds umlauts, accents and punctuation", () => {
  assert.equal(normalizeText("Würger: Mata-Leão!"), "wuerger mata leao");
});
