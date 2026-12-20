import { test } from "vitest";
import assert from "node:assert/strict";
import { evaluateQuizAnswer, recordAnswer, MASTERY_STREAK, type QuizQuestion } from "./quizLogic.ts";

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

const question: QuizQuestion = {
  id: "q", techniqueIndex: 0, situation: "…", correct: 0, correctReason: "because",
  options: [{ text: "right" }, { text: "wrong, explained", wrongReason: "too late" }, { text: "wrong, unexplained" }],
  ref: { type: "t", i: 0, reversed: false },
};

test("feedback is German unless asked otherwise, and names the right reason either way", () => {
  assert.deepEqual(evaluateQuizAnswer(question, 0), { isCorrect: true, label: "✓ Richtig!", wrongExplanation: "", rightExplanation: "because", tone: "success" });
  assert.equal(evaluateQuizAnswer(question, 1, "en").label, "✕ Not quite.");
  assert.equal(evaluateQuizAnswer(question, 1).wrongExplanation, "too late");
});

test("a wrong option without its own reason, or one that does not exist, explains nothing extra", () => {
  assert.equal(evaluateQuizAnswer(question, 2).wrongExplanation, "");
  assert.equal(evaluateQuizAnswer(question, 9, "ar").wrongExplanation, "");
  assert.equal(evaluateQuizAnswer(question, 9).rightExplanation, "because");
});
