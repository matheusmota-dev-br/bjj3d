import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Db, findShortestPath, isWipName, searchGrouped, type GraphFile } from "@bjj3d/data";
import { isDefensiveTransition } from "@bjj3d/metrics";
import { evaluateQuizAnswer, shuffleIndices } from "./quizLogic.ts";
import { QUIZ_QUESTIONS } from "./quizData.ts";
import { LANGS } from "./i18n.ts";

const graphPath = resolve(import.meta.dirname, "../public/graph.json");
const graph = JSON.parse(readFileSync(graphPath, "utf8")) as GraphFile;
const db = new Db(graph);

describe("Quiz feedback logic (1.1 & 2.3)", () => {
  for (const lang of ["de", "en", "ar"] as const) {
    it(`evaluates all 12 questions accurately in ${lang}`, () => {
      const qs = QUIZ_QUESTIONS[lang];
      expect(qs).toHaveLength(12);
      for (const q of qs) {
        expect(q.ref.i).toBe(q.techniqueIndex);
        expect(graph.transitions[q.ref.i]).toBeDefined();
        q.options.forEach((_, idx) => {
          const ev = evaluateQuizAnswer(q, idx, lang);
          if (idx === q.correct) {
            expect(ev.isCorrect).toBe(true);
            expect(ev.tone).toBe("success");
            expect(ev.label.startsWith("✓")).toBe(true);
            expect(ev.rightExplanation.length).toBeGreaterThan(10);
          } else {
            expect(ev.isCorrect).toBe(false);
            expect(ev.tone).toBe("error");
            expect(ev.label.startsWith("✕")).toBe(true);
            expect(ev.label.toLowerCase()).not.toContain("richtig");
            expect(ev.label.toLowerCase()).not.toContain("correct");
            expect(ev.wrongExplanation.length).toBeGreaterThan(10);
            expect(ev.rightExplanation.length).toBeGreaterThan(10);
          }
        });
      }
    });
  }

  it("matches Q2 triangle-74 description to the actual Spiderweb transition", () => {
    const q = QUIZ_QUESTIONS.de.find((x) => x.id === "triangle-74")!;
    expect(q.situation.toLowerCase()).toContain("spiderweb");
    const tr = graph.transitions[74];
    expect(graph.positions[tr.from!].name.toLowerCase()).toContain("spiderweb");
  });

  it("shuffles option indices preserving all entries", () => {
    const out = shuffleIndices(3, () => 0.25);
    expect(out.sort()).toEqual([0, 1, 2]);
  });
});

describe("Pathfinder realism (2.1)", () => {
  it("never uses tap/begin/staredown as intermediate steps by default", () => {
    const noReset = findShortestPath(db, 4, 529, 12, { allowRestarts: false });
    expect(noReset).toBeNull();
    const withReset = findShortestPath(db, 4, 529, 12, { allowRestarts: true });
    expect(withReset).not.toBeNull();
    expect(withReset!.usedRestarts).toBe(true);
  });

  it("finds a genuine grappling chain from closed guard w/ 2-on-1 to seated RNC without resets", () => {
    const realPath = findShortestPath(db, 68, 5, 12, { allowRestarts: false });
    expect(realPath).not.toBeNull();
    expect(realPath!.usedRestarts).toBe(false);
    expect(realPath!.steps.length).toBeGreaterThan(0);
    for (const s of realPath!.steps) {
      expect(["tap", "begin", "reset"]).not.toContain(s.name.trim().toLowerCase());
    }
  });
});

describe("Search, WIP filter & defensive labels (1.4 & 1.5)", () => {
  it("finds German, umlaut-folded, synonym, and English queries with curated items first", () => {
    for (const q of ["Würger", "wuerger", "RNC", "armbar", "juji", "Kimura"]) {
      const res = searchGrouped(db, q, { lang: "de" });
      const total = res.course.length + res.moves.length + res.positions.length;
      expect(total, `Expected hits for "${q}"`).toBeGreaterThan(0);
    }
    const rnc = searchGrouped(db, "RNC", { lang: "de" });
    expect(rnc.course.some((r) => r.type === "t" && r.i === 115)).toBe(true);
  });

  it("finds shoulder locks for the Arabic word for 'key' (keylock)", () => {
    const res = searchGrouped(db, "مفتاح", { lang: "ar" });
    const names = [...res.course, ...res.moves].map((r) => db.name(r).toLowerCase());
    expect(names.some((n) => /kimura|americana|keylock/.test(n)), names.slice(0, 5).join(" | ")).toBe(true);
  });

  it("hides (wip) entries by default", () => {
    expect(isWipName("arm bar (wip)")).toBe(true);
    expect(isWipName("wip")).toBe(true);
    const res = searchGrouped(db, "wip", { lang: "de", includeWip: false });
    const all = [...res.course, ...res.moves, ...res.positions];
    expect(all.some((r) => isWipName(db.name(r)))).toBe(false);
  });

  it("does not label escape transition #1160 as an elbow attack", () => {
    expect(isDefensiveTransition("escape")).toBe(true);
    expect(isDefensiveTransition("triangle counter to arm escape")).toBe(false);
    expect(graph.transitions[1160].kind).toBeNull();
  });

  it("marks all 12 curated techniques as entwurf (never auto-reviewed)", () => {
    const entries = Object.values(graph.techniques);
    expect(entries).toHaveLength(12);
    for (const t of entries) {
      expect(t.status).toBe("entwurf");
      expect(t.reviewed).toBe(false);
    }
  });
});

describe("i18n parity & German grammar (1.3 & 1.5)", () => {
  it("every locale has all keys from en.json", () => {
    const enPath = resolve(import.meta.dirname, "./locales/en.json");
    const enKeys = Object.keys(JSON.parse(readFileSync(enPath, "utf8")));
    for (const lang of LANGS) {
      const p = resolve(import.meta.dirname, `./locales/${lang}.json`);
      const data = JSON.parse(readFileSync(p, "utf8")) as Record<string, string>;
      for (const k of enKeys) {
        expect(data[k], `${lang} missing key "${k}"`).toBeTruthy();
      }
    }
  });

  it("fixes German grammar and details label", () => {
    const dePath = resolve(import.meta.dirname, "./locales/de.json");
    const de = JSON.parse(readFileSync(dePath, "utf8")) as Record<string, string>;
    expect(de.details).toBe("Details");
    expect(de.fromTo).toBe("von {a} zu {b}");
    expect(de.unlinked).toBe("einer nicht erfassten Position");
  });
});
