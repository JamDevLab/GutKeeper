# Statistik in Home Assistant

[English](HOME-ASSISTANT.md) · **Deutsch**

Die GutKeeper-Integration zeigt drei Bilder von deinem Server in einem Home-Assistant-Dashboard: heute, die letzten 7 Tage und die letzten 30 Tage. Sie enthalten Anzahl, Durchschnitt, Bristol-Typ und den letzten Stuhlgang. Blut, Schmerzen, Notizen, Essen und Medikamente sind nicht enthalten.

Nötig sind ein GutKeeper-Server (nicht die serverlose App) und Home Assistant 2026.10 oder neuer. Für Konten mit Ende-zu-Ende-Verschlüsselung geht es nicht, weil der Server deren Einträge nicht lesen kann.

## Einrichten

1. **Auf dem Server erlauben:** `STATS_IMAGES=1` setzen. Mit `compose/all-options.yml` kommt das in die `.env`; bei der kurzen `docker-compose.yml` ergänzt du `STATS_IMAGES: "1"` unter `environment`. Danach den Container neu starten.
2. **Schlüssel erstellen:** in GutKeeper unter *Optionen → Sicherheit* (mit mehreren Konten: *Konto und Sicherheit*) → *Statistik in Home Assistant* → *Zugang erstellen*. Der Schlüssel wird nur einmal angezeigt.
3. **Integration installieren:** den Ordner `custom_components/gutkeeper` aus diesem Repository in den Ordner `custom_components` deiner Home-Assistant-Konfiguration kopieren und Home Assistant neu starten. Sobald die Integration in einem Release enthalten ist, kannst du dieses Repository stattdessen in HACS als benutzerdefiniertes Repository vom Typ *Integration* hinzufügen.
4. **Hinzufügen:** *Einstellungen → Geräte & Dienste → Integration hinzufügen → GutKeeper*. Adresse deines Servers und Schlüssel eintragen.
5. **Karte hinzufügen:** ein Dashboard bearbeiten, die Karte *GutKeeper* hinzufügen und ein Bild auswählen. Sie übernimmt die Farben deines Designs. Die Bilder funktionieren auch in den eingebauten Bildkarten, dort mit dunklem Hintergrund.

Jede Person mit einem GutKeeper-Konto kann einen eigenen Zugang erstellen; die Integration wird dann je Konto einmal hinzugefügt.

## Datenschutz

- **Wer es sehen kann:** Alle, die sich in deinem Home Assistant anmelden können, können die Bilder öffnen, auch wenn die Karte nur in deinem eigenen Dashboard liegt.
- **Was Home Assistant speichert:** Der Zustand der Bild-Entitäten ist der Zeitpunkt des letzten Abrufs, alle 15 Minuten, egal ob sich etwas geändert hat. Anzahl und Typen stehen nicht im Verlauf. Wenn auch die Zeitpunkte wegbleiben sollen, schließe die Entitäten in der `configuration.yaml` aus:

  ```yaml
  recorder:
    exclude:
      entity_globs:
        - image.gutkeeper_*
  ```

- **Der Schlüssel** öffnet nur die Bilder, nicht dein Konto. Der Server speichert nur einen Hash. Home Assistant bewahrt den Schlüssel in seiner Konfiguration auf, er steckt also auch in Home-Assistant-Backups. Ohne HTTPS ist er im Heimnetz lesbar.
- **Sperren** kannst du ihn jederzeit an derselben Stelle in GutKeeper. Auch ein neues Passwort und das Einschalten der Ende-zu-Ende-Verschlüsselung sperren ihn. Home Assistant fragt dann nach einem neuen Schlüssel.

## Wenn etwas nicht klappt

| Meldung | Ursache |
| --- | --- |
| Der Server liefert keine Statistik-Bilder | `STATS_IMAGES=1` fehlt, oder der Server ist zu alt. |
| Der Schlüssel wurde abgelehnt | Der Schlüssel wurde ersetzt oder gesperrt oder nicht vollständig kopiert. |
| Keine Verbindung | Falsche Adresse oder falscher Port, ein selbst signiertes Zertifikat (*SSL-Zertifikat prüfen* ausschalten), oder die Adresse leitet weiter, z. B. von http auf https. Trage die endgültige Adresse ein. |
| Der Tageswechsel stimmt nicht | `TZ` auf dem GutKeeper-Server setzen. |
