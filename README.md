# my Travelbook

[Designreferenz öffnen](https://vacationplanner-nine.vercel.app) · [Verbindliche UI/UX-Vorgaben](docs/UI_UX_DESIGN_GUIDELINES.md) · [CSS-Tokens](src/tokens.css) · [Technischer Entwurf](docs/ARCHITECTURE.md)

Der erste Projektstand dokumentiert die Benutzeroberfläche der künftigen kollaborativen Reisetagebuch-App. In der Referenz lassen sich Farbwerte kopieren, [App-Logo](docs/reference/mark.svg) und [Schriftzug](docs/reference/wordmark.svg) herunterladen sowie Formulare, Statusmeldungen und Dialoge erproben. Sie enthält keine Benutzerkonten, Reisedaten oder schreibenden Schnittstellen. Alle Beispiele sind flüchtig.

## Lokal starten

Die Referenz nutzt HTML, CSS und JavaScript ohne Laufzeitabhängigkeiten. Der Build benötigt Node.js ab 22. Für den lokalen Webserver eignet sich Python 3.

```sh
node scripts/build.mjs
python3 -m http.server 4182 --bind 127.0.0.1 --directory dist
```

[Lokale Referenz öffnen](http://127.0.0.1:4182). Nach Änderungen erneut bauen und neu laden. Vercel führt denselben Build aus und liefert ausschließlich `dist/` aus. Die Referenz benötigt keine Secrets, Supabase-Migrationen oder externen Schrift- und Bilddienste.

## Tests

`node tests/contrast.mjs` prüft die Farbpaare ohne weitere Pakete. Für den optionalen Browsertest muss Playwright im Node-Suchpfad verfügbar sein. In einer frischen Entwicklungsumgebung kann es mit `npm install --no-save --package-lock=false playwright@1.62.1` und `npx playwright install chromium webkit` eingerichtet werden. Bei laufendem lokalem Server in einem zweiten Terminal ausführen.

```sh
node tests/reference.cjs
# Alternativ mit dem installierten Chromium
CHROMIUM=/usr/bin/chromium node tests/reference.cjs
```

Die Tests prüfen fünf Kapitel, sichtbare Zielgrößen und horizontalen Überlauf in zwölf Fenstergrößen. Weitere Prüfungen betreffen Kopierfeedback, Formatwechsel, Formfehler, Dialoge, Escape, Fokusrückgabe und Downloads.

Version 1.1 bestand die 32 Kontrastprüfungen und den Browsertest in Chromium 156 mit emulierten Fenstergrößen und reduzierter Bewegung. Die Farb- und Markenänderung betrifft nur die öffentliche Referenz. Berechtigungen und Supabase bleiben unverändert. WebKit, echte iPhones, Bildschirmtastatur, Screenreader und der spätere fachliche Ablauf sind noch offen. Das Ergebnis ist kein Nachweis vollständiger WCAG-Konformität.
