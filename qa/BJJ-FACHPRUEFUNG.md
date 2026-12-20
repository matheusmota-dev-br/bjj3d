# Phase 8: BJJ-Fachprüfung

Geprüft wurden die 12 kuratierten Techniken (`data/techniques/*.json`), die Kursliste `WHITE_BELT_COURSE` (`apps/web/src/fundamentalsUi.ts:18–31`), das Quiz (`apps/web/src/quizData.ts`), die Alias-Liste `BJJ_ALIASES` (`packages/data/src/pathfinder.ts:8–33`) und die Einordnung der Aufgabegriffe (`packages/metrics/src/metrics.ts`).

Jede Aussage hat eine Sicherheit: **sicher** (im Code oder in den Daten belegt bzw. allgemein anerkannte Regel), **wahrscheinlich** (verbreitete Lehrmeinung, es gibt aber Varianten), **unsicher** (das musst du entscheiden; die Frage steht am Ende).

Grundsätzlich gilt (sicher): Alle 12 Techniken haben `"reviewed": false` und `"status": "entwurf"`. Die App zeigt sie trotzdem ohne Hinweis als Grundkurs an.

## 1. Vergleich mit den GrappleMap-Originalen

| Technik (App-Name DE) | Transition | GrappleMap-Original (Name: Start → Ende) | Abweichung | Sicherheit |
|---|---|---|---|---|
| Upa Escape (Mount) | t/22 | „upa escape“: mount → suspended butterfly | Die App lehrt den Endpunkt „oben in der Closed Guard des Gegners“. Die Animation endet aber in „suspended butterfly“. `variantNote` erwähnt das, Kurs und Schritt 3 („sauber rollen“) nicht. | sicher |
| Side Control Shrimp Escape | t/387 | „shrimp escape“: side control w/ head&arm vs hip block + neck frame → recovering guard | passt; die Animation endet bei „recovering guard“, die Guard wird erst in t/389 geschlossen | sicher |
| Guard Recovery → Closed Guard | t/389 | „to full guard“: recovering guard → distance closed guard | passt | sicher |
| Back Escape (Seatbelt → Safe) | t/314 | „escape“: straight back w/ seatbelt → safe haven | Der Name ist im Original sehr allgemein. Die Seitenwahl im Text ist fraglich (siehe 2.4). | sicher (Daten) / unsicher (Inhalt) |
| Hip Bump Sweep | t/94 | „hip bump“: distance closed guard → hip bump sweep w/ hand post | Die Animation zeigt nur den Ansatz bis zur Stützhand. Schritt 3 beschreibt den ganzen Sweep bis Mount. `variantNote` nennt das. | sicher |
| Pendulum / Flower Sweep | t/89 | „pendulum sweep start“: distance closed guard → halfway pendulum sweep | Nur die erste Hälfte. Schritt 3 („sauber in Mount kippen“) wird nicht gezeigt. | sicher |
| Armbar-Setup (Closed Guard) | t/92 | **„...“** (kein Name): distance closed guard → arm lock | GrappleMap hat keinen Namen. Die Animation endet beim Setup mit etwa 50° Ellbogenbeugung. Die `note` sagt das ehrlich. | sicher |
| Kimura (Konter gegen Stützhand) | t/101 | „top posts, bottom kimuras“: hip bump sweep w/ hand post → full guard kimura threat | Endet in der Drohposition, nicht im Abschluss. `variantNote` nennt das. | sicher |
| Wechsel zum Triangle Choke | t/74 | „switch to triangle“: spiderweb w/ arms locked and leg control → perpendicular triangle | Der Name passt. Der Einstieg kommt aus dem Spiderweb, nicht aus der Closed Guard. Das ist eher Blau- als Weißgurt-Material für einen ersten Triangle. | sicher (Daten) / wahrscheinlich (Didaktik) |
| Knee Cut / Slice Pass | t/419 | „start knee slice pass“: standing quarter → sliced knee | Nur der Start. Die Perspektive verspricht „Haupt-Pass in Side Control“, die Animation endet bei „sliced knee“. | sicher |
| Armbar aus Knee on Belly | t/458 | „arm bar“: knee on belly vs underhook → arm bar w/ single leg over | Die Perspektive „oben“ heißt „Spinning Armbar aus Knee on Belly“. GrappleMap zeigt einen Armbar mit nur einem Bein über dem Körper. Ob das in deinem Gym „Spinning Armbar“ heißt, ist unklar. **AR-Texte fehlen**, AR zeigt Englisch. | sicher (Daten) / unsicher (Name) |
| Rear Naked Choke (Arm isoliert) | t/115 | „rear naked choke“: back w/ arm trapped → rear naked choke w/ arm trapped | passt | sicher |

Folge für Lernende (sicher): Bei 7 der 12 Techniken beschreibt der letzte Schritt mehr, als die Animation zeigt (22, 94, 89, 92, 101, 419, teils 458). Nur 4 davon haben einen Hinweis (`variantNote` oder `note`).

## 2. Fachliche Aussagen in den Techniktexten

1. **Upa Escape**: Arm und Fuß auf derselben Seite blockieren und diagonal über die Schulter brücken ist Standard. *sicher*. Schritt 1 „Ellbogen eng an den Rippen“ passt ebenfalls. *sicher*.
2. **Shrimp Escape**: Frames an Hals und Hüfte, brücken, dann shrimpen, dann Knie hinein. *sicher*. Der Fehler „bench press mit gestreckten Armen“ ist richtig benannt. *sicher*.
3. **Guard Recovery**: „Erst Hüfte frontal, dann schließen“ ist sinnvoll. *wahrscheinlich*.
4. **Back Escape**: Schritt 2 sagt „Auf die Underhook-Seite kippen“. Die Notiz nennt „zur Würger-Seite drehen“ einen Fehler. Viele Schulen lehren das Gegenteil: Schultern zur Matte auf der Seite des Würgearms (Overhook), weil der untere Arm dann eingeklemmt ist und die Ecke des Würgers wegfällt. *unsicher*, siehe Frage F1.
5. **Hip Bump**: Auslöser „Gegner sitzt aufrecht nach hinten“ ist richtig. *wahrscheinlich*. Der Griff „Overwrap am Ellbogen/Oberarm“ passt zum Ablauf, ist aber nicht die einzige Lehrform; häufig greift die Hand über die Schulter. *wahrscheinlich*.
6. **Kimura**: Ellbogen 90°, Figure-Four, Innenrotation des Oberarms (Hand wandert Richtung Rücken). Das stimmt. *sicher*.
7. **Knee Cut**: Die DE-Notiz sagt „verhindert den Back-Take-Konter“, die EN-Notiz „prevents the underhook counter“. Die beiden Sprachen widersprechen sich. *sicher* (Daten). Fachlich gehören beide Konter zum Knee Cut (der Underhook der Unterseite führt oft zum Back Take). *wahrscheinlich*.
8. **Pendulum/Flower Sweep**: Beide Namen meinen dieselbe Technik. *sicher*. Der Griff „Underhook ums gegenüberliegende Bein“ ist Standard. *sicher*.
9. **Armbar aus Closed Guard**: „Knie eng, Daumen nach oben beim Strecken“ ist richtig. *sicher*. „Kein Slammen erlaubt“ gilt nach IBJJF für alle Gürtel. *sicher*.
10. **RNC**: Druck auf die Halsseiten statt auf die Luftröhre ist Standard. *sicher*. Der Regelhinweis „Kein Neck Crank ohne Würger-Position“ ist unklar formuliert. Nach IBJJF sind Wirbelsäulenhebel ohne Würgeansatz verboten. Wie das bei einem nicht sauber sitzenden RNC (Kieferwürger, „Can Opener“) bewertet wird, entscheidet der Kampfrichter. *unsicher*, siehe F3.
11. **Triangle**: „Winkel schneiden, Knöchel in der Kniekehle, Kopf ziehen“ ist Standard. *sicher*. „bei Jugendlichen ohne Ziehen am Kopf prüfen“: IBJJF hat Einschränkungen für Kinder- und Jugendklassen beim Ziehen am Kopf im Triangle. Für welche Altersklassen genau, kann ich nicht sicher sagen. *unsicher*, siehe F4.
12. **Armbar aus Knee on Belly**: „Mit dem fernen Bein um den Kopf steigen“ ist die übliche Form. *wahrscheinlich*.

Allgemein (sicher): Keine Technik enthält einen Sicherheitshinweis wie „langsam ansetzen, Partner klopft ab, sofort loslassen“, und keine hat ein `risk`-Feld. Bei Hebeln und Würgern für Anfänger halte ich das für wichtig. *wahrscheinlich* (Didaktik).

## 3. Gürtel und Regeln

- Der Kurs heißt „White Belt“, enthält aber 2 Techniken mit `"belt": "blue"`: Triangle (t/74) und Armbar aus Knee on Belly (t/458). *sicher* (Daten). Den Triangle sehe ich als Weißgurt-Grundlage. *wahrscheinlich*.
- Im Reiter „Aufgabegriffe“ steht der **Heel Hook** (t/1216 „honey hole heel hook“) ohne Regelhinweis. Heel Hooks sind für Weißgurte nach IBJJF verboten. *sicher*.
- `rules.asOf` steht bei allen auf „IBJJF 2024 (Orientierung)“. Ob seitdem Regeln geändert wurden, habe ich nicht geprüft. *unsicher*, siehe F5.

## 4. Einordnung der Aufgabegriffe (metrics)

- Die Art (Würger, Schulter, Ellbogen …) wird aus den Tags von Transition, Start- und Endposition übernommen (`metrics.ts:235–238`). Dadurch werden Einstiege als Aufgabegriff gezählt. Beispiele: „bottom turns in“ (771, 773, 776, 777) als Würger, „bottom gets to knees“ (907) als Schulterhebel, „extend arm“ (225) als Ellbogen. *sicher* (Code). Ob einzelne davon fachlich doch Aufgabegriffe sind, habe ich nicht im Bild geprüft.
- „the county“ (44, 349) hat das Tag `sweep`, steht aber als Ellbogenhebel. Den Begriff „the county“ kenne ich nicht. *unsicher*, siehe F6.
- Toe Hold (29) läuft unter „Kniedrehung“ (kneeTwist). Ein Toe Hold greift vor allem Sprunggelenk und Fuß an. *wahrscheinlich*. Es fehlt eine Kategorie Fuß-/Sprunggelenkhebel und eine für Kompressionshebel (Calf Crank t/1198). *sicher* (Code).
- Das DE-Label „Kniedrehung“ für Heel Hook ist ungewohnt. Üblich sind „Heel Hook“ oder „Fersenhebel“. *wahrscheinlich*.
- Diese „tap“-Übergänge haben keine Art und fehlen deshalb im Reiter: 1198 calf crank, 1202 toe hold, 1215 north/south choke, 1223 twister. *sicher* (Daten).

## 5. Pfad-Aliase (`BJJ_ALIASES`)

| Alias | Bewertung | Sicherheit |
|---|---|---|
| 411 = honey hole = saddle = inside sankaku | richtig | sicher |
| rnc = mata leão, juji = armbar, kimura = double wrist lock, bolo = berimbolo, side = 100 kilos/cross side, mount = montada | richtig | sicher |
| darce = brabo | Wird oft gleichgesetzt; manche Schulen meinen mit „Brabo“ die Gi-Variante mit Revers | wahrscheinlich |
| slx = single leg x = ashi garami | SLX ist eine Form der Ashi Garami. Die Gleichsetzung ist zu grob, bei der Suche nach „ashi garami“ kommen also auch andere Ashi-Formen | wahrscheinlich |
| guillotine ↔ front headlock | Front Headlock ist eine Position, Guillotine ein Würger daraus. Für die Suche brauchbar, inhaltlich unscharf | wahrscheinlich |
| heel ↔ outside ashi, 50/50 | Positionen und Aufgabegriff vermischt; für die Suche brauchbar | wahrscheinlich |
| fehlt | americana/keylock/ude garami, ezekiel, cross collar, bow and arrow, north south, kesa gatame/scarf hold, turtle, x-guard, butterfly, lasso, spider | sicher (nicht in der Liste); ob die Suche sie trotzdem über Namen findet, habe ich nur für die in Phase 4 getesteten Begriffe geprüft |
| AR | „مفتاح“ (Hebel) liefert 0 Treffer, „خنق“ 84 | sicher (beobachtet) |

## 6. Grundkurs als Curriculum

- Reihenfolge: Escapes, dann Closed Guard, dann Passing & Finishes. „Erst überleben, dann angreifen“ ist eine gängige Lehrfolge. *wahrscheinlich*.
- Es fehlt ein Block „Positionen und Kontrolle halten“ (Mount, Side Control, Back halten). *wahrscheinlich*.
- Es fehlen häufige Weißgurt-Grundlagen: Elbow-Knee Escape aus Mount, Scissor Sweep, Cross Collar Choke (Gi), Back Take, Technical Standup, Takedown oder Guard Pull. *wahrscheinlich*, Auswahl siehe F7.
- „Geschafft“ (mastered) wird schon nach **einer** richtigen Quizantwort gesetzt. *sicher* (Code). Für Lernerfolg wäre eine Wiederholung mit Abstand sinnvoller. *wahrscheinlich*.
- Im Quiz ist die richtige Antwort in DE bei 12 von 12 Fragen die längste, in EN bei 11 von 12. Man kann ohne Wissen raten. *sicher* (Messung `qa/results/quiz-check.json`). Die Falschantworten sind sonst gut gebaut: Sie stammen aus echten Anfängerfehlern und haben eine Begründung. *sicher*.
- Der Kurs zeigt Gürtel- und Gruppen-Texte nur auf DE/EN/AR; die übrigen 13 Sprachen sehen Deutsch. *sicher* (Code).

## 7. Fragen an dich

- **F1 Back Escape:** Lehrt ihr, zur Seite des Würgearms (Overhook) zu fallen oder zur Underhook-Seite? Die App sagt „Underhook-Seite“ und nennt die Würgerseite einen Fehler.
- **F2 Upa-Endposition:** Reicht der Hinweis „Variante endet in suspended butterfly“, oder soll eine andere GrappleMap-Transition mit Ende in der Closed Guard gesucht werden?
- **F3 RNC-Regeltext:** Soll der Hinweis auf „Neck Crank“ bleiben, und wie genau soll er lauten?
- **F4 Triangle bei Jugendlichen:** Welche Altersklassen betrifft das Verbot, am Kopf zu ziehen? Soll der Hinweis bleiben?
- **F5 Regelstand:** Ist „IBJJF 2024“ noch dein Stand?
- **F6 „the county“ (t/44, t/349):** Kennst du die Technik? Ist sie ein Sweep oder ein Ellbogenhebel?
- **F7 Kursumfang:** Welche Techniken sollen fest in den Weißgurt-Kurs (z. B. Elbow-Knee Escape, Scissor Sweep, Cross Collar Choke)?
- **F8 Armbar aus Knee on Belly:** Nennt ihr das „Spinning Armbar“? Und gehört er in den Weißgurt-Kurs, obwohl die Daten „blue“ sagen?
- **F9 Triangle:** Weißgurt oder Blaugurt? Soll der Einstieg aus der Closed Guard statt aus dem Spiderweb kommen?
