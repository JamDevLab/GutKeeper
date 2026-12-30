# Änderungen

[English](CHANGELOG.md) · **Deutsch**

## 1.3.2

- **Mehrere Tabs:** Zwei offene Tabs der App konnten sich gegenseitig Einträge überschreiben. Jetzt geben sie jede Änderung aneinander weiter.
- **Kontowechsel:** Meldete sich in einem zweiten Tab ein anderes Konto an, konnte der erste Tab seine Einträge an dieses Konto senden. Er lädt jetzt stattdessen neu.
- **Einträge nach einem langsamen Start:** Antwortete der verschlüsselte Speicher nicht rechtzeitig, wich die App auf den normalen Browser-Speicher aus, und diese Einträge fehlten beim nächsten Start. Sie werden jetzt übernommen, und die lesbare Kopie wird gelöscht.
- **Alle Daten löschen:** Einträge konnten zurückkommen, wenn noch ein Abgleich lief.
- **Ende-zu-Ende-Verschlüsselung vom Server ausgeschaltet:** Dieses Gerät fragt jetzt nach, bevor es Einträge lesbar sendet. Bis du zustimmst, gleicht es nicht ab.
- **Langsame Verbindungen:** Der erste Abgleich und große Abgleiche haben 60 statt 8 Sekunden Zeit.
- **Server-Backup wiederherstellen:** Große Backups enden nicht mehr mit einer falschen Fehlermeldung, und Fehler nennen die Ursache. Auch Konten, die nur Essen oder Medikamente enthalten, lassen sich wiederherstellen.
- **Vom Server trennen:** „Alles vom Server laden“ geht im Offline-Modus nicht mehr, weil ältere Einträge sonst ohne Hinweis fehlen würden.
- **Backup-Erinnerung:** Sie erscheint auch, wenn nur Essen oder Medikamente eingetragen sind.
- **Import:** Datumsangaben, die es nicht gibt, etwa der 30. Februar, werden abgelehnt.
- **Rückblick:** Nach der Umstellung auf Sommerzeit waren die Balken um einen Tag verschoben.
- **Sperrbildschirm:** Die App dahinter ist nicht mehr mit der Tab-Taste oder einer Vorlesefunktion erreichbar.
- **Sicherheit am Server:** Bei manchen Reverse-Proxys kam ein gefälschter `X-Real-IP`-Kopf an der Prüfung auf das private Netz vorbei. Widersprechen sich `X-Real-IP` und `X-Forwarded-For`, zählt jetzt die öffentliche Adresse. Unverschlüsselte Reste abgebrochener Backups werden beim Start entfernt.

## 1.3.1

- **Reverse Proxy:** Mit `TRUST_PROXY=1` konnte ein Besucher vorgeben, im Heimnetz zu sein, wenn der Proxy seinen Header `X-Real-IP` durchließ, und so die Netzwerkprüfung und die Anmeldesperre umgehen. Jetzt zählt zuerst die Adresse, die der Proxy an `X-Forwarded-For` anhängt. Setzt dein Proxy nur `X-Real-IP`, muss er `X-Forwarded-For` entfernen oder überschreiben.
- **Mit einem Server verbinden:** Einträge, die älter als der Speicherzeitraum des Geräts sind, konnten vor dem Hochladen gelöscht werden, etwa nach dem Trennen und erneuten Verbinden. Sie werden jetzt zuerst hochgeladen.
- **Nachgehende Uhr:** Eine Änderung auf einem Gerät, dessen Uhr hinter der eines anderen lag, konnte verloren gehen. Jetzt gilt immer die letzte Änderung.
- **Ende-zu-Ende-Verschlüsselung ein- oder ausschalten:** Vorher gelöschte Einträge blieben auf anderen Geräten sichtbar. Die anderen Geräte laden jetzt alles neu.
- **Automatische Backups:** Sie laufen auch, wenn nur Essen oder Medikamente eingetragen sind. Verschlüsselte Server-Backups erscheinen erst in der Liste, wenn sie vollständig sind.

## 1.3.0

Aktualisiere den Server und alle Geräte, bevor du Medikamente oder den Einstellungs-Abgleich einschaltest. Ältere Versionen zeigen Medikamente als Essen an.

- **Medikamente** (optional, standardmäßig aus): Einnahmen mit Name und Dosis eintragen, mit Vorschlägen und angehefteten Einträgen. Sie haben im Verlauf eine eigene Ansicht, stehen in der Detailansicht vor einem Stuhl-Eintrag und lassen sich in den PDF-Bericht aufnehmen. JSON-Backups enthalten sie, dazu gibt es eine eigene CSV-Datei.
- **Einstellungen abgleichen** (optional, standardmäßig aus): Schlagwörter, angeheftete Einträge, Ansichtseinstellungen, die Notiz für die Arztpraxis und die PDF-Angaben gelten für alle Geräte eines Kontos. Mit Ende-zu-Ende-Verschlüsselung sind auch diese Daten verschlüsselt. PIN, Fingerabdruck, Backup-Passwort, Darstellung und Sprache bleiben auf dem Gerät.
- **Android-Widgets:** „Neuer Eintrag“ hat Knöpfe für Stuhl, Essen und Medikamente; du wählst je Widget, welche es zeigt. „Statistik“ zeigt heute, den Durchschnitt pro Tag, den letzten Stuhlgang, die durchschnittliche Konsistenz und die letzten 7 Tage als Balken, ebenfalls nach Wahl. Diese Zahlen sind auf dem Startbildschirm auch bei eingeschalteter App-Sperre sichtbar; darauf weist das Widget beim Hinzufügen hin. Später änderst du ein Widget, indem du lange darauf drückst (ab Android 9).
- **Icon-Menü:** Ein langer Druck auf das App-Icon öffnet direkt einen neuen Eintrag, auch in der installierten Web-App (wo das System es unterstützt).
- **Dateien speichern in der Android-App:** Exporte, PDF-Berichte und Server-Backups lassen sich jetzt in einem Ordner deiner Wahl speichern. Bisher öffnete sich nur das Teilen-Menü. Ein abgebrochener Export zählt für die Erinnerung nicht mehr als Backup.
- **Dialoge:** Ein Dialog, der sich direkt nach einem anderen öffnete, konnte sofort wieder zugehen.
- **Geführter Einstieg:** kurzer Überblick über die App, gleich ein Backup einlesen oder einen Server verbinden, Essen und Medikamente in einem Schritt und ein Fortschrittsbalken. Unter *Optionen → Über* lässt er sich noch einmal öffnen.
- **Tippen wird nicht mehr unterbrochen:** Ein Abgleich im Hintergrund konnte die Tastatur schließen, während du eine Notiz geschrieben oder gesucht hast.
- **Trennen von einem Server mit mehreren Konten** (Android-App und serverlose App): Schlagwörter, angeheftete Speisen und die Notiz für die Arztpraxis bleiben dabei erhalten.

## 1.2.1

Sicherheits- und Fehlerkorrekturen. Das Update ist empfohlen, wenn du GutKeeper über http oder mit Ende-zu-Ende-Verschlüsselung nutzt.

- **Schutz vor anderen Web-Apps auf demselben Host:** Über http konnte eine Seite auf einem anderen Port desselben Hosts mit deiner Anmeldung schreibende Anfragen senden, auch „Alle Daten löschen“. Der Server prüft jetzt zusätzlich den `Origin`-Header. Läuft GutKeeper hinter einem Reverse Proxy über http und das Speichern klappt nach dem Update nicht, muss der Proxy den Host-Header samt Port weiterreichen (nginx: `proxy_set_header Host $http_host;`).
- **Ende-zu-Ende-Verschlüsselung ein- oder ausschalten:** Glich ein anderes Gerät in diesem Moment ab, konnte ein Eintrag unverschlüsselt im verschlüsselten Konto landen oder eine Änderung verloren gehen. Der Server erkennt jetzt beides. Hat sich zwischendurch etwas geändert, bittet die App um einen neuen Versuch.
- **Backup wiederherstellen:** Der Verschlüsselungsmodus wird direkt vor dem Ersetzen der Daten noch einmal geprüft.
- **Fehlgeschlagene Anmeldungen:** Die Liste der Fehlversuche ist in der Größe begrenzt, damit wechselnde Benutzernamen den Speicher nicht füllen.

## 1.2.0

- **Kopf des Verlaufs:** Zeitraum und Anzeige (Stuhl / Beides / Essen) sind jetzt Pillen in einer Zeile; jede öffnet eine Auswahl von unten. Die Lupe öffnet die Essenssuche in einer zweiten Zeile und zeigt bei offener Suche einen Pfeil nach oben. Das Zeitfenster für Stuhlgänge nach dem Essen (12, 24 oder 48 h) wählst du in einer eigenen Auswahl statt im Systemmenü.
- **Verlauf nur mit Einträgen:** Die Jahresübersicht mit Heatmap ist aus dem Verlauf entfernt; bei einem ganzen Jahr listet der Verlauf die Einträge, die Auswertung steht in der Statistik.
- **Statistik:** Die Grafik zur Ø-Konsistenz beschriftet alle sieben Typen an der Achse.
- **Rückblick-Bild „Übersicht mit Skala“:** Daten unter den Balken und weniger Zahlen an der linken Skala, damit sie nicht aneinanderstoßen.
- **Android-Bauwerkzeuge:** Abhängigkeiten der Capacitor-CLI (`tar`, `cross-spawn`, `minimatch`) auf Versionen ohne bekannte Sicherheitslücken angehoben; die Capacitor-CLI ist jetzt eine Entwicklungsabhängigkeit. Diese Werkzeuge laufen nur beim Bauen der APK und sind nicht Teil der App.

## 1.1.0

- **Essenssuche im Verlauf:** Eine Lupe neben Stuhl / Beides / Essen klappt ein Suchfeld auf. Es findet Essenseinträge nach Text, auch in Schreibweisen ohne Umlaute (kaese, strasse). Unter „Beides“ zeigt es zusätzlich die Stuhlgänge in den 12, 24 oder 48 Stunden nach dem gefundenen Essen.
- **Notizen für die Arztpraxis:** ein Notizfeld auf der Seite „PDF-Bericht“ für Fragen zum nächsten Termin. Es wird automatisch gespeichert, verschlüsselt und nur auf diesem Gerät, und nie exportiert oder abgeglichen. Beim Erstellen des Berichts wählst du, ob die Notiz auf Seite 1 kommt.
- **Passwort der automatischen Sicherung** (Android-App): „Passwort anzeigen“ zeigt das aktuelle Passwort, bei aktiver App-Sperre nach PIN oder Fingerabdruck. Vor dieser Version gesetzte Passwörter lassen sich nicht anzeigen.
- **Startbildschirm:** dieselben Farben vom Splash bis zur App, kein weißes Aufblitzen.
- **Sprachen:** Unbekannte Browsersprachen bekommen Englisch. Eine neue Sprache braucht nur noch eine Übersetzungsdatei (siehe docs/DEVELOPMENT).
- **Server:** klare zweisprachige Meldung mit `chown`-Hinweis, wenn Daten- oder Sicherungsordner nicht beschreibbar sind, statt eines Stacktraces; eine fehlgeschlagene automatische Sicherung wird einmal am Tag gemeldet.
- **Testversionen:** Eine Debug-APK installiert sich als „GutKeeper Dev“ neben der normalen App und legt ihre automatischen Sicherungen in einen eigenen Ordner.

## 1.0.0

Erste Veröffentlichung.

- **Erfassen** in Sekunden auf einer Seite: Konsistenz (Bristol-Skala), Stuhldrang, Menge, Farbe, Schmerzen, Blut, Schleim, Luft und Notiz mit bearbeitbaren Schlagwörtern; optional **Essen** mit Mahlzeit, Vorschlägen und angehefteten Speisen. Keine Einträge in der Zukunft.
- **Verlauf** mit Filtern, **Jahresübersicht** und **Statistik:** Kennzahlen mit Vergleich zum Zeitraum davor, Anteil normal (Typ 3–4), aufklappbare Kachel „Auffälligkeiten“ mit Sprung in den gefilterten Verlauf, Stuhlgänge pro Tag/Woche, Ø Konsistenz im Verlauf, Tageszeit, Wochentag und Kalender. Ein Tipp auf den schon offenen Tab Verlauf oder Statistik scrollt nach oben. **Rückblick teilen:** ein Bild der letzten 7 Tage, des letzten Monats, des letzten Jahres (52 volle Wochen; jeweils bis gestern, damit nur abgeschlossene Tage zählen) oder eines eigenen Zeitraums in fünf Designs zum Durchwischen (Übersicht, Übersicht mit Skala, Formen, Tageszeit, Kalender), zum Teilen oder als Bild speichern. Das Bild lässt Blut, Schleim, Schmerzen, Farbe, Essen und Notizen weg.
- **PDF-Bericht** direkt im Browser: dieselben Auswertungen in jedem Umfang, Einträge kurz (nur Auffälligkeiten), normal oder ausführlich; optional Name und Geburtsdatum, Essen, Schwarz-Weiß und Passwortschutz (AES-256).
- **Offline-first** mit Abgleich zwischen mehreren Geräten; ältere Einträge werden bei Bedarf live vom Server geladen.
- **Anmeldung und Sicherheit:** Server-Passwort mit Einmal-Code bei der Einrichtung, optional mehrere Konten (Admin, vorläufige Passwörter, Konto löschen), App-Sperre per PIN mit Fingerabdruck/Gesicht, verschlüsselter Gerätespeicher und optionale Ende-zu-Ende-Verschlüsselung. Schutz vor DNS-Rebinding, Beschränkung auf private Netze, Bremse gegen das Durchprobieren von Passwörtern.
- **Backups:** tägliche Server-Backups (optional verschlüsselt), JSON-/CSV-Export und -Import mit Vorschau, Export mit Passwort, Backup-Erinnerung; in der Android-App automatisches Backup in den Dokumente-Ordner (optional mit Passwort).
- **Ohne Server nutzbar** als Web-App oder **Android-App (APK)**; die App lässt sich mit einem Server verbinden (auch über http im Heimnetz). In der Android-App lässt sich das Icon auf dem Startbildschirm wechseln.
- **Acht eingebaute Icons** (`APP_ICON`): Bristol, Kranz, Wächter, Wappen, Klassisch, Schild, Liste und Tagebuch, alle auf Bristol-Grün; Wächter, Wappen, Schild, Liste und Tagebuch verraten auf dem Startbildschirm nichts. In der Android-App sind alle umschaltbar.
- **Geführter Einstieg** beim ersten Start (abschaltbar mit `ONBOARDING=0`).
- **Einstellungen in `data/settings.json`:** Mahlzeit-Zeiten, Zahl der Essensvorschläge, Farbtöne der Stuhlfarben, vorgegebene Notiz-Schlagwörter und angeheftete Speisen.
- **Deutsch und Englisch**, Hell-/Dunkelmodus, angepasste Darstellung für Tablet und Desktop.
- **Betrieb:** Docker-Image für amd64 und arm64 auf ghcr.io (gehärteter Container), kurze `docker-compose.yml` mit den wichtigsten Einstellungen und Vorlagen in `compose/` (auch mit allen Optionen), Server-Log und Admin-CLI auf Deutsch und Englisch, Werkzeuge zum Bauen der serverlosen Version und der APK, Tests für Server, Verschlüsselung und Oberfläche.
- **Dokumentation** auf Englisch und Deutsch: kurze README, Details in `docs/` (Installation, Konfiguration, Daten und Sicherheit, Entwicklung).
