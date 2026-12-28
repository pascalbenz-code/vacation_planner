# my Travelbook

[App](https://vacationplanner-nine.vercel.app/) · [Designreferenz](https://vacationplanner-nine.vercel.app/design/) · [UI-Vorgaben](docs/UI_UX_DESIGN_GUIDELINES.md) · [Architektur und Abnahme](docs/ARCHITECTURE.md)

Mit my Travelbook planen Reisegruppen ihre Tage, dokumentieren Erlebnisse und rechnen Ausgaben in EUR ab. Die App verwendet React und Vite auf Vercel. Supabase stellt Auth, PostgreSQL, den privaten Medienspeicher und die Edge Function `travelbook` bereit. Leaflet lädt Kartenkacheln von OpenStreetMap.

## Einstieg

1. Konto anlegen, die Adresse per E-Mail bestätigen und anmelden. Beim Anlegen einer Reise gilt die Richtung „1 EUR = X Einheiten der Landeswährung“.
2. Unter „Teilen“ fügt der Ersteller registrierte Personen anhand der bestätigten E-Mail direkt hinzu. Sie sehen die Reise in ihrer Übersicht. Es wird keine Einladung per E-Mail verschickt.
3. Der Leselink zeigt ausschließlich öffentliche Inhalte. Angemeldete Leser können der Reise folgen. Ein Widerruf entfernt auch die darüber erteilten Lesezugänge.
4. Über „Als erlebt übernehmen“ wird der Plan zum Entwurf mit Anhängen, Kommentaren und geplanten Kosten. Beim Speichern als Erlebnis werden die Kosten als Istkosten erfasst. „Veröffentlichen“ gibt das Erlebnis für die ausgewählte Gruppe frei.
5. Für Offline-Einträge die App einmal online öffnen. Der Service Worker speichert die App-Hülle. IndexedDB hält je Konto die Reiseliste mit Zeiträumen sowie ausstehende Schnelleinträge und Fotos vor. Zum Synchronisieren die App mit Internetzugang öffnen. Vor dem Löschen von Browserdaten alle Entwürfe übertragen.
6. Unter „Chronik“ lassen sich Alben über den Druckdialog als PDF sichern. Eine exportierte Datei bleibt nach Widerruf eines Leselinks außerhalb der App verfügbar.

## Lokale Einrichtung

Benötigt werden Node.js 24 mit npm und für eine eigene lokale Supabase-Instanz Docker und die Supabase CLI. Im Projektverzeichnis ausführen.

```sh
npm ci
supabase start
supabase status
cp .env.example .env.local
```

Die lokale API-URL und den öffentlichen Publishable Key aus der Statusausgabe in `.env.local` eintragen. Das Projekt verwendet das Schema `travelbook`. Die Datei `supabase/migrations/20261227181347_travelbook.sql` beschreibt die bereits in Produktion registrierte Migration. Ein neues lokales Projekt erhält das Schema beim ersten Start. In Produktion werden nur neue Migrationsversionen angewendet. Der Kursvorschlag nutzt den zuletzt veröffentlichten Frankfurter-Tageskurs. Bei einer Störung bleibt die manuelle Kurseingabe möglich.

In zwei Terminals die Function und die App starten.

```sh
supabase functions serve travelbook
```

```sh
npm run dev
```

[Lokale App](http://127.0.0.1:5173/). Für die Offline-Funktionen den Produktionsbuild mit `npm run build` und `npm run preview -- --port 4210` verwenden. Die Designreferenz liegt im Build unter `/design/`.

## Tests mit isolierten Daten

`npm test` startet die Kontrasttests und die Datenbank-, Karten-, Berechtigungs- und Geldtests. PGlite verwendet temporäre In-Memory-Datenbanken. Der ergänzende Test `node tests/edge.mjs` benötigt Deno 2 und prüft die HTTP-Verarbeitung mit lokalem Auth- und Storage-Ersatz sowie dem PostgreSQL-Treiber. Über `DENO` lässt sich ein eigener Binärpfad setzen.

Bei laufender Build-Vorschau auf Port 4210 und installiertem Chromium ausführen.

```sh
CHROMIUM=/usr/bin/chromium node tests/browser.js
CHROMIUM=/usr/bin/chromium GUIDE_URL=http://127.0.0.1:4210/design/ node tests/reference.cjs
CHROMIUM=/usr/bin/chromium node tests/service-worker.js
```

Der App-Browsertest fängt Supabase-Anfragen ab und verwendet vier lokale Testkonten. Er prüft unter anderem die Erfassung bei Verbindungsverlust. Die Kartenkacheln bleiben im Test deaktiviert. Der Referenztest prüft fünf Kapitel in zwölf Fenstergrößen und läuft bei installiertem Playwright-WebKit auch damit.

## Betrieb

- Vercel baut mit `npm run build` nach `dist/`. `VITE_SUPABASE_URL` und `VITE_SUPABASE_PUBLISHABLE_KEY` sind öffentliche Frontend-Konfiguration. Bei Projektwechsel auch die Content Security Policy in `vercel.json` und die zulässigen Auth-Weiterleitungen anpassen.
- Für Supabase Auth ist `https://vacationplanner-nine.vercel.app/` die öffentliche Zieladresse. Vercel leitet die frühere Domain `vacationplanner-pascal-benz-code.vercel.app` per HTTP 307 auf die öffentliche App weiter, damit Bestätigungslinks mit dem früheren Ziel die App erreichen.
- Die Edge Function nutzt die von Supabase bereitgestellten Variablen `SUPABASE_URL`, `SUPABASE_DB_URL` und `SUPABASE_SERVICE_ROLE_KEY`. Administrative Schlüssel gehören ausschließlich auf den Server. Die Function prüft den Benutzer mit Auth oder validiert den Leselink selbst. RLS und fehlende Schema-Rechte sperren direkte Zugriffe.
- `IMAGE_MB` und `VIDEO_MB` begrenzen Dateien standardmäßig auf 10 bzw. 32 MiB. `MEDIA_TYPES` kann die erlaubten MIME-Typen als kommagetrennte Teilmenge von JPEG, PNG, WebP, MP4 und WebM einschränken. Die Plattformlimits gelten zusätzlich.
- Die App lädt Änderungen bei Fokus und während der Nutzung alle 25 Sekunden. Schreibzugriffe prüfen die Version. Bei einem Konflikt eigene Texte vor dem Neuladen sichern.
- Beim Öffnen lädt der Service Worker die aktuelle Startseite vom Server. Ohne Verbindung verwendet er die gespeicherte Version. Ein App-Update kann bei geöffneten Tabs aktiviert werden. Die Tabs laden ihre Oberfläche bei der nächsten Navigation neu.
- Vor breiter Nutzung die Zustellung der Bestätigungsmails, die Weiterleitungs-URL und die Kontingente des E-Mail-Anbieters und des Kartendienstes prüfen. Die automatisierten Tests verwenden keine echten Postfächer.
