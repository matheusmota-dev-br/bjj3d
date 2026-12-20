import { copyLang } from "./i18n.ts";
// Curated 12-technique BJJ Atlas White-Belt Fundamentals drawer + interactive Reaction Quiz.
// Shields beginners from all 601 GrappleMap positions and drills opponent-reaction decisions.
// Dual progress: "gesehen" (all steps played in 3D) & "geschafft" (quiz answered correctly).

import type { Ref } from "@bjj3d/data";
import { APP_NAME } from "./brand.ts";
import { QUIZ_QUESTIONS } from "./quizData.ts";
import { evaluateQuizAnswer, recordAnswer, shuffleIndices, type QuizQuestion } from "./quizLogic.ts";

export interface CourseItem {
  group: { de: string; en: string; ar: string };
  title: { de: string; en: string; ar: string };
  mode: string;
  note: { de: string; en: string; ar: string };
  ref: { type: "t"; i: number; reversed: boolean };
}

export const WHITE_BELT_COURSE: CourseItem[] = [
  { group: { de: "1 · Escapes", en: "1 · Escapes", ar: "1 · الهروب" }, title: { de: "Upa Escape (Mount)", en: "Upa Escape (Mount)", ar: "هروب Upa (من Mount)" }, mode: "Gi / No-Gi", note: { de: "Arm & Fuß blockieren, diagonal brücken", en: "Trap arm & foot, bridge diagonally", ar: "تثبيت الذراع والقدم، جسر مائل" }, ref: { type: "t", i: 22, reversed: false } },
  { group: { de: "1 · Escapes", en: "1 · Escapes", ar: "1 · الهروب" }, title: { de: "Side Control Shrimp Escape", en: "Side Control Shrimp Escape", ar: "هروب Shrimp (من Side Control)" }, mode: "Gi / No-Gi", note: { de: "Frames an Hals & Hüfte", en: "Frames on neck & hip", ar: "إطارات عند الرقبة والورك" }, ref: { type: "t", i: 387, reversed: false } },
  { group: { de: "1 · Escapes", en: "1 · Escapes", ar: "1 · الهروب" }, title: { de: "Guard Recovery → Closed Guard", en: "Guard Recovery → Closed Guard", ar: "استعادة الحرس ← Closed Guard" }, mode: "Gi / No-Gi", note: { de: "Hüfte zurückbringen & schließen", en: "Bring hips back & close", ar: "إرجاع الورك والإغلاق" }, ref: { type: "t", i: 389, reversed: false } },
  { group: { de: "1 · Escapes", en: "1 · Escapes", ar: "1 · الهروب" }, title: { de: "Back Escape (Seatbelt → Safe)", en: "Back Escape (Seatbelt → Safe)", ar: "هروب من الظهر (Seatbelt)" }, mode: "Gi / No-Gi", note: { de: "Würgearm sichern & Schulter zur Matte", en: "Control choking arm & shoulder to mat", ar: "تأمين الذراع الخانقة والكتف للبساط" }, ref: { type: "t", i: 314, reversed: false } },
  { group: { de: "2 · Closed Guard", en: "2 · Closed Guard", ar: "2 · الحرس المغلق" }, title: { de: "Hip Bump Sweep", en: "Hip Bump Sweep", ar: "إسقاط Hip Bump" }, mode: "Gi / No-Gi", note: { de: "Gegen zu aufrechte Haltung", en: "Against upright posture", ar: "ضد الوضعية المنتصبة" }, ref: { type: "t", i: 94, reversed: false } },
  { group: { de: "2 · Closed Guard", en: "2 · Closed Guard", ar: "2 · الحرس المغلق" }, title: { de: "Pendulum / Flower Sweep", en: "Pendulum / Flower Sweep", ar: "إسقاط البندول / الزهرة" }, mode: "Gi / No-Gi", note: { de: "Winkel & Bein-Pendel", en: "Angle & leg pendulum", ar: "زاوية وتأرجح الساق" }, ref: { type: "t", i: 89, reversed: false } },
  { group: { de: "2 · Closed Guard", en: "2 · Closed Guard", ar: "2 · الحرس المغلق" }, title: { de: "Armbar-Setup", en: "Armbar Setup", ar: "إعداد Armbar" }, mode: "Gi / No-Gi", note: { de: "90°-Winkel & Knie eng", en: "90° angle & tight knees", ar: "زاوية 90° وركبتان مضمومتان" }, ref: { type: "t", i: 92, reversed: false } },
  { group: { de: "2 · Closed Guard", en: "2 · Closed Guard", ar: "2 · الحرس المغلق" }, title: { de: "Kimura (Konter gegen Stützhand)", en: "Kimura (vs. Hand Post)", ar: "Kimura (ضد اليد المسنودة)" }, mode: "Gi / No-Gi", note: { de: "Figure-Four-Grip bei 90°", en: "Figure-four grip at 90°", ar: "مسكة Figure-Four بزاوية 90°" }, ref: { type: "t", i: 101, reversed: false } },
  { group: { de: "2 · Closed Guard", en: "2 · Closed Guard", ar: "2 · الحرس المغلق" }, title: { de: "Wechsel zum Triangle Choke", en: "Switch to Triangle Choke", ar: "الانتقال إلى Triangle Choke" }, mode: "Gi / No-Gi", note: { de: "Aus Spiderweb: ein Arm rein, einer raus", en: "From Spiderweb: one arm in, one out", ar: "من Spiderweb: ذراع بالداخل وأخرى بالخارج" }, ref: { type: "t", i: 74, reversed: false } },
  { group: { de: "3 · Passing & Finishes", en: "3 · Passing & Finishes", ar: "3 · التمرير والإنهاء" }, title: { de: "Knee Cut / Slice Pass", en: "Knee Cut / Slice Pass", ar: "تمرير Knee Cut / Slice" }, mode: "Gi / No-Gi", note: { de: "Knie-Linie kontrollieren & durchgleiten", en: "Control knee line & slice through", ar: "السيطرة على خط الركبة والعبور" }, ref: { type: "t", i: 419, reversed: false } },
  { group: { de: "3 · Passing & Finishes", en: "3 · Passing & Finishes", ar: "3 · التمرير والإنهاء" }, title: { de: "Armbar aus Knee on Belly", en: "Armbar from Knee on Belly", ar: "Armbar من Knee on Belly" }, mode: "Gi / No-Gi", note: { de: "Brustdruck beim Schritt um den Kopf", en: "Chest pressure stepping over the head", ar: "ضغط الصدر أثناء العبور فوق الرأس" }, ref: { type: "t", i: 458, reversed: false } },
  { group: { de: "3 · Passing & Finishes", en: "3 · Passing & Finishes", ar: "3 · التمرير والإنهاء" }, title: { de: "Rear Naked Choke", en: "Rear Naked Choke", ar: "خنق Rear Naked Choke" }, mode: "Gi / No-Gi", note: { de: "Arm isolieren, V um die Halsseiten", en: "Isolate arm, V around neck sides", ar: "عزل الذراع، حرف V حول جانبي الرقبة" }, ref: { type: "t", i: 115, reversed: false } },
];

const SEEN_KEY = "bjjatlas.grundkurs.seen.v2";
const OLD_DONE_KEY = "axisjj.grundkurs.done.v1";
const MASTERED_KEY = "bjjatlas.grundkurs.mastered.v2";
/** Right answers in a row per technique index (see recordAnswer). */
const STREAK_KEY = "bjjatlas.grundkurs.streak.v1";
function loadStreaks(): Record<number, number> {
  try { return JSON.parse(localStorage.getItem(STREAK_KEY) ?? "{}") ?? {}; } catch { return {}; }
}
const QUIZ_STATE_KEY = "bjjatlas.quiz.state.v2";

function loadSet(key: string, fallbackKey?: string): Set<number> {
  try {
    const raw = localStorage.getItem(key) ?? (fallbackKey ? localStorage.getItem(fallbackKey) : null);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed.filter((x) => typeof x === "number") : []);
  } catch {
    return new Set();
  }
}
function saveSet(key: string, set: Set<number>) {
  try { localStorage.setItem(key, JSON.stringify([...set])); } catch { /* ignore */ }
}

interface SavedQuizState {
  questionIds: string[];
  index: number;
  answers: Record<string, number>; // questionId -> picked original option index
  orders: Record<string, number[]>; // questionId -> shuffled display order of original option indices
  finished: boolean;
}

function loadQuizState(): SavedQuizState | null {
  try {
    const raw = localStorage.getItem(QUIZ_STATE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as SavedQuizState;
    if (!Array.isArray(p.questionIds) || !p.questionIds.length) return null;
    return p;
  } catch {
    return null;
  }
}
function saveQuizState(state: SavedQuizState) {
  try { localStorage.setItem(QUIZ_STATE_KEY, JSON.stringify(state)); } catch { /* ignore */ }
}

function copy(raw: string) {
  const lang = copyLang(raw);
  if (lang === "ar") {
    return {
      title: `★ ${APP_NAME} · الأساسيات والاختبار`,
      sub: (n: number) => `بداية منظمة للحزام الأبيض بدلاً من ${n} وضعية`,
      tabCourse: "الدورة (12)",
      tabQuiz: "اختبار رد الفعل",
      progress: "التقدم",
      seen: "تمت المشاهدة",
      mastered: "مُتقَن (اختبار)",
      markSeen: "تحديد كمشاهد",
      markUnseen: "تحديد كغير مشاهد",
      qProgress: (i: number, n: number) => `السؤال ${i} / ${n}`,
      show3d: "← عرض ثلاثي الأبعاد",
      next: "التالي",
      finish: "عرض النتيجة",
      resultTitle: (ok: number, total: number) => `${ok} / ${total} إجابة صحيحة`,
      resultSub: (ok: number, total: number) =>
        ok === total ? "ممتاز! أجبت على كل الأسئلة بشكل صحيح." : "يمكنك إعادة الأسئلة الخاطئة لتثبيت التوقيت ورد الفعل.",
      retryAll: "إعادة الاختبار كاملاً",
      retryWrong: (n: number) => `إعادة الأسئلة الخاطئة (${n})`,
      correctLabel: "الحل الصحيح:",
      wrongLabel: "لماذا هذا خطأ:",
      close: "إغلاق",
    };
  }
  if (lang === "en") {
    return {
      title: `★ ${APP_NAME} · Fundamentals & Quiz`,
      sub: (n: number) => `Focused white-belt start instead of ${n} positions`,
      tabCourse: "Course (12)",
      tabQuiz: "Reaction Quiz",
      progress: "Progress",
      seen: "Seen",
      mastered: "Mastered (Quiz)",
      markSeen: "Mark as seen",
      markUnseen: "Mark as unseen",
      qProgress: (i: number, n: number) => `Question ${i} / ${n}`,
      show3d: "Show in 3D →",
      next: "Next",
      finish: "Show Results",
      resultTitle: (ok: number, total: number) => `${ok} / ${total} correct`,
      resultSub: (ok: number, total: number) =>
        ok === total ? "Strong work! You nailed every reaction." : "Repeat the missed questions to lock in the right reaction.",
      retryAll: "Restart Quiz",
      retryWrong: (n: number) => `Retry Missed (${n})`,
      correctLabel: "Right answer:",
      wrongLabel: "Why that's a common mistake:",
      close: "Close",
    };
  }
  return {
    title: `★ ${APP_NAME} · Grundkurs & Quiz`,
    sub: (n: number) => `Fokussierter White-Belt-Start statt ${n} Positionen`,
    tabCourse: "Kurs (12)",
    tabQuiz: "Reaktions-Quiz",
    progress: "Fortschritt",
    seen: "Gesehen",
    mastered: "Geschafft (Quiz)",
    markSeen: "Als gesehen markieren",
    markUnseen: "Als offen markieren",
    qProgress: (i: number, n: number) => `Frage ${i} / ${n}`,
    show3d: "In 3D zeigen →",
    next: "Nächste",
    finish: "Ergebnis anzeigen",
    resultTitle: (ok: number, total: number) => `${ok} / ${total} richtig`,
    resultSub: (ok: number, total: number) =>
      ok === total ? "Stark! Du hast alle Reaktionen richtig erkannt." : "Wiederhole die falschen Fragen, um das Timing sicher zu sitzen.",
    retryAll: "Nochmal",
    retryWrong: (n: number) => `Falsche Fragen wiederholen (${n})`,
    correctLabel: "Richtige Lösung:",
    wrongLabel: "Typischer Fehler:",
    close: "Schließen",
  };
}

export function createFundamentalsOverlay(opts: {
  getLang?: () => string;
  getPositionCount?: () => number;
  onJump: (ref: Ref) => void;
  onBeforeOpen?: () => void;
  onClose?: () => void;
}) {
  const modal = document.createElement("aside");
  modal.id = "fundamentals-panel";
  modal.className = "atlas-overlay atlas-side-panel";
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-label", `${APP_NAME} Grundkurs & Quiz`);
  modal.style.display = "none";

  const header = document.createElement("div");
  header.className = "atlas-panel-head";
  const headText = document.createElement("div");
  const titleEl = document.createElement("div");
  titleEl.style.cssText = "font-size:14px;font-weight:800;color:var(--atlas-accent-ok);";
  const subEl = document.createElement("div");
  subEl.style.cssText = "font-size:11.5px;color:var(--atlas-muted);line-height:1.3;";
  headText.append(titleEl, subEl);

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "atlas-close-btn";
  closeBtn.textContent = "×";
  closeBtn.addEventListener("click", () => close(true));
  header.append(headText, closeBtn);
  modal.append(header);

  const tabRow = document.createElement("div");
  tabRow.className = "atlas-tab-row";
  const tabCourse = document.createElement("button");
  const tabQuiz = document.createElement("button");
  tabCourse.type = tabQuiz.type = "button";
  // aria-selected (styleTabs) is only valid on tabs.
  tabRow.setAttribute("role", "tablist");
  tabCourse.setAttribute("role", "tab");
  tabQuiz.setAttribute("role", "tab");
  tabRow.append(tabCourse, tabQuiz);
  modal.append(tabRow);

  const content = document.createElement("div");
  content.style.cssText = "display:flex;flex-direction:column;gap:8px;";
  modal.append(content);

  let mode: "course" | "quiz" = "course";
  const seenSet = loadSet(SEEN_KEY, OLD_DONE_KEY);
  const masteredSet = loadSet(MASTERED_KEY);
  const streaks = loadStreaks();

  function getLangKey(): "de" | "en" | "ar" {
    const l = opts.getLang?.() ?? "de";
    return copyLang(l);
  }

  function getQuestions(): QuizQuestion[] {
    return QUIZ_QUESTIONS[getLangKey()];
  }

  function initQuizState(subsetIds?: string[]): SavedQuizState {
    const all = getQuestions();
    // A subset is only ever the missed questions, of which there is at least one.
    const ids = subsetIds ?? all.map((q) => q.id);
    const orders: Record<string, number[]> = {};
    for (const q of all) {
      if (ids.includes(q.id)) orders[q.id] = shuffleIndices(q.options.length);
    }
    const state: SavedQuizState = { questionIds: ids, index: 0, answers: {}, orders, finished: false };
    saveQuizState(state);
    return state;
  }

  let quizState: SavedQuizState = loadQuizState() ?? initQuizState();

  function styleTabs() {
    tabCourse.className = mode === "course" ? "atlas-tab active" : "atlas-tab";
    tabQuiz.className = mode === "quiz" ? "atlas-tab active" : "atlas-tab";
    tabCourse.setAttribute("aria-selected", String(mode === "course"));
    tabQuiz.setAttribute("aria-selected", String(mode === "quiz"));
  }

  function markSeen(techIndex: number) {
    if (!WHITE_BELT_COURSE.some((x) => x.ref.i === techIndex)) return;
    if (!seenSet.has(techIndex)) {
      seenSet.add(techIndex);
      saveSet(SEEN_KEY, seenSet);
      if (modal.style.display !== "none" && mode === "course") render();
    }
  }

  function isSeen(techIndex: number): boolean {
    return seenSet.has(techIndex);
  }
  function isMastered(techIndex: number): boolean {
    return masteredSet.has(techIndex);
  }

  function getNextTechnique(currentTechIndex: number): CourseItem | null {
    const idx = WHITE_BELT_COURSE.findIndex((x) => x.ref.i === currentTechIndex);
    if (idx < 0 || idx + 1 >= WHITE_BELT_COURSE.length) return null;
    return WHITE_BELT_COURSE[idx + 1];
  }

  function render() {
    const lk = getLangKey();
    const c = copy(lk);
    titleEl.textContent = c.title;
    subEl.textContent = c.sub(opts.getPositionCount?.() ?? 0);
    closeBtn.setAttribute("aria-label", c.close);
    closeBtn.title = c.close;
    tabCourse.textContent = c.tabCourse;
    tabQuiz.textContent = c.tabQuiz;
    styleTabs();
    content.innerHTML = "";

    if (mode === "course") {
      const seenCount = WHITE_BELT_COURSE.filter((x) => seenSet.has(x.ref.i)).length;
      const masteredCount = WHITE_BELT_COURSE.filter((x) => masteredSet.has(x.ref.i)).length;
      const pct = Math.round((seenCount / WHITE_BELT_COURSE.length) * 100);
      const prog = document.createElement("div");
      prog.className = "atlas-card";
      prog.style.cssText = "padding:10px 11px;border-radius:10px;display:flex;flex-direction:column;gap:6px;";
      prog.innerHTML = `
        <div style="display:flex;justify-content:space-between;font-size:11.5px;font-weight:700;gap:8px;flex-wrap:wrap;">
          <span>${c.progress}: ${seenCount} / ${WHITE_BELT_COURSE.length} ${c.seen}</span>
          <span style="color:var(--atlas-accent-ok);">★ ${masteredCount} / ${WHITE_BELT_COURSE.length} ${c.mastered}</span>
        </div>
        <div style="height:6px;border-radius:999px;background:var(--atlas-track);overflow:hidden;">
          <div style="height:100%;width:${pct}%;background:linear-gradient(90deg,#10b981,#38bdf8);transition:width 0.25s ease;"></div>
        </div>
      `;
      content.append(prog);

      let currentGroup = "";
      for (const item of WHITE_BELT_COURSE) {
        const gLabel = item.group[lk];
        if (gLabel !== currentGroup) {
          currentGroup = gLabel;
          const gTitle = document.createElement("div");
          gTitle.textContent = gLabel;
          gTitle.style.cssText = "font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:0.06em;color:var(--atlas-accent-info);margin-top:6px;";
          content.append(gTitle);
        }
        const key = item.ref.i;
        const seen = seenSet.has(key);
        const mastered = masteredSet.has(key);
        const row = document.createElement("div");
        row.className = "atlas-card";
        row.style.cssText = "display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:10px;";

        const check = document.createElement("button");
        check.type = "button";
        check.textContent = mastered ? "★" : seen ? "✓" : "○";
        const checkLabel = seen ? c.markUnseen : c.markSeen;
        check.title = checkLabel;
        check.setAttribute("aria-label", `${item.title[lk]} – ${checkLabel}`);
        check.style.cssText = `width:28px;height:28px;border-radius:999px;flex-shrink:0;border:1px solid ${mastered ? "#d97706" : seen ? "#059669" : "var(--atlas-border)"};background:${mastered ? "var(--atlas-warn-bg)" : seen ? "var(--atlas-ok-bg)" : "transparent"};color:${mastered ? "var(--atlas-warn-fg)" : seen ? "var(--atlas-ok-fg)" : "var(--atlas-muted)"};font-size:12px;font-weight:800;cursor:pointer;display:grid;place-items:center;`;
        check.addEventListener("click", (e) => {
          e.stopPropagation();
          if (seenSet.has(key)) seenSet.delete(key);
          else seenSet.add(key);
          saveSet(SEEN_KEY, seenSet);
          render();
        });

        const btn = document.createElement("button");
        btn.type = "button";
        btn.style.cssText = "flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;text-align:start;border:none;background:transparent;color:inherit;cursor:pointer;padding:0;";
        btn.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <span style="font-size:12.5px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${item.title[lk]}</span>
            <span style="font-size:10px;padding:1px 6px;border-radius:999px;border:1px solid var(--atlas-border);color:var(--atlas-muted);white-space:nowrap;">${item.mode}</span>
          </div>
          <span style="font-size:11px;color:var(--atlas-muted);">${item.note[lk]}</span>
        `;
        btn.addEventListener("click", () => {
          opts.onJump(item.ref);
          close(false);
        });
        row.append(check, btn);
        content.append(row);
      }
      return;
    }

    // Quiz Mode
    const allQuestions = getQuestions();
    const qMap = new Map(allQuestions.map((q) => [q.id, q]));
    let activeQuestions = quizState.questionIds.map((id) => qMap.get(id)).filter((x): x is QuizQuestion => Boolean(x));
    if (!activeQuestions.length) {
      // Saved from questions that no longer exist (an older quiz): start afresh with all of them.
      quizState = initQuizState();
      activeQuestions = allQuestions;
    }

    if (quizState.finished) {
      const wrongIds: string[] = [];
      let correctCount = 0;
      for (const q of activeQuestions) {
        if (quizState.answers[q.id] === q.correct) correctCount++;
        else wrongIds.push(q.id);
      }
      const resCard = document.createElement("div");
      resCard.className = "atlas-card";
      resCard.style.cssText = "padding:16px 14px;border-radius:12px;display:flex;flex-direction:column;gap:10px;text-align:center;";
      resCard.innerHTML = `
        <div style="font-size:22px;font-weight:800;color:${correctCount === activeQuestions.length ? "var(--atlas-ok-fg)" : "var(--atlas-text)"};">${c.resultTitle(correctCount, activeQuestions.length)}</div>
        <div style="font-size:12.5px;color:var(--atlas-muted);line-height:1.45;">${c.resultSub(correctCount, activeQuestions.length)}</div>
      `;
      const btnRow = document.createElement("div");
      btnRow.style.cssText = "display:flex;flex-direction:column;gap:8px;";
      if (wrongIds.length) {
        const retryW = document.createElement("button");
        retryW.type = "button";
        retryW.className = "atlas-btn-primary";
        retryW.style.cssText = "width:100%;min-height:40px;font-size:12.5px;";
        retryW.textContent = c.retryWrong(wrongIds.length);
        retryW.onclick = () => { quizState = initQuizState(wrongIds); render(); };
        btnRow.append(retryW);
      }
      const retryAll = document.createElement("button");
      retryAll.type = "button";
      retryAll.className = wrongIds.length ? "atlas-btn-secondary" : "atlas-btn-primary";
      retryAll.style.cssText = "width:100%;min-height:40px;font-size:12.5px;";
      retryAll.textContent = c.retryAll;
      retryAll.onclick = () => { quizState = initQuizState(); render(); };
      btnRow.append(retryAll);
      resCard.append(btnRow);
      content.append(resCard);
      return;
    }

    const idx = Math.min(quizState.index, activeQuestions.length - 1);
    quizState.index = idx;
    const q = activeQuestions[idx];
    const order = quizState.orders[q.id] ?? shuffleIndices(q.options.length);
    quizState.orders[q.id] = order;
    const picked = quizState.answers[q.id] ?? null;

    const progress = document.createElement("div");
    progress.textContent = c.qProgress(idx + 1, activeQuestions.length);
    progress.style.cssText = "font-size:11.5px;font-weight:700;color:var(--atlas-warn-fg);";
    content.append(progress);

    const card = document.createElement("div");
    card.className = "atlas-card";
    card.textContent = q.situation;
    card.style.cssText = "padding:11px 12px;border-radius:10px;font-size:12.5px;line-height:1.5;font-weight:600;";
    content.append(card);

    order.forEach((origIdx) => {
      const opt = q.options[origIdx];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = opt.text;
      let cls = "atlas-quiz-opt";
      if (picked !== null) {
        if (origIdx === q.correct) cls += " is-correct";
        else if (origIdx === picked) cls += " is-wrong";
        else cls += " is-dim";
      }
      btn.className = cls;
      btn.disabled = picked !== null;
      btn.addEventListener("click", () => {
        if (quizState.answers[q.id] !== undefined) return;
        quizState.answers[q.id] = origIdx;
        const r = recordAnswer(streaks[q.techniqueIndex] ?? 0, origIdx === q.correct);
        streaks[q.techniqueIndex] = r.streak;
        try { localStorage.setItem(STREAK_KEY, JSON.stringify(streaks)); } catch { /* ignore */ }
        if (r.mastered) masteredSet.add(q.techniqueIndex);
        else if (origIdx !== q.correct) masteredSet.delete(q.techniqueIndex);
        saveSet(MASTERED_KEY, masteredSet);
        saveQuizState(quizState);
        render();
      });
      content.append(btn);
    });

    if (picked !== null) {
      const ev = evaluateQuizAnswer(q, picked, lk);
      const fb = document.createElement("div");
      fb.className = `atlas-quiz-feedback ${ev.tone === "success" ? "is-ok" : "is-err"}`;
      fb.innerHTML = "";
      const lead = document.createElement("strong");
      lead.textContent = ev.label;
      fb.appendChild(lead);
      if (!ev.isCorrect && ev.wrongExplanation) {
        const wp = document.createElement("div");
        wp.style.marginTop = "4px";
        wp.innerHTML = `<strong>${c.wrongLabel}</strong> `;
        wp.append(document.createTextNode(ev.wrongExplanation));
        fb.appendChild(wp);
      }
      const rp = document.createElement("div");
      rp.style.marginTop = "4px";
      if (!ev.isCorrect) {
        rp.innerHTML = `<strong>${c.correctLabel}</strong> `;
      }
      rp.append(document.createTextNode(ev.rightExplanation));
      fb.appendChild(rp);
      content.append(fb);

      const actions = document.createElement("div");
      actions.style.cssText = "display:flex;gap:8px;margin-top:4px;";
      const show3d = document.createElement("button");
      show3d.type = "button";
      show3d.className = "atlas-btn-primary";
      show3d.style.cssText = "flex:1;min-height:40px;padding:8px 12px;font-size:12px;";
      show3d.textContent = c.show3d;
      show3d.addEventListener("click", () => {
        saveQuizState(quizState);
        opts.onJump(q.ref);
        close(false);
      });

      const next = document.createElement("button");
      next.type = "button";
      next.className = "atlas-btn-secondary";
      next.style.cssText = "min-height:40px;padding:8px 14px;font-size:12px;";
      const isLast = idx + 1 >= activeQuestions.length;
      next.textContent = isLast ? c.finish : c.next;
      next.addEventListener("click", () => {
        if (isLast) quizState.finished = true;
        else quizState.index = idx + 1;
        saveQuizState(quizState);
        render();
      });

      actions.append(show3d, next);
      content.append(actions);
    }
  }

  tabCourse.addEventListener("click", () => { mode = "course"; render(); });
  tabQuiz.addEventListener("click", () => { mode = "quiz"; render(); });
  render();

  function close(notify: boolean) {
    const wasOpen = modal.style.display !== "none";
    modal.style.display = "none";
    if (wasOpen && notify) opts.onClose?.();
  }
  function open(targetMode?: "course" | "quiz") {
    opts.onBeforeOpen?.();
    if (targetMode) mode = targetMode;
    render();
    modal.style.display = "flex";
    closeBtn.focus(); // keyboard and screen-reader users land in the panel they opened
  }
  function toggle() {
    if (modal.style.display === "none") open();
    else close(true);
  }

  return {
    element: modal,
    toggle,
    open,
    close: () => close(false),
    isOpen: () => modal.style.display !== "none",
    markSeen,
    isSeen,
    isMastered,
    getNextTechnique,
    refresh: render,
  };
}
