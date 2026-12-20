// QA Phase 3: locale completeness + hardcoded UI strings.
// node qa/scripts/i18n-check.mjs -> qa/results/i18n.json
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
const root = new URL("../../", import.meta.url).pathname;
const dir = join(root, "apps/web/src/locales");
const L = Object.fromEntries(readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => [f.replace(".json", ""), JSON.parse(readFileSync(join(dir, f), "utf8"))]));
const en = L.en, de = L.de;
const union = [...new Set([...Object.keys(en), ...Object.keys(de)])];
// keys used in code via t("...")
const src = ["main.ts", "pathfinderUi.ts", "fundamentalsUi.ts", "studioUi.ts", "fallbackUi.ts", "landingUi.ts", "i18n.ts"].map((f) => readFileSync(join(root, "apps/web/src", f), "utf8")).join("\n");
const used = new Set([...src.matchAll(/\bt\(\s*["'`]([\w.]+)["'`]/g)].map((m) => m[1]));
// dynamic: kind.*, risk.*, measure.*, coach.belt.*
const dynPrefixes = ["kind.", "risk.", "measure.", "coach.belt."];
const unusedKeys = Object.keys(en).filter((k) => !used.has(k) && !dynPrefixes.some((p) => k.startsWith(p)) && k !== "name");
const usedMissingInEn = [...used].filter((k) => !(k in en));
const allowSame = new Set(["name"]);
const per = {};
for (const [lang, tab] of Object.entries(L)) {
  const missingVsEn = Object.keys(en).filter((k) => !(k in tab));
  const missingVsDe = Object.keys(de).filter((k) => !(k in tab));
  const extra = Object.keys(tab).filter((k) => !(k in en));
  const sameAsEn = lang === "en" ? [] : Object.keys(en).filter((k) => k in tab && tab[k] === en[k] && !allowSame.has(k) && /[a-z]{3,}/i.test(en[k]));
  const empty = Object.keys(tab).filter((k) => !String(tab[k]).trim());
  // placeholders {x} must match en
  const badVars = Object.keys(en).filter((k) => k in tab).filter((k) => {
    const a = (en[k].match(/\{\w+\}/g) ?? []).sort().join(), b = (String(tab[k]).match(/\{\w+\}/g) ?? []).sort().join();
    return a !== b;
  });
  per[lang] = { keys: Object.keys(tab).length, missingVsEn: missingVsEn.length, missingVsDe: missingVsDe.length, extra: extra.length, untranslatedSameAsEn: sameAsEn.length, empty: empty.length, badPlaceholders: badVars, missingKeys: missingVsEn, sameAsEnKeys: sameAsEn };
}
// hardcoded strings: per-file copy tables only for de/en/ar
const files = ["fundamentalsUi.ts", "pathfinderUi.ts", "studioUi.ts", "fallbackUi.ts", "landingUi.ts", "quizData.ts", "main.ts"];
const hard = files.map((f) => {
  const s = readFileSync(join(root, "apps/web/src", f), "utf8");
  const langBranches = [...s.matchAll(/lang === "(\w+(?:-\w+)?)"|currentLang\(\) === "(\w+)"/g)].map((m) => m[1] ?? m[2]);
  const germanLiterals = [...s.matchAll(/["'`]([^"'`\n]*?(?:nicht|verfügbar|Grundkurs|Schließen|Techniken|Wird geladen|Überspringen|Kleidung)[^"'`\n]*?)["'`]/g)].map((m) => ({ line: s.slice(0, m.index).split("\n").length, text: m[1].slice(0, 90) }));
  return { file: f, languagesHandled: [...new Set(langBranches)], germanLiteralSamples: germanLiterals.slice(0, 12) };
});
// DE terminology samples
const deTerms = Object.entries(de).filter(([k, v]) => /Aufgabe|Würg|Hebel|Befrei|Übergang|Bewegung|Sweep|Escape|Fußhebel|Abklopf|Abschluss|Submission/i.test(v)).map(([k, v]) => ({ k, v }));
const result = { languages: Object.keys(L), enKeys: Object.keys(en).length, deKeys: Object.keys(de).length, unionKeys: union.length, usedKeys: used.size, usedMissingInEn, unusedKeys, per, hard, deTerms };
mkdirSync(join(root, "qa/results"), { recursive: true });
writeFileSync(join(root, "qa/results/i18n.json"), JSON.stringify(result, null, 2));
console.log(JSON.stringify({ ...result, per: Object.fromEntries(Object.entries(per).map(([k, v]) => [k, { keys: v.keys, missingVsEn: v.missingVsEn, missingVsDe: v.missingVsDe, extra: v.extra, sameAsEn: v.untranslatedSameAsEn, empty: v.empty, badPlaceholders: v.badPlaceholders }])), deTerms: undefined }, null, 1));
