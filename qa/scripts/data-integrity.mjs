// QA Phase 2: integrity of apps/web/public/graph.json (+ technique files, studio media).
// node qa/scripts/data-integrity.mjs -> qa/results/data.json
import { readFileSync, existsSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
const root = new URL("../../", import.meta.url).pathname;
const g = JSON.parse(readFileSync(join(root, "apps/web/public/graph.json"), "utf8"));
const P = g.positions, T = g.transitions;
const placeholder = (s) => s == null || !String(s).trim() || /^(\.{2,}|…)[A-Z]?$/.test(String(s).trim());
const res = {};
res.counts = { positions: P.length, transitions: T.length, techniques: Object.keys(g.techniques).length, substeps: g.substeps };
res.positionsUnnamed = P.map((p, i) => [i, p.name]).filter(([, n]) => placeholder(n));
res.transitionNameStats = {
  ellipsisUnicode: T.filter((t) => t.name.trim() === "…").length,
  ellipsisDots: T.filter((t) => /^\.{2,}$/.test(t.name.trim())).length,
  empty: T.filter((t) => !t.name || !t.name.trim()).length,
  undefinedOrNull: T.filter((t) => t.name == null).length,
  containsEllipsisAnywhere: T.filter((t) => /…|\.\.\./.test(t.name)).length,
  literalBackslashN: T.filter((t) => t.name.includes("\\n")).length + P.filter((p) => p.name.includes("\\n")).length,
  realNewline: T.filter((t) => t.name.includes("\n")).length + P.filter((p) => p.name.includes("\n")).length,
};
res.placeholderTransitionIds = T.map((t, i) => (placeholder(t.name) ? i : -1)).filter((i) => i >= 0);
res.placeholderWithoutEnds = res.placeholderTransitionIds.filter((i) => T[i].from === null || T[i].to === null);
// references
res.badRefs = T.flatMap((t, i) => [t.from, t.to].filter((x) => x !== null && (x < 0 || x >= P.length)).map((x) => ({ i, x })));
res.unlinked = T.map((t, i) => ({ i, name: t.name, from: t.from, to: t.to, line: t.line })).filter((t) => t.from === null || t.to === null);
res.emptyPoses = T.map((t, i) => [i, t.poses.length]).filter(([, n]) => n < 2);
res.selfLoops = T.map((t, i) => ({ i, name: t.name, p: t.from })).filter((t) => t.p !== null && T[t.i].to === t.p).length;
// duplicates
const dupBy = (arr, key) => { const m = new Map(); arr.forEach((x, i) => { const k = key(x); m.set(k, [...(m.get(k) ?? []), i]); }); return [...m.values()].filter((v) => v.length > 1); };
res.dupPositionNames = dupBy(P, (p) => p.name.trim().toLowerCase()).map((ids) => ({ name: P[ids[0]].name, ids }));
res.dupPositionPoses = dupBy(P, (p) => p.pose).map((ids) => ({ names: ids.map((i) => P[i].name), ids }));
res.dupTransitions = dupBy(T, (t) => `${t.from}|${t.to}|${t.name}|${t.poses.join("")}`).map((ids) => ({ name: T[ids[0]].name, ids }));
res.dupTransitionSameEndsAndName = dupBy(T.filter((t) => !placeholder(t.name)).map((t, i) => ({ ...t, _i: i })), (t) => `${t.from}|${t.to}|${t.name}`).length;
res.dupLines = dupBy([...P, ...T], (x) => x.line).length;
// orphans
const deg = P.map(() => 0); T.forEach((t) => { if (t.from !== null) deg[t.from]++; if (t.to !== null) deg[t.to]++; });
res.orphanPositions = P.map((p, i) => ({ i, name: p.name })).filter((p) => deg[p.i] === 0);
// kinds
const kinds = {}; T.forEach((t) => { if (t.kind) kinds[t.kind] = (kinds[t.kind] ?? 0) + 1; }); res.kinds = kinds;
res.kindSamples = Object.fromEntries(Object.keys(kinds).map((k) => [k, T.map((t, i) => ({ i, name: t.name, from: t.from === null ? null : P[t.from].name, to: t.to === null ? null : P[t.to].name, tags: t.tags })).filter((t) => T[t.i].kind === k)]));
// suspicious: kind set but name/tags don't mention any submission vocabulary
const vocab = { elbow: /arm ?bar|armlock|juji|elbow|straight arm|omoplata|hyperext/i, shoulder: /kimura|americana|omoplata|keylock|shoulder|wrist/i, choke: /choke|strangle|triangle|guillotine|rnc|rear naked|ezekiel|darce|d'arce|anaconda|arm.?triangle|bow|collar|loop|baseball/i, knee: /knee ?bar|knee ?lock|kneebar/i, kneeTwist: /heel ?hook|toe ?hold|heel/i, neckCrank: /crank|can opener|neck/i };
res.kindSuspicious = [];
for (const [k, list] of Object.entries(res.kindSamples)) for (const t of list) {
  const hay = `${t.name} ${t.from ?? ""} ${t.to ?? ""} ${t.tags.join(" ")}`;
  if (vocab[k] && !vocab[k].test(hay)) res.kindSuspicious.push({ kind: k, ...t });
}
// submissions tab = kind && /tap|finish|submit/
res.submissionsTab = T.map((t, i) => ({ i, name: t.name, kind: t.kind })).filter((t) => t.kind && /tap|finish|submit/i.test(t.name) && !/wip|todo|\?\?/i.test(t.name));
res.tapNamedWithoutKind = T.map((t, i) => ({ i, name: t.name, from: t.from === null ? null : P[t.from].name })).filter((t) => /\btap\b|finish/i.test(t.name) && !T[t.i].kind);
// techniques vs graph
res.techniques = Object.entries(g.techniques).map(([i, s]) => {
  const t = T[+i];
  return { i: +i, id: s.id, en: s.names.en, de: s.names.de, gmName: t.name, from: P[t.from]?.name, to: P[t.to]?.name, kind: t.kind, mover: t.properties.includes("top") ? "top(0)" : t.properties.includes("bottom") ? "bottom(1)" : "?", props: t.properties, keyframes: (t.poses.length - 1) / g.substeps, stepFrames: s.steps.map((x) => x.frame), stepsBeyondEnd: s.steps.filter((x) => x.frame > (t.poses.length - 1) / g.substeps).length, langs: Object.keys(s.names), status: s.status, defensive: s.defensive ?? false, hasRisk: !!s.risk, line: t.line };
});
// steps per technique: languages provided
res.techniqueLangCoverage = Object.values(g.techniques).map((s) => ({ id: s.id, nameLangs: Object.keys(s.names), stepLangs: [...new Set(s.steps.flatMap((x) => Object.keys(x.text)))] }));
// course refs from fundamentalsUi
const fund = readFileSync(join(root, "apps/web/src/fundamentalsUi.ts"), "utf8");
res.courseRefs = [...fund.matchAll(/title: \{ de: "([^"]+)".*?ref: \{ type: "t", i: (\d+)/g)].map((m) => ({ title: m[1], i: +m[2], hasTechnique: !!g.techniques[m[2]], gm: T[+m[2]]?.name, from: P[T[+m[2]]?.from]?.name, to: P[T[+m[2]]?.to]?.name }));
const fb = readFileSync(join(root, "apps/web/src/fallbackUi.ts"), "utf8");
res.studioMedia = [...fb.matchAll(/(\d+): \{ image: "([^"]+)"(?:, video: "([^"]+)")?, label: "([^"]+)"/g)].map((m) => ({ i: +m[1], image: m[2], imageExists: existsSync(join(root, "apps/web/public", m[2])), video: m[3] ?? null, videoExists: m[3] ? existsSync(join(root, "apps/web/public", m[3])) : null, label: m[4], gm: T[+m[1]]?.name, techniqueEn: g.techniques[m[1]]?.names.en ?? null }));
// pathfinder aliases
const pf = readFileSync(join(root, "packages/data/src/pathfinder.ts"), "utf8");
res.pathAliasesRaw = (pf.match(/BJJ_ALIASES[\s\S]*?\n\};?/) ?? [""])[0].slice(0, 4000);
// hardcoded counts in UI
const ui = ["landingUi.ts", "fundamentalsUi.ts", "fallbackUi.ts", "pathfinderUi.ts", "studioUi.ts"].map((f) => [f, readFileSync(join(root, "apps/web/src", f), "utf8")]);
res.hardcodedCounts = ui.flatMap(([f, s]) => [...s.matchAll(/\b(60\d|1[.,]?48\d)\b/g)].map((m) => ({ file: f, value: m[1], line: s.slice(0, m.index).split("\n").length })));
mkdirSync(join(root, "qa/results"), { recursive: true });
writeFileSync(join(root, "qa/results/data.json"), JSON.stringify(res, null, 2));
const brief = { ...res, kindSamples: Object.fromEntries(Object.entries(res.kindSamples).map(([k, v]) => [k, v.length])), unlinked: res.unlinked.length, placeholderTransitionIds: res.placeholderTransitionIds.length, orphanPositions: res.orphanPositions.length, kindSuspicious: res.kindSuspicious.length, submissionsTab: res.submissionsTab.length, tapNamedWithoutKind: res.tapNamedWithoutKind.length, pathAliasesRaw: undefined, dupPositionPoses: res.dupPositionPoses.length, dupPositionNames: res.dupPositionNames.length };
console.log(JSON.stringify(brief, null, 1));
