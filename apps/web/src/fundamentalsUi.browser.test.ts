// The fundamentals course and the reaction quiz, on their own.

import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createFundamentalsOverlay, WHITE_BELT_COURSE } from "./fundamentalsUi.ts";
import { QUIZ_QUESTIONS } from "./quizData.ts";

const SEEN = "bjjatlas.grundkurs.seen.v2";
const OLD_DONE = "axisjj.grundkurs.done.v1";
const MASTERED = "bjjatlas.grundkurs.mastered.v2";
const STREAK = "bjjatlas.grundkurs.streak.v1";
const QUIZ = "bjjatlas.quiz.state.v2";

beforeEach(() => localStorage.clear());
afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); document.body.replaceChildren(); });

function make(o: { lang?: string; count?: number; hooks?: boolean } = {}) {
  const calls = { jump: vi.fn(), before: vi.fn(), close: vi.fn() };
  const ui = createFundamentalsOverlay({
    onJump: calls.jump,
    ...(o.lang ? { getLang: () => o.lang! } : {}),
    ...(o.count !== undefined ? { getPositionCount: () => o.count! } : {}),
    ...(o.hooks === false ? {} : { onBeforeOpen: calls.before, onClose: calls.close }),
  });
  document.body.append(ui.element);
  const $ = (s: string) => ui.element.querySelector<HTMLElement>(s)!;
  const $$ = (s: string) => Array.from(ui.element.querySelectorAll<HTMLElement>(s));
  const lang = (o.lang ?? "de") as "de" | "en" | "ar";
  /** The question on screen. */
  const current = () => QUIZ_QUESTIONS[lang].find((q) => q.situation === $(".atlas-card").textContent)!;
  /** Answers the question on screen, right or wrong; returns the question. */
  const answer = (right: boolean) => {
    const q = current();
    const pick = right ? q.correct : q.options.findIndex((_, i) => i !== q.correct);
    $$(".atlas-quiz-opt").find((b) => b.textContent === q.options[pick].text)!.click();
    return q;
  };
  const next = () => $(".atlas-btn-secondary").click();
  const text = () => ui.element.textContent!;
  return { ui, calls, $, $$, current, answer, next, text };
}

test("a saved quiz whose questions no longer exist starts afresh instead of breaking", () => {
  for (const finished of [false, true]) {
    localStorage.setItem(QUIZ, JSON.stringify({ questionIds: ["gone"], index: 0, answers: {}, orders: {}, finished }));
    const { ui, text } = make();
    ui.open("quiz");
    expect(text()).toContain("Frage 1 / 12");
    ui.element.remove();
  }
});

test("the course: German by default, its rows marked seen, mastered or open, a row ticked and unticked", () => {
  localStorage.setItem(MASTERED, "[22]");
  localStorage.setItem(SEEN, "[387]");
  const { $$, text } = make();
  expect(text()).toContain("statt 0 Positionen");
  expect(text()).toContain("Fortschritt: 1 / 12 Gesehen");
  expect(text()).toContain("★ 1 / 12 Geschafft (Quiz)");
  const checks = () => $$(".atlas-card button[aria-label]");
  expect(checks().slice(0, 3).map((b) => b.textContent)).toEqual(["★", "✓", "○"]);
  expect(checks()[2].getAttribute("aria-label")).toBe("Guard Recovery → Closed Guard – Als gesehen markieren");
  checks()[2].click();
  expect(checks()[2].textContent).toBe("✓");
  expect(checks()[2].getAttribute("aria-label")).toContain("Als offen markieren");
  expect(JSON.parse(localStorage.getItem(SEEN)!)).toEqual([387, 389]);
  checks()[2].click();
  expect(checks()[2].textContent).toBe("○");
});

test("the course in English and Arabic, with the number of positions", () => {
  expect(make({ lang: "en", count: 601 }).text()).toContain("instead of 601 positions");
  const ar = make({ lang: "ar", count: 601 });
  expect(ar.text()).toContain("بدلاً من 601 وضعية");
  expect(ar.text()).toContain(WHITE_BELT_COURSE[0].title.ar);
});

test("what was stored before: the old \"done\" list counts as seen; bad or missing entries count as nothing", () => {
  localStorage.setItem(OLD_DONE, JSON.stringify([22, "x"]));
  localStorage.setItem(MASTERED, "{}");
  localStorage.setItem(STREAK, "null");
  localStorage.setItem(QUIZ, JSON.stringify({ questionIds: [] }));
  const a = make();
  expect(a.ui.isSeen(22)).toBe(true);
  expect(a.ui.isMastered(22)).toBe(false);
  a.ui.open("quiz");
  expect(a.text()).toContain("Frage 1 / 12");
  localStorage.setItem(SEEN, "{broken");
  localStorage.setItem(QUIZ, "{broken");
  expect(make().ui.isSeen(22)).toBe(false);
});

test("storage that cannot be used: everything still works, nothing is remembered", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("denied"); });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("denied"); });
  const { ui, answer, $$, text } = make();
  $$(".atlas-card button[aria-label]")[0].click();
  expect(ui.isSeen(22)).toBe(true);
  ui.open("quiz");
  answer(true);
  expect(text()).toContain("✓ Richtig!");
});

test("markSeen: only course moves, drawn at once when the course is open, quietly otherwise", () => {
  const { ui, $$ } = make();
  ui.markSeen(999);
  expect(ui.isSeen(999)).toBe(false);
  ui.markSeen(22); // closed: stored, drawn on the next opening
  expect(ui.isSeen(22)).toBe(true);
  ui.open();
  ui.markSeen(387);
  expect($$(".atlas-card button[aria-label]")[1].textContent).toBe("✓");
  ui.markSeen(387);
  ui.open("quiz");
  ui.markSeen(389);
  expect(ui.isSeen(389)).toBe(true);
  expect(JSON.parse(localStorage.getItem(SEEN)!)).toEqual([22, 387, 389]);
});

test("the next technique follows the course; none after the last or for a move outside it", () => {
  const { ui } = make();
  expect(ui.getNextTechnique(22)!.ref.i).toBe(387);
  expect(ui.getNextTechnique(115)).toBeNull();
  expect(ui.getNextTechnique(999)).toBeNull();
});

test("opening, closing and jumping: focus in the panel, a notice only when the user closes it", () => {
  const { ui, calls, $, $$ } = make();
  ui.toggle();
  expect(ui.isOpen()).toBe(true);
  expect(calls.before).toHaveBeenCalledOnce();
  expect(document.activeElement).toBe($(".atlas-close-btn"));
  expect($$("[role=tab]").map((t) => t.getAttribute("aria-selected"))).toEqual(["true", "false"]);
  ui.toggle();
  expect(calls.close).toHaveBeenCalledOnce();
  $(".atlas-close-btn").click(); // closed already
  ui.open();
  $(".atlas-close-btn").click();
  expect(calls.close).toHaveBeenCalledTimes(2);
  ui.open();
  $$(".atlas-card button:not([aria-label])")[1].click();
  expect(calls.jump).toHaveBeenCalledWith({ type: "t", i: 387, reversed: false });
  expect(ui.isOpen()).toBe(false);
  ui.close();
  expect(calls.close).toHaveBeenCalledTimes(2);
  const bare = make({ hooks: false });
  bare.ui.toggle();
  bare.ui.toggle();
  expect(bare.ui.isOpen()).toBe(false);
});

test("the tabs switch between course and quiz", () => {
  const { $$, text } = make();
  $$("[role=tab]")[1].click();
  expect(text()).toContain("Frage 1 / 12");
  expect($$("[role=tab]")[1].className).toBe("atlas-tab active");
  $$("[role=tab]")[0].click();
  expect(text()).toContain("Fortschritt");
});

test("a whole quiz run: a wrong answer explained, the rest right, the missed one again, then all again", () => {
  const { ui, $, $$, answer, next, text } = make();
  ui.open("quiz");
  const first = answer(false);
  expect(text()).toContain("✕ Nicht ganz.");
  expect(text()).toContain("Richtige Lösung:");
  expect($$(".atlas-quiz-opt").every((b) => (b as HTMLButtonElement).disabled)).toBe(true);
  expect($$(".atlas-quiz-opt.is-correct")).toHaveLength(1);
  expect($$(".atlas-quiz-opt.is-wrong")).toHaveLength(1);
  expect($$(".atlas-quiz-opt.is-dim")).toHaveLength(first.options.length - 2);
  expect($(".atlas-quiz-feedback").className).toContain("is-err");
  next();
  for (let i = 2; i <= 12; i++) {
    expect(text()).toContain(`Frage ${i} / 12`);
    answer(true);
    expect($(".atlas-quiz-feedback").className).toContain("is-ok");
    expect(text()).not.toContain("Richtige Lösung:");
    if (i < 12) expect($(".atlas-btn-secondary").textContent).toBe("Nächste");
    next();
  }
  expect(text()).toContain("11 / 12 richtig");
  expect(text()).toContain("Wiederhole die falschen Fragen");
  expect($(".atlas-btn-primary").textContent).toBe("Falsche Fragen wiederholen (1)");
  $(".atlas-btn-primary").click();
  expect(text()).toContain("Frage 1 / 1");
  answer(true);
  expect($(".atlas-btn-secondary").textContent).toBe("Ergebnis anzeigen");
  next();
  expect(text()).toContain("1 / 1 richtig");
  expect(text()).toContain("Stark!");
  expect($$(".atlas-btn-primary").map((b) => b.textContent)).toEqual(["Nochmal"]);
  $(".atlas-btn-primary").click();
  expect(text()).toContain("Frage 1 / 12");
  // Two right answers in a row (in two runs) master a technique; a wrong one takes it back.
  answer(true);
  expect(ui.isMastered(first.techniqueIndex)).toBe(true);
  expect(localStorage.getItem(STREAK)).toContain(`"${first.techniqueIndex}":2`);
});

test("a wrong answer after mastering takes it back; a stale button from before the answer does not count", () => {
  localStorage.setItem(MASTERED, JSON.stringify([QUIZ_QUESTIONS.de[0].techniqueIndex]));
  const { ui, $$, answer } = make();
  ui.open("quiz");
  const stale = $$(".atlas-quiz-opt")[0];
  const q = answer(false);
  expect(ui.isMastered(q.techniqueIndex)).toBe(false);
  const stored = () => JSON.parse(localStorage.getItem(QUIZ)!).answers;
  const before = stored();
  stale.click();
  expect(stored()).toEqual(before);
});

test("\"show in 3D\" keeps the quiz where it was and opens the move", () => {
  const { ui, calls, $, answer } = make();
  ui.open("quiz");
  const q = answer(true);
  $(".atlas-btn-primary").click();
  expect(calls.jump).toHaveBeenCalledWith(q.ref);
  expect(ui.isOpen()).toBe(false);
  expect(JSON.parse(localStorage.getItem(QUIZ)!).answers[q.id]).toBe(q.correct);
});

test("a restored quiz without a saved order gets one, and its answer is shown; an index past the end is clamped", () => {
  const q = QUIZ_QUESTIONS.de[1];
  localStorage.setItem(QUIZ, JSON.stringify({ questionIds: [q.id], index: 5, answers: { [q.id]: q.correct }, orders: {}, finished: false }));
  const { ui, $$, text } = make();
  ui.open("quiz");
  expect(text()).toContain("Frage 1 / 1");
  expect($$(".atlas-quiz-opt")).toHaveLength(q.options.length);
  expect(text()).toContain("✓ Richtig!");
});

test("a wrong option without its own reason shows only the right answer", () => {
  const q = QUIZ_QUESTIONS.de[0];
  const wrong = q.options.findIndex((_, i) => i !== q.correct);
  const reason = q.options[wrong].wrongReason;
  delete q.options[wrong].wrongReason;
  try {
    localStorage.setItem(QUIZ, JSON.stringify({ questionIds: [q.id], index: 0, answers: { [q.id]: wrong }, orders: {}, finished: false }));
    const { ui, text } = make();
    ui.open("quiz");
    expect(text()).toContain("Richtige Lösung:");
    expect(text()).not.toContain("Typischer Fehler:");
  } finally {
    q.options[wrong].wrongReason = reason;
  }
});

test("results and questions in English and Arabic", () => {
  for (const [lang, some, all, retry, question] of [
    ["en", "Repeat the missed", "Strong work!", "Retry Missed (1)", "Question 1 / 1"],
    ["ar", "يمكنك إعادة", "ممتاز!", "إعادة الأسئلة الخاطئة (1)", "السؤال 1 / 1"],
  ] as const) {
    const [a, b] = QUIZ_QUESTIONS[lang];
    const wrong = a.options.findIndex((_, i) => i !== a.correct);
    localStorage.setItem(QUIZ, JSON.stringify({ questionIds: [a.id, b.id], index: 0, answers: { [a.id]: wrong, [b.id]: b.correct }, orders: {}, finished: true }));
    const s = make({ lang });
    s.ui.open("quiz");
    expect(s.text()).toContain("1 / 2");
    expect(s.text()).toContain(some);
    expect(s.$(".atlas-btn-primary").textContent).toBe(retry);
    s.$(".atlas-btn-primary").click();
    expect(s.text()).toContain(question);
    s.answer(false);
    expect(s.text()).toContain(lang === "en" ? "Why that's a common mistake:" : "لماذا هذا خطأ:");
    localStorage.setItem(QUIZ, JSON.stringify({ questionIds: [b.id], index: 0, answers: { [b.id]: b.correct }, orders: {}, finished: true }));
    const t = make({ lang });
    t.ui.open("quiz");
    expect(t.text()).toContain(all);
  }
});
