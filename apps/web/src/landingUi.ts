import { copyLang, type Lang } from "./i18n.ts";
import { APP_NAME } from "./brand.ts";

export interface LandingUiOptions {
  getLang: () => Lang;
  onStartCourse: () => void;
  onExploreTechniques: () => void;
  onDismissToViewer: () => void;
  onBeforeOpenAbout?: () => void;
}

/** How much the loaded data holds; null until it is loaded. */
type Counts = { positions: number; transitions: number };
const fmt = (n: number, locale: string) => n.toLocaleString(locale);

const COPY = {
  de: {
    eyebrow: `${APP_NAME} · Wien`,
    heroTitle: "Eine Runde mehr in Wien",
    heroLead: (n: Counts | null) =>
      `Interaktive 3D-Lernplattform für Brazilian Jiu-Jitsu: ${n ? `${fmt(n.positions, "de")} Positionen, ${fmt(n.transitions, "de")} Übergänge, ` : ""}kuratierter Grundkurs, Pfadfinder und Studio-Renders – auch ohne WebGL nutzbar.`,
    ctaCourse: "Grundkurs starten",
    ctaExplore: "Techniken entdecken",
    ctaAbout: "Über das Projekt",
    ctaViewer: "Direkt zur 3D-Ansicht",
    heroImgAlt: "Eine Runde mehr in Wien – Porträt von Kamal mit zwei Jiu-Jitsu-Kämpfern im Standkampf",
    aboutEyebrow: "Über das Projekt",
    aboutTitle: "Standhaft lernen, Positionen verstehen",
    aboutP1:
      "BJJ Atlas verbindet interaktive Bewegungsdaten mit klaren Erklärungen, um Übergänge, Hebel und Balance verständlich vor- und nachzubereiten. Es ersetzt kein Live-Drillen auf der Matte, hilft aber gezielt zwischen den Einheiten.",
    aboutP2:
      "Der Fokus liegt auf Struktur statt Datenflut: vom gefilterten 12-Techniken-Grundkurs über den Pfadfinder bis zu hochauflösenden Studio-Renders und Direktlinks für einzelne Techniken.",
    disclaimerTitle: "Hinweis zur Biomechanik",
    disclaimerBody:
      "Die Gelenk-, Schwerpunkt- und Basis-Anzeigen sind rein geometrische Schätzungen aus Pose-Daten – keine Kraftmessung, keine medizinische Bewertung und keine Sicherheitsgarantie.",
    creditsTitle: "Quellen & Lizenzen",
    creditsList: [
      "3D-Basis & Oberfläche: bjj3d (MIT / Apache-2.0)",
      "Bewegungsdaten: GrappleMap (Public Domain)",
      "3D-Charaktere im Studio: MPFB2 (CC0)",
    ],
    aboutImgAlt: "Sumi-e-Porträt eines Jiu-Jitsu-Kämpfers mit roter Sonne und dem Schriftzug Thabat (Standhaftigkeit)",
    closeAbout: "Schließen",
  },
  en: {
    eyebrow: `${APP_NAME} · Vienna`,
    heroTitle: "One More Round in Vienna",
    heroLead: (n: Counts | null) =>
      `Interactive 3D learning platform for Brazilian Jiu-Jitsu: ${n ? `${fmt(n.positions, "en")} positions, ${fmt(n.transitions, "en")} transitions, ` : ""}curated fundamentals, pathfinder, and studio renders — usable even without WebGL.`,
    ctaCourse: "Start Fundamentals",
    ctaExplore: "Explore Techniques",
    ctaAbout: "About the Project",
    ctaViewer: "Go to 3D Viewer",
    heroImgAlt: "One More Round in Vienna — portrait of Kamal with two Jiu-Jitsu grapplers standing",
    aboutEyebrow: "About the Project",
    aboutTitle: "Steadfast Learning, Clear Positions",
    aboutP1:
      "BJJ Atlas combines interactive movement data with concise explanations to prepare and review transitions, leverage, and balance. It does not replace live mat drilling, but supports focused study between sessions.",
    aboutP2:
      "Built for structure instead of overload: from the curated 12-technique fundamentals course to the pathfinder, high-resolution studio renders, and shareable direct links.",
    disclaimerTitle: "Biomechanics Notice",
    disclaimerBody:
      "Joint, center-of-gravity, and support-base overlays are purely geometric estimates from pose data — not force measurements, not medical advice, and not a safety guarantee.",
    creditsTitle: "Sources & Licenses",
    creditsList: [
      "3D base & UI: bjj3d (MIT / Apache-2.0)",
      "Movement data: GrappleMap (Public Domain)",
      "Studio 3D characters: MPFB2 (CC0)",
    ],
    aboutImgAlt: "Sumi-e portrait of a Jiu-Jitsu fighter with a red sun and the calligraphy Thabat (steadfastness)",
    closeAbout: "Close",
  },
  ar: {
    eyebrow: `${APP_NAME} · فيينا`,
    heroTitle: "جولة كمان في فيينا",
    heroLead: (n: Counts | null) =>
      `منصة تفاعلية ثلاثية الأبعاد لتعلّم الجيو جيتسو البرازيلية: ${n ? `${fmt(n.positions, "en")} وضعية و${fmt(n.transitions, "en")} انتقالًا، ` : ""}دورة أساسيات مختارة، باحث مسارات، وعروض استوديو — وتعمل أيضًا دون WebGL.`,
    ctaCourse: "ابدأ دورة الأساسيات",
    ctaExplore: "اكتشف التقنيات",
    ctaAbout: "عن المشروع",
    ctaViewer: "إلى العرض ثلاثي الأبعاد",
    heroImgAlt: "جولة كمان في فيينا — بورتريه كمال مع مقاتلين في وضعية وقوف",
    aboutEyebrow: "عن المشروع",
    aboutTitle: "ثبات في التعلّم وفهم للوضعيات",
    aboutP1:
      "يجمع أطلس BJJ بين بيانات الحركة التفاعلية والشروحات الواضحة لمراجعة الانتقالات والروافع والتوازن. لا يُغني عن التدريب الحي على البساط، لكنه يدعم التحضير والمراجعة بين الحصص.",
    aboutP2:
      "يركز على التنظيم بدل التشتّت: من دورة الأساسيات المكونة من 12 تقنية إلى باحث المسارات وصور الاستوديو والروابط المباشرة لكل تقنية.",
    disclaimerTitle: "ملاحظة بيوميكانيكية",
    disclaimerBody:
      "مؤشرات المفاصل ومركز الثقل وقاعدة الارتكاز تقديرات هندسية بحتة من بيانات الوضعية — وليست قياس قوة أو ضمان سلامة.",
    creditsTitle: "المصادر والتراخيص",
    creditsList: [
      "الأساس والواجهة: bjj3d (MIT / Apache-2.0)",
      "بيانات الحركة: GrappleMap (ملكية عامة)",
      "شخصيات الاستوديو: MPFB2 (CC0)",
    ],
    aboutImgAlt: "بورتريه سومي-إي لمقاتل جيو جيتسو مع شمس حمراء وكلمة ثبات",
    closeAbout: "إغلاق",
  },
} as const;

function buildAboutSection(c: (typeof COPY)[keyof typeof COPY], idPrefix: string): HTMLElement {
  const section = document.createElement("section");
  section.className = "atlas-about-grid";
  section.id = `${idPrefix}-section`;

  const imgWrap = document.createElement("div");
  imgWrap.className = "atlas-about-media";
  const img = document.createElement("img");
  img.src = "images/about-sumi-e-800.webp";
  img.srcset =
    "images/about-sumi-e-480.webp 480w, images/about-sumi-e-800.webp 800w, images/about-sumi-e-1024.webp 1024w";
  img.sizes = "(max-width: 779px) 92vw, 380px";
  img.width = 1024;
  img.height = 1536;
  img.alt = c.aboutImgAlt;
  img.loading = "lazy";
  img.decoding = "async";
  imgWrap.appendChild(img);

  const text = document.createElement("div");
  text.className = "atlas-about-copy";

  const eyebrow = document.createElement("div");
  eyebrow.className = "atlas-eyebrow";
  eyebrow.textContent = c.aboutEyebrow;

  const h2 = document.createElement("h2");
  h2.className = "atlas-about-title";
  h2.textContent = c.aboutTitle;

  const p1 = document.createElement("p");
  p1.className = "atlas-landing-p";
  p1.textContent = c.aboutP1;

  const p2 = document.createElement("p");
  p2.className = "atlas-landing-p";
  p2.textContent = c.aboutP2;

  const disclaimer = document.createElement("div");
  disclaimer.className = "atlas-about-note";
  const dTitle = document.createElement("strong");
  dTitle.textContent = c.disclaimerTitle;
  const dBody = document.createElement("p");
  dBody.textContent = c.disclaimerBody;
  disclaimer.append(dTitle, dBody);

  const credits = document.createElement("div");
  credits.className = "atlas-about-credits";
  const cTitle = document.createElement("strong");
  cTitle.textContent = c.creditsTitle;
  const ul = document.createElement("ul");
  for (const item of c.creditsList) {
    const li = document.createElement("li");
    li.textContent = item;
    ul.appendChild(li);
  }
  credits.append(cTitle, ul);

  text.append(eyebrow, h2, p1, p2, disclaimer, credits);
  section.append(imgWrap, text);
  return section;
}

export function createLandingUi(opts: LandingUiOptions) {
  const styleId = "atlas-landing-style";
  if (!document.getElementById(styleId)) {
    const style = document.createElement("style");
    style.id = styleId;
    style.textContent = `
      #landing-hero {
        position: fixed;
        inset: 0;
        z-index: 20;
        overflow-y: auto;
        overflow-x: hidden;
        background:
          radial-gradient(circle at 18% 12%, rgba(245, 158, 11, 0.14), transparent 42%),
          radial-gradient(circle at 86% 24%, rgba(56, 189, 248, 0.12), transparent 45%),
          #070b14;
        color: #f8fafc;
        font-family: inherit;
        -webkit-font-smoothing: antialiased;
      }
      [data-theme="light"] #landing-hero {
        background:
          radial-gradient(circle at 18% 12%, rgba(217, 119, 6, 0.08), transparent 42%),
          radial-gradient(circle at 86% 24%, rgba(2, 132, 199, 0.08), transparent 45%),
          #f8fafc;
        color: #0f172a;
      }
      #landing-hero[hidden], #about-project-overlay[hidden] {
        display: none !important;
      }
      .atlas-landing-inner {
        max-width: 1120px;
        margin: 0 auto;
        padding: 28px 20px 56px;
        display: flex;
        flex-direction: column;
        gap: 44px;
        box-sizing: border-box;
      }
      .atlas-hero-grid {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 400px);
        gap: 36px;
        align-items: center;
        min-height: min(760px, calc(100vh - 56px));
      }
      .atlas-hero-copy {
        display: flex;
        flex-direction: column;
        gap: 18px;
        min-width: 0;
      }
      .atlas-eyebrow {
        display: inline-flex;
        align-self: flex-start;
        font-size: 11.5px;
        font-weight: 700;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        color: #fbbf24;
        padding: 5px 11px;
        border-radius: 999px;
        background: rgba(245, 158, 11, 0.12);
        border: 1px solid rgba(251, 191, 36, 0.34);
      }
      [data-theme="light"] .atlas-eyebrow {
        color: #b45309;
        background: rgba(245, 158, 11, 0.14);
        border-color: rgba(180, 83, 9, 0.28);
      }
      .atlas-hero-title {
        margin: 0;
        font-size: clamp(2rem, 4.4vw, 3.4rem);
        line-height: 1.08;
        font-weight: 800;
        letter-spacing: -0.025em;
        color: inherit;
      }
      .atlas-hero-lead {
        margin: 0;
        font-size: clamp(0.98rem, 1.35vw, 1.12rem);
        line-height: 1.6;
        color: rgba(226, 232, 240, 0.9);
        max-width: 56ch;
      }
      [data-theme="light"] .atlas-hero-lead {
        color: #334155;
      }
      .atlas-hero-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        padding-top: 4px;
      }
      .atlas-btn-primary, .atlas-btn-secondary, .atlas-btn-ghost {
        font: inherit;
        font-weight: 700;
        font-size: 14.5px;
        padding: 12px 20px;
        border-radius: 12px;
        cursor: pointer;
        border: 1px solid transparent;
        transition: transform 0.12s ease, opacity 0.12s ease, background 0.12s ease;
        min-height: 44px;
      }
      .atlas-btn-primary {
        background: linear-gradient(135deg, #f59e0b, #ea580c);
        color: #0b0f19;
        box-shadow: 0 10px 26px rgba(234, 88, 12, 0.28);
      }
      .atlas-btn-primary:hover { transform: translateY(-1px); }
      .atlas-btn-secondary {
        background: rgba(30, 41, 59, 0.72);
        color: #f8fafc;
        border-color: rgba(148, 163, 184, 0.35);
      }
      [data-theme="light"] .atlas-btn-secondary {
        background: #ffffff;
        color: #0f172a;
        border-color: rgba(15, 23, 42, 0.2);
      }
      .atlas-btn-ghost {
        background: transparent;
        color: rgba(203, 213, 225, 0.9);
        border-color: rgba(148, 163, 184, 0.24);
      }
      [data-theme="light"] .atlas-btn-ghost {
        color: #475569;
        border-color: rgba(15, 23, 42, 0.16);
      }
      .atlas-hero-media, .atlas-about-media {
        border-radius: 18px;
        overflow: hidden;
        background: linear-gradient(160deg, #0f172a, #1e293b);
        border: 1px solid rgba(148, 163, 184, 0.24);
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
        width: 100%;
        aspect-ratio: 2 / 3;
        box-sizing: border-box;
      }
      .atlas-hero-media img, .atlas-about-media img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: top center;
      }
      .atlas-hero-textlink {
        background: none;
        border: none;
        color: var(--atlas-muted, #94a3b8);
        font: inherit;
        font-size: 13.5px;
        font-weight: 600;
        text-decoration: underline;
        text-underline-offset: 3px;
        padding: 8px 4px;
        cursor: pointer;
        align-self: center;
      }
      .atlas-hero-textlink:hover { color: inherit; }
      .atlas-about-divider {
        height: 1px;
        background: linear-gradient(90deg, transparent, rgba(148, 163, 184, 0.32), transparent);
      }
      .atlas-about-grid {
        display: grid;
        grid-template-columns: minmax(0, 360px) minmax(0, 1fr);
        gap: 32px;
        align-items: start;
      }
      .atlas-about-copy {
        display: flex;
        flex-direction: column;
        gap: 14px;
        min-width: 0;
      }
      .atlas-about-title {
        margin: 0;
        font-size: clamp(1.45rem, 2.8vw, 2.15rem);
        line-height: 1.18;
        font-weight: 800;
      }
      .atlas-landing-p {
        margin: 0;
        font-size: 15px;
        line-height: 1.65;
        color: rgba(226, 232, 240, 0.88);
      }
      [data-theme="light"] .atlas-landing-p {
        color: #334155;
      }
      .atlas-about-note, .atlas-about-credits {
        padding: 13px 15px;
        border-radius: 12px;
        background: rgba(30, 41, 59, 0.56);
        border: 1px solid rgba(148, 163, 184, 0.24);
        font-size: 13px;
        line-height: 1.5;
      }
      [data-theme="light"] .atlas-about-note,
      [data-theme="light"] .atlas-about-credits {
        background: #ffffff;
        border-color: rgba(15, 23, 42, 0.14);
      }
      .atlas-about-note p { margin: 5px 0 0; opacity: 0.9; }
      .atlas-about-credits ul { margin: 6px 0 0; padding-inline-start: 18px; opacity: 0.9; }
      .atlas-about-credits li { margin-bottom: 3px; }
      #about-project-overlay {
        position: fixed;
        inset: 0;
        z-index: 25;
        background: rgba(2, 6, 23, 0.78);
        backdrop-filter: blur(8px);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 18px;
        box-sizing: border-box;
      }
      .atlas-about-modal {
        width: min(920px, 100%);
        max-height: min(88vh, 820px);
        overflow-y: auto;
        border-radius: 18px;
        padding: 24px;
        background: var(--atlas-bg, rgba(12, 18, 30, 0.97));
        color: var(--atlas-text, #f1f5f9);
        border: 1px solid var(--atlas-border, rgba(148, 163, 184, 0.28));
        box-shadow: 0 28px 80px rgba(0, 0, 0, 0.55);
        position: relative;
        box-sizing: border-box;
      }
      .atlas-about-modal-head {
        display: flex;
        justify-content: flex-end;
        margin-bottom: 12px;
      }
      @media (max-width: 779px) {
        .atlas-landing-inner {
          padding: 16px 14px 40px;
          gap: 28px;
        }
        .atlas-hero-grid {
          grid-template-columns: minmax(0, 1fr);
          gap: 18px;
          min-height: auto;
        }
        .atlas-hero-media {
          max-width: 300px;
          max-height: 45vh;
          margin: 0 auto;
        }
        .atlas-hero-actions {
          flex-direction: column;
        }
        .atlas-hero-actions button.atlas-btn-primary,
        .atlas-hero-actions button.atlas-btn-secondary {
          width: 100%;
          justify-content: center;
        }
        .atlas-hero-textlink { align-self: flex-start; }
        .atlas-about-grid {
          grid-template-columns: minmax(0, 1fr);
          gap: 20px;
        }
        .atlas-about-media {
          max-width: 280px;
          margin: 0 auto;
        }
        .atlas-about-modal {
          padding: 16px;
        }
      }
    `;
    document.head.appendChild(style);
  }

  const lang = opts.getLang();
  const c = COPY[copyLang(lang)];
  const isRtl = opts.getLang() === "ar";

  // 1. Start-page Hero overlay (shown only when URL hash is empty)
  const hero = document.createElement("div");
  hero.id = "landing-hero";
  hero.dir = isRtl ? "rtl" : "ltr";
  hero.hidden = true;

  const inner = document.createElement("div");
  inner.className = "atlas-landing-inner";

  const heroGrid = document.createElement("div");
  heroGrid.className = "atlas-hero-grid";

  const heroCopy = document.createElement("div");
  heroCopy.className = "atlas-hero-copy";

  const eyebrow = document.createElement("div");
  eyebrow.className = "atlas-eyebrow";
  eyebrow.textContent = c.eyebrow;

  const h1 = document.createElement("h1");
  h1.className = "atlas-hero-title";
  h1.textContent = c.heroTitle;

  const lead = document.createElement("p");
  lead.className = "atlas-hero-lead";
  lead.textContent = c.heroLead(null);

  const actions = document.createElement("div");
  actions.className = "atlas-hero-actions";

  const startCourseBtn = document.createElement("button");
  startCourseBtn.type = "button";
  startCourseBtn.id = "landing-course-btn";
  startCourseBtn.className = "atlas-btn-primary";
  startCourseBtn.textContent = c.ctaCourse;
  startCourseBtn.onclick = () => {
    hideHero();
    opts.onStartCourse();
  };

  const exploreBtn = document.createElement("button");
  exploreBtn.type = "button";
  exploreBtn.id = "landing-explore-btn";
  exploreBtn.className = "atlas-btn-secondary";
  exploreBtn.textContent = c.ctaExplore;
  exploreBtn.onclick = () => {
    hideHero();
    opts.onExploreTechniques();
  };

  const aboutBtn = document.createElement("button");
  aboutBtn.type = "button";
  aboutBtn.id = "landing-about-btn";
  aboutBtn.className = "atlas-hero-textlink";
  aboutBtn.textContent = c.ctaAbout;
  aboutBtn.onclick = () => {
    const target = document.getElementById("landing-about-section");
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    else openAbout();
  };

  const viewerBtn = document.createElement("button");
  viewerBtn.type = "button";
  viewerBtn.id = "landing-viewer-btn";
  viewerBtn.className = "atlas-hero-textlink";
  viewerBtn.textContent = c.ctaViewer;
  viewerBtn.onclick = () => {
    hideHero();
    opts.onDismissToViewer();
  };

  actions.append(startCourseBtn, exploreBtn, viewerBtn, aboutBtn);
  heroCopy.append(eyebrow, h1, lead, actions);

  const heroMedia = document.createElement("div");
  heroMedia.className = "atlas-hero-media";
  const heroImg = document.createElement("img");
  heroImg.src = "images/hero-eine-runde-mehr-800.webp";
  heroImg.srcset =
    "images/hero-eine-runde-mehr-480.webp 480w, images/hero-eine-runde-mehr-800.webp 800w, images/hero-eine-runde-mehr-1024.webp 1024w";
  heroImg.sizes = "(max-width: 779px) 92vw, 400px";
  heroImg.width = 1024;
  heroImg.height = 1536;
  heroImg.alt = c.heroImgAlt;
  heroImg.decoding = "async";
  heroImg.fetchPriority = "high";
  heroMedia.appendChild(heroImg);

  heroGrid.append(heroCopy, heroMedia);

  const divider = document.createElement("div");
  divider.className = "atlas-about-divider";

  const landingAbout = buildAboutSection(c, "landing-about");
  inner.append(heroGrid, divider, landingAbout);
  hero.appendChild(inner);

  // 2. Standalone „Über das Projekt“ modal (accessible from the app bar at any time)
  const aboutOverlay = document.createElement("div");
  aboutOverlay.id = "about-project-overlay";
  aboutOverlay.dir = isRtl ? "rtl" : "ltr";
  aboutOverlay.hidden = true;
  aboutOverlay.onclick = (e) => {
    if (e.target === aboutOverlay) closeAbout();
  };

  const modal = document.createElement("div");
  modal.className = "atlas-about-modal";
  const head = document.createElement("div");
  head.className = "atlas-about-modal-head";
  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.id = "about-close-btn";
  closeBtn.className = "atlas-btn-secondary";
  closeBtn.textContent = `✕ ${c.closeAbout}`;
  closeBtn.onclick = () => closeAbout();
  head.appendChild(closeBtn);
  modal.append(head, buildAboutSection(c, "modal-about"));
  aboutOverlay.appendChild(modal);

  function showHero() {
    hero.hidden = false;
    document.body.classList.add("landing-visible");
  }
  function hideHero() {
    hero.hidden = true;
    document.body.classList.remove("landing-visible");
    try { localStorage.setItem("bjjatlas.started.v1", "1"); } catch { /* ignore */ }
  }
  function openAbout() {
    opts.onBeforeOpenAbout?.();
    aboutOverlay.hidden = false;
  }
  function closeAbout() {
    aboutOverlay.hidden = true;
  }
  function toggleAbout() {
    if (aboutOverlay.hidden) openAbout();
    else closeAbout();
  }

  return {
    heroElement: hero,
    aboutOverlayElement: aboutOverlay,
    showHero,
    hideHero,
    openAbout,
    closeAbout,
    toggleAbout,
    isHeroVisible: () => !hero.hidden,
    isAboutOpen: () => !aboutOverlay.hidden,
    /** The data has loaded: say how much it holds. */
    setCounts: (n: Counts) => { lead.textContent = c.heroLead(n); },
  };
}
