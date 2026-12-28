# Architektur von my Travelbook

## App und Dienste

Eine mobile Web-App mit Manifest und Service Worker läuft auf Vercel. Die serverseitige API prüft Supabase-Auth-Sitzungen oder einen Leselink bei jedem Zugriff. Supabase PostgreSQL verwaltet die relationalen Daten mit Row Level Security. Medien liegen in einem privaten Supabase-Storage-Bucket. Nur statische Assets der App gehören in einen gemeinsamen Cache. Geheimnisse bleiben in lokalen Umgebungsvariablen und den jeweiligen Vercel-Umgebungen.

| Bereich | Umsetzung |
| --- | --- |
| Reise | Eine Person besitzt die Reise und verwaltet Einladungen und Widerrufe. Mitglieder arbeiten gleichberechtigt. Folgen ist an eine gültige Freigabe gebunden. Ein Leselink enthält einen zufälligen, widerrufbaren Schlüssel, der im privaten Schema als UUID hinterlegt ist. Der Browser übermittelt ihn im Anfragekörper und hält ihn im URL-Fragment. |
| Tage und Stationen | Lokale SQL-Datumswerte. Mehrere Stationen dürfen denselben Tag berühren. Ein Plan ohne Datum gehört zur Ideenliste. Verschieben ändert Datum und Position unter Erhalt der ID. |
| Plan und Erlebnis | Einträge tragen Autor, Version und Sichtbarkeit. Änderungen vergleichen die gelesene Version innerhalb der Schreiboperation. Bei Konflikten bleibt die Eingabe erhalten. Pro Plan höchstens ein Erlebnis. Aus privaten Plänen erzeugte Entwürfe bleiben bis zur aktiven Veröffentlichung privat. |
| Beiträge | Nur freigegebene, veröffentlichte Erlebnisse in absteigender Veröffentlichungszeit mit getrenntem Erlebnisdatum. Planmedien und Kommentare bleiben an ihrem Ursprung. Feed und Tagebuch verwenden denselben Datensatz. |
| Zugriff | Ein gemeinsamer Sichtbarkeitsfilter schützt Einträge, Suche, Orte, Kartenrahmen, Anhänge und Exporte. Auslieferung privater Dateien über eine geprüfte Route ohne wiederverwendbare öffentliche Adresse. MIME-Typ, Dateisignatur und konfigurierbare Größenlimits prüfen. |
| Karte | Nur erlaubte Punkte berücksichtigen. Längengrade am größten leeren Bogen auftrennen, damit eine Route über den 180. Meridian kurz bleibt. Einzelpunkte zentrieren, bei fehlenden Punkten eine Liste anbieten. |
| Kosten | Währungsprofile für Reise oder Stopp. EUR-Faktor 1. Originalbetrag, Kurs, Eingabewährung, Kursquelle und gerundeter EUR-Betrag pro Position. Dezimalarithmetik und Währungspräzision. Summen über Positionen vor Verknüpfung mit Beteiligten. |
| Offline | Lokale Warteschlange in IndexedDB nach Konto und Reise trennen. Stabile IDs für Entwürfe und Medien erlauben Wiederholungen. Bei Wiederverbindung erneut autorisieren, fehlerhafte Elemente behalten und ausschließlich Entwürfe synchronisieren. |

## Zugriff und Betrieb

Die Edge Function ist für Gastanfragen erreichbar. Sie prüft vorhandene Sitzungstoken über Supabase Auth. Ohne Sitzung erlaubt sie nur Listen- und Dateianfragen mit gültigem Freigabeschlüssel. Die Tabellen im Schema `travelbook` haben RLS ohne öffentliche Leseregeln. Die API autorisiert im Servercode jeden Zugriff einschließlich des Downloads aus dem privaten Bucket. Eintrag und zugehörige Datei müssen zum selben Reisezugang gehören.

Für Schreibvorgänge sperrt PostgreSQL kurz den Reisedatensatz. Jeder Eintrag hat seine eigene Version. Reisedaten werden bei Fensterfokus und alle 25 Sekunden neu geladen. Medien werden bei Bedarf per POST abgerufen. Browser-Caches und Service Worker speichern keine Antworten der API. Der Entzug einer Freigabe sperrt neue Abrufe. Bereits heruntergeladene Kopien bleiben außerhalb der Kontrolle der App.

Die lokale Einrichtung, Dienstkonfiguration und Testbefehle stehen in der [README](../README.md).

## Reproduzierbare Abnahme

1. Zwei Paare bearbeiten je eine eigene Reise. Beide folgen der jeweils anderen Reise. Fremde Schreibzugriffe müssen auch direkt an der API scheitern.
2. Leselink im privaten Browserfenster öffnen, danach widerrufen. Ansichten, alte Medienadressen, Feed und Karte erneut aufrufen.
3. Je einen privaten, gemeinsamen und öffentlichen Plan mit Koordinaten und Anhängen anlegen. Mit allen Rollen prüfen, auch nach Sichtbarkeitswechsel. Kein Plan darf im Feed erscheinen.
4. Übernahme doppelt auslösen. Derselbe Entwurf öffnet sich mit Public als Auswahl. Nach Speichern ohne Veröffentlichung bleibt der Feed leer. Beide Veröffentlichungsstufen separat prüfen.
5. Aus einem privaten Plan einen Beitrag veröffentlichen. Die Planmedien und Kommentare bleiben privat. Zwei parallele Änderungen am selben Eintrag müssen einen Versionskonflikt sichtbar machen.
6. Im Flugmodus einen Schnelleintrag mit Foto anlegen, neu laden und Übertragung zweimal anstoßen. Genau ein unveröffentlichter Entwurf mit einem Foto muss entstehen.
7. Bei 38 THB je EUR 950 THB und 50 EUR erfassen. Erwartet werden 25,00 EUR und 1.900 THB. Vererbung, zwei Stopps mit abweichenden Kursen und spätere Kursänderung testen.
8. Eine reiseweite Ausgabe mit mehreren Beteiligten genau einmal summieren. Direktzugriff eines Beobachters verweigern.
9. Stadtroute, Länderreise, fehlende Punkte und 179° Ost bis 179° West prüfen. Verborgene Punkte dürfen den Kartenausschnitt nicht verändern.
10. Aus einem frischen Checkout mit dokumentierten Variablen und Migrationen lokal starten. Anschließend einen Ort aus dem Feed als eigenständige Idee speichern, ein Album mit ausgewählten Fotos exportieren und den Ausgleich einer gemeinsamen Rechnung prüfen.
