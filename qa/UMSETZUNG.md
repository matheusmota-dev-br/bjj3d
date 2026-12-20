# Umsetzung der QA-Befunde

Stand: 20.12.2026.

**Prüfstand danach:** `tsc` fehlerfrei · Node-Unit-Tests 94/94 (vorher 83) · E2E `npm run test:e2e`: 76 bestanden, 0 fehlgeschlagen, 26 übersprungen (nur Desktop- bzw. nur Mobil-Tests im anderen Profil), Log `qa/logs/e2e-after-fixes.txt` · `vite build` ohne Warnung · Datenbuild neu (`graph.json`, alle Posen neu gelöst). Nicht gelaufen: die 15 Browser-Testdateien von vitest (passendes Chromium fehlt, nichts heruntergeladen). Grundlage: `qa/BERICHT.md` und `qa/FIX-PROMPT.md`. Jede Korrektur hat einen Test, der vorher fehlschlug (Rot) und danach besteht (Grün). Bei UI-02, Q-01 und V-07 habe ich das zusätzlich mit einer Gegenprobe geprüft: Fix kurz zurückgenommen, der Test scheiterte.

## Erledigt

| ID | Was geändert wurde | Datei | Test |
|---|---|---|---|
| D-01 | Die Art eines Übergangs kommt aus den eigenen Tags oder dem eigenen Namen („kimura“, „triangle“). Ein Abschluss („tap“/„finish“) nimmt die Startposition, Positionswechsel (Sweep, Pass, Takedown, Wurf …) erben nichts, alle anderen nur die Endposition. 36 Übergänge ändern sich, z. B. „the county“ (Sweep) ohne Ellbogenhebel, Fluchten wie „knee in butt wiggle out“ ohne Würger, „triangle“ aus der Kimura-Drohung jetzt Würger statt Schulterhebel. | `packages/metrics/src/metrics.ts`, `packages/data/scripts/build-data.ts` | `packages/metrics/src/metrics.test.ts` (5 Tests) |
| D-03 (teilweise) | „tap“ aus „north/south choke“ (t/1215) → Würger, aus „toe hold“ (t/1202) → Kniedrehung (wie der vorhandene Tag `toehold`). Beide stehen jetzt im Reiter „Aufgabegriffe“. | `metrics.ts` | wie D-01 |
| D-02 | Zwischenframes behalten die Knochenlängen der Nachbar-Keyframes (zwischen beiden interpoliert) statt der durch die Interpolation verkürzten. Stichprobe: maximale Drift 89,6 % → 32,1 %, 38 von 40 Transitionen auf Rohdaten-Niveau (Upa Escape 38,6 % → 8,8 %, roh 8,5 %). | `packages/core/src/contact.ts` | `packages/core/src/contact.test.ts` (2 Tests) |
| – (neu gefunden) | Der Cache des Datenbuilds kannte den Solver-Code nicht: Nach einer Änderung am Solver wären alte Posen weiterverwendet worden. Der Schlüssel enthält jetzt eine Prüfsumme von `contact.ts` und `capsules.json`. | `packages/data/scripts/build-data.ts` | Build-Ausgabe „0 solved poses from the cache“ nach Solver-Änderung |
| D-04 | „...A/B/C“ gilt als Platzhalter; Titel zeigen dann „A → B“ bzw. „einer nicht erfassten Position“. Alle 1485 Deep-Links zeigen echte Titel. | `apps/web/src/main.ts` | `qa/e2e/01-deeplinks.spec.ts` |
| D-05 | Die Landing-Seite zählt Positionen und Übergänge aus den geladenen Daten. | `apps/web/src/landingUi.ts`, `main.ts` | `qa/e2e/06-states.spec.ts` („landing page shows …“) |
| A-01 | Die geschlossene Seitenleiste ist `inert`: 0 unsichtbare Tabstopps (vorher 36 von 45). | `main.ts` | `08-a11y.spec.ts` („keyboard only“) |
| A-02 | Grundkurs, Pfad und Studio setzen beim Öffnen den Fokus auf ihren Schließen-Knopf. Studio hat `aria-modal`, Einstellungen haben `role="dialog"` und einen Namen. | `fundamentalsUi.ts`, `pathfinderUi.ts`, `studioUi.ts`, `packages/ui/src/organisms/settings.ts` | `05-dialogs.spec.ts` |
| A-03–A-05 | axe: Reiter in Grundkurs/Quiz haben `role="tab"`/`tablist`; Kontrast „Die 60-Sekunden-Demo ansehen“ (hell) und Badge „Ungültiger Link“ (Themenfarben); der CoG-Knopf hat seinen sichtbaren Text als Namen. axe: 0 Verstöße in DE hell, AR hell, DE dunkel. | `fundamentalsUi.ts`, `ui.css`, `fallbackUi.ts`, `main.ts` | `08-a11y.spec.ts` (axe, jetzt auch dunkel) |
| A-06 | Die Knöpfe im Pfadfinder haben schon vor dem ersten Öffnen ihre Beschriftung. | `pathfinderUi.ts` | `08-a11y.spec.ts` |
| UI-01 | Der Direktlink-Hinweis sitzt über dem Player, egal wie hoch Filmstreifen und Bildunterschrift sind. | `fallbackUi.ts` | `06-states.spec.ts` („toast“) |
| UI-02 | Ein ungültiger Link hält die Wiedergabe an und blendet Filmstreifen, Play-Knopf und „weiter“-Chip aus. | `main.ts` | `01-deeplinks.spec.ts` („switching …“) |
| U-01 | Studio (modal) schließt bei Klick daneben. Grundkurs und Pfad sind Seitenpanels neben der 3D-Bühne und bleiben bei Klick auf die Bühne offen (bewusst, Test angepasst). | `main.ts`, `05-dialogs.spec.ts` | `05-dialogs.spec.ts` |
| U-02 | Hilfe aus den Einstellungen schließt das Einstellungs-Popover. | `main.ts` | `05-dialogs.spec.ts` |
| U-03 | Nach Klick auf eine Studio-Karte kehrt der Fokus zum Studio-Knopf zurück. | `studioUi.ts` | `05-dialogs.spec.ts` |
| M-01 | Mobile Touch-Ziele 44 px (☰, ★ Grundkurs, ⋯). | `main.ts` | `06-states.spec.ts` („mobile layout“) |
| I-01 | Sprachen ohne eigene Overlay-Texte sehen Englisch statt Deutsch (`copyLang`). | `apps/web/src/i18n.ts` + 6 Aufrufer | `apps/web/src/i18n.test.ts` |
| I-04 | Die Suche nach „مفتاح“ findet Schulterhebel (Keylock). | `packages/data/src/search.ts` | `apps/web/src/quality.test.ts`, `03-sidebar.spec.ts` |
| V-01 | Hell + Nacht: Die Bildunterschrift bleibt hell auf dunkler Szene. | `ui.css`, `main.ts` (`data-place`) | `qa/screenshots/after/v01-light-night.png` |
| V-04 | Im Hochformat öffnet sich der Bildwinkel vertikal, statt die Kamera hinter die Wand zu schieben (gym: max. 5,2 m, gebraucht wären 7–8,5 m). Alle Gelenke im Bild (max. |x| 0,80, vorher 1,30). | `packages/three/src/viewer.ts` | `06-states.spec.ts` („mobile portrait“), `qa/screenshots/after/v04-*.png`. Während der Wiedergabe zoomt der Impact-Effekt beim Abschluss kurz heran und schneidet dabei an (V-05, offen). |
| V-07 | Der Kleidungs-Schalter ist bei Holz und Hologramm deaktiviert. | `main.ts` | `05-dialogs.spec.ts` |
| V-08 | Helles Thema: Vorschaubilder haben einen Rahmen. | `ui.css` | `qa/screenshots/after/v08-light-studio.png` |
| Q-01 (teilweise) | „Geschafft“ erst nach richtigen Antworten in zwei Durchläufen hintereinander; eine falsche Antwort setzt zurück. | `quizLogic.ts`, `fundamentalsUi.ts` | `apps/web/src/quizLogic.test.ts`, `05-dialogs.spec.ts` |
| P-01 | three.js in eigenem Chunk: 392 kB + 552 kB statt 941 kB, keine Build-Warnung. | `apps/web/vite.config.ts` | `npx vite build` |
| K-02 | Kommentar zur Standardsprache korrigiert. | `i18n.ts` | – |

## Neue Nebenwirkung, ehrlich vermerkt

- **t/635 „to 50/50“**: Ein Zwischenframe überlappt jetzt um 13 cm (vorher 2,8 cm). Ursache belegt: Zwischen Keyframe 4 und 6 bewegt sich der linke Fuß um 176 cm mit nur einem Zwischenframe. Vorher hat der zu kurze Unterschenkel das verdeckt. Datenproblem dieser Transition (gehört zu den „Sprüngen“).
- Sprünge > 30 cm: 1014 → 1068 Transitionen, Fußrutschen 397 → 441, Ellbogen-Überstreckung 110 → 121. Ursache: Glieder mit richtiger Länge legen zwischen weit entfernten Keyframes größere Wege zurück. Der Rest der Drift-Zählung (> 8 %: 1458 → 1210) ist fast nur die Wirbelsäule, die schon in den Rohdaten schwankt.
- t/114 „adjust“ (blockiertes Triangle, Ende nicht erfasst) hat keine Art mehr.

## Offen: braucht deine Entscheidung (BJJ oder Inhalt)

- **D-03 Rest:** Calf Crank (t/1198) und Twister (t/1223) brauchen eigene Kategorien (Kompressionshebel, Wirbelsäulenhebel), sonst zeigt die Gelenkanzeige Falsches. Toe Hold unter „Kniedrehung“ oder eigene Kategorie Fußhebel?
- **„bottom turns in“** (t/771, 776, 777) ins D'Arce gilt weiter als Würger (der Unterlegene dreht sich in den Griff). Richtig so?
- **V-02** „tap“ zeigt nur das Lösen (GrappleMap-Daten); **C-01–C-03** Kurstexte, Gürtel, Sicherheitshinweise; **Q-01** Antwortlängen im Quiz; **I-02/I-03/I-05** Übersetzungen und Begriffe; **F1–F9** in `qa/BJJ-FACHPRUEFUNG.md`.
- **V-03** Studio-Video mit Doppelbildern: Die Videodatei muss neu gerendert werden.
- **P-02** 12 ungenutzte Studio-PNGs (8 MB): löschen? (Ich lösche nichts ohne dein Ja.)

## Nicht geändert (bewusst)

- **P-03** `<video>` ohne `preload`: Mit `preload="none"` sähe man nur ein schwarzes Feld. Der Abbruch im Log stört Nutzer nicht.
- **V-05, V-06, V-09, V-10, K-01**: Gestaltungsfragen oder toter Code ohne Auswirkung; nicht ohne Rückfrage.

## Testabdeckung auf 100 % (CI-Regel des Repos)

Der CI-Job `unit` verlangt 100 % Abdeckung. Stand jetzt (`npx vitest run --coverage`): 39 Testdateien, 375 Tests grün; Anweisungen 4629/4629, Zweige 1867/1867, Funktionen 807/807, Zeilen 3700/3700. `tsc -b` ohne Fehler. E2E (`npm run test:e2e`): 76 bestanden, 26 übersprungen, 0 fehlgeschlagen (wie vorher).

Beim Testen gefundene und behobene Fehler, jeweils erst mit fehlschlagendem Test belegt:

1. **Modell-Cache** (`packages/three/src/athlete.ts`): merkte sich nur das erste geladene Modell, egal welche URL danach kam. Jetzt ein Eintrag pro URL.
2. **Textur-Cache** (ebenda): Eine Textur, die nicht lud, blieb als Fehler gespeichert und wurde nie neu versucht. Jetzt wird sie vergessen.
3. **Quiz-Absturz** (`apps/web/src/fundamentalsUi.ts`): Enthielt der gespeicherte Quiz-Stand nur Fragen, die es nicht mehr gibt (z. B. nach einem Daten-Update), warf der Quiz-Tab „Cannot read properties of undefined (reading 'id')“. Jetzt beginnt das Quiz neu.
4. **Panel nach Sprachwechsel** (`apps/web/src/main.ts`): Auf der Startseite ohne #-Adresse ging das offene Panel nach dem Neuladen wieder zu. Jetzt bleibt es offen.

Außerdem: unerreichbaren Code vereinfacht (z. B. Prüfungen auf fehlenden 3D-Viewer, wo es immer einen gibt; die tote `#camchip`-Abfrage) und die Testumgebung isoliert (ein Merker aus einer früheren Testdatei verfälschte spätere).
