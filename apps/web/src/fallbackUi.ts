import { copyLang } from "./i18n.ts";
// Honest, WebGL-independent stage fallback & status overlay.
// Distinguishes clearly between: "loading", "invalid", and "no-webgl".

export const STUDIO_MEDIA_BY_TRANSITION: Record<number, { image: string; video?: string; label: string }> = {
  22: { image: "studio/upa.webp", label: "Upa Escape (Mount)" },
  74: { image: "studio/triangle.webp", label: "Triangle Choke" },
  89: { image: "studio/pendulum.webp", label: "Pendulum / Flower Sweep" },
  92: { image: "studio/armbar.webp", video: "studio/axis_jj_mpfb2_armbar_demo.mp4", label: "Armbar-Setup (Closed Guard)" },
  94: { image: "studio/hip_bump.webp", label: "Hip Bump Sweep" },
  101: { image: "studio/kimura.webp", label: "Kimura (Konter gegen Stützhand)" },
  115: { image: "studio/rnc.webp", label: "Rear Naked Choke" },
  314: { image: "studio/back_escape.webp", label: "Back Escape (Seatbelt → Safe)" },
  387: { image: "studio/shrimp_escape.webp", label: "Side Control Shrimp Escape" },
  389: { image: "studio/guard_recovery.webp", label: "Guard Recovery → Closed Guard" },
  419: { image: "studio/knee_cut.webp", label: "Knee Cut / Slice Pass" },
  458: { image: "studio/knee_on_belly.webp", label: "Armbar aus Knee on Belly" },
};

const GENERAL_DEMO_VIDEO = "studio/axis_jj_mpfb2_armbar_demo.mp4";

export type StageFallbackLang = "de" | "en" | "ar" | "pt-BR" | string;

function tr(lang: StageFallbackLang) {
  const isAr = copyLang(lang) === "ar";
  const isEn = copyLang(lang) === "en";
  if (isAr) {
    return {
      loading: "جاري التحميل…",
      loadingSub: "يتم تحميل بيانات التقنيات والروابط.",
      invalidTitle: "رابط تقنية غير صالح",
      invalidSub: (hash: string) => `المعرّف «${hash}» غير موجود في قاعدة البيانات.`,
      openValid: "فتح تقنية متاحة (#t/94)",
      no3dBadge: "العرض ثلاثي الأبعاد غير متاح",
      no3dSub: "تعذر إنشاء سياق WebGL في هذا المتصفح. يمكنك متابعة الاسم والخطوات والبحث والأستوديو.",
      watchImage: "عرض الصورة",
      watchGeneralDemo: "عرض عام (Armbar)",
      openDetails: "التفاصيل والخطوات",
      openPath: "فتح المسار",
      noMediaNote: "لا توجد صورة أستوديو مخصصة لهذه التقنية حالياً.",
      estimateNote: "ملاحظة: مؤشر المفاصل تقدير هندسي فقط، وليس قياساً للقوة أو ضماناً للسلامة.",
      directHint: "تم فتح رابط مباشر.",
      skipHint: "تخطي",
      openHelp: "المساعدة",
      mediaCredit: "مصدر الصور: MPFB2 (CC0) + Blender Cycles · بيانات الحركات: GrappleMap (Public Domain).",
    };
  }
  if (isEn) {
    return {
      loading: "Loading…",
      loadingSub: "Loading technique data and links.",
      invalidTitle: "Invalid technique link",
      invalidSub: (hash: string) => `The link "${hash}" was not found in the database.`,
      openValid: "Open a valid technique (#t/94)",
      no3dBadge: "3D unavailable",
      no3dSub: "A WebGL context could not be created in this browser. Name, steps, search, pathfinder and Studio remain usable.",
      watchImage: "View Studio Render",
      watchGeneralDemo: "General Demo (Armbar)",
      openDetails: "Details & Steps",
      openPath: "Open Path",
      noMediaNote: "No dedicated Studio render is available for this technique yet.",
      estimateNote: "Note: The joint readout is a geometric estimate, not a force measurement and not a safety guarantee.",
      directHint: "Direct link opened.",
      skipHint: "Skip",
      openHelp: "Help",
      mediaCredit: "Media: MPFB2 (CC0) + Blender Cycles · Motion data: GrappleMap (Public Domain).",
    };
  }
  return {
    loading: "Wird geladen…",
    loadingSub: "Technikdaten und Übergänge werden geladen.",
    invalidTitle: "Ungültiger Techniklink",
    invalidSub: (hash: string) => `Der Link „${hash}“ wurde in den Daten nicht gefunden.`,
    openValid: "Gültige Technik öffnen (#t/94)",
    no3dBadge: "3D nicht verfügbar",
    no3dSub: "In diesem Browser konnte kein WebGL-Kontext erstellt werden. Technikname, Inhalte, Suche, Pfadfinder und Studio bleiben nutzbar.",
    watchImage: "Bild ansehen",
    watchGeneralDemo: "Allgemeine Demo (Armbar)",
    openDetails: "Details & Schritte",
    openPath: "Pfad öffnen",
    noMediaNote: "Für diese Technik existiert noch kein eigenes Studio-Bild.",
    estimateNote: "Hinweis: Die Gelenkanzeige ist eine geometrische Schätzung, keine Kraftmessung und keine Sicherheitsgarantie.",
    directHint: "Direktlink geöffnet.",
    skipHint: "Überspringen",
    openHelp: "Hilfe",
    mediaCredit: "Medien: MPFB2 (CC0) + Blender Cycles · Bewegungsdaten: GrappleMap (Public Domain).",
  };
}

export function createStageFallback(opts: {
  getLang: () => StageFallbackLang;
  onOpenDetails: () => void;
  onOpenPath: () => void;
  onOpenValid: () => void;
}) {
  const wrap = document.createElement("div");
  wrap.id = "stage-fallback";
  wrap.setAttribute("role", "region");
  wrap.style.cssText = [
    "position:absolute",
    "inset:0",
    "z-index:1",
    "display:none",
    "align-items:flex-start",
    "justify-content:center",
    "padding:96px 12px 24px",
    "overflow-y:auto",
    "overflow-x:hidden",
    "background:radial-gradient(circle at 50% 0%, rgba(30,58,138,0.28), rgba(7,11,20,0.96) 70%)",
    "box-sizing:border-box",
    "text-align:start",
  ].join(";");

  const card = document.createElement("div");
  card.className = "atlas-card";
  card.style.cssText = [
    "width:100%",
    "max-width:620px",
    "border-radius:16px",
    "padding:18px",
    "display:flex",
    "flex-direction:column",
    "gap:12px",
    "box-sizing:border-box",
    "box-shadow:0 20px 50px rgba(0,0,0,0.42)",
  ].join(";");
  wrap.append(card);

  function hide() {
    wrap.style.display = "none";
  }

  function showLoading() {
    const l = tr(opts.getLang());
    wrap.style.display = "flex";
    card.innerHTML = `
      <div style="font-size:16px;font-weight:700;">${l.loading}</div>
      <div style="font-size:13px;color:var(--atlas-muted);">${l.loadingSub}</div>
    `;
  }

  function showInvalid(rawHash: string) {
    const l = tr(opts.getLang());
    wrap.style.display = "flex";
    card.innerHTML = `
      <div style="display:inline-flex;align-self:flex-start;font-size:11px;font-weight:700;padding:3px 9px;border-radius:999px;background:var(--atlas-err-bg);border:1px solid var(--atlas-err-border);color:var(--atlas-err-fg);">${l.invalidTitle}</div>
      <div style="font-size:13.5px;line-height:1.45;">${l.invalidSub(rawHash)}</div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;">
        <button id="fb-open-valid" type="button" style="padding:10px 14px;border-radius:10px;border:1px solid #38bdf8;background:rgba(14,165,233,0.22);color:inherit;font-size:13px;font-weight:700;cursor:pointer;">${l.openValid}</button>
        <button id="fb-open-path-invalid" type="button" style="padding:10px 14px;border-radius:10px;border:1px solid var(--atlas-border);background:transparent;color:inherit;font-size:13px;font-weight:600;cursor:pointer;">${l.openPath}</button>
      </div>
    `;
    card.querySelector("#fb-open-valid")?.addEventListener("click", opts.onOpenValid);
    card.querySelector("#fb-open-path-invalid")?.addEventListener("click", opts.onOpenPath);
  }

  function showNoWebGL(info: {
    transitionIndex: number | null;
    title: string;
    endsText: string;
    reason?: string;
  }) {
    const l = tr(opts.getLang());
    const media = info.transitionIndex !== null ? STUDIO_MEDIA_BY_TRANSITION[info.transitionIndex] : undefined;
    const hasOwnVideo = Boolean(media?.video);
    const videoSrc = media?.video ?? GENERAL_DEMO_VIDEO;
    wrap.style.display = "flex";

    card.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;">
        <span style="font-size:11px;font-weight:700;padding:3px 9px;border-radius:999px;background:rgba(245,158,11,0.18);border:1px solid rgba(245,158,11,0.45);color:#fcd34d;">${l.no3dBadge}</span>
        ${info.transitionIndex !== null ? `<span style="font-size:11px;color:var(--atlas-muted);">#t/${info.transitionIndex}</span>` : ""}
      </div>
      <div style="display:flex;flex-direction:column;gap:3px;">
        <h2 style="margin:0;font-size:20px;line-height:1.25;word-break:break-word;">${info.title}</h2>
        ${info.endsText ? `<div style="font-size:12.5px;color:var(--atlas-muted);line-height:1.4;">${info.endsText}</div>` : ""}
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;">
        <button id="fb-watch-btn" type="button" style="min-height:42px;padding:10px 16px;border-radius:10px;border:1px solid #38bdf8;background:#0284c7;color:#fff;font-size:13px;font-weight:700;cursor:pointer;">▶ ${hasOwnVideo ? "Video ansehen" : media ? l.watchImage : l.watchGeneralDemo}</button>
        <button id="fb-details-btn" type="button" style="min-height:42px;padding:10px 14px;border-radius:10px;border:1px solid var(--atlas-border);background:transparent;color:inherit;font-size:13px;font-weight:600;cursor:pointer;">${l.openDetails}</button>
        <button id="fb-path-btn" type="button" style="min-height:42px;padding:10px 14px;border-radius:10px;border:1px solid var(--atlas-border);background:transparent;color:inherit;font-size:13px;font-weight:600;cursor:pointer;">${l.openPath}</button>
      </div>
      <div id="fb-media-slot" style="display:flex;flex-direction:column;gap:8px;"></div>
      <div style="font-size:11.5px;color:var(--atlas-muted);line-height:1.45;">${l.no3dSub}</div>
      <div style="font-size:11px;line-height:1.4;padding:8px 10px;border-radius:9px;background:rgba(56,189,248,0.1);border:1px solid rgba(56,189,248,0.28);color:inherit;">${l.estimateNote}</div>
      <div style="font-size:10px;color:var(--atlas-muted);">${l.mediaCredit}</div>
    `;

    const slot = card.querySelector("#fb-media-slot") as HTMLDivElement;

    /** Only called when the move has a studio image. */
    function renderImage(media: { image: string; label: string }) {
      slot.innerHTML = `
        <div style="border-radius:12px;overflow:hidden;border:1px solid var(--atlas-border);background:#020617;">
          <img src="${media.image}" alt="${info.title}" style="width:100%;aspect-ratio:16/9;object-fit:cover;display:block;" />
          <div style="padding:6px 10px;font-size:11px;color:#cbd5e1;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <span>${media.label}</span>
            <button id="fb-show-demo-video" type="button" style="border:none;background:transparent;color:#7dd3fc;font-size:11px;font-weight:700;cursor:pointer;padding:0;">${hasOwnVideo ? "▶ Video starten" : `▶ ${l.watchGeneralDemo}`}</button>
          </div>
        </div>
      `;
      slot.querySelector("#fb-show-demo-video")?.addEventListener("click", renderVideo);
    }

    function renderVideo() {
      slot.innerHTML = `
        <div style="border-radius:12px;overflow:hidden;border:1px solid var(--atlas-border);background:#020617;">
          <div style="padding:6px 10px;font-size:11px;font-weight:700;background:${hasOwnVideo ? "rgba(16,185,129,0.2)" : "rgba(245,158,11,0.22)"};color:${hasOwnVideo ? "#6ee7b7" : "#fde68a"};">
            ${hasOwnVideo ? "Technik-Demo (Armbar-Setup)" : l.watchGeneralDemo}
          </div>
          <video src="${videoSrc}" controls autoplay muted loop playsinline style="width:100%;max-height:320px;display:block;background:#020617;"></video>
        </div>
      `;
    }

    if (media) renderImage(media);
    else {
      slot.innerHTML = `<div style="font-size:11.5px;color:var(--atlas-muted);">${l.noMediaNote}</div>`;
    }

    card.querySelector("#fb-watch-btn")?.addEventListener("click", () => {
      if (hasOwnVideo || !media) renderVideo();
      else slot.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
    card.querySelector("#fb-details-btn")?.addEventListener("click", opts.onOpenDetails);
    card.querySelector("#fb-path-btn")?.addEventListener("click", opts.onOpenPath);
  }

  return { element: wrap, hide, showLoading, showInvalid, showNoWebGL };
}

const DIRECT_HINT_DISMISSED_KEY = "bjjatlas.directHintDismissed.v1";

export function isDirectHintDismissed(): boolean {
  try { return localStorage.getItem(DIRECT_HINT_DISMISSED_KEY) === "1"; } catch { return false; }
}
export function dismissDirectHint() {
  try { localStorage.setItem(DIRECT_HINT_DISMISSED_KEY, "1"); } catch { /* ignore */ }
}

export function createDirectLinkHint(opts: {
  getLang: () => StageFallbackLang;
  onOpenHelp: () => void;
}) {
  const bar = document.createElement("div");
  bar.id = "direct-link-hint";
  bar.className = "atlas-card";
  bar.setAttribute("role", "status");
  bar.style.cssText = [
    "position:fixed",
    "bottom:116px",
    "left:50%",
    "transform:translateX(-50%)",
    "z-index:3",
    "display:none",
    "align-items:center",
    "gap:10px",
    "padding:8px 14px",
    "border-radius:999px",
    "font-size:12px",
    "backdrop-filter:blur(12px)",
    "max-width:calc(100vw - 24px)",
    "box-shadow:0 10px 28px rgba(0,0,0,0.34)",
    "white-space:nowrap",
  ].join(";");
  let autoTimer: number | undefined;
  function hide() {
    bar.style.display = "none";
    if (autoTimer !== undefined) {
      window.clearTimeout(autoTimer);
      autoTimer = undefined;
    }
  }
  function show() {
    if (isDirectHintDismissed()) return;
    const l = tr(opts.getLang());
    bar.innerHTML = `
      <span>${l.directHint}</span>
      <button id="dlh-help" type="button" style="border:none;background:transparent;color:var(--atlas-accent-info);font-size:12px;font-weight:700;cursor:pointer;padding:2px 4px;">${l.openHelp}</button>
      <button id="dlh-skip" type="button" aria-label="${l.skipHint}" style="border:1px solid var(--atlas-border);background:transparent;color:inherit;border-radius:999px;padding:4px 10px;font-size:11.5px;font-weight:600;cursor:pointer;">${l.skipHint}</button>
    `;
    bar.style.display = "inline-flex";
    // Sit just above the player (caption + filmstrip), whatever height it has on this screen.
    const player = document.querySelector<HTMLElement>(".player");
    if (player) bar.style.bottom = `${Math.round(window.innerHeight - player.getBoundingClientRect().top + 8)}px`;
    bar.querySelector("#dlh-help")?.addEventListener("click", () => { hide(); opts.onOpenHelp(); });
    bar.querySelector("#dlh-skip")?.addEventListener("click", () => { dismissDirectHint(); hide(); });
    if (autoTimer !== undefined) window.clearTimeout(autoTimer);
    autoTimer = window.setTimeout(hide, 5000);
  }

  return { element: bar, show, hide, isDismissed: isDirectHintDismissed };
}
