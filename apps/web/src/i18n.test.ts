import { beforeEach, test, vi } from "vitest";
import assert from "node:assert/strict";
import { currentLang, kindName, langName, LANGS, measureLabel, pick, risk, setLang, t } from "./i18n.ts";
import en from "./locales/en.json";
import pl from "./locales/pl.json";
import type { Kind } from "@bjj3d/metrics";

// setLang marks the page's language and direction; a bare stand-in for the document is enough.
const root = { lang: "", dir: "" };
beforeEach(() => {
  (globalThis as { document?: unknown }).document = { documentElement: root };
  setLang("en");
});

test("every language has every English key", () => {
  for (const l of LANGS) {
    setLang(l);
    for (const k of Object.keys(en) as (keyof typeof en)[]) assert.ok(t(k).length > 0, `${l}: ${k}`);
  }
});

test("en is the fallback for an unknown language", () => {
  assert.equal(currentLang(), "en");
  setLang("xx");
  assert.equal(currentLang(), "en");
  assert.deepEqual(root, { lang: "en", dir: "ltr" });
});

test("Arabic is written right to left", () => {
  setLang("ar");
  assert.deepEqual(root, { lang: "ar", dir: "rtl" });
  setLang("en");
  assert.equal(root.dir, "ltr");
});

test("each language names itself", () => {
  assert.equal(langName("pt-BR"), "Português (Brasil)");
  assert.equal(langName("ja"), "日本語");
});

test("placeholders are filled, and missing ones left empty", () => {
  setLang("en");
  assert.equal(t("moreMoves", { n: "3" }), "3 more");
  assert.equal(t("moreMoves"), " more");
});

test("a key missing from a language falls back to English", () => {
  // Every table is complete today; take a key out of one to see the fallback.
  const table = pl as Record<string, string>;
  const saved = table.moreMoves;
  delete table.moreMoves;
  try {
    setLang("pl");
    assert.equal(t("moreMoves", { n: "2" }), "2 more");
  } finally {
    table.moreMoves = saved;
  }
  assert.notEqual(t("moreMoves", { n: "2" }), "2 more");
});

test("a missing key is reported once per language in development, and a key nobody has is shown as itself", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.stubEnv("DEV", true);
  try {
    setLang("en");
    const unknown = "no.such.key" as Parameters<typeof t>[0];
    assert.equal(t(unknown), "no.such.key");
    assert.equal(t(unknown), "no.such.key");
    assert.equal(warn.mock.calls.length, 1);
    assert.match(String(warn.mock.calls[0][0]), /Missing key "no\.such\.key" for locale "en"/);
  } finally {
    vi.unstubAllEnvs();
    warn.mockRestore();
  }
});

test("technique texts pick the current language, else English", () => {
  setLang("pt-BR");
  assert.equal(pick({ en: "Mount", "pt-BR": "Montada" }), "Montada");
  assert.equal(pick({ en: "Mount" }), "Mount");
});

test("kinds have a name, a risk sentence and a measure label", () => {
  setLang("en");
  const kinds: Kind[] = ["elbow", "shoulder", "knee", "kneeTwist", "choke", "neckCrank"];
  for (const k of kinds) {
    assert.ok(kindName(k).length > 0 && risk(k).length > 0, k);
    assert.match(measureLabel(k, 12.4), /12/, k);
  }
  // Choke gaps are metres, shown in centimetres.
  assert.match(measureLabel("choke", 0.114), /11/);
  assert.doesNotMatch(measureLabel("choke", 0.114), /0\.1/);
});

test("copyLang: the overlays have German, English and Arabic copy; every other language reads English", async () => {
  const { copyLang } = await import("./i18n.ts");
  assert.equal(copyLang("de"), "de");
  assert.equal(copyLang("ar"), "ar");
  assert.equal(copyLang("en"), "en");
  for (const l of ["fr", "es", "pt-BR", "ja", "tr", ""]) assert.equal(copyLang(l), "en", l);
});
