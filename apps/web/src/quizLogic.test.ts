import { test } from "vitest";
import assert from "node:assert/strict";
import { recordAnswer, MASTERY_STREAK } from "./quizLogic.ts";

// QA Q-01: a technique counts as mastered after right answers in two quiz runs in a row, not after one.
test("one right answer is not mastery; two in a row are", () => {
  assert.equal(MASTERY_STREAK, 2);
  const once = recordAnswer(0, true);
  assert.deepEqual(once, { streak: 1, mastered: false });
  assert.deepEqual(recordAnswer(once.streak, true), { streak: 2, mastered: true });
});

test("a wrong answer starts the count again and takes mastery away", () => {
  assert.deepEqual(recordAnswer(2, false), { streak: 0, mastered: false });
  assert.deepEqual(recordAnswer(recordAnswer(1, false).streak, true), { streak: 1, mastered: false });
});
