import "@bjj3d/ui/tokens.css";
import "@bjj3d/ui/ui.css";
import { Db, parseRef, refKey, searchGrouped, isWipName, type Ref } from "@bjj3d/data";
import { BELT_COLORS, BELTS, COLORS, Viewer, type BuiltinBelt, type CameraMode, type Look, type Outfit, type Place, type StudioFocus, type Style, type Theme } from "@bjj3d/three";
import {
  attention, button, cinema, customizer as customizerDrawer, el, eyebrow, filmstrip, helpDialog, nowCard as nowCardView,
  optionChoice, optionToggle, oss, panel as panelView, refList, refRow, segmented, settingsMenu, slider, swatchChoices, tabs, titleCard,
} from "@bjj3d/ui";
import { copyLang, currentLang, kindName, langName, LANGS, measureLabel, pick, risk, setLang, t } from "./i18n.ts";
import { APP_NAME } from "./brand.ts";
import { createPathfinderOverlay } from "./pathfinderUi.ts";
import { createFundamentalsOverlay } from "./fundamentalsUi.ts";
import { createStudioGalleryOverlay } from "./studioUi.ts";
import { createDirectLinkHint, createStageFallback, STUDIO_MEDIA_BY_TRANSITION } from "./fallbackUi.ts";
import { createLandingUi } from "./landingUi.ts";

/** Reloads the page. An object so tests can replace it: location.reload itself cannot be. */
export const page = { reload: location.reload.bind(location) };

// --- settings kept per viewer (they only make the page nicer; it works without them)

type Camera = "directed" | "free" | "side" | "top" | "eyes";
const SETTINGS_KEY = "bjj3d.settings.v2";
/** Where settings were kept while the project was called bjj-3d; read once, never written. */
const OLD_SETTINGS_KEY = "bjj-3d.settings.v2";
const prefersDark = typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;
const settings = {
  lang: "de", theme: (prefersDark ? "dark" : "light") as Theme, place: "gym" as Place,
  look: "solid" as Look, outfit: "nogi" as Outfit, camera: "directed" as Camera, eyesOf: "1", speed: 1, show: "both",
  loop: false, mirror: false, degrees: false, impact: true, oss: true, balance: true, helpSeen: false,
  fighters: [] as Partial<Style>[],
};
try { Object.assign(settings, JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? localStorage.getItem(OLD_SETTINGS_KEY) ?? "{}")); } catch { /* private mode */ }
const save = () => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* ignore */ } };

// --- boot

setLang(settings.lang);
document.documentElement.dataset.theme = settings.theme;
const prefersReducedMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const RESTORE_KEY = "bjjatlas.restore.v1";
let restoreState: { ref?: string; panelOpen?: boolean; skipLanding?: boolean } | null = null;
try {
  const raw = sessionStorage.getItem(RESTORE_KEY);
  if (raw) {
    restoreState = JSON.parse(raw);
    sessionStorage.removeItem(RESTORE_KEY);
  }
} catch { /* ignore */ }
const returningUser = (() => {
  try { return localStorage.getItem("bjjatlas.started.v1") === "1"; } catch { return false; }
})();

const query = new URLSearchParams(location.search);
const includeWip = query.get("wip") === "1";

// --- the page: the cinema template, filled with the organisms

const refreshers: (() => void)[] = [];
/** A row of buttons where one is chosen; it refreshes with the rest of the settings. */
function seg<V extends string | number>(items: [V, string][], get: () => V, set: (v: V) => void, id?: string, className?: string) {
  const s = segmented({ items, get, set: (v) => { set(v); changed(); }, id, className });
  refreshers.push(s.refresh);
  return s.element;
}
const looks: [Look, string][] = [["solid", t("lookSolid")], ["wood", t("lookWood")], ["hologram", t("lookHologram")]];
const outfits: [Outfit, string][] = [["nogi", t("coach.nogi")], ["gi", t("coach.gi")]];
// Older saved settings may name a look or camera that no longer exists.
if (!looks.some(([l]) => l === settings.look)) settings.look = "solid";
if (settings.outfit !== "nogi" && settings.outfit !== "gi") settings.outfit = "nogi";
if (!["directed", "free", "side", "top", "eyes"].includes(settings.camera)) settings.camera = "directed";
const places: [Place, string][] = [["mat", t("envMat")], ["gym", t("envGym")], ["studio", t("envStudio")], ["night", t("envNight")]];
const cameras: [Camera, string][] = [["directed", t("camDirected")], ["free", t("camFree")], ["side", t("camSide")], ["top", t("camTop")], ["eyes", t("camEyes")]];

// Options: each with a line saying what it does.
function toggle(key: "loop" | "mirror" | "degrees" | "impact" | "oss" | "balance", label: string, hint: string) {
  const o = optionToggle({ label, hint, get: () => settings[key], set: (on) => { settings[key] = on; changed(); } });
  refreshers.push(o.refresh);
  return o.element;
}
function choice(label: string, hint: string, items: [string, string][], get: () => string, set: (v: string) => void) {
  const o = optionChoice({ label, hint, items, get, set: (v) => { set(v); changed(); } });
  refreshers.push(o.refresh);
  return o.element;
}

const fightersBtn = button({ label: `🧍 ${t("fighters")}`, id: "fighters-btn" });
const aboutProjectBtn = button({ label: `ⓘ ${t("nav.about")}`, id: "about-project-btn" });
const helpBtn = button({ label: "?", id: "help-btn", round: true, ariaLabel: t("helpTitle"), title: t("helpTitle") });
const outfitSeg = seg(outfits, () => settings.outfit, (v) => (settings.outfit = v), "outfit");
// Gi and no-gi are clothes of the solid athletes only: the wood and hologram mannequins wear none.
refreshers.push(() => outfitSeg.querySelectorAll("button").forEach((b) => { b.disabled = settings.look !== "solid"; }));
const settingsUi = settingsMenu({
  title: t("settings"),
  rows: [
    // The two everyday cameras also stay on screen (the camera chip); the others live here.
    { id: "look", label: t("look"), control: seg(looks, () => settings.look, (v) => (settings.look = v), "look") },
    { id: "outfit", label: { ar: "الزي", en: "Outfit", de: "Kleidung" }[copyLang(currentLang())], control: outfitSeg },
    { id: "place", label: t("environment"), control: seg(places, () => settings.place, (v) => (settings.place = v), "place") },
    { id: "camera", label: t("camera"), control: seg(cameras, () => settings.camera, (v) => (settings.camera = v), "camera") },
    { id: "speed", label: t("speed"), control: seg<number>([[0.25, "¼×"], [0.5, "½×"], [1, "1×"]], () => settings.speed, (v) => (settings.speed = v), "speed") },
  ],
  options: [
    toggle("loop", t("optLoop"), t("optLoopHint")),
    toggle("mirror", t("optMirror"), t("optMirrorHint")),
    choice(t("optShow"), t("optShowHint"), [["both", t("both")], ["0", t("amber")], ["1", t("blue")]], () => settings.show, (v) => (settings.show = v)),
    choice(t("optEyes"), t("optEyesHint"), [["0", t("amber")], ["1", t("blue")]], () => settings.eyesOf, (v) => (settings.eyesOf = v)),
    toggle("oss", t("optOss"), t("optOssHint")),
    toggle("impact", t("optImpact"), t("optImpactHint")),
    toggle("degrees", t("optDegrees"), t("optDegreesHint")),
    toggle("balance", t("optBalance"), t("optBalanceHint")),
  ],
  actions: [fightersBtn, aboutProjectBtn, helpBtn],
});
const settingsPanel = settingsUi.panel;

const panelUi = panelView({
  icon: "favicon.svg",
  name: APP_NAME,
  searchPlaceholder: t("search"),
  about: t("about"),
  languages: LANGS.map((l) => ({ value: l, label: langName(l) })),
  language: settings.lang,
  languageTitle: t("language"),
  onSearch: () => renderPanel(),
  // Preserve current view/technique/panel across language reload (never bounce back to landing).
  onLanguage: (l) => {
    settings.lang = l;
    save();
    try {
      sessionStorage.setItem(RESTORE_KEY, JSON.stringify({
        ref: location.hash ? location.hash.slice(1) : refKey(current),
        panelOpen: document.body.classList.contains("open"),
        skipLanding: true,
      }));
    } catch { /* ignore */ }
    page.reload();
  },
  onTheme: () => { settings.theme = settings.theme === "dark" ? "light" : "dark"; changed(); },
  onClose: () => { document.body.classList.remove("open"); syncPanelLayout(); lastTrigger?.focus(); },
});
const card = titleCard();
const strip = filmstrip({
  onPlay: () => {
    if (!viewer) return;
    if (ossUi.running) { cancelOss(); viewer.playing = true; return; }
    if (viewer.time >= viewer.last) viewer.time = 0;
    viewer.playing = !viewer.playing;
  },
  onPick: (i) => { if (!viewer) return; cancelOss(); viewer.playing = false; viewer.time = stops[i]; },
  onScrub: (time) => { if (viewer) viewer.time = time; },
});
const ossUi = oss();
const ring = attention();
const drawer = customizerDrawer({ title: t("customize"), done: t("done"), onDone: () => setDrawer(false) });
const hasDirectHash = location.hash.length > 1;
const help = helpDialog({
  title: t("helpTitle"),
  steps: (["help1", "help2", "help3", "help4"] as const).map((k) => t(k)),
  video: { label: `▶ ${t("demoVideo")}`, href: "https://youtu.be/yeQPuzHseZg" },
  ok: t("helpOk"),
  onOk: () => { help.hidden = true; settings.helpSeen = true; save(); if (viewer && viewer.last > 0 && settings.oss) startOss(); },
  // Never block a direct technique link (#t/94, #p/...) with the full onboarding modal.
  hidden: settings.helpSeen || hasDirectHash,
});
helpBtn.onclick = () => { settingsUi.close(); help.hidden = false; };
const cogQuickBtn = button({
  label: `◎ ${t("nav.cog")}`,
  id: "cog-quick-btn",
  className: "glass",
  onClick: () => { settings.balance = !settings.balance; changed(); },
});
refreshers.push(() => {
  cogQuickBtn.setAttribute("aria-pressed", String(settings.balance));
  cogQuickBtn.style.opacity = settings.balance ? "1" : "0.62";
  cogQuickBtn.title = settings.balance ? `${t("optBalance")} ✓` : t("optBalance");
});

let lastTrigger: HTMLElement | null = null;
let pathQueue: Ref[] = [];
function syncPanelLayout() {
  const sidebarOpen = document.body.classList.contains("open");
  const fundOpen = fundOverlay.isOpen();
  const pfOpen = pfOverlay.isOpen();
  document.body.classList.toggle("fund-open", fundOpen);
  document.body.classList.toggle("pf-open", pfOpen);
  if (viewer && window.innerWidth >= 1024) {
    // Allow CSS layout transition to apply before recalculating camera viewport.
    requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
  }
  if (!sidebarOpen && !fundOpen && !pfOpen) {
    document.body.classList.remove("fund-open", "pf-open");
  }
}

function closeAllSidePanels(except?: "sidebar" | "fund" | "pf" | "studio" | "about") {
  if (except !== "sidebar") document.body.classList.remove("open");
  if (except !== "fund") fundOverlay.close();
  if (except !== "pf") pfOverlay.close();
  if (except !== "studio") studioOverlay.close();
  if (except !== "about") landingUi.closeAbout();
}

const landingUi = createLandingUi({
  getLang: () => currentLang(),
  onStartCourse: () => {
    closeAllSidePanels("fund");
    fundOverlay.open("course");
    syncPanelLayout();
  },
  onExploreTechniques: () => {
    closeAllSidePanels("sidebar");
    document.body.classList.add("open");
    syncPanelLayout();
  },
  onDismissToViewer: () => {
    closeAllSidePanels();
    syncPanelLayout();
  },
  onBeforeOpenAbout: () => {
    closeAllSidePanels("about");
    syncPanelLayout();
  },
});
aboutProjectBtn.onclick = () => {
  lastTrigger = aboutProjectBtn;
  landingUi.openAbout();
};

const pfOverlay = createPathfinderOverlay({
  getDb: () => db,
  getLang: () => currentLang(),
  getKindLabel: (k) => kindName(k),
  onJump: (ref) => { pathQueue = []; landingUi.hideHero(); location.hash = `#${refKey(ref)}`; syncPanelLayout(); },
  onPlayPath: (refs) => {
    if (!refs.length) return;
    landingUi.hideHero();
    pathQueue = refs.slice(1);
    chainNext = true;
    location.hash = `#${refKey(refs[0])}`;
    syncPanelLayout();
  },
  onBeforeOpen: () => { closeAllSidePanels("pf"); },
  onClose: () => { syncPanelLayout(); lastTrigger?.focus(); },
});
const pfQuickBtn = button({
  label: `⇄ ${t("nav.path")}`,
  id: "pf-quick-btn",
  className: "glass",
  ariaLabel: t("nav.path"),
  title: `${t("nav.path")} (A → B)`,
  onClick: () => {
    lastTrigger = pfQuickBtn;
    pfOverlay.toggle();
    syncPanelLayout();
  },
});

let loadedPositionCount = 0;
const fundOverlay = createFundamentalsOverlay({
  getLang: () => currentLang(),
  getPositionCount: () => loadedPositionCount,
  onJump: (ref) => { pathQueue = []; landingUi.hideHero(); location.hash = `#${refKey(ref)}`; syncPanelLayout(); },
  onBeforeOpen: () => { closeAllSidePanels("fund"); },
  onClose: () => { syncPanelLayout(); lastTrigger?.focus(); },
});
const fundQuickBtn = button({
  label: `★ ${t("nav.fundamentals")}`,
  id: "fund-quick-btn",
  className: "atlas-toolbar-primary",
  ariaLabel: t("nav.fundamentals"),
  title: `${APP_NAME} · ${t("nav.fundamentals")}`,
  onClick: () => {
    lastTrigger = fundQuickBtn;
    fundOverlay.toggle();
    syncPanelLayout();
  },
});

const studioOverlay = createStudioGalleryOverlay({
  getLang: () => currentLang(),
  onJump: (ref) => { pathQueue = []; landingUi.hideHero(); location.hash = `#${refKey(ref)}`; syncPanelLayout(); },
  onBeforeOpen: () => { closeAllSidePanels("studio"); },
  onClose: () => { lastTrigger?.focus(); },
});
// Studio is a modal overlay: a click beside it closes it (the side panels stay, the stage beside them is for the 3D view).
addEventListener("click", (e) => {
  const target = e.target as Node;
  if (!studioOverlay.isOpen() || studioOverlay.element.contains(target)) return;
  if (studioQuickBtn.contains(target) || moreMenu.contains(target) || moreBtn.contains(target)) return;
  studioOverlay.close();
  lastTrigger?.focus();
});
const studioQuickBtn = button({
  label: `🎬 ${t("nav.studio")}`,
  id: "studio-quick-btn",
  className: "glass",
  ariaLabel: t("nav.studio"),
  title: `${APP_NAME} · ${t("nav.studio")}`,
  onClick: () => {
    lastTrigger = studioQuickBtn;
    studioOverlay.toggle();
  },
});

// Toolbar hierarchy: ★ Grundkurs (primary) + secondary actions (bundled into "⋯" popover on mobile <= 768px).
const moreMenu = document.createElement("div");
moreMenu.id = "atlas-more-menu";
moreMenu.className = "popover atlas-overlay";
moreMenu.setAttribute("role", "menu");
moreMenu.hidden = true;
moreMenu.style.cssText = "min-width:168px;display:flex;flex-direction:column;gap:6px;padding:8px;z-index:48;";

const mkMoreClone = (label: string, onTrigger: () => void) => {
  const b = document.createElement("button");
  b.type = "button";
  b.setAttribute("role", "menuitem");
  b.className = "atlas-btn-secondary";
  b.style.cssText = "width:100%;text-align:start;padding:8px 12px;min-height:42px;font-size:13px;";
  b.textContent = label;
  b.onclick = () => {
    moreMenu.hidden = true;
    moreBtn.setAttribute("aria-expanded", "false");
    onTrigger();
  };
  return b;
};
moreMenu.append(
  mkMoreClone(`⇄ ${t("nav.path")}`, () => { lastTrigger = moreBtn; pfOverlay.toggle(); syncPanelLayout(); }),
  mkMoreClone(`🎬 ${t("nav.studio")}`, () => { lastTrigger = moreBtn; studioOverlay.toggle(); }),
  mkMoreClone(`◎ ${t("nav.cog")}`, () => { settings.balance = !settings.balance; changed(); }),
);

const moreBtn = button({
  label: "⋯",
  id: "atlas-more-btn",
  className: "glass",
  ariaLabel: t("nav.more"),
  title: t("nav.more"),
  onClick: (e) => {
    e.stopPropagation();
    const open = moreMenu.hidden;
    moreMenu.hidden = !open;
    moreBtn.setAttribute("aria-expanded", String(open));
  },
});
moreBtn.setAttribute("aria-haspopup", "menu");
moreBtn.setAttribute("aria-controls", "atlas-more-menu");
moreBtn.setAttribute("aria-expanded", "false");
addEventListener("click", (e) => {
  if (!moreMenu.hidden && !moreMenu.contains(e.target as Node) && e.target !== moreBtn) {
    moreMenu.hidden = true;
    moreBtn.setAttribute("aria-expanded", "false");
  }
});

const topRightChip = document.createElement("div");
topRightChip.className = "atlas-topbar-chip";
topRightChip.append(fundQuickBtn, pfQuickBtn, studioQuickBtn, cogQuickBtn, moreBtn, moreMenu);

settingsUi.button.setAttribute("aria-label", t("settings"));
settingsUi.button.title = t("settings");

const screen = cinema({
  panel: panelUi.element,
  menuLabel: `☰ ${t("menu")}`,
  onMenu: () => {
    const opening = !document.body.classList.contains("open");
    if (opening) {
      lastTrigger = document.getElementById("menu");
      closeAllSidePanels("sidebar");
    }
    document.body.classList.toggle("open", opening);
    syncPanelLayout();
  },
  titleCard: card.element,
  camChip: topRightChip,
  settingsButton: settingsUi.button,
  settings: settingsPanel,
  oss: ossUi.element,
  attention: ring.element,
  customizer: drawer.element,
  help,
  player: strip.element,
});
document.body.replaceChildren(...screen.nodes, ...Array.from(document.body.querySelectorAll("script")));
const stageFallback = createStageFallback({
  getLang: () => currentLang(),
  onOpenDetails: () => { closeAllSidePanels("sidebar"); document.body.classList.add("open"); syncPanelLayout(); },
  onOpenPath: () => { pfOverlay.toggle(); syncPanelLayout(); },
  onOpenValid: () => { location.hash = "#t/94"; },
});
const directLinkHint = createDirectLinkHint({
  getLang: () => currentLang(),
  onOpenHelp: () => { help.hidden = false; },
});
document.body.appendChild(pfOverlay.element);
document.body.appendChild(fundOverlay.element);
document.body.appendChild(studioOverlay.element);
document.body.appendChild(directLinkHint.element);
document.body.appendChild(landingUi.heroElement);
document.body.appendChild(landingUi.aboutOverlayElement);
const shouldSkipLanding = query.get("landing") !== "1" && (hasDirectHash || returningUser || Boolean(restoreState?.skipLanding));
if (!shouldSkipLanding) {
  help.hidden = true;
  landingUi.showHero();
}
screen.stage.appendChild(stageFallback.element);
stageFallback.showLoading();
card.set({ kind: "", title: t("loading"), ends: "" });
const uxFixStyle = document.createElement("style");
uxFixStyle.textContent = `
  :root {
    --atlas-bg: rgba(12, 18, 30, 0.96);
    --atlas-card-bg: rgba(24, 37, 59, 0.85);
    --atlas-text: #f1f5f9;
    --atlas-muted: #9eb1c8;
    --atlas-border: rgba(148, 163, 184, 0.28);
    --atlas-track: rgba(148, 163, 184, 0.24);
    --atlas-accent-info: #7dd3fc;
    --atlas-accent-ok: #6ee7b7;
    --atlas-ok-bg: rgba(16, 185, 129, 0.2);
    --atlas-ok-fg: #a7f3d0;
    --atlas-ok-border: #34d399;
    --atlas-err-bg: rgba(239, 68, 68, 0.22);
    --atlas-err-fg: #fecaca;
    --atlas-err-border: #f87171;
    --atlas-warn-bg: rgba(245, 158, 11, 0.2);
    --atlas-warn-fg: #fde68a;
    --atlas-warn-border: #fbbf24;
    --atlas-radius: 14px;
    --atlas-shadow: 0 18px 44px rgba(0, 0, 0, 0.42);
  }
  [data-theme="light"] {
    --atlas-bg: rgba(255, 255, 255, 0.98);
    --atlas-card-bg: #f1f5f9;
    --atlas-text: #0f172a;
    --atlas-muted: #475569;
    --atlas-border: rgba(15, 23, 42, 0.18);
    --atlas-track: rgba(15, 23, 42, 0.12);
    --atlas-accent-info: #0369a1;
    --atlas-accent-ok: #047857;
    --atlas-ok-bg: #d1fae5;
    --atlas-ok-fg: #064e3b;
    --atlas-ok-border: #059669;
    --atlas-err-bg: #fee2e2;
    --atlas-err-fg: #7f1d1d;
    --atlas-err-border: #dc2626;
    --atlas-warn-bg: #fef3c7;
    --atlas-warn-fg: #78350f;
    --atlas-warn-border: #d97706;
    --atlas-shadow: 0 18px 42px rgba(15, 23, 42, 0.16);
  }
  :focus-visible { outline: 2px solid #38bdf8 !important; outline-offset: 2px !important; }
  .atlas-overlay {
    background: var(--atlas-bg) !important;
    color: var(--atlas-text) !important;
    border: 1px solid var(--atlas-border) !important;
    box-shadow: var(--atlas-shadow) !important;
  }
  .atlas-card {
    background: var(--atlas-card-bg);
    border: 1px solid var(--atlas-border);
    color: var(--atlas-text);
  }
  .atlas-side-panel {
    position: fixed;
    top: 0;
    bottom: 0;
    width: 360px;
    max-width: 94vw;
    overflow-y: auto;
    overflow-x: hidden;
    z-index: 41;
    padding: 14px;
    backdrop-filter: blur(16px);
    font-family: inherit;
    display: flex;
    flex-direction: column;
    gap: 10px;
    box-sizing: border-box;
    text-align: start;
  }
  #fundamentals-panel { inset-inline-start: 0; border-inline-end: 1px solid var(--atlas-border); }
  #pathfinder-panel { inset-inline-end: 0; border-inline-start: 1px solid var(--atlas-border); }
  .atlas-modal-overlay {
    position: fixed;
    inset: 28px 20px;
    max-width: 980px;
    margin: 0 auto;
    overflow: auto;
    z-index: 45;
    border-radius: 16px;
    padding: 18px;
    backdrop-filter: blur(18px);
    flex-direction: column;
    gap: 14px;
  }
  .atlas-panel-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; flex-shrink: 0; }
  .atlas-close-btn {
    border: 1px solid var(--atlas-border);
    background: var(--atlas-card-bg);
    color: var(--atlas-text);
    border-radius: 9px;
    width: 36px;
    height: 36px;
    min-width: 36px;
    min-height: 36px;
    flex-shrink: 0;
    cursor: pointer;
    font-size: 20px;
    line-height: 1;
    display: grid;
    place-items: center;
  }
  .atlas-tab-row { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
  .atlas-tab {
    padding: 8px 10px;
    border-radius: 9px;
    border: 1px solid var(--atlas-border);
    background: transparent;
    color: var(--atlas-muted);
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    min-height: 38px;
  }
  .atlas-tab.active {
    border-color: var(--atlas-accent-info);
    background: var(--atlas-card-bg);
    color: var(--atlas-text);
  }
  .atlas-input {
    width: 100%;
    box-sizing: border-box;
    padding: 8px 10px;
    border-radius: 9px;
    border: 1px solid var(--atlas-border);
    background: var(--navy);
    color: var(--atlas-text);
    font-size: 13px;
  }
  .atlas-pill {
    font-size: 11px;
    font-weight: 600;
    padding: 5px 9px;
    border-radius: 999px;
    border: 1px solid var(--atlas-border);
    background: var(--atlas-card-bg);
    color: var(--atlas-text);
    cursor: pointer;
    min-height: 28px;
  }
  .atlas-pill.active {
    border-color: var(--atlas-accent-info);
    background: rgba(56, 189, 248, 0.22);
    font-weight: 800;
  }
  [data-theme="light"] .atlas-pill.active { background: #e0f2fe; color: #0c4a6e; }
  .atlas-quiz-opt {
    text-align: start;
    padding: 10px 12px;
    border-radius: 10px;
    border: 1px solid var(--atlas-border);
    background: var(--atlas-card-bg);
    color: var(--atlas-text);
    font-size: 12.5px;
    line-height: 1.4;
    font-weight: 600;
    cursor: pointer;
    min-height: 44px;
    white-space: normal !important;
  }
  .atlas-quiz-opt:disabled { cursor: default; }
  .atlas-quiz-opt.is-correct { background: var(--atlas-ok-bg) !important; border-color: var(--atlas-ok-border) !important; color: var(--atlas-ok-fg) !important; }
  .atlas-quiz-opt.is-wrong { background: var(--atlas-err-bg) !important; border-color: var(--atlas-err-border) !important; color: var(--atlas-err-fg) !important; }
  .atlas-quiz-opt.is-dim { opacity: 0.6; }
  .atlas-quiz-feedback {
    padding: 10px 12px;
    border-radius: 10px;
    font-size: 12px;
    line-height: 1.45;
    border: 1px solid var(--atlas-border);
  }
  .atlas-quiz-feedback.is-ok { background: var(--atlas-ok-bg); border-color: var(--atlas-ok-border); color: var(--atlas-ok-fg); }
  .atlas-quiz-feedback.is-err { background: var(--atlas-err-bg); border-color: var(--atlas-err-border); color: var(--atlas-err-fg); }
  .atlas-badge-warn {
    padding: 7px 10px;
    border-radius: 9px;
    background: var(--atlas-warn-bg);
    border: 1px solid var(--atlas-warn-border);
    color: var(--atlas-warn-fg);
    font-size: 11.5px;
    line-height: 1.4;
  }
  .atlas-status-badge {
    display: inline-flex;
    align-items: center;
    font-size: 10.5px;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 999px;
    border: 1px solid var(--atlas-border);
    color: var(--atlas-muted);
  }
  .atlas-status-badge.is-reviewed { color: var(--atlas-ok-fg); background: var(--atlas-ok-bg); border-color: var(--atlas-ok-border); }
  .atlas-topbar-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    max-width: calc(100vw - 170px);
    overflow-x: auto;
    scrollbar-width: none;
  }
  .atlas-topbar-chip::-webkit-scrollbar { display: none; }
  .atlas-toolbar-primary {
    background: linear-gradient(135deg, #f59e0b, #ea580c) !important;
    color: #0b0f19 !important;
    border: 1px solid rgba(251, 191, 36, 0.7) !important;
    font-weight: 800 !important;
    height: 36px;
    border-radius: 10px;
    padding-inline: 12px;
  }
  .atlas-accordion {
    border: 1px solid var(--atlas-border);
    border-radius: 10px;
    background: var(--atlas-card-bg);
    padding: 0 11px;
    margin-top: 8px;
  }
  .atlas-accordion summary {
    cursor: pointer;
    font-size: 12px;
    font-weight: 700;
    padding: 9px 0;
    color: var(--atlas-text);
  }
  .atlas-accordion-body { padding: 0 0 10px; font-size: 12px; line-height: 1.45; display: flex; flex-direction: column; gap: 6px; }
  .coach-card {
    background: var(--atlas-card-bg) !important;
    color: var(--atlas-text) !important;
    border: 1px solid var(--atlas-border) !important;
  }
  html, body { max-width: 100vw; overflow-x: hidden; }
  button, .glass button { white-space: nowrap; }
  #menu, #menu-btn, [aria-controls="panel"] { white-space: nowrap !important; width: auto !important; flex-shrink: 0 !important; padding-inline: 14px !important; }
  /* Desktop layout push (>= 1024px): open side panels shrink #stage instead of covering captions/fighters. */
  #stage { transition: inset-inline-start 0.2s ease, inset-inline-end 0.2s ease; }
  #atlas-more-btn { display: none; }
  @media (min-width: 1024px) {
    body.open #stage { inset-inline-start: 380px; }
    body.fund-open #stage { inset-inline-start: 360px; }
    body.pf-open #stage { inset-inline-end: 360px; }
  }
  #oss .word { direction: ltr; unicode-bidi: isolate; }
  [data-theme="light"] .atlas-topbar-chip .glass,
  [data-theme="light"] .float-btn,
  [data-theme="light"] #settings-btn {
    background: rgba(255, 255, 255, 0.94) !important;
    color: #0f172a !important;
    border-color: rgba(15, 23, 42, 0.24) !important;
  }
  /* Narrow desktop (1024..1320px) + open drawer: move title card cleanly below toolbar so zero collision. */
  @media (min-width: 769px) and (max-width: 1320px) {
    body.open .top-left #title-card,
    body.fund-open .top-left #title-card,
    body.pf-open .top-left #title-card {
      position: fixed;
      top: 56px;
      inset-inline-start: 392px;
      max-width: calc(100vw - 416px);
    }
    body.pf-open .top-left #title-card {
      inset-inline-start: 12px;
      max-width: calc(100vw - 384px);
    }
  }
  /* Never let the direct-link toast cover content inside an open sidebar or bottom sheet */
  body.open #direct-link-hint,
  body.fund-open #direct-link-hint,
  body.pf-open #direct-link-hint { display: none !important; }
  /* Mobile bottom-sheets, zero horizontal toolbar scrolling & 44px touch targets */
  @media (max-width: 768px) {
    .top-left { top: 58px !important; max-width: calc(100vw - 24px) !important; }
    #menu { position: fixed !important; top: 10px !important; inset-inline-start: 10px !important; height: 44px !important; z-index: 4; padding-inline: 11px !important; font-size: 13px !important; }
    #title-card { margin-top: 0 !important; max-width: calc(100vw - 24px) !important; }
    #title-card h1 { white-space: normal !important; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .top-right { top: 10px !important; inset-inline-start: auto !important; inset-inline-end: 10px !important; max-width: calc(100vw - 140px) !important; gap: 5px !important; }
    .atlas-topbar-chip { gap: 5px !important; max-width: none !important; overflow: visible !important; }
    #pf-quick-btn, #studio-quick-btn, #cog-quick-btn { display: none !important; }
    #atlas-more-btn { display: inline-flex !important; align-items: center; justify-content: center; min-width: 44px; height: 44px; padding-inline: 10px !important; font-size: 18px !important; }
    .atlas-topbar-chip .glass, .atlas-toolbar-primary { padding-inline: 10px !important; font-size: 12px !important; min-height: 44px; height: 44px; }
    .atlas-side-panel {
      top: auto !important;
      bottom: 0 !important;
      left: 0 !important;
      right: 0 !important;
      width: 100vw !important;
      max-width: 100vw !important;
      height: 60vh !important;
      max-height: 75vh !important;
      border-radius: 18px 18px 0 0 !important;
      border-inline: none !important;
      border-top: 1px solid var(--atlas-border) !important;
    }
    #panel {
      top: auto !important;
      inset-inline-start: 0 !important;
      inset-inline-end: 0 !important;
      width: 100vw !important;
      height: 66vh !important;
      border-radius: 18px 18px 0 0 !important;
      border-inline-end: none !important;
      border-top: 1px solid var(--atlas-border) !important;
      transform: translateY(105%) !important;
    }
    body.open #panel { transform: none !important; }
    .icon-btn.play, .icon-btn, #panel-close, #settings-btn { min-width: 44px; min-height: 44px; }
    .thumb { min-height: 44px; flex: 0 0 88px; }
    .atlas-modal-overlay { inset: 12px 8px !important; padding: 12px !important; }
    #stage-fallback { padding-top: 116px !important; }
  }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
    #oss { display: none !important; }
  }
`;
document.head.appendChild(uxFixStyle);

// The closed sidebar only slides off-screen; keep it out of the tab order and the accessibility tree.
const syncPanelInert = () => { panelUi.element.inert = !document.body.classList.contains("open"); };
new MutationObserver(syncPanelInert).observe(document.body, { attributes: true, attributeFilter: ["class"] });
syncPanelInert();

// Close topmost open overlay cleanly with Escape key and return focus.
addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (!moreMenu.hidden) { moreMenu.hidden = true; moreBtn.setAttribute("aria-expanded", "false"); moreBtn.focus(); return; }
    if (landingUi.isAboutOpen()) { landingUi.closeAbout(); lastTrigger?.focus(); return; }
    if (studioOverlay.isOpen()) { studioOverlay.close(); lastTrigger?.focus(); return; }
    if (pfOverlay.isOpen()) { pfOverlay.close(); syncPanelLayout(); lastTrigger?.focus(); return; }
    if (fundOverlay.isOpen()) { fundOverlay.close(); syncPanelLayout(); lastTrigger?.focus(); return; }
    if (document.body.classList.contains("open")) { document.body.classList.remove("open"); syncPanelLayout(); lastTrigger?.focus(); }
  }
});

// Load technique data FIRST — completely independent of WebGL.
// ?graph=<file> loads another build of the data (for comparing builds side by side).
let db: Db;
try {
  db = await Db.load(query.get("graph") ?? "graph.json");
  landingUi.setCounts({ positions: db.file.positions.length, transitions: db.file.transitions.length });
} catch (err) {
  console.error("Failed to load graph data:", err);
  stageFallback.showInvalid(location.hash || "graph.json");
  throw err;
}
const file = db.file;
loadedPositionCount = file.positions.length;
fundOverlay.refresh();

// Initialize WebGL 3D renderer gracefully; ?nowebgl=1 simulates unavailable WebGL for testing.
let viewer: Viewer | null = null;
const forceNoWebGL = query.get("nowebgl") === "1";
if (!forceNoWebGL) {
  try {
    viewer = new Viewer(screen.canvas);
    viewer.onGrab = () => { settings.camera = "free"; changed(); };
    viewer.onAthletesReady = () => {
      snaps.clear();
      renderStrip();
      renderPanel();
    };
  } catch (err) {
    console.warn("3D viewer unavailable (WebGL failed):", err);
    viewer = null;
  }
} else {
  console.warn("3D viewer disabled via ?nowebgl=1 test flag.");
}

// Disable 3D-only controls cleanly with explanation when WebGL is unavailable.
if (!viewer) {
  cogQuickBtn.disabled = true;
  cogQuickBtn.style.opacity = "0.42";
  cogQuickBtn.title = "3D nicht verfügbar (WebGL fehlt)";
  fightersBtn.disabled = true;
  fightersBtn.title = "3D nicht verfügbar (WebGL fehlt)";
  strip.element.style.display = "none";
  const camChip = document.getElementById("camchip");
  if (camChip) camChip.style.display = "none";
}

let shownPlace = "", shownLook = "";
function applySettings() {
  refreshers.forEach((r) => r());
  document.documentElement.dataset.theme = settings.theme;
  document.documentElement.dataset.place = settings.place; // the night scene stays dark in the light theme (ui.css)
  panelUi.setTheme(settings.theme === "dark" ? "☾" : "☀", `${t("theme")}: ${settings.theme === "dark" ? t("themeDark") : t("themeLight")}`);
  if (viewer) {
    if (shownPlace !== settings.place + settings.theme) { viewer.setEnvironment(settings.place, settings.theme); shownPlace = settings.place + settings.theme; }
    if (viewer.look !== settings.look) viewer.setLook(settings.look);
    if (viewer.outfit !== settings.outfit) viewer.setOutfit(settings.outfit);
    viewer.speed = settings.speed;
    viewer.loop = settings.loop;
    viewer.impactEffect = settings.impact && !prefersReducedMotion;
    viewer.setShowBalance(settings.balance);
    viewer.visible = [settings.show !== "1", settings.show !== "0"];
    viewer.setMirrored(settings.mirror);
    const mode: CameraMode = settings.camera === "eyes" ? (settings.eyesOf === "0" ? "eyes0" : "eyes1") : settings.camera;
    if (viewer.cameraMode !== mode) viewer.setCamera(mode);
    // The filmstrip shows the fighters as they look now.
    if (shownLook && shownLook !== settings.look + settings.place + settings.theme + settings.mirror) renderStrip();
  }
  shownLook = settings.look + settings.place + settings.theme + settings.mirror;
}
function changed() { save(); applySettings(); }

// --- customizing the fighters: thickness and belt, on a screen of their own

const BUILD: [number, number] = [0.85, 1.2];
const defaultStyle = (): Style => ({ build: 1, belt: "white" });
const styles: Style[] = [0, 1].map((i) => {
  const saved = settings.fighters[i] ?? {};
  const build = typeof saved.build === "number" ? Math.min(BUILD[1], Math.max(BUILD[0], saved.build)) : 1;
  const belt = BELTS.includes(saved.belt as BuiltinBelt) ? (saved.belt as BuiltinBelt) : "white";
  return { build, belt };
});
function applyStyle(i: number) {
  viewer?.setStyle(i, styles[i]);
  settings.fighters[i] = styles[i];
  save();
}
styles.forEach((_, i) => applyStyle(i));

// The customizing screen shows the fighter standing, in GrappleMap's "staredown".
const standing = file.positions.findIndex((p) => p.name === "staredown");
if (viewer && standing >= 0) viewer.studioPose = db.poses({ type: "p", i: standing })[0];

const customizer = drawer.element;
fightersBtn.hidden = standing < 0 || !viewer;
// Customizing is its own screen: the rest of the interface steps aside, the fighter stands
// alone, and the camera follows what is being changed.
let wasPlaying = false;
const setDrawer = (open: boolean) => {
  if (!viewer) return;
  document.body.classList.toggle("studio", open);
  customizer.hidden = !open;
  if (open) { wasPlaying = viewer.playing; viewer.playing = false; renderCustomizer(); }
  viewer.setViewShift(open ? -customizer.offsetWidth / 2 : 0);
  viewer.setStudio(open ? czFighter : null);
  if (!open) viewer.playing = wasPlaying;
};
fightersBtn.onclick = () => setDrawer(customizer.hidden);
let czFighter = 0;

function renderCustomizer() {
  const a = styles[czFighter];
  drawer.tabs.replaceWith(drawer.tabs = tabs({
    id: "cz-tabs",
    items: [0, 1].map((i) => ({ value: i, label: i === 0 ? t("amber") : t("blue"), color: COLORS[i] })),
    value: czFighter,
    onPick: (i) => { czFighter = i; viewer?.setStudio(i); renderCustomizer(); },
  }));
  const BELT_LABEL = { white: "beltWhite", blue: "beltBlue", purple: "beltPurple", brown: "beltBrown", black: "beltBlack" } as const;
  const reset = button({
    label: t("reset"),
    onClick: () => { styles[czFighter] = defaultStyle(); applyStyle(czFighter); renderCustomizer(); viewer?.focusStudio("body"); },
  });
  drawer.body.replaceChildren(
    el("h3", {}, t("body")),
    slider({
      label: t("thickness"), min: BUILD[0], max: BUILD[1], step: 0.01, value: a.build, ends: [t("buildThin"), t("buildStrong")],
      onFocus: () => viewer?.focusStudio("body" as StudioFocus),
      onInput: (v) => { viewer?.focusStudio("body"); a.build = v; applyStyle(czFighter); },
    }),
    el("h3", {}, t("belt")),
    swatchChoices({
      items: BELTS.map((b) => ({ value: b, label: t(BELT_LABEL[b]), color: BELT_COLORS[b] })),
      value: a.belt as BuiltinBelt,
      onPick: (b) => { viewer?.focusStudio("belt"); a.belt = b; applyStyle(czFighter); renderCustomizer(); },
    }),
    el("div", { className: "cz-actions" }, reset),
    el("p", { className: "muted" }, t("fitNote")),
  );
}

// --- the local editor (dev only; the module and its server live outside any build)

if (import.meta.env.DEV && viewer) {
  const editorBtn = button({ label: "✎ Editor" });
  settingsUi.actions.append(editorBtn);
  let open = false;
  const openEditor = async () => {
    if (open || !viewer) return;
    open = true;
    settingsPanel.hidden = true;
    const { openEditor } = await import("@bjj3d/editor");
    openEditor({ viewer, db, lang: currentLang, onClose: () => { open = false; route(); applySettings(); } });
  };
  editorBtn.onclick = openEditor;
  if (sessionStorage.getItem("bjj3d.editor")) openEditor();
}

// --- playback: play button, a filmstrip of the steps, and the next move

let stops: number[] = [];

// Oss!: the greeting, held for a second before a new fight starts (not when chaining).
const cancelOss = () => ossUi.cancel();
function startOss() {
  if (!viewer) return;
  if (prefersReducedMotion) { viewer.playing = true; return; }
  viewer.playing = false;
  ossUi.start(1050, () => { if (viewer) viewer.playing = true; });
}

const prevStop = () => { if (!viewer) return; viewer.playing = false; viewer.time = [...stops].reverse().find((f) => f < viewer.time - 1e-3) ?? 0; };
const nextStop = () => { if (!viewer) return; viewer.playing = false; viewer.time = stops.find((f) => f > viewer.time + 1e-3) ?? viewer.last; };
addEventListener("keydown", (e) => {
  const target = e.target as HTMLElement;
  const isTyping = target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable;
  if (e.key === "/" && !isTyping) {
    e.preventDefault();
    closeAllSidePanels("sidebar");
    document.body.classList.add("open");
    syncPanelLayout();
    setTimeout(() => panelUi.search.focus(), 40);
    return;
  }
  if (isTyping) return;
  if (e.key === " ") { e.preventDefault(); strip.play.click(); }
  if (e.key === "ArrowLeft") prevStop();
  if (e.key === "ArrowRight") nextStop();
});

/** Draws the filmstrip: one real frame per step (or per keyframe), plus the next move. */
let stripImages: string[] = [];
function renderStrip() {
  if (!viewer) return;
  stripImages = viewer.thumbnails(stops);
  strip.setSteps(stops, stripImages, viewer.last);
  const end = current.type === "p" ? current.i : db.ends(current).to;
  const moves = (end === null ? [] : db.outgoing[end]).filter((m) => includeWip || !isWipName(db.name(m)));
  // Prioritize curated White-Belt techniques in "next" chip as well.
  moves.sort((a, b) => Number(Boolean(db.technique(b))) - Number(Boolean(db.technique(a))));
  strip.setNext(moves.length ? {
    href: `#${refKey(moves[0])}`,
    label: t("nextShort"),
    title: title(moves[0]),
    more: moves.length > 1 ? t("moreMoves", { n: String(moves.length - 1) }) : undefined,
    onMore: () => document.body.classList.add("open"),
    onClick: () => { chainNext = true; },
  } : null);
}

// --- what is on screen

let current: Ref = { type: "p", i: 0 };
let chainNext = false;
let visitedStops = new Set<number>();
const kindOf = (r: Ref) => (r.type === "t" ? file.transitions[r.i].kind : null);
// GrappleMap leaves some names as "..." and some positions as "...A", "...B", "...C": none of them is a name.
const isPlaceholderName = (name: string) => {
  const s = name.trim();
  return !s || /^(\.{2,}|…)[A-Z]?$/.test(s);
};
const positionName = (i: number | null) => (i === null || isPlaceholderName(file.positions[i].name) ? t("unlinked") : file.positions[i].name);

function readableTransitionName(r: Ref): string {
  const name = db.name(r).trim();
  const ends = db.ends(r);
  const arrow = document.documentElement.dir === "rtl" ? "←" : "→";
  const fromName = ends.from !== null && !isPlaceholderName(file.positions[ends.from].name) ? file.positions[ends.from].name : "";
  const toName = ends.to !== null && !isPlaceholderName(file.positions[ends.to].name) ? file.positions[ends.to].name : "";
  if (isPlaceholderName(name)) {
    if (fromName && toName) return `${fromName} ${arrow} ${toName}`;
    return fromName || toName || t("transition");
  }
  // GrappleMap names finishes "tap" or "finish"; say what is being finished.
  return /^(tap|finish)$/i.test(name) && fromName ? `${fromName}: ${name}` : name;
}

function title(r: Ref) {
  const tech = db.technique(r);
  if (tech) return pick(tech.names);
  if (r.type === "p") return db.name(r);
  return readableTransitionName(r);
}

/** One line saying what a ref is: "Move · from A to B" or "Position". */
function what(r: Ref) {
  if (r.type === "p") return t("position");
  const e = db.ends(r);
  const line = `${t("transition")} · ${t("fromTo", { a: positionName(e.from), b: positionName(e.to) })}`;
  return r.reversed ? `${line} (${t("reversed")})` : line;
}

function show(r: Ref) {
  const chain = chainNext;
  chainNext = false;
  current = r;
  visitedStops = new Set();
  const kind = kindOf(r);
  const tech = db.technique(r);
  const endsText = r.type === "p" ? t("stillAt") : what(r);
  const tTitle = title(r);

  strip.play.hidden = false;
  if (viewer) {
    stageFallback.hide();
    viewer.show({ poses: db.poses(r), substeps: r.type === "t" ? file.substeps : 1, kind, chain });
    cancelOss();
    const keyframes = Array.from({ length: viewer.last + 1 }, (_, i) => i);
    stops = tech ? tech.steps.map((s) => s.frame) : keyframes;
    renderStrip();
    if (!chain && viewer.last > 0 && settings.oss && help.hidden && !prefersReducedMotion) startOss();
    else if (chain && viewer.last > 0) viewer.playing = true;
  } else {
    stops = tech ? tech.steps.map((s) => s.frame) : [];
    stageFallback.showNoWebGL({
      transitionIndex: r.type === "t" ? r.i : null,
      title: tTitle,
      endsText,
    });
  }

  card.set({ kind: kind ? kindName(kind) : "", title: tTitle, ends: endsText });
  document.title = `${tTitle} · ${APP_NAME}`;
  renderPanel();
  if (!restoreState?.panelOpen) {
    document.body.classList.remove("open");
    syncPanelLayout();
  }
}

if (viewer) viewer.onFrame = (f) => {
  if (!viewer) return;
  // Progress: the current thumbnail is marked and fills up to the next stop.
  strip.setTime(f.time, viewer.playing, { play: t("play"), pause: t("pause") });
  const i = Math.max(0, stops.findLastIndex((s) => s <= f.time + 1e-3));
  visitedStops.add(i);
  if (current.type === "t" && stops.length > 0 && (visitedStops.size >= stops.length || f.time >= viewer.last - 0.05)) {
    fundOverlay.markSeen(current.i);
  }
  // Auto-advance when playing a multi-step Pathfinder sequence.
  if (pathQueue.length > 0 && viewer.playing && f.time >= viewer.last - 0.02) {
    const nextRef = pathQueue.shift()!;
    chainNext = true;
    location.hash = `#${refKey(nextRef)}`;
    return;
  }
  const nowPic = document.querySelector<HTMLImageElement>("#now-pic");
  if (nowPic && stripImages[i] && nowPic.src !== stripImages[i]) nowPic.src = stripImages[i];

  // The subtitle: the current step if the technique has steps, else its name.
  const tech = db.technique(current);
  const step = tech ? [...tech.steps].reverse().find((s) => s.frame <= f.time + 1e-3) : undefined;
  const caption = step && tech ? `${tech.steps.indexOf(step) + 1}. ${pick(step.text)}` : title(current);
  if (strip.setCaption(caption)) {
    document.querySelectorAll("ol.steps li").forEach((li, k) => li.classList.toggle("now-step", tech?.steps[k] === step));
  }

  const kind = kindOf(current);
  if (kind && f.reading) strip.setRisk(tech?.risk ? pick(tech.risk) : risk(kind), f.reading.danger);
  else strip.setRisk(null, false);

  // The attention ring sits on the attacked joint while the lock is on; the finishing
  // moment darkens the edges, burns the ring and sends a pulse from the joint.
  const shown = !!(kind && f.reading && f.reading.value > 0.05 && f.joint);
  ring.set(shown ? f.joint : null, f.impact > 0.2, shown && settings.degrees ? measureLabel(kind!, f.reading!.measure) : null);
  screen.stage.style.setProperty("--impact", f.impact.toFixed(3));
  if (f.impactStart && f.joint) ring.pulse(screen.stage, f.joint);
};

// --- panel

/** A small image of where a ref ends (a position, or a transition's last frame), cached. */
const snaps = new Map<string, string>();
function snapFor(r: Ref): string {
  if (!viewer) return "";
  const key = refKey(r);
  let img = snaps.get(key);
  if (!img) {
    const poses = db.poses(r);
    img = viewer.snapshot(poses[poses.length - 1], kindOf(r));
    snaps.set(key, img);
  }
  return img;
}
const lazySnaps = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    const img = e.target as HTMLImageElement;
    const r = parseRef(img.dataset.snap!);
    if (r) img.src = snapFor(r);
    lazySnaps.unobserve(img);
  }
}, { root: panelUi.body, rootMargin: "200px" });
function snapImage(r: Ref) {
  if (!viewer) {
    const media = r.type === "t" ? STUDIO_MEDIA_BY_TRANSITION[r.i] : undefined;
    if (media?.image) return el("img", { alt: "", draggable: false, src: media.image }) as HTMLImageElement;
    const ph = el("span", {}, "·") as HTMLElement;
    ph.style.cssText = "display:grid;place-items:center;width:100%;height:100%;color:var(--atlas-muted);font-size:18px;";
    return ph;
  }
  const img = el("img", { alt: "", draggable: false, "data-snap": refKey(r) }) as HTMLImageElement;
  lazySnaps.observe(img);
  return img;
}

/** A clickable row: a picture of where it ends, localized name large, English original small, and a badge for attack/defense. */
function row(r: Ref, opts: { chain?: boolean; sub?: string }) {
  const kind = kindOf(r);
  const tech = db.technique(r);
  const origRaw = r.type === "p" ? file.positions[r.i].name : file.transitions[r.i].name;
  const orig = r.type === "t" && isPlaceholderName(origRaw) ? "" : origRaw;
  const localized = title(r);
  const subText = tech && orig && orig.toLowerCase() !== localized.toLowerCase()
    ? (opts.sub ? `${orig} · ${opts.sub}` : orig)
    : opts.sub;
  const badge = kind ? kindName(kind) : tech?.defensive ? t("kind.defense") : null;
  return refRow({
    href: `#${refKey(r)}`, title: localized, picture: snapImage(r), kind: badge, sub: subText,
    chain: opts.chain, here: refKey(r) === refKey(current), onClick: opts.chain ? () => { chainNext = true; } : undefined,
  });
}

function nowCard() {
  const kind = kindOf(current);
  const mover = db.mover(current);
  const who = mover === null ? null : viewer?.swapped ? 1 - mover : mover;
  const tech = db.technique(current);
  const badge = kind ? kindName(kind) : tech?.defensive ? t("kind.defense") : null;
  const origRaw = current.type === "p" ? file.positions[current.i].name : file.transitions[current.i].name;
  const orig = current.type === "t" && isPlaceholderName(origRaw) ? "" : origRaw;
  const localized = title(current);
  const whatLine = current.type === "p" ? t("stillAt") : what(current);
  const subtitle = tech && orig && orig.toLowerCase() !== localized.toLowerCase() ? `${orig} · ${whatLine}` : whatLine;
  return nowCardView({
    kind: badge,
    title: localized,
    what: subtitle,
    mover: who === null ? undefined : { color: COLORS[who], text: t("mover", { who: who === 0 ? t("amber") : t("blue") }) },
    steps: tech?.steps.map((s) => ({ text: pick(s.text), onClick: () => { if (!viewer) return; viewer.time = s.frame; viewer.playing = false; } })),
    notes: tech?.note ? [pick(tech.note)] : [],
  });
}

function nextMoves(): HTMLElement[] {
  const end = current.type === "p" ? current.i : db.ends(current).to;
  const moves = (end === null ? [] : db.outgoing[end]).filter((m) => includeWip || !isWipName(db.name(m)));
  // Prioritize curated White-Belt techniques in "Next moves".
  moves.sort((a, b) => Number(Boolean(db.technique(b))) - Number(Boolean(db.technique(a))));
  if (!moves.length) return [eyebrow(t("next")), el("p", { className: "empty" }, t("noNext"))];
  return [
    eyebrow(t("next")),
    refList(moves.map((r) => row(r, { chain: true, sub: t("fromTo", { a: positionName(db.ends(r).from), b: positionName(db.ends(r).to) }) })), "rows moves"),
    el("p", { className: "muted" }, t("nextHint")),
  ];
}

const transitionRef = (i: number): Ref => ({ type: "t", i, reversed: false });
const TECHNIQUES = Object.keys(file.techniques).map((i) => transitionRef(+i));
/** Finishing moves: a submission kind and a name like "tap" or "finish" (WIP excluded outside dev flag). */
const SUBMISSIONS = file.transitions.flatMap((tr, i) => (
  tr.kind && /tap|finish|submit/i.test(tr.name) && (includeWip || !isWipName(tr.name)) ? [transitionRef(i)] : []
));
const POSITIONS = file.positions
  .map((_, i): Ref => ({ type: "p", i }))
  .filter((r) => includeWip || !isWipName(db.name(r)))
  .sort((a, b) => db.name(a).localeCompare(db.name(b)));
const TABS = {
  techniques: { label: t("tabTechniques"), hint: t("hintTechniques"), refs: TECHNIQUES },
  submissions: { label: t("tabSubmissions"), hint: t("hintSubmissions"), refs: SUBMISSIONS },
  positions: { label: t("tabPositions"), hint: t("hintPositions"), refs: POSITIONS },
};
let tab: keyof typeof TABS = "techniques";

function explore() {
  const { hint, refs } = TABS[tab];
  return [
    eyebrow(t("explore")),
    tabs({ items: (Object.keys(TABS) as (keyof typeof TABS)[]).map((k) => ({ value: k, label: TABS[k].label })), value: tab, onPick: (k) => { tab = k; renderPanel(); } }),
    el("p", { className: "muted tab-hint" }, hint),
    refList(refs.map((r) => row(r, { sub: r.type === "t" ? what(r) : undefined }))),
  ];
}

function details() {
  const entry = current.type === "p" ? file.positions[current.i] : file.transitions[current.i];
  const chips = el("div", { className: "chips" }, ...entry.tags.map((tag) => {
    const b = el("button", { type: "button" }, tag.replaceAll("_", " "));
    b.onclick = () => { search.value = tag.replaceAll("_", " "); renderPanel(); };
    return b;
  }));
  const refs = el("div", { className: "refs" }, ...entry.refs.map((r) => {
    const url = /https?:\/\/\S+/.exec(r)?.[0];
    const text = r.replace(/\s*@?\s*https?:\/\/\S+/, "").trim();
    return el("p", {}, url ? el("a", { href: url, target: "_blank", rel: "noopener" }, text || url) : text);
  }));
  const into = current.type === "p" ? db.incoming[current.i] : [];
  return el("details", { className: "more" }, el("summary", {}, t("details")),
    entry.description.length ? el("p", { className: "muted" }, entry.description.join(" ")) : null,
    entry.tags.length ? chips : null,
    entry.refs.length ? refs : null,
    into.length ? eyebrow(t("into")) : null,
    into.length ? refList(into.map((r) => row(r, { sub: what(r) }))) : null,
    el("p", { className: "muted" }, t("source", { n: String(entry.line) })));
}

function coachCard(): HTMLElement | null {
  const tech = db.technique(current);
  if (!tech) return null;

  const wrap = el("div", {});
  wrap.style.cssText = "display:flex;flex-direction:column;gap:6px;margin:8px 0 10px;";

  // Row 1: Meta badges (Belt, Gi/No-Gi, Editorial Status badge)
  const badges = el("div", {});
  badges.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;align-items:center;";
  if (tech.belt) {
    const b = el("span", { className: "atlas-pill active" }, t(`coach.belt.${tech.belt}` as Parameters<typeof t>[0]));
    badges.append(b);
  }
  if (tech.giMode?.length) {
    const gLabel = tech.giMode.map((m) => (m === "gi" ? t("coach.gi") : t("coach.nogi"))).join(" / ");
    const g = el("span", { className: "atlas-pill" }, gLabel);
    badges.append(g);
  }
  const isReviewed = tech.status === "geprüft" || tech.reviewed;
  const stBadge = el(
    "span",
    {
      className: `atlas-status-badge${isReviewed ? " is-reviewed" : ""}`,
      title: isReviewed ? `${tech.geprueftVon ?? ""} ${tech.datum ?? ""}`.trim() : t("coach.statusDraftHint"),
    },
    isReviewed ? `✓ ${t("coach.statusReviewed")}` : t("coach.statusDraft"),
  );
  badges.append(stBadge);
  wrap.append(badges);

  // Honest variant note if GrappleMap animation ends at a variant/partial endpoint
  if (tech.variantNote) {
    const vn = el("div", { className: "atlas-badge-warn" }, pick(tech.variantNote));
    wrap.append(vn);
  }

  // Accordion 1: Details & Coaching (closed by default so steps stay prominent)
  if (tech.perspective?.bottom || tech.perspective?.top || tech.prerequisites?.length || tech.grip || tech.timing || tech.pressure) {
    const det = el("details", { className: "atlas-accordion" });
    det.append(el("summary", {}, t("coach.accDetails")));
    const body = el("div", { className: "atlas-accordion-body" });
    if (tech.perspective?.bottom) {
      const r = el("div", {});
      r.append(Object.assign(document.createElement("strong"), { textContent: `${t("coach.bottom")}: ` }), document.createTextNode(pick(tech.perspective.bottom)));
      body.append(r);
    }
    if (tech.perspective?.top) {
      const r = el("div", {});
      r.append(Object.assign(document.createElement("strong"), { textContent: `${t("coach.top")}: ` }), document.createTextNode(pick(tech.perspective.top)));
      body.append(r);
    }
    if (tech.prerequisites?.length) {
      const pt = el("div", { style: "font-weight:700;font-size:11px;text-transform:uppercase;color:var(--atlas-accent-ok);margin-top:4px;" }, t("coach.prerequisites"));
      body.append(pt);
      const ul = el("ul", { style: "margin:0;padding-inline-start:16px;display:flex;flex-direction:column;gap:3px;" });
      for (const req of tech.prerequisites) ul.append(el("li", {}, pick(req)));
      body.append(ul);
    }
    if (tech.grip) {
      const r = el("div", {});
      r.append(Object.assign(document.createElement("strong"), { textContent: `${t("coach.grip")}: ` }), document.createTextNode(pick(tech.grip)));
      body.append(r);
    }
    if (tech.timing) {
      const r = el("div", {});
      r.append(Object.assign(document.createElement("strong"), { textContent: `${t("coach.timing")}: ` }), document.createTextNode(pick(tech.timing)));
      body.append(r);
    }
    if (tech.pressure) {
      const r = el("div", {});
      r.append(Object.assign(document.createElement("strong"), { textContent: `${t("coach.pressure")}: ` }), document.createTextNode(pick(tech.pressure)));
      body.append(r);
    }
    det.append(body);
    wrap.append(det);
  }

  // Accordion 2: Biomechanics disclaimer
  const bioAcc = el("details", { className: "atlas-accordion" });
  bioAcc.append(
    el("summary", {}, t("coach.accBiomechanics")),
    el("div", { className: "atlas-accordion-body", style: "color:var(--atlas-muted);" }, t("coach.bioNote")),
  );
  wrap.append(bioAcc);

  // Accordion 3: Competition Rules Check
  if (tech.rules) {
    const rAcc = el("details", { className: "atlas-accordion" });
    rAcc.append(el("summary", {}, t("coach.accRules")));
    const rBody = el("div", { className: "atlas-accordion-body" });
    const giOk = tech.rules.whiteBeltGi ? `✓ ${t("coach.gi")}` : `✗ ${t("coach.gi")}`;
    const nogiOk = tech.rules.whiteBeltNoGi ? `✓ ${t("coach.nogi")}` : `✗ ${t("coach.nogi")}`;
    const head = el("div", { style: "display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap;" });
    head.append(
      Object.assign(document.createElement("strong"), { textContent: `${t("coach.rulesCheck")}: ${giOk} · ${nogiOk}` }),
      el("span", { style: "font-size:10.5px;color:var(--atlas-muted);" }, tech.rules.asOf || t("coach.rulesRef")),
    );
    rBody.append(head, el("div", {}, pick(tech.rules.note)));
    rAcc.append(rBody);
    wrap.append(rAcc);
  }

  // "Next technique in course" button (P3.7)
  if (current.type === "t") {
    const nextItem = fundOverlay.getNextTechnique(current.i);
    if (nextItem) {
      const lk = copyLang(currentLang());
      const nextBtn = el("button", {
        type: "button",
        className: "atlas-btn-primary",
        style: "width:100%;min-height:42px;margin-top:4px;font-size:12.5px;",
      }, t("course.nextWith", { title: nextItem.title[lk] }));
      nextBtn.onclick = () => {
        pathQueue = [];
        location.hash = `#${refKey(nextItem.ref)}`;
      };
      wrap.append(nextBtn);
    }
  }

  return wrap;
}

const search = panelUi.search;
const SEARCH_SUGGESTIONS = ["Würger", "Armbar", "Hip Bump", "Side Control"];

function renderPanel() {
  const body = panelUi.body;
  const q = search.value.trim();
  if (q) {
    const grouped = searchGrouped(db, q, {
      lang: currentLang(),
      includeWip,
      limitPerGroup: 30,
      kindLabel: (k) => kindName(k),
    });
    const total = grouped.course.length + grouped.moves.length + grouped.positions.length;
    if (!total) {
      const chipRow = el("div", { className: "chips", style: "margin-top:8px;gap:6px;" },
        el("span", { className: "muted", style: "align-self:center;" }, t("search.tryChips")),
        ...SEARCH_SUGGESTIONS.map((s) => {
          const b = el("button", { type: "button", className: "atlas-pill" }, s);
          b.onclick = () => { search.value = s; renderPanel(); };
          return b;
        }),
      );
      body.replaceChildren(eyebrow(t("results")), el("p", { className: "empty" }, t("noResults")), chipRow);
      return;
    }
    const nodes: HTMLElement[] = [];
    if (grouped.course.length) {
      nodes.push(eyebrow(t("search.groupCourse")), refList(grouped.course.map((r) => row(r, { sub: what(r) }))));
    }
    if (grouped.moves.length) {
      nodes.push(eyebrow(t("search.groupMoves")), refList(grouped.moves.map((r) => row(r, { sub: what(r) }))));
    }
    if (grouped.positions.length) {
      nodes.push(eyebrow(t("search.groupPositions")), refList(grouped.positions.map((r) => row(r, {}))));
    }
    body.replaceChildren(...nodes);
  } else {
    const cc = coachCard();
    body.replaceChildren(eyebrow(t("now")), nowCard(), ...(cc ? [cc] : []), ...nextMoves(), ...explore(), details());
  }
}

// --- routing

function route() {
  const rawHash = location.hash.slice(1);
  if (!rawHash) {
    if (restoreState?.ref) {
      const refStr = restoreState.ref;
      const shouldOpenPanel = Boolean(restoreState.panelOpen);
      restoreState = null;
      location.hash = `#${refStr}`;
      if (shouldOpenPanel) { document.body.classList.add("open"); syncPanelLayout(); }
      return;
    }
    if (query.get("landing") === "1" || !returningUser) landingUi.showHero();
    show(TECHNIQUES[0] ?? { type: "p", i: 0 });
    return;
  }
  landingUi.hideHero();
  const r = parseRef(rawHash);
  const valid = r && (r.type === "p" ? r.i >= 0 && r.i < file.positions.length : r.i >= 0 && r.i < file.transitions.length);
  if (!valid) {
    const label = t("invalidLink");
    card.set({ kind: "", title: label, ends: location.hash });
    document.title = `${label} · ${APP_NAME}`;
    stageFallback.showInvalid(location.hash);
    // Nothing of the previous scene may stay playable behind the invalid-link card.
    if (viewer) viewer.playing = false;
    strip.setSteps([], [], 0);
    strip.setNext(null);
    strip.play.hidden = true;
    return;
  }
  const keepPanelOpen = Boolean(restoreState?.panelOpen);
  show(r!);
  if (keepPanelOpen) {
    restoreState = null;
    document.body.classList.add("open");
    syncPanelLayout();
  }
}
addEventListener("hashchange", route);
applySettings();
route();
if (hasDirectHash && !settings.helpSeen && !directLinkHint.isDismissed()) directLinkHint.show();

// For checking: ?frame=<n> opens paused at a keyframe, ?debug=1 draws the stick figures.
viewer?.showSticks(query.get("debug") === "1");
if (viewer && query.get("debug") === "1") Object.assign(window, { viewer });
const frame = query.get("frame");
if (viewer && frame !== null) { cancelOss(); viewer.time = Math.min(Number(frame), viewer.last); viewer.playing = false; }
