// Multilingual, umlaut-insensitive, typo-tolerant BJJ search with category synonyms,
// WIP filtering, and grouped ordering (curated fundamentals -> moves -> positions).

import type { Db, Ref } from "./data.ts";

/** Returns true for work-in-progress placeholder entries that should be hidden outside dev mode. */
export function isWipName(name: string): boolean {
  const s = name.trim().toLowerCase();
  return s === "wip" || s.includes("(wip)") || /\bwip\b/.test(s);
}

/** Normalize text for German/English/Arabic/Portuguese matching (umlauts, diacritics, punctuation). */
export function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .replaceAll("ä", "ae")
    .replaceAll("ö", "oe")
    .replaceAll("ü", "ue")
    .replaceAll("ß", "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[_/.,:;()!?'"`\\-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Alternate umlaut-collapsed form so both "wuerger" and "wurger" match "Würger". */
function foldUmlautSimple(raw: string): string {
  return raw
    .toLowerCase()
    .replaceAll("ä", "a")
    .replaceAll("ö", "o")
    .replaceAll("ü", "u")
    .replaceAll("ß", "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[_/.,:;()!?'"`\\-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Synonym/category groups: any word in a group expands to all related terms in English/German/Japanese/PT. */
export const SEARCH_SYNONYMS: string[][] = [
  ["wurger", "wuerger", "choke", "strangle", "strangulation", "خنق", "estrangulamento"],
  ["rnc", "rear naked choke", "rear naked", "mata leao", "hada jime", "back choke"],
  ["ellbogenhebel", "armbar", "arm bar", "armlock", "arm lock", "juji", "juji gatame", "قفل الكوع"],
  ["schulterhebel", "shoulder lock", "kimura", "americana", "keylock", "omoplata", "قفل الكتف", "مفتاح", "double wrist lock"],
  ["kniehebel", "kneebar", "knee bar", "knee lock"],
  ["kniedrehung", "heel hook", "toe hold", "toehold", "knee twist"],
  ["nackenhebel", "neck crank", "can opener"],
  ["triangle", "sankaku", "triangel", "dreieck", "مثلث"],
  ["sweep", "sweeps", "feger", "kipp", "kipphebel", "اسقاط", "إسقاط"],
  ["escape", "escapes", "befreiung", "befreiungen", "defense", "defence", "verteidigung", "هروب"],
  ["pass", "passes", "passing", "vorbeigehen", "guard pass", "تمرير"],
  ["upa", "bridge", "bruecke", "brücke", "trap and roll", "buck"],
  ["shrimp", "hip escape", "hueftausweichen", "huftausweichen", "ebbing"],
  ["knee cut", "knee slice", "kneecut", "kneeslice", "knie cut", "knie slice"],
  ["hip bump", "sit up sweep", "situp sweep", "huftstoss", "hueftstoss"],
  ["pendulum", "flower sweep", "pendel"],
  ["slx", "single leg x", "ashi garami"],
  ["dlr", "de la riva"],
  ["411", "honey hole", "saddle", "inside sankaku"],
  ["kob", "knee on belly", "knie auf bauch"],
  ["side control", "cross side", "100 kilos", "side mount"],
  ["closed guard", "full guard", "geschlossene guard"],
  ["mount", "montada"],
  ["back", "back control", "rear mount", "rueckenkontrolle", "ruckenkontrolle"],
];

const KIND_TERMS: Record<string, string[]> = {
  choke: ["choke", "wurger", "wuerger", "strangle", "خنق"],
  elbow: ["elbow", "ellbogenhebel", "armbar", "armlock", "arm lock", "قفل الكوع"],
  shoulder: ["shoulder", "schulterhebel", "kimura", "americana", "omoplata", "قفل الكتف", "مفتاح"],
  knee: ["knee", "kniehebel", "kneebar", "knee bar"],
  kneeTwist: ["kniedrehung", "heel hook", "toe hold", "knee twist"],
  neckCrank: ["neck crank", "nackenhebel"],
};

/** Bounded Levenshtein distance for lightweight typo tolerance. */
function levenshtein(a: string, b: string, maxDist: number): number {
  if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  const curr = new Array<number>(b.length + 1);
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (curr[j] < rowMin) rowMin = curr[j];
    }
    if (rowMin > maxDist) return maxDist + 1;
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

function expandToken(rawToken: string): string[] {
  const n1 = normalizeText(rawToken);
  const n2 = foldUmlautSimple(rawToken);
  const set = new Set<string>([n1, n2].filter(Boolean));
  for (const group of SEARCH_SYNONYMS) {
    const ng = group.map((g) => normalizeText(g));
    const fg = group.map((g) => foldUmlautSimple(g));
    if (ng.includes(n1) || fg.includes(n2) || ng.includes(n2)) {
      for (const g of ng) set.add(g);
    }
  }
  return [...set];
}

function tokenMatchesHaystack(token: string, hayNorm: string, hayFold: string, words: string[]): number {
  const tokNorm = normalizeText(token);
  const variants = expandToken(token);
  for (const v of variants) {
    if (!v) continue;
    if (hayNorm.includes(v) || hayFold.includes(v)) return v === tokNorm ? 10 : 8;
  }
  // Allow lightweight typo tolerance only for the user's original token (>= 4 chars).
  if (tokNorm.length >= 4 && !tokNorm.includes(" ")) {
    const maxDist = tokNorm.length >= 7 ? 2 : 1;
    for (const w of words) {
      if (w.length < 3 || Math.abs(tokNorm.length - w.length) > maxDist) continue;
      if (levenshtein(tokNorm, w, maxDist) <= maxDist) return 4;
    }
  }
  return 0;
}

export interface GroupedSearchResults {
  course: Ref[];
  moves: Ref[];
  positions: Ref[];
}

export interface SearchOptions {
  lang?: string;
  includeWip?: boolean;
  limitPerGroup?: number;
  /** Optional localized category label getter (e.g. kindName). */
  kindLabel?: (kind: string) => string;
}

export function searchGrouped(db: Db, query: string, opts: SearchOptions = {}): GroupedSearchResults {
  const includeWip = opts.includeWip ?? false;
  const limit = opts.limitPerGroup ?? 40;
  const rawTokens = query.trim().split(/\s+/).filter(Boolean);
  if (!rawTokens.length) return { course: [], moves: [], positions: [] };

  // Also test full-phrase synonym expansion (e.g. "knee cut", "hip bump", "side control")
  const normQuery = normalizeText(query);
  const foldQuery = foldUmlautSimple(query);
  const phraseVariants = new Set<string>([normQuery, foldQuery]);
  for (const group of SEARCH_SYNONYMS) {
    const ng = group.map((g) => normalizeText(g));
    const fg = group.map((g) => foldUmlautSimple(g));
    if (ng.includes(normQuery) || fg.includes(foldQuery)) {
      for (const g of ng) phraseVariants.add(g);
    }
  }

  const courseHits: { ref: Ref; score: number }[] = [];
  const moveHits: { ref: Ref; score: number }[] = [];
  const posHits: { ref: Ref; score: number }[] = [];

  const scoreText = (hayRaw: string): number => {
    const hayNorm = normalizeText(hayRaw);
    const hayFold = foldUmlautSimple(hayRaw);
    for (const pv of phraseVariants) {
      if (pv && (hayNorm.includes(pv) || hayFold.includes(pv))) {
        return pv === normQuery ? 120 : 95;
      }
    }
    const words = hayNorm.split(" ").filter(Boolean);
    let total = 0;
    for (const tok of rawTokens) {
      const s = tokenMatchesHaystack(tok, hayNorm, hayFold, words);
      if (s === 0) return 0;
      total += s;
    }
    return total;
  };

  db.file.transitions.forEach((tr, i) => {
    if (!includeWip && isWipName(tr.name)) return;
    const tech = db.file.techniques[i];
    const ends = [tr.from, tr.to].map((x) => (x === null ? "" : db.file.positions[x].name)).join(" ");
    const parts: string[] = [tr.name, ends, tr.tags.join(" "), tr.properties.join(" ")];
    if (tr.kind) {
      parts.push(tr.kind, ...(KIND_TERMS[tr.kind] ?? []));
      if (opts.kindLabel) parts.push(opts.kindLabel(tr.kind));
    }
    if (tech) {
      parts.push(
        ...Object.values(tech.names).filter((v): v is string => typeof v === "string"),
        tech.id,
        tech.belt ?? "",
        ...(tech.giMode ?? []),
        tech.defensive ? "escape defense verteidigung befreiung هروب" : "",
      );
    }
    const score = scoreText(parts.join(" "));
    if (score > 0) {
      const ref: Ref = { type: "t", i, reversed: false };
      if (tech) courseHits.push({ ref, score: score + 20 });
      else moveHits.push({ ref, score });
    }
  });

  db.file.positions.forEach((p, i) => {
    if (!includeWip && isWipName(p.name)) return;
    const score = scoreText(`${p.name} ${p.tags.join(" ")}`);
    if (score > 0) posHits.push({ ref: { type: "p", i }, score });
  });

  const sortHits = (list: { ref: Ref; score: number }[]) =>
    list.sort((a, b) => b.score - a.score).slice(0, limit).map((x) => x.ref);

  return {
    course: sortHits(courseHits),
    moves: sortHits(moveHits),
    positions: sortHits(posHits),
  };
}
