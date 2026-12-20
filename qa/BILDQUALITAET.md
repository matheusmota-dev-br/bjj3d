# Phase 7: Bild- und Animationsqualität

**Methode:** 40 Transitionen (`qa/scripts/sample.json`: die 12 Kurstechniken, Abschlüsse, 15 „tap“-Übergänge, Sweeps, Escapes, Platzhalter-Namen). Jede bei 0/25/50/75/100 % mit Kamera „directed“ und „side“, 960×600, Theme dunkel, Ort Gym, Look solid, No-Gi. Das ergibt 400 Bilder in `qa/screenshots/visual/t<ID>-<kamera>-<prozent>.png`. Kontaktbögen je Transition liegen in `qa/screenshots/contact/t<ID>.jpg`.
Messwerte für alle 1485 Transitionen stammen aus `qa/scripts/pose-analysis.ts` (`qa/results/pose-analysis.json`). Die App wird mit `?debug=1` geöffnet, das zeichnet zusätzlich GrappleMaps weiße Strichfiguren (`main.ts:1404`). Das Aufnahmeskript blendet sie vor jedem Bild aus.

## Messwerte über alle 1485 Transitionen

| Prüfung | Schwelle | Anzahl | Bewertung |
|---|---|---|---|
| Durchdringung zweier Körper | > 5 cm | 10 | gering; Maximum 9 cm (t/1340) |
| Durchdringung | > 10 cm | 0 | gut |
| Gelenk unter dem Boden | < 0 cm | 0 | gut |
| Beide Figuren schweben | > 12 cm über dem Boden | 6 | gering |
| Knie biegt rückwärts (Heuristik) | Beugeebene gegen Hüftachse | 26 | prüfen; die Heuristik kann falsch-positiv sein |
| Ellbogen fast gestreckt | > 155° Beugung | 110 | prüfen; bei Armbars ist das oft gewollt |
| Großer Positionssprung zwischen zwei Frames | > 30 cm | 1014 | kein Ruckeln: die App interpoliert zwischen den Frames. Zeigt aber sehr schnelle Bewegungen, vor allem bei „tap → staredown“ |
| Fuß rutscht auf der Matte | > 12 cm bei Bodenkontakt | 397 | sichtbares „Gleiten“ möglich, nicht im Video geprüft |
| Knochenlänge weicht ab | > 8 % | 1458 | **systematisch**, siehe unten |

**Knochenlängen (beobachtet, Ursache im Code belegt):** In den Original-Keyframes von GrappleMap weichen die Knochenlängen im Mittel um 0,8 % ab, in den von der App erzeugten Zwischenframes um 3,2 %. Das Maximum liegt bei 92,7 % (`qa/results/pose-analysis.json` → `driftCompare`). Beispiele: t/1197 steigt von 19,8 % (roh) auf 89,6 % (gelöst), t/110 von 14 % auf 77 %, t/115 von 5,6 % auf 41,7 %.
Ursache: `packages/core/src/contact.ts:240–242` interpoliert Gelenkpositionen per Catmull-Rom. Danach nimmt `keepLengths` die Soll-Längen aus dem schon interpolierten Frame (`contact.ts:199`) statt aus den Keyframes. Eine falsche Länge wird so festgeschrieben statt korrigiert.
In den Standbildern (960×600) sind gestreckte oder gestauchte Glieder bei den angesehenen Transitionen **nicht eindeutig zu erkennen**. Ob das Mannequin feste Knochenlängen nutzt und die Abweichung nur als Positionsfehler von Hand oder Fuß zeigt, habe ich nicht geprüft.

**Verkettung:** Alle 83 Anschlüsse zwischen aufeinanderfolgenden Transitionen der Stichprobe passen (Prüfung mit `isReoriented(…, 0.1)`), kein harter Schnitt.

## Beobachtungen in den Bildern

1. **Figuren gut unterscheidbar:** Orange und Blau, klare Schatten, saubere Kanten. Keine Render-Artefakte wie Z-Fighting, flackernde Schatten oder fehlende Texturen gesehen.
2. **„tap“-Übergänge zeigen die Auflösung, nicht den Abschluss** (alle 15 der Stichprobe): Die Animation beginnt im Griff, dann lösen beide und stehen am Ende gegenüber („staredown“). Der Reiter „Aufgabegriffe“ und das Badge („Würger“, „Schulterhebel“, „Kniedrehung“) versprechen aber den Griff. Beispiele: `contact/t1197.jpg`, `contact/t1216.jpg`.
3. **Kamera bei 0 % sehr nah** bei allen „tap“-Übergängen und bei t/102: Körper füllen das Bild und werden angeschnitten, dazu ein rotes Vignetten-Overlay. **Vermutung:** Das ist der Impact-Effekt (Einstellung „impact“) zusammen mit der „directed“-Kamera, die auf die Gefahrenstelle zoomt. Den Ablauf habe ich nicht im Code nachverfolgt. Beispiel: `visual/t1206-directed-000.png`.
4. **Warntext und Schrittbeschriftung liegen über den Figuren:** „Ab hier kann der Hebel den Ellbogen verletzen …“ (t/458 100 %) und die Schritttexte (t/101, t/115) überdecken in der Kamera „directed“ Teile der Körper. In der Seitenansicht sitzen die Figuren tiefer, dort liegt der Text mitten in der Szene (t/1197 side).
5. **Seitenansicht:** Das Wandlogo „AXIS JIU JITSU“ füllt das obere Drittel. Die Figuren sind klein und stehen oft hinter der Bildunterschrift (`contact/t92.jpg`, untere Reihe). Das Branding weicht vom App-Namen „BJJ Atlas“ ab.
6. **Filmstreifen:** Bei Transitionen mit mehr als 8 Schritten wird das 8. Vorschaubild abgeschnitten (`visual/t1197-directed-050.png`). Ob der Streifen scrollbar ist, habe ich nicht geprüft.
7. **Gefahren-Tönung:** Im Gefahrenbereich färbt sich das blaue Shirt violett und die Shorts dunkelrot (t/74 75–100 %, t/1189). Das ist gewollt (Spannungsanzeige), aber ohne Legende in der Szene.
8. **Titel aus Platzhaltern:** t/111 und t/10 heißen in GrappleMap „...“. Die App zeigt „honey hole escape route → standing up from footsies“ bzw. „truck → leg pushed down from truck“. Das ist besser als „...“, bricht aber im Titel in zwei Zeilen um.
9. **Englische Titel in der deutschen Oberfläche:** Alle nicht kuratierten Transitionen tragen die englischen GrappleMap-Namen („side control arm triangle: tap“), die Bildunterschrift wiederholt dann nur den Titel.

## Noten je Transition

Notenskala wie in der Schule: **1** sehr gut … **5** mangelhaft. Bewertet werden Flüssigkeit, Körperkontakt, Lesbarkeit, Kamera und ob das Bild zum Text passt. Mit „Bild“ markierte Transitionen habe ich in den Kontaktbögen angesehen, alle 40 sind gemessen.

| ID | Name (App) | Note | Begründung |
|---|---|---|---|
| 22 | Upa Escape (Mount) | 2 | Flüssig, gut lesbar, Durchdringung max. 1,3 cm. Knochendrift 39 % (Oberschenkel, roh 9 %). Endet in „suspended butterfly“, Schritt 3 verspricht sauberes Rollen. |
| 387 | Side Control Shrimp Escape | 2 | Sauber, Drift 16 %. Endet bei „recovering guard“, die Guard folgt erst in t/389. |
| 389 | Guard Recovery → Closed Guard | 2 | Sauber, Drift 26 %, passt zum Text. |
| 314 | Back Escape (Seatbelt → Safe) | 3 | Bei 50 % liegen beide Körper übereinander, in „directed“ schwer zu lesen. Drift 41 % (roh schon 32 %). |
| 94 | Hip Bump Sweep | 2 | Gut lesbar. Endet bei der Stützhand, Schritt 3 beschreibt den ganzen Sweep. |
| 89 | Pendulum / Flower Sweep | 3 | Pendelbein sehr schnell (12 Sprünge bis 53 cm zwischen Frames). Nur die halbe Technik, Schritt 3 („in Mount kippen“) fehlt im Bild. |
| 92 | Armbar-Setup aus Closed Guard | 2 | Klar, Drift 16 %. Endet ehrlich beim Setup (Hinweis vorhanden). |
| 101 | Kimura (Konter gegen Stützhand) | 3 | 10 schnelle Sprünge bis 50 cm, Drift 45 %. Schritttext liegt über den Körpern. |
| 74 | Wechsel zum Triangle Choke | 2 | Gut lesbar, Gefahren-Tönung gut erkennbar. Drift 27 %. |
| 419 | Knee Cut / Slice Pass | 2 | Die ruhigste Transition der Stichprobe (Drift 0 %, max. Sprung 12 cm). Zeigt aber nur den Start, nicht den Pass in Side Control. |
| 458 | Armbar aus Knee on Belly | 3 | 18 Sprünge bis 46 cm, Drift 56 %. Warntext überdeckt die Figuren bei 100 %. |
| 115 | Rear Naked Choke (Arm isoliert) | 2 | Gut lesbar, Würger deutlich. Drift 42 %, Ellbogen > 155° in einem Frame. |
| 102 | full guard kimura threat: finish | 3 | Kamera bei 0 % sehr nah, Körper angeschnitten. Drift 36 %. |
| 412 | arm-in guillotine: finish | 3 | Fast keine Bewegung zwischen 0 und 100 %. Endposition laut App „nicht erfasst“. |
| 428 | basic omoplata finish: tap | 3 | Zeigt Lösen und Aufstehen statt Abschluss. Ein Gelenk nur 0,6 cm über dem Boden. |
| 431 | tap-through triangle | 2 | Keine Auffälligkeiten, Drift 23 %. |
| 866 | reverse butter to single x | 3 | 16 schnelle Sprünge bis 39 cm. Bei 75 % liegen die Körper stark übereinander. |
| 867 | sweep | 3 | 13 Sprünge bis 43 cm, Titel nur „sweep“. |
| 483 | blocked by de la riva | 3 | Nur 5 Frames, 6 Sprünge bis 53 cm, wirkt abgehackt. |
| 484 | stand up | 2 | Klar lesbar, Drift 28 %. |
| 110 | escape start | 4 | Drift 77 % (roh 14 %), die stärkste Verschlechterung durch die Glättung in der Stichprobe. Körper überlagern sich. |
| 111 | honey hole escape route → standing up from footsies | 3 | Nur 3 Frames, 6 Sprünge bis 37 cm. Platzhaltername, Titel zweizeilig. |
| 44 | the county | 3 | Drift 31 %. Badge „Ellbogenhebel“ bei einer Transition mit Sweep-Tag (siehe Datenbefund). |
| 1206 | perpendicular triangle: tap | 3 | Kamera bei 0 % sehr nah, danach Lösen und Aufstehen. Durchdringung 4,4 cm (Maximum der Stichprobe). |
| 1189 | seated rnc w/ trapped arm: tap | 3 | Lösen und Aufstehen. 66 Sprünge, Fußrutschen bis 37 cm. |
| 1190 | rear naked choke w/ arm trapped: tap | 4 | Drift 67 %, über 70 Sprünge, mehrfaches Fußrutschen. Zeigt keinen Würger. |
| 1191 | side control darce: tap | 4 | Drift 67 %, 45 Sprünge bis 52 cm. |
| 1192 | perfect kimura: tap | 4 | Drift 73 %, 61 Sprünge bis 49 cm, Fußrutschen bis 33 cm. |
| 1197 | side control arm triangle: tap | 4 | Drift 90 % (Maximum der Stichprobe), 71 Sprünge. Kamera bei 0 % sehr nah. |
| 1203 | full guard kimura: tap | 3 | Drift 50 %, Fußrutschen bis 46 cm. |
| 1204 | knee bar: tap | 3 | Drift 54 %, 40 Sprünge. |
| 1207 | arm bar w/ single leg over: tap | 3 | Drift 45 %, ein Gelenk exakt auf Bodenhöhe. Warntext über den Körpern. |
| 1211 | spider web w/ near arm extended but far arm free: tap | 3 | Drift 47 %, Fußrutschen bis 53 cm. |
| 1216 | honey hole heel hook: tap | 3 | Drift 32 %. Badge „Kniedrehung“, kein Hinweis auf das Weißgurt-Verbot. |
| 1244 | rnc on side: tap | 3 | Drift 31 %, 55 Sprünge. |
| 1303 | standing rnc: tap | 3 | Drift 45 %. Im Stand gut lesbar. |
| 1316 | monoplata w/ leg trapped: tap | 3 | Drift 56 %. |
| 1324 | prone rnc: tap | 3 | Drift 35 %, Sprünge bis 55 cm (Maximum der Stichprobe). |
| 1333 | rnc with one hook and hip control: tap | 3 | Drift 32 %, Fußrutschen bis 40 cm. |
| 10 | truck → leg pushed down from truck | 3 | Platzhaltername „...“. Drift 49 %, 4 Sprünge bis 38 cm. |

**Durchschnittsnote: 2,9** (10× Note 2, 25× Note 3, 5× Note 4, keine 1 und keine 5). Die kuratierten Kurstechniken liegen meist bei 2. Schwächer sind die „tap“-Übergänge: Sie zeigen den Abschluss nicht und haben die größte Knochendrift.

## Einstellungen (48 Kombinationen)

Alle Kombinationen aus Thema (dunkel/hell) × Ort (Matte, Gym, Studio, Nacht) × Look (solid, Holz, Hologramm) × Kleidung (No-Gi, Gi) wurden auf t/458 bei 60 % in der Seitenansicht aufgenommen. Bilder: `visual/set-<thema>-<ort>-<look>-<kleidung>.png`, Kontaktbögen: `contact/settings-dark.jpg`, `contact/settings-light.jpg`. Kein Seitenfehler.

1. **Hell + Nacht: Schrittbeschriftung kaum lesbar.** Im hellen Thema ist `#caption` dunkel mit weißem Schein (`packages/ui/src/ui.css:5`). Die Umgebung „Nacht“ bleibt aber dunkel, dann steht dunkle Schrift auf dunklem Grund. Beleg: `visual/set-light-night-solid-nogi.png`.
2. **Hell + Studio:** Die Vorschaubilder im Filmstreifen sind fast weiß auf weiß, die Schrittnummern blass (`contact/settings-light.jpg`, letzte Reihe).
3. **Kleidung ohne Wirkung in den Looks Holz und Hologramm:** 15 von 16 Paaren Gi/No-Gi sind pixelgleich (md5). Der Schalter „Kleidung“ bleibt trotzdem aktiv (`apps/web/src/main.ts:95`). Vermutung: gewollt, weil diese Looks keine Kleidung zeigen. Dann sollte der Schalter aber ausgegraut sein.
4. Alle anderen Kombinationen sind sauber gerendert: Texturen geladen, Figuren unterscheidbar, Schatten vorhanden.

## Schwerpunkt-Anzeige (CoG)

t/22, t/94, t/458 und t/115 in 0,1er-Schritten abgetastet (`qa/results/visual-cog.json`, Bilder `visual/cog-*.png`, `contact/cog.jpg`):
- Kein Sprung des CoG-Punkts über 8 cm zwischen zwei Abtastpunkten (0 Sprünge bei 194 Abtastungen).
- Die Unterstützungsfläche (Hülle) hat 3 bis 8 Punkte. Der vorbelegte Puffer hat 24 Punkte (`viewer.ts:155–157`), er reicht also.
- Die Warnung „BufferGeometry: Buffer size too small“ trat auch hier nicht auf.

## Mobil (390×844, dpr 3)

`contact/mobile.jpg`, `qa/results/visual-mobile.json`:
- 60,2 FPS, pixelRatio auf 2 begrenzt (Canvas 780×1688). Gemessen auf dem Mac, nicht auf einem echten Handy.
- **Figuren werden im Hochformat am linken Rand abgeschnitten** (t/115 und t/22 in DE und AR). Die Kamera rahmt die Szene für das Querformat.
- AR: Titel und Schritte von t/458 erscheinen auf Englisch, und die Nummer steht verdreht am Satzende („… around the head .2“).

## Studio-Medien

- `apps/web/public/studio/axis_jj_mpfb2_armbar_demo.mp4`: H.264 High, 960×540, 24 fps, 645 kbps, 3,71 s, 89 Frames (`qa/results/ffprobe-armbar.json`). **Starke Doppelbilder/Überblendungen:** In den Standbildern bei 1,8 s und 3,5 s erscheinen Körper und Wandlogo mehrfach (`visual/video-*.png`, `contact/studio-media.jpg`). Vermutung: beim Rendern oder Konvertieren wurden Frames überblendet (Frame-Blending/Motion-Blur).
- Studio-WebPs: 1024×576, je 13–15 KB, sauber.
- 12 Studio-PNGs (8,05 MB) werden nirgends verwendet, landen aber im Build (siehe Bericht).
