// Alias-aware BJJ position search and BFS shortest-path finder over BJJ3D's graph.
// Independent clean-room implementation inspired by standard BJJ positional taxonomy.

import type { Db, Ref } from "./data.ts";
import { isWipName } from "./search.ts";

/** Common BJJ abbreviations, Japanese/Portuguese/English/German synonyms. */
export const BJJ_ALIASES: Record<string, string[]> = {
  rnc: ["rear naked choke", "mata leao", "mata-leão", "rnc"],
  slx: ["single leg x", "ashi garami", "slx"],
  dlr: ["de la riva", "dlr"],
  rdlr: ["reverse de la riva", "rdlr"],
  "411": ["honey hole", "saddle", "411", "inside sankaku"],
  saddle: ["honey hole", "411", "saddle", "inside sankaku"],
  "honey hole": ["honey hole", "saddle", "411"],
  armbar: ["arm bar", "armbar", "arm lock", "juji"],
  juji: ["arm bar", "armbar", "arm lock"],
  triangle: ["triangle", "sankaku"],
  sankaku: ["triangle", "sankaku"],
  kob: ["knee on belly", "kob"],
  side: ["side control", "cross side", "100 kilos"],
  mount: ["mount", "montada"],
  back: ["back", "back control", "rear mount"],
  guard: ["closed guard", "full guard", "guard"],
  half: ["half guard", "deep half"],
  kimura: ["kimura", "double wrist lock"],
  guillotine: ["guillotine", "front headlock"],
  darce: ["darce", "d'arce", "brabo"],
  anaconda: ["anaconda"],
  heel: ["heel hook", "outside ashi", "50/50"],
  omoplata: ["omoplata"],
  bolo: ["berimbolo"],
};

export function expandQuery(raw: string): string[] {
  const q = raw.trim().toLowerCase();
  if (!q) return [];
  const terms = new Set<string>([q]);
  for (const [key, list] of Object.entries(BJJ_ALIASES)) {
    if (q === key || list.some((a) => a === q)) {
      terms.add(key);
      for (const a of list) terms.add(a);
    }
  }
  return [...terms];
}

export interface PositionHit {
  index: number;
  name: string;
}

export function searchPositions(db: Db, query: string, limit = 12): PositionHit[] {
  const terms = expandQuery(query);
  if (!terms.length) {
    return db.file.positions
      .map((p, index) => ({ index, name: p.name }))
      .filter((p) => !isWipName(p.name))
      .slice(0, limit);
  }
  const scored: { index: number; name: string; score: number }[] = [];
  db.file.positions.forEach((p, index) => {
    if (isWipName(p.name)) return;
    const low = p.name.toLowerCase();
    let best = 0;
    for (const term of terms) {
      if (low === term) best = Math.max(best, 100);
      else if (low.startsWith(term)) best = Math.max(best, 70);
      else if (low.includes(term)) best = Math.max(best, 40);
    }
    if (best > 0) scored.push({ index, name: p.name, score: best });
  });
  return scored
    .sort((a, b) => b.score - a.score || a.name.length - b.name.length)
    .slice(0, limit)
    .map(({ index, name }) => ({ index, name }));
}

export interface PathResult {
  positions: number[];
  steps: {
    from: number;
    to: number;
    ref: Ref;
    name: string;
    kind: string | null;
    mover: 0 | 1 | null;
    isRestart: boolean;
  }[];
  usedRestarts: boolean;
}

export type PathPerspective = "any" | "top" | "bottom";

export interface PathOptions {
  /** Allow tap/finish/begin/staredown match-reset edges as intermediate steps. Default: false. */
  allowRestarts?: boolean;
  /** Filter transitions initiated by top (amber/0) or bottom (blue/1) athlete when annotated. */
  perspective?: PathPerspective;
  /** Include WIP transitions. Default: false. */
  includeWip?: boolean;
}

/** True when a transition resets the match (tap, begin, restart, finish-to-staredown). */
export function isRestartOrTapTransition(db: Db, ref: Ref): boolean {
  if (ref.type !== "t") return false;
  const tr = db.file.transitions[ref.i];
  const nm = tr.name.trim().toLowerCase();
  const { from, to } = db.ends(ref);
  const fromName = from !== null ? db.file.positions[from]?.name.trim().toLowerCase() ?? "" : "";
  const toName = to !== null ? db.file.positions[to]?.name.trim().toLowerCase() ?? "" : "";
  if (/\b(tap|begin|reset|restart)\b/.test(nm)) return true;
  if (nm === "finish" && (toName === "staredown" || fromName === "staredown")) return true;
  if (toName === "staredown" || fromName === "staredown") return true;
  return false;
}

/** Breadth-first shortest transition chain between two position indices. */
export function findShortestPath(
  db: Db,
  startPos: number,
  goalPos: number,
  maxSteps = 12,
  opts: PathOptions = {},
): PathResult | null {
  const allowRestarts = opts.allowRestarts ?? false;
  const perspective = opts.perspective ?? "any";
  const includeWip = opts.includeWip ?? false;

  if (startPos === goalPos) return { positions: [startPos], steps: [], usedRestarts: false };
  const visited = new Set<number>([startPos]);
  const prev = new Map<number, { from: number; ref: Ref; isRestart: boolean }>();
  const queue: { pos: number; depth: number }[] = [{ pos: startPos, depth: 0 }];

  while (queue.length) {
    const { pos, depth } = queue.shift()!;
    if (depth >= maxSteps) continue;
    // Outgoing refs are always transitions (Db builds them that way).
    for (const ref of db.outgoing[pos] ?? []) {
      const tr = db.file.transitions[ref.i];
      if (!includeWip && isWipName(tr.name)) continue;

      const isRestart = isRestartOrTapTransition(db, ref);
      const { to } = db.ends(ref);
      if (to === null || visited.has(to)) continue;

      // Never allow tap/reset/begin as an intermediate step unless explicitly enabled.
      if (!allowRestarts && isRestart) continue;
      // Optional athlete-perspective filter (only skip when the opposite mover is explicitly tagged).
      if (perspective !== "any") {
        const mover = db.mover(ref);
        if (perspective === "top" && mover === 1) continue;
        if (perspective === "bottom" && mover === 0) continue;
      }

      visited.add(to);
      prev.set(to, { from: pos, ref, isRestart });
      if (to === goalPos) {
        const steps: PathResult["steps"] = [];
        const positions: number[] = [goalPos];
        let usedRestarts = false;
        let cur = goalPos;
        while (cur !== startPos) {
          const edge = prev.get(cur)!;
          if (edge.isRestart) usedRestarts = true;
          const trEdge = db.file.transitions[edge.ref.i];
          steps.unshift({
            from: edge.from,
            to: cur,
            ref: edge.ref,
            name: db.name(edge.ref),
            kind: trEdge.kind ?? null,
            mover: db.mover(edge.ref),
            isRestart: edge.isRestart,
          });
          positions.unshift(edge.from);
          cur = edge.from;
        }
        return { positions, steps, usedRestarts };
      }
      queue.push({ pos: to, depth: depth + 1 });
    }
  }
  return null;
}
