# QA-Bericht BJJ Atlas (bjj3d)

> **Nachtrag 20.12.2026:** Die meisten Befunde sind behoben. Stand je Befund, Tests und offene Fragen: [`qa/UMSETZUNG.md`](UMSETZUNG.md). Die Tabelle unten zeigt den Zustand **vor** den Korrekturen.


Stand: 20.12.2026, Arbeitsbaum auf `main` (e1a1ea7) mit allen nicht committeten Änderungen. Getestet lokal mit `vite` auf http://localhost:5173, Chromium 1255 (aus dem Playwright-Cache, ohne Download), echte GPU (ANGLE Metal, Apple M3). Am App-Code wurde nichts geändert.

## Zusammenfassung

Die App läuft stabil. Alle 1485 Transitionen lassen sich per Deep-Link ohne Konsolenfehler öffnen, es gibt keinen Absturz, kein Speicherleck und konstant 60 FPS. Die größten Probleme liegen in den **Daten**:
- Die Art eines Aufgabegriffs wird von der Endposition geerbt. Dadurch tragen Sweeps und Einstiege falsche Badges, und echte Abschlüsse wie Toe Hold oder Calf Crank fehlen im Reiter.
- Die Glättung der Animation verändert die Knochenlängen systematisch (bis 93 %).

Sichtbar fallen auf:
- Die geschlossene Seitenleiste fängt 36 der ersten 45 Tabstopps unsichtbar ab.
- Der Direktlink-Hinweis überdeckt Filmstreifen und Bildunterschrift.
- Im hellen Thema mit der Umgebung „Nacht“ ist die Bildunterschrift unlesbar.
- Im Hochformat werden die Figuren abgeschnitten.
- Die „tap“-Übergänge zeigen nur das Lösen, nicht den Griff.

13 von 16 Sprachen sehen in Grundkurs, Pfad und Studio Deutsch. Mehrere Dialoge sind nicht barrierefrei. axe meldet einen ernsten Verstoß in jedem Zustand (CoG-Knopf) und einen kritischen in Grundkurs und Quiz. Fachlich sind die Techniktexte meist korrekt. Sie beschreiben aber oft mehr, als die Animation zeigt, und alle 12 sind noch als Entwurf markiert. Offene Fachfragen stehen in `qa/BJJ-FACHPRUEFUNG.md`.

## Kennzahlen

| Kennzahl | Wert | Quelle |
|---|---|---|
| E2E-Tests (Desktop + Mobil) | 86 Tests: **51 bestanden, 17 fehlgeschlagen, 18 übersprungen** (nur Desktop bzw. nur Mobil). Jeder Fehlschlag gehört zu einem Befund (D-04, I-04, U-01, UI-01, M-01, A-01, A-03 bis A-06). Ausnahme: „Einstellungen mobil, Klick außerhalb“ ist nicht testbar, siehe unten | `qa/logs/e2e-full.txt`, `qa/results/e2e-report.json` |
| Deep-Links per Hash | 1485 / 1485 ohne Konsolenfehler; 4 Titel zeigen den Platzhalter „...B“ (t/1318, 1321, 1463, 1464) | `qa/results/deeplinks-hash.json` |
| Vollständige Seitenladungen | 110 ohne Konsolenfehler, Median 52 ms, Maximum 667 ms (erste Ladung); 1 Titel mit „...B“ (t/1321) | `qa/results/deeplinks-load.json` |
| Ladezeit bis zur ersten Szene (lokal) | 589–646 ms (graph.json 4410 KB nach ~190 ms, DOMContentLoaded ~165 ms) | `qa/results/perf-load-*.json` |
| FPS (30 s Wiedergabe) | Desktop 60,8 (min 60), Mobil-Emulation 60,6 (min 60) | `qa/results/perf-fps-*.json` |
| Heap nach 30 s | 18,3 → 19,4 MB | `qa/results/perf-fps-desktop.json` |
| Leck-Test (30 Sprünge) | Geometrien 45 → 45, Texturen 10 → 10, Programme 21, Heap 18,1 → ~19,5 MB: kein Leck | `qa/results/perf-leak.json` |
| BufferGeometry-Warnung | 0 (10 s mit CoG, 10 s ohne, alle E2E-Läufe) | `qa/results/perf-bufferwarning.json` |
| TypeScript | `tsc` ohne Fehler (Root und apps/web) | `qa/logs/typecheck*.txt` |
| Build | OK, 1 Chunk 941 kB (> 800 kB), dist 18 MB | `qa/logs/build.txt` |
| Unit-Tests (vitest) | Node-Tests: 9 Dateien, 83/83 bestanden. 15 Browser-Testdateien **nicht gelaufen**: vitest verlangt `chromium_headless_shell-1248`, das nicht installiert ist und nicht heruntergeladen wurde | `qa/logs/vitest.txt` |
| Daten | 601 Positionen, 1485 Transitionen, 12 Techniken; 136 Transitionen „...“, 15 verdächtige Arten | `qa/results/data.json` |
| i18n | 16 Sprachen × 200 Schlüssel, keiner fehlt; 13 Sprachen sehen in Overlays Deutsch | `qa/results/i18n.json` |
| axe (WCAG 2.1 AA) | DE: 3 Regeln verletzt (aria-allowed-attr critical; label-content-name-mismatch und color-contrast serious), AR: 2 (aria-allowed-attr, color-contrast) | `qa/results/axe-*.json` |
| Posen (1485 Transitionen) | Durchdringung > 10 cm: 0; unter dem Boden: 0; Knochendrift > 8 %: 1458 | `qa/results/pose-analysis.json` |
| Bildnoten (40 Transitionen) | Schnitt 2,9 (10× 2, 25× 3, 5× 4) | `qa/BILDQUALITAET.md` |
| Befunde | P0: 3, P1: 7, P2: 18, P3: 13 (gesamt 41) | Tabelle unten |

## Befunde

Prioritäten: **P0** Absturz/Datenfehler · **P1** sichtbarer Fehler · **P2** UX/Übersetzung · **P3** Kosmetik.
„Beobachtet“ heißt: im Browser oder in den Daten gemessen. „Code“ heißt: nur im Quelltext belegt. Vermutungen sind als **Vermutung** gekennzeichnet.

| ID | Prio | Bereich | Beschreibung | Schritte | Datei:Zeile | Screenshot / Beleg |
|---|---|---|---|---|---|---|
| D-01 | P0 | Daten/Metrics | Die Art eines Übergangs (Würger, Schulter-, Ellbogenhebel …) wird von den Tags der **Endposition** übernommen. Dadurch bekommen Einstiege und sogar Sweeps ein Aufgabegriff-Badge. Beobachtet: „the county“ (t/44, t/349, Tag `sweep`) zeigt „Ellbogenhebel“; „bottom turns in“ (t/771, 773, 776, 777) gilt als Würger; „extend arm“ (t/225) als Ellbogen; „bottom gets to knees“ (t/907) als Schulterhebel. 15 verdächtige Zuordnungen. | `#t/44` öffnen → Badge „Ellbogenhebel“ | `packages/metrics/src/metrics.ts:235–238`, `packages/data/scripts/build-data.ts` | `qa/results/data.json` (`kindSuspicious`), `qa/screenshots/contact/t44.jpg` |
| D-02 | P0 | Daten/Bewegung | **Knochenlängen ändern sich in den erzeugten Zwischenframes:** 1458 von 1485 Transitionen weichen um mehr als 8 % ab, maximal 92,7 %. In den GrappleMap-Keyframes sind es im Mittel 0,8 %. Ursache: Catmull-Rom über Positionen, danach nimmt `keepLengths` die Soll-Längen aus dem schon interpolierten Frame. Im Standbild nicht eindeutig sichtbar. | `npx tsx qa/scripts/pose-analysis.ts` | `packages/core/src/contact.ts:199`, `:240–242` | `qa/results/pose-analysis.json` (`driftCompare`), `qa/BILDQUALITAET.md` |
| D-03 | P0 | Daten/Metrics | 4 „tap“-Übergänge haben keine Art und fehlen deshalb im Reiter „Aufgabegriffe“ (20 Einträge): t/1198 calf crank, t/1202 toe hold, t/1215 north/south choke, t/1223 twister. Es fehlen Kategorien für Fuß-/Sprunggelenkhebel und Kompressionshebel; der Toe Hold (t/29) steht unter „Kniedrehung“. | Seitenleiste → Reiter „Aufgabegriffe“ | `packages/metrics/src/metrics.ts` (Tag-Liste in `kindOfTransition`) | `qa/results/data.json`, `qa/results/tabs-desktop.json` |
| A-01 | P1 | Barrierefreiheit | Die **geschlossene Seitenleiste** liegt nur per `translateX(-100%)` außerhalb des Bildschirms und bleibt fokussierbar: 36 der ersten 45 Tabstopps landen unsichtbar (x = −364), erst dann kommt „☰ Durchsuchen“. Ein Tabstopp landet außerdem ohne sichtbare Umrandung (`body`). | `#t/94` öffnen, Tab drücken | `packages/ui/src/ui.css:21` | `qa/results/keyboard.json` |
| UI-01 | P1 | UI | Der Hinweis „Direktlink geöffnet“ überdeckt auf dem Desktop Filmstreifen und Bildunterschrift (Box y = 639, `bottom:116px`), mobil die Bildunterschrift. | Erster Besuch mit `#t/94` | `apps/web/src/fallbackUi.ts:250` | `qa/screenshots/toast-desktop.png`, `qa/screenshots/toast-mobile.png` |
| UI-02 | P1 | Router | Bei einem ungültigen Link (`#t/99999`, `#x`) bleiben Play-Button und der „weiter“-Chip der vorherigen Szene stehen („weiter → let head go / 5 weitere“). | `#t/99999` öffnen | `apps/web/src/main.ts:1383–1389` | `qa/screenshots/states/desktop-de-11-invalid.png` |
| V-01 | P1 | Darstellung | **Helles Thema + Umgebung „Nacht“: Schrittbeschriftung kaum lesbar.** Dunkle Schrift mit weißem Schein auf dunkler Nachtszene. | Einstellungen: Thema hell, Ort Nacht | `packages/ui/src/ui.css:5`, `:131` | `qa/screenshots/visual/set-light-night-solid-nogi.png` |
| V-02 | P1 | Inhalt/Animation | Alle „tap“-Übergänge (15 in der Stichprobe) zeigen nur Lösen und Aufstehen bis zum Gegenüberstehen. Der eigentliche Griff fehlt, obwohl Badge und Reiter „Aufgabegriffe“ ihn versprechen. | `#t/1197` abspielen | Daten aus GrappleMap; Auswahl in `apps/web/src/main.ts:1150–1152` | `qa/screenshots/contact/t1197.jpg`, `t1216.jpg` |
| V-03 | P1 | Studio | Das Studio-Video zeigt starke Doppelbilder: Körper und Wandlogo erscheinen mehrfach (Frame-Blending). | Studio → Armbar-Karte | `apps/web/public/studio/axis_jj_mpfb2_armbar_demo.mp4` | `qa/screenshots/contact/studio-media.jpg`, `qa/screenshots/visual/video-1.8.png` |
| V-04 | P1 | Mobil | Im Hochformat (390×844) schneidet die Kamera die Figuren am linken Rand ab (t/115, t/22, DE und AR). | Mobil `#t/115` | `packages/three/src/viewer.ts` (Kamera-Framing; Zeile nicht ermittelt) | `qa/screenshots/contact/mobile.jpg` |
| I-01 | P2 | Übersetzung | Grundkurs, Quiz, Pfad, Studio, Fallback/Hinweise, Landing, das Label „Kleidung“ und der WebGL-Fehlertext kennen nur DE/EN/AR. Die anderen **13 Sprachen sehen Deutsch**. | Sprache Französisch → Grundkurs öffnen | `apps/web/src/fundamentalsUi.ts` (`copy()`), `pathfinderUi.ts`, `studioUi.ts`, `fallbackUi.ts:71ff`, `landingUi.ts`, `main.ts:95`, `main.ts:771–773` | `qa/results/i18n.json`, `qa/results/languages.json` |
| I-02 | P2 | Übersetzung | Viele Werte sind noch englisch: identisch mit EN sind fr 53, id 50, nl 48, it 46, pl/pt-BR/tr/es 44–45, hi/ja/ko/ru/zh 43, de 16 von 200 Schlüsseln. | – | `apps/web/src/locales/*.json` | `qa/results/i18n.json` |
| I-03 | P2 | Übersetzung | AR: Titel und Schritte von t/458 sind englisch, die Schrittnummer steht verdreht am Ende („… around the head .2“). t/92 hat ebenfalls keine AR-Texte. | Sprache AR, `#t/458` | `data/techniques/armlock-from-knee-on-belly.json`, `armlock-from-closed-guard.json` | `qa/screenshots/contact/mobile.jpg`, `qa/screenshots/states/desktop-ar-01-main.png` |
| I-04 | P2 | Suche | Die arabische Suche nach „مفتاح“ (Hebel) liefert 0 Treffer, „خنق“ (Würger) liefert 84. | Seitenleiste, Suche „مفتاح“ | `packages/data/src/search.ts:44–73` | `qa/results/search-desktop.json` |
| I-05 | P2 | Übersetzung DE | Uneinheitliche Begriffe: Reiter „Aufgabegriffe“, aber help1/help4/optImpact sagen „Aufgabe“. „Kniedrehung“ für Heel Hook. Gürtel-Labels („White Belt“) sind nicht übersetzt. | Hilfe öffnen | `apps/web/src/locales/de.json` | `qa/results/i18n.json` |
| U-01 | P2 | Dialoge | Grundkurs, Pfad und Studio schließen bei Klick außerhalb nicht, die Einstellungen schon. | Grundkurs öffnen, neben den Dialog klicken | `apps/web/src/fundamentalsUi.ts:178`, `pathfinderUi.ts:130`, `studioUi.ts:56` (nur ×-Handler) | `qa/results/dialogs-desktop-*.json` |
| A-02 | P2 | Barrierefreiheit | Kein Dialog hat `aria-modal`, keiner setzt beim Öffnen den Fokus hinein. Der Fokus bleibt hinter dem Dialog. Das Einstellungs-Panel hat gar keine `role`. | Grundkurs öffnen, Tab | `apps/web/src/fundamentalsUi.ts:161`, `pathfinderUi.ts:108`, `studioUi.ts:38` | `qa/results/dialogs-desktop-*.json` |
| A-03 | P2 | Barrierefreiheit | axe **critical** `aria-allowed-attr`: Die Reiter `.atlas-tab` in Grundkurs/Quiz haben `aria-selected`, aber keine `role="tab"`. | Grundkurs öffnen, axe | `apps/web/src/fundamentalsUi.ts:224–225` | `qa/results/axe-de.json`, `axe-ar.json` |
| A-04 | P2 | Barrierefreiheit | axe **serious** `label-content-name-mismatch`: Der CoG-Knopf zeigt „◎ CoG“, heißt aber „Schwerpunkt & Basis“. In jedem Zustand. | axe auf `#t/94` | `apps/web/src/main.ts:164–175` | `qa/results/axe-de.json` |
| A-05 | P2 | Barrierefreiheit | Kontrast zu gering: Link „Die 60-Sekunden-Demo ansehen“ im Hilfedialog (`#help-video`, Amber) und das rote Badge der Ungültig-Karte. | Hilfe öffnen / `#t/99999` | `packages/ui/src/ui.css:190`, `apps/web/src/fallbackUi.ts:145` | `qa/results/axe-de.json` |
| A-06 | P2 | Barrierefreiheit | Die Schließen-Knöpfe „×“ der drei Dialoge haben kein `aria-label`. Der Tausch-Knopf im Pfad-Dialog ist leer, bis der Dialog einmal geöffnet wurde. | – | `apps/web/src/fundamentalsUi.ts:177`, `pathfinderUi.ts:129`, `:188–219`, `studioUi.ts:55` | `qa/results/keyboard.json` (`unnamed`) |
| M-01 | P2 | Mobil | Touch-Ziele unter 44 px: `#menu` 110×40, `#fund-quick-btn` 93×40, `#atlas-more-btn` 40×40 (DE; in AR ebenso, `#menu` dort 65×40). | Mobil 390×844 | `apps/web/src/main.ts:676`, `:682–683` | `qa/results/mobile-layout.json`, `qa/screenshots/mobile-layout-de.png` |
| C-01 | P2 | Inhalt | Bei 7 von 12 Kurstechniken beschreibt der letzte Schritt mehr, als die Animation zeigt (z. B. Pendulum nur bis zur Hälfte, Knee Cut nur der Start, Upa endet in „suspended butterfly“). Nur 4 haben einen Hinweis. | `#t/89` abspielen, Schritt 3 lesen | `data/techniques/*.json` | `qa/BJJ-FACHPRUEFUNG.md` §1, `qa/screenshots/contact/t89.jpg` |
| C-02 | P2 | Inhalt/Regeln | Der Weißgurt-Kurs enthält 2 Techniken mit `belt: "blue"` (Triangle t/74, Armbar aus KOB t/458). Der Heel Hook (t/1216) steht ohne Hinweis auf das IBJJF-Verbot für Weißgurte im Reiter. Back Escape: Seitenwahl fraglich (Frage F1). | Grundkurs öffnen | `apps/web/src/fundamentalsUi.ts:18–31`, `data/techniques/triangle-choke.json`, `armlock-from-knee-on-belly.json`, `back-escape-seatbelt.json` | `qa/BJJ-FACHPRUEFUNG.md` §2–3 |
| C-03 | P2 | Inhalt | Alle 12 Techniken haben `reviewed: false` und `status: "entwurf"`, die UI zeigt sie ohne Hinweis als Grundkurs. Keine Technik enthält einen Sicherheitshinweis (langsam ansetzen, abklopfen, loslassen). | – | `data/techniques/*.json` | `qa/BJJ-FACHPRUEFUNG.md` |
| Q-01 | P2 | Quiz | Die richtige Antwort ist in DE bei 12 von 12 Fragen die längste (EN 11/12), man kann sie ohne Wissen erraten. „Geschafft“ wird schon nach **einer** richtigen Antwort gesetzt. | Quiz durchspielen | `apps/web/src/quizData.ts`, `apps/web/src/fundamentalsUi.ts:412` | `qa/results/quiz-run.json`, `qa/scripts/quiz-check.ts` |
| V-05 | P2 | Kamera | Bei allen „tap“-Übergängen und bei t/102 ist die Kamera bei 0 % sehr nah, die Körper werden angeschnitten (dazu rote Vignette). Vermutung: Impact-Effekt plus „directed“-Kamera. | `#t/1206` | `packages/three/src/viewer.ts` (nicht nachverfolgt) | `qa/screenshots/visual/t1206-directed-000.png` |
| V-06 | P3 | Darstellung | Warn- und Schritttexte liegen über den Figuren (t/458 100 %, t/101), in der Seitenansicht mitten in der Szene. | `#t/458` bis zum Ende | `packages/ui/src/ui.css:122–131` | `qa/screenshots/contact/t458.jpg` |
| V-07 | P3 | Einstellungen | Der Schalter „Kleidung“ (Gi/No-Gi) wirkt bei den Looks Holz und Hologramm nicht (15 von 16 Bildpaaren pixelgleich), bleibt aber bedienbar. | Look Holz, Kleidung umschalten | `apps/web/src/main.ts:95` | `qa/screenshots/contact/settings-dark.jpg` |
| V-08 | P3 | Darstellung | Helles Thema + Studio: Vorschaubilder im Filmstreifen fast weiß auf weiß. | Thema hell, Ort Studio | `packages/ui/src/ui.css` | `qa/screenshots/contact/settings-light.jpg` |
| V-09 | P3 | Darstellung | In der Seitenansicht füllt das Wandlogo „AXIS JIU JITSU“ das obere Drittel, die Figuren sind klein. Branding weicht vom App-Namen „BJJ Atlas“ ab (Frage an dich). | Kamera „Seite“ | `packages/three/src/environment.ts` | `qa/screenshots/contact/t92.jpg` |
| V-10 | P3 | UI | Der Filmstreifen schneidet bei mehr als 8 Schritten das letzte Vorschaubild ab. | `#t/1197` | `packages/ui/src/organisms/filmstrip.ts` | `qa/screenshots/visual/t1197-directed-050.png` |
| U-02 | P3 | UI | Der Hilfedialog lässt das Einstellungs-Popover offen. | Einstellungen öffnen → Hilfe | `apps/web/src/main.ts:163`, `:385` | `qa/screenshots/states/desktop-de-13-help.png` |
| U-03 | P3 | Dialoge | Ein Klick auf eine Studio-Karte schließt mit `close(false)`, der Fokus kehrt nicht zum Studio-Knopf zurück. | Studio → Karte | `apps/web/src/studioUi.ts:97` | `qa/results/dialogs-desktop-Studio.json` |
| P-01 | P3 | Build | Ein JS-Chunk mit 941 kB (gzip 270 kB) überschreitet die Warnschwelle von 800 kB. | `npx vite build` | `apps/web/vite.config.ts` | `qa/logs/build.txt` |
| P-02 | P3 | Build | 12 Studio-PNGs (8,05 MB) werden nirgends verwendet, landen aber im Build (dist gesamt 18 MB). Ordner `studio/armbar_frames` ist leer. | – | `apps/web/public/studio/` | `qa/results/static.json` |
| P-03 | P3 | Medien | `<video>` ohne `preload`-Attribut; Chrome lädt die Metadaten und bricht ab (`ERR_ABORTED` im Log, kein Fehler für Nutzer). | Studio öffnen | `apps/web/src/studioUi.ts:65` | `qa/results/e2e-console.jsonl` |
| K-01 | P3 | Code | Toter Code: `deepestOverlap` (in der App ungenutzt), `ATHLETE_PALETTES`, `BuiltinKind`, dazu ungenutzte i18n-Schlüssel (Gesichts-/Haar-/Körper-Editor, `coach.variantNote`, `course.seen`, `course.mastered`). Es gibt keinen Linter. | `node qa/scripts/static-check.mjs` | siehe `qa/results/static.json` | `qa/results/static.json` |
| K-02 | P3 | Code | Kommentar sagt „pt-BR is the default“, tatsächlich ist die Standardsprache Deutsch. | – | `apps/web/src/i18n.ts:2`, `apps/web/src/main.ts:28` | – |
| D-04 | P2 | Daten | **4 Titel zeigen den Platzhalter „...B“**, z. B. t/1321 „standing inside w/ knee and hip pinned → ...B“ (ebenso t/1318, 1463, 1464). Dazu GrappleMap-Altlasten: 136 Transitionen heißen „...“ (die App zeigt „A → B“), Positionen 592/593/597 heißen „...A/B/C“, doppelter Positionsname „spiderweb w/o leg over head“ (249, 477), 4 doppelte Transitionspaare, 5 verwaiste Positionen, 239 Transitionen ohne Start- oder Endposition, 1 Selbstschleife. | `#t/1321` öffnen | `packages/data/scripts/build-data.ts` | `qa/results/deeplinks-hash.json`, `qa/results/data.json` |
| D-05 | P3 | Daten | Die Landing-Seite hat die Zahlen „601 Positionen, 1.485 Übergänge“ fest im Code. Sie stimmen heute, veralten aber bei jeder Datenänderung. | `?landing=1` | `apps/web/src/landingUi.ts:17`, `:45`, `:73` | `qa/screenshots/states/desktop-de-00-landing.png` |

## Was nicht oder nur teilweise getestet wurde

- **WebGL headless:** nicht nötig. Alle Tests liefen mit echter GPU (Chromium mit `--enable-gpu --ignore-gpu-blocklist`), auch die Bildaufnahmen. SwiftShader wurde nicht gebraucht, die FPS-Werte gelten also nur für einen Apple-M3-Rechner.
- **Echte Mobilgeräte:** nur emuliert (390×844, dpr 3, Touch). Das Mobil-FPS (60) stammt vom Desktop-Rechner und sagt nichts über ein echtes Handy.
- **Andere Browser:** nur Chromium. Firefox/Safari (WebKit) waren nicht installiert und wurden nicht heruntergeladen.
- **BufferGeometry-Warnung „Buffer size too small“:** in keinem Lauf aufgetreten (0 von 0, siehe P-05 in `qa/results/perf-bufferwarning.json`). Vermutung: Sie stammt aus einem älteren Stand oder einer anderen Build-Version.
- **Einstellungen mobil, Klick außerhalb:** Es wurde kein freier Punkt außerhalb des Panels gefunden (`outsidePoint: null` in `qa/results/dialogs-mobile-Einstellungen.json`). Der Test schlägt deshalb fehl, ohne dass geklickt wurde. Das ist **kein App-Befund**.
- **vitest-Browsertests:** nicht gelaufen (siehe Kennzahlen). Vermutung: `apps/web/src/main.first-visit.browser.test.ts:31` erwartet noch den pt-BR-Text („Assista à demonstração…“), obwohl die Standardsprache jetzt Deutsch ist. Dieser Test würde dann rot.
- **Screenreader:** nicht mit echtem Screenreader getestet, nur axe und Tastatur.
- **Studio-Video:** nur eine Datei (`axis_jj_mpfb2_armbar_demo.mp4`) wird eingebunden, nur diese wurde mit ffprobe geprüft.
- **Fachliche BJJ-Fragen:** Wo ich unsicher bin, stehen Fragen in `qa/BJJ-FACHPRUEFUNG.md` (Abschnitt 7).
- **Testmodus:** Die Tests öffnen die App mit `?debug=1`, damit `window.viewer` erreichbar ist. Das blendet auch GrappleMaps weiße Strichfiguren ein (`main.ts:1404`). Die Testskripte schalten sie nach dem Laden wieder aus, die Screenshots zeigen also, was Nutzer sehen.

## Dateien

- Tests: `qa/e2e/*.spec.ts`, Konfiguration `qa/playwright.config.ts`, Aufruf `npm run test:e2e`
- Skripte: `qa/scripts/` (statische Prüfung, Datenintegrität, i18n, Posenanalyse, Bildaufnahmen, Kontaktbögen)
- Rohdaten: `qa/results/*.json`, Konsolen-Mitschnitt `qa/results/e2e-console.jsonl`, Logs `qa/logs/`
- Screenshots: `qa/screenshots/states/` (Zustände DE/AR, Desktop/Mobil), `qa/screenshots/visual/` (Einzelbilder), `qa/screenshots/contact/` (Kontaktbögen)
- Bild- und Animationsqualität (Phase 7): `qa/BILDQUALITAET.md`
- BJJ-Fachprüfung (Phase 8): `qa/BJJ-FACHPRUEFUNG.md`
- Aufgabenliste für die Behebung: `qa/FIX-PROMPT.md`
