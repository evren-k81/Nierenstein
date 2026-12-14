# Lindra

**Dein ruhiger Begleiter bei Anfällen, Attacken und Schüben.**

Lindra ist eine Web-App (PWA) für Menschen mit wiederkehrenden akuten Beschwerden – zum Beispiel
Nierenkoliken, Migräne, Asthma-Anfälle, epileptische Anfälle oder Panikattacken. Sie hilft im
akuten Moment, hält den Verlauf fest und macht daraus einen klaren Bericht für den Arzt.
Alle Daten bleiben verschlüsselt auf dem eigenen Gerät.

> Maturaprojekt · Prototyp. Lindra ist ein Tagebuch und ersetzt keine ärztliche Beratung,
> Diagnose oder Behandlung. Im Notfall: **144**.

## Was Lindra kann

- **Personalisierung:** Beim ersten Start wählst du, welche Anfälle dich betreffen
  (8 vorbereitete Anfallsarten oder eigene). Lindra zeigt danach nur, was du brauchst.
- **Akut-Modus:** Timer, Stärke 1–10, Medikamente per Knopf mit Uhrzeit, eigener Plan zum Abhaken,
  Warnzeichen mit 144 / 1450 und „Stand teilen“ per WhatsApp & Co.
- **Werkzeuge je Anfallsart:** abgedunkelter Bildschirm bei Migräne, Atem-Begleiter bei Panik,
  Anfall-Timer mit 5-Minuten-Alarm bei Epilepsie, Peak-Flow-Ampel bei Asthma,
  Blutzucker mit 15-Minuten-Erinnerung bei Unterzucker.
- **Notfallpass:** ohne PIN erreichbar, mit Erste-Hilfe-Schritten für Helfer und einem
  Anfall-Timer, dessen Aufzeichnung beim nächsten Login ins Tagebuch übernommen wird.
- **Auswertung:** Kalender der letzten 12 Wochen, Monatsbalken, häufigste Beschwerden und Auslöser,
  Muster aus täglichen Werten (Trinken, Schlaf, Stress …), Einnahmetreue der Dauermedikation.
- **Arztbericht als PDF**, direkt am Handy erzeugt und über das Teilen-Menü verschickt.
- **Mehrere Profile** auf einem Gerät, verschlüsselte Sicherung, CSV-Export.
- **Beispieldaten:** „Mit Beispieldaten ausprobieren“ legt ein Demo-Profil an (PIN `1234`).

## Datenschutz

- Kein Server, kein Konto. Alles bleibt im Browser des eigenen Geräts.
- Jedes Profil ist mit **AES-256-GCM** verschlüsselt. Der Schlüssel wird mit
  **PBKDF2-SHA-256 (600.000 Runden, zufälliges Salt)** aus der PIN abgeleitet.
- „Angemeldet bleiben“ speichert einen nicht exportierbaren Schlüssel in IndexedDB.
- Nur der Notfallpass ist ohne PIN lesbar – und nur, wenn er eingeschaltet ist.

## Technik

- Reines JavaScript mit ES-Modulen, **ohne Framework und ohne externe Bibliotheken**
- Eigener PDF-Generator (Helvetica/WinAnsi), eigene SVG-Diagramme
- Service Worker für Offline-Betrieb, installierbar als App (Web App Manifest)
- Datengetriebener Katalog der Anfallsarten in `js/conditions.js`

```
index.html            Startseite, lädt css/app.css und js/app.js
js/app.js             Router, gemeinsamer Sekundentakt für Timer
js/state.js           angemeldetes Profil, Speichern nach jeder Änderung
js/store.js           Profile, Tresor, Notfallpass, Sicherungen, Übernahme alter Daten
js/crypto.js          PBKDF2 + AES-GCM, Schlüssel in IndexedDB
js/conditions.js      Katalog der Anfallsarten und täglichen Einträge
js/domain.js          Statistik, Muster, Einnahmetreue, CSV
js/pdf.js             PDF-Bericht
js/charts.js          Heatmap und Monatsbalken
js/demo.js            Beispielprofil
js/screens/*.js       Onboarding, Login, Heute, Akut-Modus, Verlauf, Auswertung, Verwaltung, Notfallpass
```

## Lokal starten

Jeder statische Webserver genügt, zum Beispiel:

```bash
npx serve .
```

Für die Verschlüsselung braucht der Browser einen sicheren Kontext: `https://` oder `localhost`.
