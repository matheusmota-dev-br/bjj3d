// Can the quiz be won without BJJ knowledge? Checks whether the right option is the longest one.
import { QUIZ_QUESTIONS } from "../../apps/web/src/quizData.ts";
const sets = QUIZ_QUESTIONS as unknown as Record<string, { options: { text: string }[]; correct: number; techniqueIndex: number }[]>;
for (const [lang, qs] of Object.entries(sets)) {
  if (!Array.isArray(qs)) continue;
  const longest = qs.filter((q) => { const L = q.options.map((o) => o.text.length); return L[q.correct] === Math.max(...L); }).length;
  const pos = qs.map((q) => q.correct);
  console.log(lang, { questions: qs.length, correctIsLongest: longest, correctIndexDistribution: [0, 1, 2].map((k) => pos.filter((p) => p === k).length), techniques: [...new Set(qs.map((q) => q.techniqueIndex))].length });
}
