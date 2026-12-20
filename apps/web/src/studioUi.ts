import { copyLang } from "./i18n.ts";
// Floating Studio Gallery displaying the real MPFB2 + Blender Cycles renders
// and demo video directly inside BJJ Atlas, with 1-click jump into the live 3D view.
// NOTE: The rendered PNGs currently contain the AXIS JIU JITSU logo as an open rights/re-render item.

import type { Ref } from "@bjj3d/data";
import { APP_NAME } from "./brand.ts";

interface StudioItem {
  key: string;
  title: string;
  ref: Ref;
}

const STUDIO_ITEMS: StudioItem[] = [
  { key: "upa", title: "Upa Escape (Mount)", ref: { type: "t", i: 22, reversed: false } },
  { key: "shrimp_escape", title: "Side Control Shrimp Escape", ref: { type: "t", i: 387, reversed: false } },
  { key: "guard_recovery", title: "Guard Recovery → Closed Guard", ref: { type: "t", i: 389, reversed: false } },
  { key: "back_escape", title: "Back Escape (Seatbelt → Safe)", ref: { type: "t", i: 314, reversed: false } },
  { key: "hip_bump", title: "Hip Bump Sweep", ref: { type: "t", i: 94, reversed: false } },
  { key: "pendulum", title: "Pendulum / Flower Sweep", ref: { type: "t", i: 89, reversed: false } },
  { key: "armbar", title: "Armbar-Setup (Closed Guard)", ref: { type: "t", i: 92, reversed: false } },
  { key: "kimura", title: "Kimura (Konter gegen Stützhand)", ref: { type: "t", i: 101, reversed: false } },
  { key: "triangle", title: "Wechsel zum Triangle Choke", ref: { type: "t", i: 74, reversed: false } },
  { key: "knee_cut", title: "Knee Cut / Slice Pass", ref: { type: "t", i: 419, reversed: false } },
  { key: "knee_on_belly", title: "Armbar aus Knee on Belly", ref: { type: "t", i: 458, reversed: false } },
  { key: "rnc", title: "Rear Naked Choke", ref: { type: "t", i: 115, reversed: false } },
];

export function createStudioGalleryOverlay(opts: {
  getLang?: () => string;
  onJump: (ref: Ref) => void;
  onBeforeOpen?: () => void;
  onClose?: () => void;
}) {
  const modal = document.createElement("div");
  modal.id = "studio-gallery-panel";
  modal.className = "atlas-overlay atlas-modal-overlay";
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  modal.setAttribute("aria-label", `${APP_NAME} Studio`);
  modal.style.display = "none";

  const header = document.createElement("div");
  header.className = "atlas-panel-head";
  const headText = document.createElement("div");
  const titleEl = document.createElement("div");
  titleEl.style.cssText = "font-size:15px;font-weight:800;";
  const subEl = document.createElement("div");
  subEl.style.cssText = "font-size:12px;color:var(--atlas-muted);";
  headText.append(titleEl, subEl);

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.id = "studio-close-btn";
  closeBtn.className = "atlas-close-btn";
  closeBtn.textContent = "×";
  closeBtn.addEventListener("click", () => close(true));
  header.append(headText, closeBtn);
  modal.append(header);

  // Video card
  const videoWrap = document.createElement("div");
  videoWrap.className = "atlas-card";
  videoWrap.style.cssText = "flex-shrink:0;border-radius:12px;overflow:hidden;";
  videoWrap.innerHTML = `
    <video id="studio-demo-video" src="studio/axis_jj_mpfb2_armbar_demo.mp4" controls loop playsinline muted style="width:100%;max-height:360px;display:block;background:#020617;"></video>
    <div id="studio-video-fallback" hidden style="padding:14px;text-align:center;font-size:12.5px;color:var(--atlas-muted);">Demo-Video derzeit nicht verfügbar.</div>
    <div style="padding:8px 12px;font-size:12px;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
      <span><strong>Armbar-Demo (MPFB2 + Cycles)</strong></span>
      <span style="color:var(--atlas-accent-info);font-weight:700;">24 fps · H.264</span>
    </div>
  `;
  // Both are in the markup just above.
  const vidEl = videoWrap.querySelector<HTMLVideoElement>("#studio-demo-video")!;
  const vidFb = videoWrap.querySelector<HTMLDivElement>("#studio-video-fallback")!;
  vidEl.addEventListener("error", () => {
    vidEl.hidden = true;
    vidFb.hidden = false;
  });
  modal.append(videoWrap);

  // Grid of 12 real MPFB2 thumbnails
  const grid = document.createElement("div");
  grid.style.cssText = "flex-shrink:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px;";
  for (const item of STUDIO_ITEMS) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "atlas-card";
    card.style.cssText = "padding:0;overflow:hidden;border-radius:12px;cursor:pointer;text-align:start;display:flex;flex-direction:column;";
    card.innerHTML = `
      <img src="studio/${item.key}.webp" alt="${item.title}" loading="lazy" style="width:100%;aspect-ratio:16/9;object-fit:cover;display:block;" />
      <div style="padding:9px 11px;display:flex;justify-content:space-between;align-items:center;gap:6px;width:100%;">
        <span style="font-size:12px;font-weight:700;">${item.title}</span>
        <span style="font-size:11px;color:var(--atlas-accent-info);font-weight:700;white-space:nowrap;">3D →</span>
      </div>
    `;
    card.addEventListener("click", () => {
      opts.onJump(item.ref);
      close(true); // hands focus back to the studio button
    });
    grid.append(card);
  }
  modal.append(grid);

  function syncText() {
    const lang = copyLang(opts.getLang?.() ?? "de");
    if (lang === "ar") {
      titleEl.textContent = `🎬 ${APP_NAME} Studio · عروض MPFB2-CC0`;
      subEl.textContent = "اضغط على أي بطاقة لفتح التقنية مباشرة في العرض ثلاثي الأبعاد.";
      closeBtn.setAttribute("aria-label", "إغلاق الأستوديو");
      closeBtn.title = "إغلاق";
    } else if (lang === "en") {
      titleEl.textContent = `🎬 ${APP_NAME} Studio · MPFB2-CC0 Renders`;
      subEl.textContent = "Click a card to jump straight into the interactive 3D view.";
      closeBtn.setAttribute("aria-label", "Close Studio");
      closeBtn.title = "Close";
    } else {
      titleEl.textContent = `🎬 ${APP_NAME} Studio · MPFB2-CC0-Renders (Blender Cycles)`;
      subEl.textContent = "Klicke auf eine Karte, um die Technik direkt interaktiv in 3D zu öffnen.";
      closeBtn.setAttribute("aria-label", "Studio schließen");
      closeBtn.title = "Schließen";
    }
  }
  syncText();

  function close(notify: boolean) {
    const wasOpen = modal.style.display !== "none";
    modal.style.display = "none";
    if (wasOpen && notify) opts.onClose?.();
  }
  function toggle() {
    const opening = modal.style.display === "none";
    if (opening) {
      opts.onBeforeOpen?.();
      syncText();
      modal.style.display = "flex";
      closeBtn.focus(); // keyboard and screen-reader users land in the dialog they opened
    } else {
      close(true);
    }
  }

  return {
    element: modal,
    toggle,
    close: () => close(false),
    isOpen: () => modal.style.display !== "none",
  };
}
