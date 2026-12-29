# my Travelbook · Designvorgaben

Diese Regeln gelten für jede Oberfläche und jede spätere Änderung. Prüfe zuerst, welche Komponenten die Aufgabe bereits lösen. Halte neue Varianten, Tokens und Prüfungen hier fest. Webstandards, die Apple Human Interface Guidelines und WCAG 2.2 AA sind die Orientierung. Die Abnahme erfordert eigene Tests.

## Unterwegs mit einer Hand

Reisegruppen planen zusammen und halten Erinnerungen mit dem Smartphone fest. Beobachter lesen ausgewählte Inhalte über einen Link oder folgen einer Reise. Dieselbe Person kann je Reise eine andere Rolle haben. Die Reiseübersicht zeigt das Titelbild auf der jeweiligen Reisekarte. Die Reiseansichten beginnen direkt mit ihren Inhalten. Die Tagesansicht zeigt Planung und Erlebnisse. Das Glühbirnensymbol neben dem Datum führt zu den Ideen. Kosten und Zugänge gehören in eigene Bereiche. Der Feed zeigt die neuesten Veröffentlichungen zuerst und unterscheidet Erlebnis- und Veröffentlichungsdatum.

- Die Reiseansicht hat eine feste untere Navigation mit Newsfeed, Tage, Erstellen, Karte und Kostenmonitor. Erstellen klappt die Auswahl my Travelplan, my Traveldiary oder Ausgabe nach oben auf. Leser sehen Newsfeed, Tage und Karte. Über Tage und die Glühbirne lassen sich Ideen öffnen und anlegen. Das Ideenformular speichert Titel, Beschreibung und „Teilen mit“. Ideen werden ohne Datum gespeichert. Stopps liegen unter Karte und die Chronik unter Newsfeed. Das Logo führt zur Übersicht. Glocke, Einstellungen und Abmelden stehen oben rechts. Eine cyanfarbene Markierung gleitet in der abgerundeten Leiste zum gewählten Ziel. Bei offenem Menü markiert sie nur Erstellen. Nach dem Schließen kehrt sie zum aktuellen Bereich zurück. Der aktuelle Bereich behält `aria-current`. Bei reduzierter Bewegung springt die Markierung direkt zum Ziel.
- Verwende pro Ansicht eine Hauptaktion. Halte sie in Daumenreichweite und zeige nach dem Speichern den neuen Zustand. Ein Reiseentwurf bleibt beim Wechsel der Ansicht und beim Neuladen desselben Browser-Tabs erhalten. Beim Speichern zeigt ein Ring mit App-Logo den laufenden Vorgang und nach erfolgreichem Erstellen 100 Prozent mit animierter Bestätigung. Gesten ergänzen sichtbare Tasten.
- Zeige Gästen nur freigegebene Inhalte. Blende Kosten und Bearbeitung für Leser vollständig aus. Nur der Ersteller verwaltet Zugänge. Entziehe widerrufenen Inhalten auch die Anzeige in Suche, Karte, Vorschauen und Export. Die API prüft jede Berechtigung erneut.
- Neue Pläne starten mit „Mitreisende“. Erkläre „Public“ als „Alle mit Lesefreigabe“. „Als erlebt übernehmen“ öffnet einen Entwurf mit Public als Vorauswahl. Nach erfolgreicher Übernahme erscheint der Eintrag als Erlebnis und entfällt in der Planung. Übernommene Kommentare behalten ihre Freigabe. Prüfe Anhänge vor der Veröffentlichung. Zeige vor dem Veröffentlichen Text, Links und die tatsächlich ausgewählten Medien. Der Offline-Hinweis nennt ausdrücklich „Entwurf“. Synchronisation und Highlight-Markierung veröffentlichen nichts.
- Zeige Datum und Geld im deutschen Format. Verwende lokale Kalendertage ohne Zeitzonenverschiebung. Im Währungsfeld sind Code und ausgeschriebener Name durchsuchbar. Die ausgewählte Währung erscheint als Kürzel. Beim Einrichten zeigt die App beim Kursvorschlag Quelle und Datum an. Pläne, Erlebnisse und Ausgaben verwenden dieselbe Kategorienliste je Reise. Der Kostenmonitor zeigt bei Währungsumrechnung Originalbetrag und EUR-Wert. Geplante Kosten sind separat beschriftet und werden erst als Istkosten gezählt, wenn sie als Erlebnis oder als eigenständige Ausgabe gespeichert sind. Bei mehreren Reisewährungen hilft „Währung zum Stopp“ bei der Zuordnung.

## Markenauftritt

Verwende das [App-Logo](reference/mark.svg) und den [Schriftzug](reference/wordmark.svg) auf der dunklen Primärfläche. Die beiden transparenten SVGs folgen den bereitgestellten Vorlagen. Das aufgeschlagene Buch trägt einen cyanfarbenen Standortmarker und ein pinkes Lesezeichen. Der Schriftzug „my Travelbook“ endet mit einem pinken Standortmarker. Die SVGs enthalten eigene Farbwerte für den unabhängigen Download. Bei Änderungen der Markentokens beide Dateien abgleichen.

Das Logo steht einzeln als Favicon oder links neben dem Schriftzug. Beide Elemente proportional skalieren. Bei gemeinsamer Verwendung den Namen „my Travelbook“ einmal als Alternativtext ausgeben. Die Referenz bietet die Dateien unter „Farben“ zum Download an.

## Farbe und Typografie

[Die CSS-Variablen](../src/tokens.css) bestimmen die Farben der Oberfläche. Verwende die semantischen Aliase für ihre jeweiligen Aufgaben. Prüfe nach Änderungen die Kontraste erneut.

| Markentoken | Wert | Verwendung |
| --- | --- | --- |
| `--primary` | #020306 | Primärfarbe für Hintergrund, Navigation und Schrift auf Cyan. Aliase `--bg` und `--ink` |
| `--secondary` | #7CE6FC | Sekundärfarbe für Hauptaktionen, aktive Navigation, Fokus und Informationen. Aliase `--active` und `--info` |
| `--highlight` | #FC36BE | Pink für ausgewählte Akzente wie den Versionspunkt und die Linie unter dem aktiven Kapitel |

| Ergänzende Tokens | Wert | Verwendung |
| --- | --- | --- |
| `--surface`, `--raised`, `--hover` | #0E1117, #171C24, #202732 | Gruppen, Dialoge, Zeigerzustand |
| `--line`, `--control` | #2B333E, #758B99 | Dekorative Trennung bzw. erkennbare Feldgrenzen |
| `--text`, `--muted` | #FEFEFE, #AEC1CE | Inhalte bzw. Zusatzangaben auf dunklen Flächen |
| `--success`, `--warning`, `--error` | #77DFB0, #FFCE80, #FF9898 | Status mit Symbol und erklärendem Text |

Fließtext braucht mindestens 4,5 zu 1, große Schrift und erforderliche grafische Grenzen mindestens 3 zu 1. Cyan auf der Primärfarbe erreicht 14,32 zu 1 und Pink 6,30 zu 1. Beschrifte cyanfarbene und pinke Flächen mit der dunklen Primärfarbe. Platziere Text über Fotos nur auf geprüftem, ausreichend dunklem Untergrund. Ein Fokusrahmen mit 3px Abstand muss sich auch von der Umgebung abheben.

`--font` nutzt die Systemschrift mit Apple- und Windows-Fallbacks. Verwende relative Größen und erlaube Zoom. Titel (`--title`) 28–36px, Abschnitte (`--section`) 20–24px, Kartentitel (`--card`) 18px, Text und Eingaben (`--body`) 16px, Labels 14px, Metadaten 13px jeweils bei Standardschriftgröße. Titel mit 1,2-facher, Lesetext mit 1,5-facher Zeilenhöhe. Begrenze längere Texte auf etwa 65 Zeichen pro Zeile.

## Layout und Bewegung

- `--s1/2/3/4/6/8/12/16` bilden 4, 8, 12, 16, 24, 32, 48, 64px ab. Beginne mit 16px Seitenrand. Gib Abschnitten 24–32px Abstand. Halte verbundene Felder enger zusammen. Vermeide Karten in Karten.
- Eine Spalte ab 320px. Bei `--tablet` (48rem) können zusammengehörige Felder nebeneinanderstehen. Bei `--desktop` (64rem) sind ergänzende Spalten möglich. CSS-Medienabfragen verwenden diese beiden Werte direkt, da Custom Properties in Abfragen nicht aufgelöst werden.
- Nutze dynamische Viewporthöhen, Safe-Area-Inset und Abstand für die Navigation. Formulare sind bei offener Tastatur scrollbar. Fixierte Elemente dürfen weder Fokus noch letzte Aktion verdecken. Normale Inhalte umbrechen lassen, nur intrinsisch breite Inhalte wie Tabellen separat scrollen.
- Radien folgen `--small/field/radius/sheet` (8/12/16/24px). `--shadow` ist für schwebende Flächen reserviert. Ebenen für Navigation, Dialog und Meldung sind 10, 20 und 30. Native modale Dialoge liegen im Top Layer und benötigen eigene Fehlermeldungen.
- Tasten reagieren nach `--press` (100ms), Auswahl, Fokus und Schritte nach `--ease` (160ms). Dialoge öffnen mit `--enter` (220ms), Sheets mit `--slide` (260ms). Beim Eintritt abbremsen, beim Schließen beschleunigen. Bevorzuge Opazität und kurze Verschiebungen. Bei reduzierter Bewegung entfallen Übergänge und automatisches Scrollen.

## Komponentenvertrag

| Komponente | Verhalten und Abnahme |
| --- | --- |
| Primär-, Sekundär-, Symbol- und Löschbutton | Cyan mit dunkler Beschriftung, dezente Sekundärfläche, zugänglicher Name bei Symbolen, eindeutige rote Löschaktion mit Bestätigung. Mindestens 44 × 44px für wichtige Ziele. |
| Navigation, Karten und Badges | Semantische Links und Überschriften, präzise Ziele. Keine verschachtelten Buttons. Status wie „Nur ich“, „Entwurf“ oder „Veröffentlicht“ lesbar ausschreiben. |
| Eingabe, Auswahl, Checkbox, Switch | Dauerhafte Labels, Pflichtfelder und optionale Angaben kennzeichnen. Native Eingabetypen bevorzugen. Hilfen und konkrete Fehler über aria-describedby verbinden. Ein Switch wirkt sofort. |
| Dialog und Bottom Sheet | Gleicher Inhalt in angepasster Größe. Titel zuordnen, Fokus hinein und nach Schließen zurück führen. Escape, sichtbares Schließen, Schutz ungespeicherter Änderungen und erreichbare Tastaturaktionen prüfen. |
| Tooltip und Toast | Hilfen bei Fokus und Hover anbieten, auf Touch erreichbar halten. Erfolg mit role=status melden. Handlungsrelevante Fehler sichtbar lassen und Wiederholung anbieten. |
| Laden und Leerzustand | Größe für Medien vorhalten, lazy loading abseits des sichtbaren Bereichs. Skeleton nur bei spürbarer Wartezeit. Leere Listen erklären und bei Berechtigung die erste Aktion anbieten. |
| Tabelle, Diagramm und Karte | Einheiten und Summen beschriften. Daten als Textliste zugänglich machen. Marker für Station, Plan und Erlebnis durch Form oder Symbol unterscheiden. Nur sichtbare Koordinaten für Ausschnitt und Route verwenden. |
| Eintragseditor und Medien | Plan, Entwurf und Beitrag sprachlich unterscheiden. Einzelne Uploads mit Status, Entfernen und erneutem Versuch. Ein Tipp auf den Anhang öffnet die Vollbildvorschau. Das Symbol oben rechts sichert die Datei im Originalformat. Alte Version bei Konflikten zur Prüfung erhalten. |

Alle interaktiven Varianten benötigen Standard-, Hover-, Tastaturfokus-, Druck-, Auswahl-, Lade-, Fehler- und deaktivierte Zustände, soweit anwendbar. Deaktivierung begründen, Mehrfachübertragung verhindern und Eingaben bei Fehlern erhalten. Komplexe Schritte zeigen Fortschritt und erlauben Rückkehr. Offline, ausstehend, fehlgeschlagen und erfolgreich synchronisiert müssen unterscheidbar sein. Bei fehlender Berechtigung sichere Rückkehr anbieten.

## Checkliste vor jeder UI-Freigabe

1. Prüfe Hoch- und Querformat, lange Namen, leere und umfangreiche Listen, langsame Medien und 200 % Zoom. Testgrößen in CSS-Pixeln sind 320 × 568, 375 × 812, 390 × 844, 393 × 852, 402 × 874, 430 × 932, 768 × 1024 und 1440 × 900.
2. Prüfe Ausrichtung, Abstände, Kontrast, Touch-Ziele, Safe Areas, Bildschirmtastatur, abgeschnittene Inhalte, Layoutsprünge und Scrollen. Vergleiche Screenshots in Chromium und WebKit, soweit verfügbar.
3. Durchlaufe alle Aktionen mit Tastatur und Touch. Prüfe Fokusreihenfolge, Dialoge, Fehleransagen, sinnvolle Alternativtexte und reduzierte Bewegung. Kontrolliere bei Änderungen die Interaktionszeit und die Menge geladener Daten.
4. Teste Eigentümer, Mitreisende, Beobachter und Gast separat. Prüfe Verbindungsverlust, Wiederholung, parallele Änderungen, Rollenwechsel und Widerruf auch über direkte API-Aufrufe.
5. Dokumentiere Browser, Maße, Befunde und offene Prüfungen. Trenne Emulation von echten iPhone-Tests. Ein automatischer Test allein belegt keine WCAG-Konformität.

## Implementierter Stand der Referenz

Die [interaktive Dokumentation](reference/index.html) zeigt fünf Kapitel. Ihre Kapitelnavigation ist eine Dokumentnavigation, die mobile App hat eine eigene Hauptnavigation. Das Bild der Alpen dient als dekoratives Titelbild der Dokumentation. Die Symbole folgen einem 24er-Raster mit abgerundeten Linienenden.

- `.wrap` begrenzt die Dokumentation auf 1120px. `.swatches` und `.caption` gruppieren Farbfelder mit Wert und Kopieraktion. `.switch` bezeichnet hier eine segmentierte Einfachauswahl mit aria-pressed.
- `.btn`, `.primary` und `.danger` bilden sekundäre, primäre und destruktive Aktionen ab. `.panel`, `.fields` und `.check` gruppieren zusammengehörige native Eingaben. `.badges` zeigt den Übertragungsstatus.
- Das native `dialog` erscheint unten auf dem Telefon und zentriert ab 36rem. `#notice` meldet kurze Bestätigungen, `#hint` hält Eingabefehler am Feld sichtbar. Die beispielhaften Interaktionen in [guide.js](reference/guide.js) ändern ausschließlich die aktuelle Darstellung.
- [guide.css](reference/guide.css) enthält die Darstellung dieser Beispiele. Die Tokenwerte stammen aus der gemeinsamen CSS-Datei.

Der Komponentenvertrag beschreibt zusätzlich die für die App erforderlichen Elemente. Die Beispiele der Referenz bilden daraus eine Auswahl.

## App und Testabdeckung

Die App verwendet die zentralen Tokens in `src/tokens.css` und die Regeln in `src/app.css`. `src/ui.jsx` enthält die gemeinsamen Schaltflächen, Formularfelder, Dialoge, Medien, Fehler- und Leerzustände. Die untere Navigation bleibt auch bei breiten Ansichten fixiert. Der Kostenmonitor gruppiert Istkosten nach Tag und Kategorie mit Teilsummen. Das optionale Kreisdiagramm zeigt Istkosten, verplantes Budget und verfügbares Budget. Die Legende gibt alle Werte als Text aus.

Im Chromium-Test werden Anmeldung, Reiseformular, Tagesansicht und Kosten in den acht vorgegebenen Größen und zusätzlich bei 844 × 390 auf horizontalen Überlauf geprüft. Der Chromium-Test prüft auch die Toolbar, das Erstellen-Menü und das Ideenformular in diesen Größen, einschließlich der einzelnen Hervorhebung und des Schließens mit Escape. Die Sitzungen sind simuliert, die PostgreSQL-Datenbank ist lokal und flüchtig. Der Leselink zeigt keine Kosten. Der Test der Designreferenz umfasst zwölf Größen, Tastatur, Fokusrückgabe und Downloads. WebKit, echte iPhones, Bildschirmtastatur und Screenreader sind separat zu prüfen.
