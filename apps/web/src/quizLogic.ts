/**
 * Pure, testable quiz feedback & scoring helpers (shared by UI and unit tests).
 */

export interface QuizOption {
  text: string;
  /** Specific coaching explanation why this answer is wrong (or omitted for the correct option). */
  wrongReason?: string;
}

export interface QuizQuestion {
  id: string;
  techniqueIndex: number;
  situation: string;
  options: QuizOption[];
  /** Index of the correct option inside `options`. */
  correct: number;
  /** Explanation shown when the user picks the right option (and summarized after a wrong pick). */
  correctReason: string;
  /** Transition ref that matches the exact situation described in `situation`. */
  ref: { type: "t"; i: number; reversed: boolean };
}

export interface QuizEvaluation {
  isCorrect: boolean;
  label: string;
  wrongExplanation: string;
  rightExplanation: string;
  tone: "success" | "error";
}

export function evaluateQuizAnswer(
  q: QuizQuestion,
  pickedIndex: number,
  lang: "de" | "en" | "ar" = "de",
): QuizEvaluation {
  const isCorrect = pickedIndex === q.correct;
  const pickedOption = q.options[pickedIndex];
  const labels = {
    de: { ok: "✓ Richtig!", bad: "✕ Nicht ganz." },
    en: { ok: "✓ Correct!", bad: "✕ Not quite." },
    ar: { ok: "✓ صحيح!", bad: "✕ ليس تماماً." },
  }[lang];

  if (isCorrect) {
    return {
      isCorrect: true,
      label: labels.ok,
      wrongExplanation: "",
      rightExplanation: q.correctReason,
      tone: "success",
    };
  }
  return {
    isCorrect: false,
    label: labels.bad,
    wrongExplanation: pickedOption?.wrongReason ?? "",
    rightExplanation: q.correctReason,
    tone: "error",
  };
}

/** Deterministic/injectable Fisher-Yates shuffle returning option display order (original indices). */
export function shuffleIndices(length: number, rng: () => number = Math.random): number[] {
  const arr = Array.from({ length }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Right answers in a row (each from another quiz run: a run asks each question once) that make a technique mastered. */
export const MASTERY_STREAK = 2;

/** The streak after an answer, and whether the technique now counts as mastered. A wrong answer starts again. */
export function recordAnswer(streak: number, correct: boolean): { streak: number; mastered: boolean } {
  const next = correct ? streak + 1 : 0;
  return { streak: next, mastered: next >= MASTERY_STREAK };
}
