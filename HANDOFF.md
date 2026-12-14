# Lindra – Übergabe für die Weiterentwicklung

## Worum es geht
Lindra ist aus dem „Nierenstein-Tagebuch“ entstanden (eine Anfallsart, eine Person) und ist jetzt
eine personalisierte Web-App für viele Anfallsarten mit Profilen, PIN und Verschlüsselung.
Zielgruppe: Erwachsene, Nutzung am Handy, alles auf Deutsch (Österreich).
Die App ersetzt keinen Arzt: keine Dosierungen, keine Diagnosen.

Design: schlicht und hell, immer im hellen Modus. Warmes Off-White, weiße Karten mit weichem
Schatten, eingefärbte Knöpfe, eine Schrift (Figtree). Jede Anfallsart hat eine eigene Akzentfarbe
(`--c` / `--cs`), gesetzt über `condStyle()`. Ausnahme: Migräne-Akutmodus abgedunkelt (`.dim`).

## Aufbau
Keine Abhängigkeiten, kein Build-Schritt. ES-Module, jeder Bildschirm exportiert `render(root, sub, extra)`.

| Datei | Aufgabe |
|---|---|
| `js/app.js` | Hash-Router (`#/heute`, `#/anfall`, `#/verlauf[/<id>[/fertig]]`, `#/verlauf/neu/<cond>`, `#/auswertung/<cond>`, `#/einstellungen/<seite>`, `#/notfall/<profil>[/timer]`, `#/login`, `#/start[/neu]`), Sekundentakt für alle Elemente mit `data-clock`, `data-mmss`, `data-ago`, `data-countdown`, `data-seizure` |
| `js/state.js` | `S = {id, key, p}`; jede Änderung über `commit(fn)` → verschlüsseln, speichern, neu zeichnen |
| `js/store.js` | localStorage-Schlüssel (siehe unten), Profile anlegen/entsperren, Notfallpass, Sicherung, Altdaten |
| `js/crypto.js` | PBKDF2-SHA-256 (600.000 Runden) → AES-256-GCM, Profil-ID als Additional Data; „angemeldet bleiben“ = CryptoKey in IndexedDB |
| `js/conditions.js` | Katalog `CONDITIONS` (8 Arten), `TRACKERS`, eigene Arten über `customCondition()` |
| `js/domain.js` | `stats`, `topCounts`, `freeDays`, `patterns` (Muster), `adherence`, CSV |
| `js/pdf.js` | PDF-Bericht ohne Bibliothek (Helvetica/WinAnsi, Seitenumbrüche) |
| `js/charts.js` | Heatmap (12 Wochen), Monatsbalken (SVG) |
| `js/demo.js` | Beispielprofil mit erfundenen Daten (`p.demo = true`, PIN 1234) |
| `js/screens/` | `onboarding`, `login`, `home`, `live`, `history`, `insights`, `settings`, `emergency` |

## Speicher (localStorage)
| Schlüssel | Inhalt |
|---|---|
| `lindra.profiles` | `[{id, name, color}]` – wer sich anmelden kann (keine Gesundheitsdaten) |
| `lindra.v.<id>` | `{v, salt, iter, iv, ct}` – das verschlüsselte Profil |
| `lindra.sos.<id>` | Notfallpass, absichtlich lesbar, nur wenn eingeschaltet |
| `lindra.pending.<id>` | vom Helfer-Timer aufgezeichnete Anfälle, bis zum nächsten Login |
| `lindra.lock.<id>` | Zähler für falsche PINs (ab 5: 30 s Pause) |
| `lindra.last`, `lindra.remember`, `lindra.helper` | zuletzt genutztes Profil, Vorliebe, laufender Helfer-Timer |

Entschlüsseltes Profil:
`{v, name, color, createdAt, conditions[], custom[], trackers[], plans{cond:{steps,meds}}, meds[] (Dauermedikation mit slots), goals{waterMl, peakflowBest}, episodes{id:{id, cond, start, end, intensity, location, symptoms[], triggers[], helped, note, log[]}}, active (laufender Anfall), daily{"YYYY-MM-DD":{water, sleep, stress, peakflow, cycle, meds{"<medId>@<slot>":ms}}}, questions{cond}, sos{...}, demo?}`

`log`-Einträge: `{t, type:"intensity"|"med"|"step"|"sym"|"note"|"measure"|"tool", v?, text?, step?, key?}`.

## Übernahme des alten Nierenstein-Tagebuchs
Liegt beim ersten Start `nierenstein-v1` im Speicher (gleiche Adresse), bietet das Onboarding die
Übernahme an (`store.applyLegacy`): Koliken → Episoden der Art `kidney`, Trinktage → `daily.water`,
Plan, laufende Kolik und Arztfragen werden mitgenommen. Die alten, unverschlüsselten Daten werden erst
gelöscht, nachdem das verschlüsselte Profil erfolgreich zurückgelesen wurde. Alte Sicherungsdateien
lassen sich unter Verwaltung → Daten & Sicherung importieren.

## Neue Anfallsart hinzufügen
Einen Eintrag in `CONDITIONS` ergänzen: Name, Hinweis, Wort („Attacke“), Formulierung zum Teilen,
Icon (`js/icons.js`), Farben, `intensity` (oder `null`), Orte, Beschwerden, rote Beschwerden mit
Warntext, Auslöser, Standard-Plan, Warnzeichen, Helfer-Schritte, tägliche Einträge und optional ein
Werkzeug (`dim`, `breathing`, `seizure`, `peakflow`, `glucose`). Sonst ist kein Code nötig.

## Testen
- Lokal: Vorschau „tagebuch“ aus `.claude/launch.json` (Node-Server auf Port 5173).
  Für getrennte Testdaten `http://127.0.0.1:5173` statt `localhost` nutzen (eigener Speicher).
- „Mit Beispieldaten ausprobieren“ im Willkommensbildschirm füllt Auswertung, Muster und PDF.

## Offene Punkte / Ideen
- Anmeldung per Passkey (Face ID / Fingerabdruck) statt kurzer PIN
- Erinnerungen (Trinken, Tabletten) – auf iPhone nur für installierte Web-Apps
- Sync zwischen Geräten (Backend in der EU, nur verschlüsselte Daten)
- Eigene Domain: auf `*.github.io` teilen sich alle Projekte eines Accounts den Browser-Speicher
- Rechtliches vor echtem Start: DSGVO (Gesundheitsdaten), Datenschutzerklärung, Impressum, MDR prüfen
