# Architektur von my Travelbook

## App und Dienste

Eine mobile Web-App mit Manifest und Service Worker läuft auf Vercel. Die serverseitige API prüft Supabase-Auth-Sitzungen oder einen Leselink bei jedem Zugriff. Supabase PostgreSQL verwaltet die relationalen Daten mit Row Level Security. Medien liegen in einem privaten Supabase-Storage-Bucket. Nur statische Assets der App gehören in einen gemeinsamen Cache. Geheimnisse bleiben in lokalen Umgebungsvariablen und den jeweiligen Vercel-Umgebungen.

| Bereich | Umsetzung |
| --- | --- |
| Reise | Eine Person besitzt die Reise und verwaltet Einladungen und Widerrufe. Mitglieder arbeiten gleichberechtigt. Folgen ist an eine gültige Freigabe gebunden. Ein Leselink enthält einen zufälligen, widerrufbaren Schlüssel, der im privaten Schema als UUID hinterlegt ist. Der Browser übermittelt ihn im Anfragekörper und hält ihn im URL-Fragment. |
| Tage und Stationen | Lokale SQL-Datumswerte. Mehrere Stationen dürfen denselben Tag berühren. Ideen werden als Einträge ohne Datum gespeichert. Die API übernimmt Titel, Beschreibung und Sichtbarkeit. Neue Travelpläne sind einem Datum zugeordnet. Änderungen erhalten die ID. |
| Plan und Erlebnis | Einträge tragen Autor, Version und Sichtbarkeit. Änderungen vergleichen die gelesene Version innerhalb der Schreiboperation. Bei Konflikten bleibt die Eingabe erhalten. Bei der Übernahme wechselt der Plan in einer Transaktion zum Erlebnisentwurf. Historische Entwürfe mit bestehendem Planverweis werden zusammengeführt. Anhänge und Kommentare bleiben erhalten. Aus privaten Plänen erzeugte Entwürfe bleiben bis zur aktiven Veröffentlichung privat. Planungsarten und Ausgabenkategorien werden je Reise gemeinsam verwaltet. |
| Beiträge | Nur freigegebene, veröffentlichte Erlebnisse in absteigender Veröffentlichungszeit mit getrenntem Erlebnisdatum. Übernommene Kommentare behalten die Freigabe des Plans. Die Medien der Erlebnisansicht sind im Originalformat abrufbar. Feed und Tagebuch verwenden denselben Datensatz. |
| Zugriff | Ein gemeinsamer Sichtbarkeitsfilter schützt Einträge, Suche, Orte, Kartenrahmen, Anhänge und Exporte. Auslieferung privater Dateien über eine geprüfte Route ohne wiederverwendbare öffentliche Adresse. MIME-Typ, Dateisignatur und konfigurierbare Größenlimits prüfen. |
| Karte | Nur erlaubte Punkte berücksichtigen. Längengrade am größten leeren Bogen auftrennen, damit eine Route über den 180. Meridian kurz bleibt. Einzelpunkte zentrieren, bei fehlenden Punkten eine Liste anbieten. |
| Kosten | Währungsprofile für Reise oder Stopp. Frankfurter liefert die zuletzt veröffentlichten Tageskurse zur manuellen Übernahme oder Korrektur. Der gebuchte Kurs bleibt pro Istposition gespeichert. Kosten aus einem Plan oder Erlebnis liegen beim Eintrag und werden im Kostenmonitor mit dessen Titel, Datum und Kategorie angezeigt. Geplante Beträge zählen zur Budgetreservierung. Beim Speichern eines übernommenen Erlebnisentwurfs wechseln sie einmalig zu den Istkosten. Summen und Budgetrest nutzen Dezimalarithmetik. |
| Offline | Lokale Warteschlange in IndexedDB nach Konto und Reise trennen. Stabile IDs für Entwürfe und Medien erlauben Wiederholungen. Bei Wiederverbindung erneut autorisieren, fehlerhafte Elemente behalten und ausschließlich Entwürfe synchronisieren. |

## Benachrichtigungen und Titelbilder

Die Glocke liest Änderungen aus dem privaten Schema beim normalen Aktualisieren der Reiseliste. Die API filtert nach Mitgliedschaft und aktueller Sichtbarkeit des geänderten Eintrags. Der Lesestatus gilt pro Konto und Änderung. Titelbilder liegen im privaten Medien-Bucket und werden nur bei bestehendem Reisezugriff ausgeliefert. Im Browser werden Anhänge und Titelbilder als unveränderte Bytes angezeigt. Der Download verwendet den ursprünglichen Dateinamen, sobald dieser gespeichert ist.

## Zugriff und Betrieb

Die Edge Function ist für Gastanfragen erreichbar. Sie prüft vorhandene Sitzungstoken über Supabase Auth. Ohne Sitzung erlaubt sie nur Listen- und Dateianfragen mit gültigem Freigabeschlüssel. Die Tabellen im Schema `travelbook` haben RLS ohne öffentliche Leseregeln. Die API autorisiert im Servercode jeden Zugriff einschließlich des Downloads aus dem privaten Bucket. Eintrag und zugehörige Datei müssen zum selben Reisezugang gehören.

Für Schreibvorgänge sperrt PostgreSQL kurz den Reisedatensatz. Jeder Eintrag hat seine eigene Version. Reisedaten werden bei Fensterfokus und alle 25 Sekunden neu geladen. Medien werden bei Bedarf per POST abgerufen. Browser-Caches und Service Worker speichern keine Antworten der API. Der Entzug einer Freigabe sperrt neue Abrufe. Bereits heruntergeladene Kopien bleiben außerhalb der Kontrolle der App.

Die lokale Einrichtung, Dienstkonfiguration und Testbefehle stehen in der [README](../README.md).

## Reproduzierbare Abnahme

1. Zwei Paare bearbeiten je eine eigene Reise. Beide folgen der jeweils anderen Reise. Fremde Schreibzugriffe müssen auch direkt an der API scheitern.
2. Leselink im privaten Browserfenster öffnen, danach widerrufen. Ansichten, alte Medienadressen, Feed und Karte erneut aufrufen.
3. Je einen privaten, gemeinsamen und öffentlichen Plan mit Koordinaten und Anhängen anlegen. Mit allen Rollen prüfen, auch nach Sichtbarkeitswechsel. Kein Plan darf im Feed erscheinen.
4. Übernahme doppelt auslösen. Derselbe Entwurf öffnet sich mit Public als Auswahl. Nach der Umwandlung steht die Planung nicht mehr in der Tagesplanung. Der Feed bleibt bis zur Veröffentlichung leer. Beide Veröffentlichungsstufen separat prüfen.
5. Aus einem privaten Plan einen Beitrag veröffentlichen. Vor der Veröffentlichung die übernommenen Anhänge prüfen. Private Kommentare dürfen nach Veröffentlichung für Leser nicht erscheinen. Zwei parallele Änderungen am selben Eintrag müssen einen Versionskonflikt sichtbar machen.
6. Im Flugmodus einen Schnelleintrag mit Foto anlegen, neu laden und Übertragung zweimal anstoßen. Genau ein unveröffentlichter Entwurf mit einem Foto muss entstehen.
7. Bei 38 THB je EUR 950 THB und 50 EUR erfassen. Erwartet werden 25,00 EUR und 1.900 THB. Vererbung, zwei Stopps mit abweichenden Kursen und spätere Kursänderung testen.
8. Eine reiseweite Ausgabe mit mehreren Beteiligten genau einmal summieren. Direktzugriff eines Beobachters verweigern.
9. Stadtroute, Länderreise, fehlende Punkte und 179° Ost bis 179° West prüfen. Verborgene Punkte dürfen den Kartenausschnitt nicht verändern.
10. Aus einem frischen Checkout mit dokumentierten Variablen und Migrationen lokal starten. Anschließend einen Ort aus dem Feed als eigenständige Idee speichern, ein Album mit ausgewählten Fotos exportieren und den Ausgleich einer gemeinsamen Rechnung prüfen.
