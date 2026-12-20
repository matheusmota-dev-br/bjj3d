# Aufgabenliste für die Behebung (BJJ Atlas)

Diese Liste ist für einen Entwickler oder eine KI-Session gedacht. Arbeite die Punkte der Reihe nach ab. Jeder Punkt nennt die Ursache, die betroffenen Dateien, das gewünschte Ergebnis und wie man den Fix prüft. Die IDs verweisen auf `qa/BERICHT.md`.

Regeln für die Umsetzung:
- Jeder Punkt ist ein eigener, kleiner Commit. Nichts Unverwandtes mitändern.
- Vor dem Fix den passenden Test aus `qa/e2e/` (oder das genannte Skript) laufen lassen und sehen, dass er rot ist. Nach dem Fix muss er grün sein.
- Gesamtprüfung am Ende: `npx tsc --noEmit`, `npm run test:e2e`, `node qa/scripts/data-integrity.mjs`, `node qa/scripts/i18n-check.mjs`.
- Fachliche BJJ-Änderungen (Abschnitt C) erst, nachdem Kamal die Fragen in `qa/BJJ-FACHPRUEFUNG.md` beantwortet hat.

## A. Datenfehler (P0)

### 1. Aufgabegriff-Art nicht von der Endposition erben (D-01, D-03)
- **Ursache:** `kindOfTransition` in `packages/metrics/src/metrics.ts:235–238` sammelt die Tags von Transition, Start- **und Endposition**. Ein Übergang, der in einer Submission-Position endet (z. B. „bottom turns in“, „extend arm“), wird so selbst zum Aufgabegriff. Toe Hold, Calf Crank, North/South Choke und Twister haben keine passenden Tags oder Kategorien.
- **Dateien:** `packages/metrics/src/metrics.ts`, ggf. `packages/data/scripts/build-data.ts`, `apps/web/src/main.ts:1150–1152`, `apps/web/src/locales/*.json` (neue Kategorien).
- **Ziel:** Die Art kommt nur aus den Tags der Transition selbst, oder aus der Endposition nur dann, wenn die Transition ein Abschluss ist („finish“, „tap“). Neue Kategorien „Fuß-/Sprunggelenkhebel“ (Toe Hold, Ankle Lock) und „Kompressionshebel“ (Calf Crank). Twister: Wirbelsäulenhebel. Label `kind.kneeTwist` auf DE „Heel Hook / Kniehebel (Rotation)“.
- **Prüfen:** `node qa/scripts/data-integrity.mjs` → `kindSuspicious` ist leer oder nur noch fachlich begründete Fälle. `#t/44` zeigt kein „Ellbogenhebel“-Badge mehr. Der Reiter „Aufgabegriffe“ enthält t/1198, 1202, 1215, 1223. Vorhandene metrics-Tests (`npx vitest run packages/metrics`) bleiben grün.

### 2. Knochenlängen beim Glätten aus den Keyframes nehmen (D-02)
- **Ursache:** `packages/core/src/contact.ts:240–242` interpoliert Gelenkpositionen per Catmull-Rom. `keepLengths` nimmt die Soll-Längen in `contact.ts:199` aus dem **interpolierten** Eingabeframe. Dadurch wird eine falsche Länge festgeschrieben.
- **Dateien:** `packages/core/src/contact.ts`.
- **Ziel:** Soll-Längen einmal pro Spieler aus den Original-Keyframes bestimmen (z. B. Mittelwert aller Keyframes der Transition) und für alle Zwischenframes verwenden.
- **Prüfen:** `npx tsx qa/scripts/pose-analysis.ts` → `driftCompare.solvedMax` ≤ `rawMax` + 2 % für jede Transition; `summary.boneDrift` (> 8 %) fällt deutlich unter 1458. Kontaktbögen mit `node qa/scripts/visual-capture.mjs --only=transitions && python3 qa/scripts/contact-sheets.py` neu erzeugen und mit dem alten Stand vergleichen; Durchdringung (`overlapOver10cm`) darf nicht steigen.

## B. Sichtbare Fehler (P1)

### 3. Geschlossene Seitenleiste aus der Tab-Reihenfolge nehmen (A-01)
- **Ursache:** `#panel` wird geschlossen nur per `transform: translateX(-100%)` versteckt (`packages/ui/src/ui.css:21`). Seine Links und Knöpfe bleiben fokussierbar.
- **Dateien:** `packages/ui/src/ui.css`, `apps/web/src/main.ts` (Öffnen/Schließen der Seitenleiste, `syncPanelLayout`).
- **Ziel:** Geschlossen hat `#panel` das Attribut `inert` (oder `visibility:hidden` nach der Animation). Offen ist es wieder bedienbar.
- **Prüfen:** `npm run test:e2e -- -g "keyboard only"` → keine Fokusziele mit `visible:false`. Der erste Tabstopp ist „☰ Durchsuchen“.

### 4. Direktlink-Hinweis nicht über Filmstreifen und Bildunterschrift legen (UI-01)
- **Ursache:** Fester Abstand `bottom:116px` in `apps/web/src/fallbackUi.ts:250`, unabhängig von der Höhe des Filmstreifens.
- **Ziel:** Der Hinweis sitzt oben (unter der Titelkarte) oder rechnet die Höhe von Filmstreifen und `#caption` ein. Desktop und Mobil ohne Überlappung.
- **Prüfen:** `npm run test:e2e -- -g "toast"` → `results/toast-*.json` meldet keine Überlappung; Screenshots `qa/screenshots/toast-*.png` ansehen.

### 5. Ungültiger Link räumt die alte Szene ab (UI-02)
- **Ursache:** Im Zweig `if (!valid)` in `apps/web/src/main.ts:1383–1389` werden Titelkarte und Fallback gesetzt, Filmstreifen, Play-Knopf und „weiter“-Chip aber nicht geleert oder versteckt.
- **Ziel:** Bei ungültigem Link sind Play-Knopf, Filmstreifen und Chip unsichtbar. Der Knopf „Gültige Technik öffnen“ bleibt.
- **Prüfen:** `npm run test:e2e -- -g "invalid"`; `qa/screenshots/states/desktop-de-11-invalid.png` zeigt keinen „weiter“-Chip mehr.

### 6. Bildunterschrift im hellen Thema auf dunklen Umgebungen lesbar (V-01, V-08)
- **Ursache:** Die Textfarbe von `#caption` folgt dem UI-Thema (`packages/ui/src/ui.css:5`, `:131`), die 3D-Umgebung „Nacht“ bleibt aber dunkel.
- **Ziel:** Die Bildunterschrift bekommt einen eigenen halbtransparenten Hintergrund, oder die Farbe richtet sich nach der Helligkeit der Umgebung. Dasselbe für die Vorschaubilder bei Hell + Studio.
- **Prüfen:** `node qa/scripts/visual-capture.mjs --only=settings && python3 qa/scripts/contact-sheets.py`, dann `contact/settings-light.jpg` ansehen. axe-Kontrast (`npm run test:e2e -- -g axe`) bleibt sauber.

### 7. Mobil-Kamera rahmt die Figuren im Hochformat vollständig (V-04)
- **Ursache:** Vermutung: Der Kameraabstand (`fitDistance` in `packages/three/src/viewer.ts`) rechnet mit der vertikalen Bildhöhe; bei schmalem Seitenverhältnis reicht die horizontale Breite nicht.
- **Ziel:** Bei Seitenverhältnis < 1 wird der Abstand nach der horizontalen Breite bestimmt. Keine Figur angeschnitten.
- **Prüfen:** `node qa/scripts/visual-capture.mjs --only=mobile && python3 qa/scripts/contact-sheets.py` → `contact/mobile.jpg`.

### 8. „tap“-Übergänge ehrlich darstellen (V-02, V-05)
- **Ursache:** GrappleMaps „tap“-Übergänge beginnen im Griff und enden im Stehen („staredown“). Der Reiter „Aufgabegriffe“ und das Badge versprechen den Griff selbst.
- **Ziel (Entscheidung von Kamal nötig):** Entweder im Reiter die Transition **in** die Submission-Position verlinken (den Abschluss), nicht den „tap“-Übergang. Oder „tap“-Übergänge als „Lösen / Neustart“ kennzeichnen und ohne Aufgabegriff-Badge zeigen. Außerdem die nahe Kamera bei 0 % prüfen (Vermutung: Impact-Effekt).
- **Prüfen:** Reiter „Aufgabegriffe“ öffnen, jede Zeile abspielen: Der Griff ist zu sehen.

### 9. Studio-Video ohne Doppelbilder (V-03)
- **Ursache:** Vermutung: Frame-Blending oder Motion-Blur beim Rendern/Konvertieren von `axis_jj_mpfb2_armbar_demo.mp4`.
- **Ziel:** Neu rendern bzw. ohne Frame-Interpolation konvertieren (z. B. `ffmpeg -i in -vf fps=24 -c:v libx264 -crf 20 …` ohne `minterpolate`/`tblend`).
- **Prüfen:** `ffmpeg -ss 1.8 -i … -frames:v 1 out.png` → keine mehrfachen Konturen.

## C. UX, Übersetzung, Barrierefreiheit, Inhalt (P2)

### 10. Alle Overlays über das i18n-System übersetzen (I-01, I-02, I-05)
- **Ursache:** `fundamentalsUi.ts` (`copy()`), `pathfinderUi.ts`, `studioUi.ts`, `fallbackUi.ts`, `landingUi.ts`, `main.ts:95` und `main.ts:771–773` haben eigene Texttabellen nur für de/en/ar, mit Deutsch als Standard.
- **Ziel:** Alle Texte als Schlüssel in `apps/web/src/locales/*.json`, Zugriff über `t()`. Fehlende Übersetzungen fallen auf **Englisch** zurück, nicht auf Deutsch. DE-Begriffe vereinheitlichen („Aufgabegriff“ überall). Gürtel-Labels übersetzen.
- **Prüfen:** `node qa/scripts/i18n-check.mjs` (keine fehlenden Schlüssel); `npm run test:e2e -- -g "16 languages"`; Sprache FR → Grundkurs zeigt keine deutschen Wörter.

### 11. Dialoge zugänglich machen (U-01, A-02, A-06, U-03)
- **Ursache:** Dialoge in `fundamentalsUi.ts:161`, `pathfinderUi.ts:108`, `studioUi.ts:38` haben `role="dialog"`, aber kein `aria-modal`, keinen Fokus beim Öffnen, keinen Klick-außerhalb-Handler. Die ×-Knöpfe (`fundamentalsUi.ts:177`, `pathfinderUi.ts:129`, `studioUi.ts:55`) haben kein `aria-label`. `studioUi.ts:97` schließt ohne Fokusrückgabe.
- **Ziel:** `aria-modal="true"`, Fokus beim Öffnen auf den ersten Knopf, Fokus bleibt im Dialog (Focus-Trap), Klick auf den Hintergrund schließt, ×-Knopf mit übersetztem `aria-label`. Tausch-Knopf (`pathfinderUi.ts:188–219`) bekommt seinen Text beim Erzeugen.
- **Prüfen:** `npm run test:e2e -- 05-dialogs 08-a11y`.

### 12. axe-Befunde beheben (A-03, A-04, A-05)
- `fundamentalsUi.ts:224–225`: `role="tablist"`/`role="tab"` ergänzen oder `aria-selected` durch `aria-pressed` ersetzen.
- `main.ts:164–175`: Das `aria-label` des CoG-Knopfs muss den sichtbaren Text enthalten, z. B. „CoG – Schwerpunkt & Basis“.
- Kontrast: `packages/ui/src/ui.css:190` (`.help-video a`) und das Badge in `fallbackUi.ts:145` auf mindestens 4,5 : 1 bringen.
- **Prüfen:** `npm run test:e2e -- -g axe` → `qa/results/axe-de.json` und `axe-ar.json` ohne Verstöße.

### 13. Touch-Ziele mobil ≥ 44 px (M-01)
- **Dateien:** `apps/web/src/main.ts:676`, `:682–683` (mobile Knopfhöhe 40 px).
- **Prüfen:** `npm run test:e2e -- -g "mobile layout"` → `results/mobile-layout.json` ohne kleine Ziele.

### 14. Arabische Suche und AR-Texte (I-03, I-04)
- `packages/data/src/search.ts:44–73`: „مفتاح“ (und „ذراع“, „كتف“, „ركبة“) als Synonyme für die Hebel-Arten ergänzen.
- `data/techniques/armlock-from-knee-on-belly.json` und `armlock-from-closed-guard.json`: AR-Texte für Namen, Schritte und Notizen ergänzen (fachlich von Kamal prüfen lassen). Die Schrittnummer in RTL mit `<bdi>` oder `unicode-bidi: isolate` einbetten.
- **Prüfen:** `npm run test:e2e -- 03-sidebar`; AR `#t/458` zeigt arabische Schritte, die Nummer steht vorn.

### 15. Quiz und Lernfortschritt (Q-01)
- `apps/web/src/quizData.ts`: Antwortlängen angleichen; die richtige Antwort darf nicht systematisch die längste sein.
- `apps/web/src/fundamentalsUi.ts:412`: „Geschafft“ erst nach zwei richtigen Antworten an verschiedenen Tagen (oder in zwei Durchläufen).
- **Prüfen:** `npx tsx qa/scripts/quiz-check.ts` → die richtige Antwort ist höchstens in ~1/3 der Fragen die längste.

### 16. Inhalt der Techniken (C-01, C-02, C-03) — erst nach Kamals Antworten
- Fragen F1–F9 in `qa/BJJ-FACHPRUEFUNG.md` §7 beantworten lassen.
- Wo die Animation weniger zeigt als der Text: Hinweis (`variantNote`) ergänzen oder auf die passende Folgetransition verlinken (z. B. t/90 nach t/89, t/135 nach t/94).
- Kurs: Gürtel-Angaben angleichen; Heel-Hook-Eintrag mit Regelhinweis versehen.
- Jede Technik mit einem kurzen Sicherheitshinweis; `reviewed`/`status` in der UI sichtbar machen, solange „entwurf“.
- **Prüfen:** `node qa/scripts/data-integrity.mjs` (`techniqueLangCoverage`), Sichtprüfung im Grundkurs.

## D. Kosmetik und Aufräumen (P3)

17. **V-06** Warn- und Schritttext nicht über die Figuren legen: `packages/ui/src/ui.css:122–131`, oder die Kamera berücksichtigt den unteren Rand. Prüfen: `contact/t458.jpg`.
18. **V-07** Schalter „Kleidung“ bei Holz/Hologramm ausgrauen (`apps/web/src/main.ts:95`).
19. **V-09** Klären, ob „AXIS JIU JITSU“ auf Wand und Video bleiben soll (`packages/three/src/environment.ts`). Seitenkamera tiefer/näher setzen.
20. **V-10** Filmstreifen bei mehr als 8 Schritten scrollbar oder Vorschaubilder kleiner (`packages/ui/src/organisms/filmstrip.ts`).
21. **U-02** Hilfe öffnen schließt das Einstellungs-Popover (`apps/web/src/main.ts:163`, `:385`).
22. **P-01** Großen Chunk aufteilen (dynamischer Import von three/GLB-Loader) in `apps/web/vite.config.ts`. Prüfen: `npx vite build` ohne Warnung.
23. **P-02** Unbenutzte Studio-PNGs und den leeren Ordner `studio/armbar_frames` entfernen (vorher mit Kamal klären). Prüfen: `node qa/scripts/static-check.mjs`.
24. **P-03** `<video preload="metadata">` in `apps/web/src/studioUi.ts:65`.
25. **K-01/K-02** Toten Code und ungenutzte i18n-Schlüssel entfernen; Kommentar in `apps/web/src/i18n.ts:2` korrigieren; einen Linter (z. B. ESLint mit `typescript-eslint`) einrichten.
26. **D-04 (P2) / D-05** Titel mit „...B“ (t/1318, 1321, 1463, 1464) beheben: Positionen 592/593/597 in `bjj3d.txt` benennen oder Platzhalter-Positionen in `apps/web/src/main.ts` (Titelbildung „A → B“) wie „...“ behandeln. Prüfen: `npm run test:e2e -- 01-deeplinks` grün. Übrige Platzhalternamen „...“ sinnvoll benennen (oder weiter „A → B“ zeigen); Landing-Zahlen aus `graph.json` berechnen statt fest eintragen (`apps/web/src/landingUi.ts:17`, `:45`, `:73`).
