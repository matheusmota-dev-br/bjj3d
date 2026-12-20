import { copyLang } from "./i18n.ts";
// Floating BJJ Path Finder overlay: "From Position A -> Position B"
// Filters out tap/begin/staredown match resets by default (optional toggle),
// supports athlete perspective, alias search, shareable hash links, and "Play full path".

import { findShortestPath, refKey, searchPositions, type Db, type PathPerspective, type Ref } from "@bjj3d/data";
import { APP_NAME } from "./brand.ts";

function tr(raw: string) {
  const lang = copyLang(raw);
  if (lang === "ar") {
    return {
      title: `⇄ ${APP_NAME} · مخطط المسار (A → B)`,
      aliasHelp: "اختصارات: RNC, SLX, DLR, 411, Honey Hole, Armbar, Triangle",
      fromLabel: "نقطة البداية",
      toLabel: "الهدف",
      fromPh: "مثال: closed guard, side, slx…",
      toPh: "مثال: rnc, armbar, triangle…",
      swap: "⇄ تبديل",
      playAll: "▶ تشغيل المسار بالكامل",
      allowRestarts: "السماح بإعادة البدء من الوقوف (tap / begin)",
      perspectiveLabel: "المنظور:",
      pAny: "الكل",
      pTop: "الأعلى (كهرماني)",
      pBottom: "الأسفل (أزرق)",
      copyLink: "نسخ الرابط",
      copied: "تم النسخ ✓",
      pickHint: "اختر نقطة بداية وهدفاً لعرض أقصر سلسلة انتقالات حقيقية.",
      noPath: "لم يتم العثور على مسار مباشر ضمن 12 خطوة دون إعادة بدء.",
      noPathTips: "جرّب تبديل البداية والهدف، تغيير المنظور إلى «الكل»، أو تفعيل خيار إعادة البدء من الوقوف.",
      samePos: "البداية والهدف متطابقان.",
      found: (n: number) => `أقصر مسار (${n} ${n === 1 ? "خطوة" : "خطوات"})`,
      restartWarn: "يتضمن هذا المسار إعادة بدء للمباراة (tap / begin).",
      neutralNote: "تم الحساب آلياً من رسم الانتقالات الموجود — وليس توصية من مدرب.",
      estimateNote: "ملاحظة: مؤشر المفاصل تقدير هندسي فقط، وليس قياساً للقوة أو ضماناً للسلامة.",
      transitionFallback: "انتقال",
      close: "إغلاق",
    };
  }
  if (lang === "en") {
    return {
      title: `⇄ ${APP_NAME} · Path Finder (A → B)`,
      aliasHelp: "Aliases: RNC, SLX, DLR, 411, Honey Hole, Armbar, Triangle",
      fromLabel: "Start position",
      toLabel: "Goal position",
      fromPh: "e.g. closed guard, side, slx…",
      toPh: "e.g. rnc, armbar, triangle…",
      swap: "⇄ Swap",
      playAll: "▶ Play full path",
      allowRestarts: "Allow restarts via standing (tap / begin)",
      perspectiveLabel: "Perspective:",
      pAny: "Any",
      pTop: "Top (Amber)",
      pBottom: "Bottom (Blue)",
      copyLink: "Copy link",
      copied: "Copied ✓",
      pickHint: "Choose a start and goal position to see the shortest real transition chain.",
      noPath: "No direct path found within 12 steps without resetting the match.",
      noPathTips: "Try swapping start and goal, switching perspective to “Any”, or enabling standing restarts.",
      samePos: "Start and goal are identical.",
      found: (n: number) => `Shortest path (${n} step${n === 1 ? "" : "s"})`,
      restartWarn: "Warning: this path includes a match reset (tap / begin).",
      neutralNote: "Computed automatically from the existing transition graph — not a coach recommendation.",
      estimateNote: "Note: The joint readout is a geometric estimate, not a force measurement and not a safety guarantee.",
      transitionFallback: "Transition",
      close: "Close",
    };
  }
  return {
    title: `⇄ ${APP_NAME} · Pfadfinder (A → B)`,
    aliasHelp: "Kurzbezeichnungen: RNC, SLX, DLR, 411, Honey Hole, Armbar, Triangle",
    fromLabel: "Startposition",
    toLabel: "Zielposition",
    fromPh: "z. B. closed guard, side, slx…",
    toPh: "z. B. rnc, armbar, triangle…",
    swap: "⇄ Tauschen",
    playAll: "▶ Ganzen Pfad abspielen",
    allowRestarts: "Auch Neustart über Stand erlauben (tap / begin)",
    perspectiveLabel: "Perspektive:",
    pAny: "Alle",
    pTop: "Oben (Bernstein)",
    pBottom: "Unten (Blau)",
    copyLink: "Link kopieren",
    copied: "Kopiert ✓",
    pickHint: "Wähle Start und Ziel, um einen realistischen Übergangsweg ohne Match-Reset zu berechnen.",
    noPath: "Kein realistischer Pfad innerhalb von 12 Schritten (ohne Tap/Neustart) gefunden.",
    noPathTips: "Tipp: Start und Ziel tauschen, Perspektive auf „Alle“ stellen, eine allgemeinere Position wählen oder „Neustart über Stand“ aktivieren.",
    samePos: "Start und Ziel sind identisch.",
    found: (n: number) => `Kürzester Weg (${n} Schritt${n === 1 ? "" : "e"})`,
    restartWarn: "Hinweis: Dieser Pfad enthält einen Match-Neustart (tap / begin).",
    neutralNote: "Automatisch aus dem bestehenden Übergangsgraphen berechnet – keine Trainerempfehlung.",
    estimateNote: "Hinweis: Die Gelenkanzeige ist eine geometrische Schätzung, keine Kraftmessung und keine Sicherheitsgarantie.",
    transitionFallback: "Übergang",
    close: "Schließen",
  };
}

export function createPathfinderOverlay(opts: {
  getDb: () => Db;
  getLang: () => string;
  getKindLabel?: (kind: string) => string;
  onJump: (ref: Ref) => void;
  onPlayPath?: (refs: Ref[]) => void;
  onBeforeOpen?: () => void;
  onClose?: () => void;
}) {
  const modal = document.createElement("aside");
  modal.id = "pathfinder-panel";
  modal.className = "atlas-overlay atlas-side-panel";
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-label", `${APP_NAME} Pfadfinder`);
  modal.style.display = "none";

  let fromIdx: number | null = null;
  let toIdx: number | null = null;
  let allowRestarts = false;
  let perspective: PathPerspective = "any";

  const header = document.createElement("div");
  header.className = "atlas-panel-head";
  const titleBox = document.createElement("div");
  const titleEl = document.createElement("div");
  titleEl.style.cssText = "font-size:13.5px;font-weight:800;";
  const aliasEl = document.createElement("div");
  aliasEl.style.cssText = "font-size:11px;color:var(--atlas-muted);line-height:1.35;";
  titleBox.append(titleEl, aliasEl);

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "atlas-close-btn";
  closeBtn.textContent = "×";
  closeBtn.addEventListener("click", () => close(true));
  header.append(titleBox, closeBtn);

  const fromWrap = document.createElement("div");
  fromWrap.style.cssText = "display:flex;flex-direction:column;gap:4px;";
  const fromLabel = document.createElement("label");
  fromLabel.htmlFor = "pf-from-input";
  fromLabel.style.cssText = "font-size:11px;color:var(--atlas-muted);font-weight:700;";
  const fromInput = document.createElement("input");
  fromInput.id = "pf-from-input";
  fromInput.type = "search";
  fromInput.className = "atlas-input";
  const fromList = document.createElement("div");
  fromList.id = "pf-from-list";
  fromList.style.cssText = "display:flex;flex-wrap:wrap;gap:4px;";
  fromWrap.append(fromLabel, fromInput, fromList);

  const toWrap = document.createElement("div");
  toWrap.style.cssText = "display:flex;flex-direction:column;gap:4px;";
  const toLabel = document.createElement("label");
  toLabel.htmlFor = "pf-to-input";
  toLabel.style.cssText = "font-size:11px;color:var(--atlas-muted);font-weight:700;";
  const toInput = document.createElement("input");
  toInput.id = "pf-to-input";
  toInput.type = "search";
  toInput.className = "atlas-input";
  const toList = document.createElement("div");
  toList.id = "pf-to-list";
  toList.style.cssText = "display:flex;flex-wrap:wrap;gap:4px;";
  toWrap.append(toLabel, toInput, toList);

  // Filters: Perspective + allow restarts toggle
  const filterBox = document.createElement("div");
  filterBox.className = "atlas-card";
  filterBox.style.cssText = "padding:8px 10px;border-radius:10px;display:flex;flex-direction:column;gap:7px;font-size:11.5px;";

  const perspRow = document.createElement("div");
  perspRow.style.cssText = "display:flex;align-items:center;gap:6px;flex-wrap:wrap;";
  const perspLabel = document.createElement("span");
  perspLabel.style.cssText = "font-weight:700;color:var(--atlas-muted);";
  const perspBtns = document.createElement("div");
  perspBtns.style.cssText = "display:flex;gap:4px;flex-wrap:wrap;";
  perspRow.append(perspLabel, perspBtns);

  const restartLabel = document.createElement("label");
  restartLabel.style.cssText = "display:flex;align-items:center;gap:7px;cursor:pointer;line-height:1.3;";
  const restartCb = document.createElement("input");
  restartCb.id = "pf-allow-restarts";
  restartCb.type = "checkbox";
  restartCb.checked = false;
  restartCb.onchange = () => { allowRestarts = restartCb.checked; compute(); };
  const restartText = document.createElement("span");
  restartLabel.append(restartCb, restartText);

  filterBox.append(perspRow, restartLabel);

  const actionRow = document.createElement("div");
  actionRow.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;";
  const swapBtn = document.createElement("button");
  swapBtn.type = "button";
  swapBtn.className = "atlas-btn-secondary";
  swapBtn.style.cssText = "padding:6px 10px;min-height:36px;font-size:11.5px;";
  swapBtn.addEventListener("click", () => {
    const tmpIdx = fromIdx; fromIdx = toIdx; toIdx = tmpIdx;
    const tmpVal = fromInput.value; fromInput.value = toInput.value; toInput.value = tmpVal;
    refresh();
    compute();
  });
  actionRow.append(swapBtn);

  const result = document.createElement("div");
  result.id = "pf-result";
  result.style.cssText = "display:flex;flex-direction:column;gap:6px;border-top:1px solid var(--atlas-border);padding-top:10px;font-size:12px;";

  const disclaimer = document.createElement("div");
  disclaimer.style.cssText = "font-size:11px;line-height:1.4;color:var(--atlas-muted);border-top:1px solid var(--atlas-border);padding-top:8px;display:flex;flex-direction:column;gap:4px;";

  modal.append(header, fromWrap, toWrap, filterBox, actionRow, result, disclaimer);

  function syncText() {
    const l = tr(opts.getLang());
    titleEl.textContent = l.title;
    aliasEl.textContent = l.aliasHelp;
    closeBtn.setAttribute("aria-label", l.close);
    closeBtn.title = l.close;
    fromLabel.textContent = l.fromLabel;
    toLabel.textContent = l.toLabel;
    fromInput.placeholder = l.fromPh;
    toInput.placeholder = l.toPh;
    swapBtn.textContent = l.swap;
    perspLabel.textContent = l.perspectiveLabel;
    restartText.textContent = l.allowRestarts;
    disclaimer.replaceChildren(
      Object.assign(document.createElement("span"), { textContent: l.neutralNote }),
      Object.assign(document.createElement("span"), { textContent: l.estimateNote }),
    );
    perspBtns.innerHTML = "";
    const choices: [PathPerspective, string][] = [["any", l.pAny], ["top", l.pTop], ["bottom", l.pBottom]];
    for (const [val, text] of choices) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = text;
      b.className = perspective === val ? "atlas-pill active" : "atlas-pill";
      b.setAttribute("aria-pressed", String(perspective === val));
      b.onclick = () => { perspective = val; syncText(); compute(); };
      perspBtns.append(b);
    }
  }

  function renderPills(container: HTMLDivElement, query: string, selected: number | null, onPick: (idx: number, name: string) => void) {
    const db = opts.getDb();
    const hits = searchPositions(db, query, 5);
    container.innerHTML = "";
    for (const h of hits) {
      const btn = document.createElement("button");
      btn.type = "button";
      const active = h.index === selected;
      btn.textContent = h.name;
      btn.className = active ? "atlas-pill active" : "atlas-pill";
      btn.addEventListener("click", () => onPick(h.index, h.name));
      container.appendChild(btn);
    }
  }

  function compute() {
    const l = tr(opts.getLang());
    const db = opts.getDb();
    const lang = opts.getLang();
    result.innerHTML = "";
    if (fromIdx === null || toIdx === null) {
      const p = document.createElement("span");
      p.style.cssText = "color:var(--atlas-muted);font-size:11.5px;line-height:1.4;";
      p.textContent = l.pickHint;
      result.append(p);
      return;
    }

    // Both were picked from this database's positions.
    const fromName = db.file.positions[fromIdx].name;
    const toName = db.file.positions[toIdx].name;
    const endpoints = document.createElement("div");
    endpoints.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;font-size:11px;";
    const mkPosLink = (idx: number, label: string, prefix: string) => {
      const a = document.createElement("a");
      a.href = `#p/${idx}`;
      a.textContent = `${prefix}: ${label}`;
      a.className = "atlas-pill active";
      a.style.textDecoration = "none";
      a.addEventListener("click", (e) => {
        e.preventDefault();
        location.hash = `#p/${idx}`;
        opts.onJump({ type: "p", i: idx });
      });
      return a;
    };
    endpoints.append(mkPosLink(fromIdx, fromName, "A"), mkPosLink(toIdx, toName, "B"));
    result.append(endpoints);

    const path = findShortestPath(db, fromIdx, toIdx, 12, { allowRestarts, perspective });
    if (!path) {
      const err = document.createElement("div");
      err.className = "atlas-quiz-feedback is-err";
      const strong = document.createElement("strong");
      strong.textContent = l.noPath;
      const tip = document.createElement("div");
      tip.style.marginTop = "4px";
      tip.textContent = l.noPathTips;
      err.append(strong, tip);
      result.append(err);
      return;
    }
    if (path.steps.length === 0) {
      const same = document.createElement("span");
      same.style.cssText = "color:var(--atlas-ok-fg);font-size:12px;font-weight:700;";
      same.textContent = l.samePos;
      result.append(same);
      return;
    }

    const headRow = document.createElement("div");
    headRow.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:2px;";
    const head = document.createElement("div");
    head.style.cssText = "font-size:11.5px;font-weight:800;color:var(--atlas-accent-info);";
    head.textContent = l.found(path.steps.length);
    headRow.append(head);

    if (opts.onPlayPath) {
      const playAllBtn = document.createElement("button");
      playAllBtn.type = "button";
      playAllBtn.className = "atlas-btn-primary";
      playAllBtn.style.cssText = "padding:5px 10px;min-height:32px;font-size:11px;";
      playAllBtn.textContent = l.playAll;
      playAllBtn.onclick = () => {
        opts.onPlayPath?.(path.steps.map((s) => s.ref));
        close(false);
      };
      headRow.append(playAllBtn);
    }
    result.append(headRow);

    if (path.usedRestarts) {
      const warn = document.createElement("div");
      warn.className = "atlas-badge-warn";
      warn.textContent = l.restartWarn;
      result.append(warn);
    }

    const arrow = document.documentElement.dir === "rtl" ? "←" : "→";
    path.steps.forEach((step, idx) => {
      const key = refKey(step.ref);
      const stepToName = db.file.positions[step.to].name;
      const stepFromName = db.file.positions[step.from].name;
      const tech = db.technique(step.ref);
      const localizedTitle = tech ? (tech.names[lang] ?? tech.names.en) : null;
      const rawStepName = step.name.trim();
      const isPlaceholder = !rawStepName || /^(\.{2,}|…)$/.test(rawStepName);
      const origName = isPlaceholder
        ? (stepFromName && stepToName ? `${stepFromName} ${arrow} ${stepToName}` : stepToName || stepFromName || l.transitionFallback)
        : rawStepName;
      const row = document.createElement("div");
      row.className = "atlas-card";
      row.style.cssText = "display:flex;align-items:center;gap:6px;padding:8px 9px;border-radius:10px;";

      const link = document.createElement("a");
      link.href = `#${key}`;
      link.style.cssText = "flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;text-decoration:none;color:inherit;";
      const mainLine = document.createElement("span");
      mainLine.style.cssText = "font-size:12px;font-weight:700;word-break:break-word;color:var(--atlas-text);";
      mainLine.textContent = `${idx + 1}. ${localizedTitle ?? origName}`;
      link.append(mainLine);

      if (localizedTitle && localizedTitle.toLowerCase() !== origName.toLowerCase()) {
        const engLine = document.createElement("span");
        engLine.style.cssText = "font-size:10.5px;color:var(--atlas-muted);";
        engLine.textContent = origName;
        link.append(engLine);
      }

      const metaLine = document.createElement("div");
      metaLine.style.cssText = "display:flex;flex-wrap:wrap;align-items:center;gap:5px;font-size:10.5px;color:var(--atlas-muted);";
      metaLine.textContent = `${arrow} ${stepToName} · #${key}`;
      if (step.kind) {
        const kb = document.createElement("span");
        kb.className = "kind";
        kb.textContent = opts.getKindLabel?.(step.kind) ?? step.kind;
        metaLine.append(kb);
      }
      link.append(metaLine);

      link.addEventListener("click", (e) => {
        e.preventDefault();
        location.hash = `#${key}`;
        close(false);
      });

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "atlas-pill";
      copyBtn.textContent = l.copyLink;
      copyBtn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const url = `${location.origin}${location.pathname}#${key}`;
        try { await navigator.clipboard.writeText(url); } catch { /* ignore */ }
        copyBtn.textContent = l.copied;
        setTimeout(() => { copyBtn.textContent = l.copyLink; }, 1400);
      });

      row.append(link, copyBtn);
      result.append(row);
    });
  }

  function refresh() {
    renderPills(fromList, fromInput.value, fromIdx, (idx, name) => {
      fromIdx = idx;
      fromInput.value = name;
      refresh();
      compute();
    });
    renderPills(toList, toInput.value, toIdx, (idx, name) => {
      toIdx = idx;
      toInput.value = name;
      refresh();
      compute();
    });
  }

  fromInput.addEventListener("input", () => { fromIdx = null; refresh(); compute(); });
  toInput.addEventListener("input", () => { toIdx = null; refresh(); compute(); });
  syncText(); // label the buttons now: the closed panel is still in the DOM

  function close(notify: boolean) {
    const wasOpen = modal.style.display !== "none";
    modal.style.display = "none";
    if (wasOpen && notify) opts.onClose?.();
  }
  function toggle() {
    const opening = modal.style.display === "none";
    if (opening) {
      opts.onBeforeOpen?.();
      modal.style.display = "flex";
      syncText();
      if (!fromInput.value) fromInput.value = "distance closed guard w/ 2-on-1";
      if (!toInput.value) toInput.value = "seated rnc w/ trapped arm";
      const db = opts.getDb();
      if (fromIdx === null) fromIdx = searchPositions(db, fromInput.value, 1)[0]?.index ?? null;
      if (toIdx === null) toIdx = searchPositions(db, toInput.value, 1)[0]?.index ?? null;
      refresh();
      compute();
      closeBtn.focus(); // keyboard and screen-reader users land in the panel they opened
    } else {
      close(true);
    }
  }

  return {
    element: modal,
    toggle,
    close: () => close(false),
    isOpen: () => modal.style.display !== "none",
    refresh: () => { syncText(); refresh(); compute(); },
  };
}
