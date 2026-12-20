// Interface text. Each language is a JSON file in locales/ with the same keys as en.json;
// German is the default (main.ts settings). English and Portuguese are reviewed; the other languages still need
// a native speaker's review. Technique texts (data/techniques) come in English and
// Portuguese only and fall back to English.

import type { Text } from "@bjj3d/data";
import type { Kind } from "@bjj3d/metrics";
import ptBR from "./locales/pt-BR.json";
import en from "./locales/en.json";
import es from "./locales/es.json";
import fr from "./locales/fr.json";
import de from "./locales/de.json";
import it from "./locales/it.json";
import ru from "./locales/ru.json";
import zh from "./locales/zh.json";
import ja from "./locales/ja.json";
import ko from "./locales/ko.json";
import hi from "./locales/hi.json";
import ar from "./locales/ar.json";
import id from "./locales/id.json";
import tr from "./locales/tr.json";
import nl from "./locales/nl.json";
import pl from "./locales/pl.json";

export const LANGS = ["pt-BR", "en", "es", "fr", "de", "it", "ru", "zh", "ja", "ko", "hi", "ar", "id", "tr", "nl", "pl"] as const;
export type Lang = (typeof LANGS)[number];
type Key = keyof typeof en;

const TABLES: Record<Lang, Record<string, string>> = {
  "pt-BR": ptBR,
  en: en,
  es: es,
  fr: fr,
  de: de,
  it: it,
  ru: ru,
  zh: zh,
  ja: ja,
  ko: ko,
  hi: hi,
  ar: ar,
  id: id,
  tr: tr,
  nl: nl,
  pl: pl,
};

/** Languages written right to left. */
const RTL = new Set<Lang>(["ar"]);

let current: Lang = "en";
const warnedMissing = new Set<string>();

export function setLang(l: string) {
  current = (LANGS as readonly string[]).includes(l) ? (l as Lang) : "en";
  document.documentElement.lang = current;
  document.documentElement.dir = RTL.has(current) ? "rtl" : "ltr";
}

export const currentLang = () => current;
/** A language's own name ("Português (Brasil)", "日本語"…). */
export const langName = (l: Lang) => TABLES[l].name;

export function t(key: Key, vars: Record<string, string> = {}): string {
  const table = TABLES[current];
  let raw = table[key];
  if (raw === undefined) {
    if (import.meta.env?.DEV && !warnedMissing.has(`${current}:${key}`)) {
      warnedMissing.add(`${current}:${key}`);
      console.warn(`[i18n] Missing key "${key}" for locale "${current}", falling back to "en".`);
    }
    raw = TABLES.en[key] ?? String(key);
  }
  return raw.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
}

export const pick = (text: Text) => text[current] ?? text.en;
export const kindName = (k: Kind) => t(`kind.${k}` as Key);
export const risk = (k: Kind) => t(`risk.${k}` as Key);

/** Label next to the joint: the measure behind the glow. */
export function measureLabel(kind: Kind, m: number): string {
  return t(`measure.${kind}` as Key, { n: String(Math.round(kind === "choke" ? m * 100 : m)) });
}

/** The language of the copy in the overlays (course, quiz, path finder, studio, landing, fallbacks): they are written
 *  in German, English and Arabic only, so every other language reads English rather than German. */
export function copyLang(lang: string): "de" | "en" | "ar" {
  return lang === "ar" ? "ar" : lang === "de" ? "de" : "en";
}
