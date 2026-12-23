# Fallsimulator

Lernanwendung für Medizinstudierende: erfundene Patientenfälle Schritt für Schritt durcharbeiten.

**Lernanwendung, keine Grundlage für Behandlungen.** Alle Fälle sind erfunden. Fälle mit Status `entwurf` oder `demo` sind fachlich nicht geprüft.

## Ablauf eines Falls

1. **Vorstellung**: Patient, Leitsymptome, Vitalwerte. Die Diagnose ist verborgen.
2. **Anamnese und Untersuchung**: Themen und Bereiche einzeln anklicken.
3. **Diagnostik**: Untersuchungen aus einem durchsuchbaren Katalog anfordern; Laborwerte mit Referenzbereich.
4. **Verdachtsdiagnose**: richtige Diagnose und Differenzialdiagnosen in zufälliger Reihenfolge.
5. **Therapie**: Maßnahmen aus einem durchsuchbaren Katalog wählen.
6. **Feedback**: gut, fehlte, überflüssig, gefährlich, nicht bewertet, CAVE, Musterlösung, Merksatz, Quellen.

Modi: zufälliger Fall, nach Modul, nach Krankheitsbild (Diagnose bekannt, keine Diagnosepunkte). Filter für Semester, Modul, Fachgebiet und Schwierigkeit lassen sich kombinieren. Punkte, Sterne, Serie und Fortschritt je Modul werden nur im Browser des jeweiligen Geräts gespeichert.

## Ordner

```
index.html, css/, js/          App (ohne Build-Schritt)
  js/pruefung.js               Prüfung der Fälle und Kataloge
  js/logik.js                  Befunde, Auswertung, Punkte
  js/app.js                    Oberfläche
module.json                    Module mit Semestern
katalog/                       Anamnese, Untersuchung, Diagnostik, Therapie
faelle/                        ein Fall je Datei; index.json wird automatisch erzeugt
vorlage/                       leere Vorlage, JSON Schema, Anleitung, Prompt
tools/fallverzeichnis.js       prüft alle Fälle und schreibt faelle/index.json
tests/                         automatische Tests (node --test)
.github/workflows/pages.yml    prüfen, testen, veröffentlichen
```

## Veröffentlichen auf GitHub Pages

1. Auf github.com ein neues öffentliches Repository anlegen, zum Beispiel `fallsimulator`.
2. **Add file → Upload files**. Den Inhalt des entpackten Ordners hineinziehen (nicht den Ordner selbst). **Commit changes**.
3. Prüfen, ob der Ordner `.github` angekommen ist. Der Finder blendet Ordner mit Punkt aus und lädt sie oft nicht mit hoch. Falls er fehlt: **Add file → Create new file**, als Namen `.github/workflows/pages.yml` eingeben, den Inhalt der gleichnamigen Datei aus dem Ordner einfügen, **Commit changes**.
4. **Settings → Pages → Build and deployment → Source: GitHub Actions**.
5. Unter **Actions** den Lauf „Fälle prüfen und veröffentlichen“ abwarten (etwa eine Minute). Bei einem roten Kreuz zuerst den Lauf erneut starten (**Re-run jobs**), falls Pages erst danach eingeschaltet wurde.
6. Die App läuft unter `https://<benutzername>.github.io/fallsimulator/`.

Auf dem Handy lässt sich die Seite über „Zum Home-Bildschirm“ wie eine App ablegen.

## Fall hinzufügen

1. `vorlage/fall-vorlage.json` kopieren, ausfüllen, als `faelle/<id>.json` hochladen. Felder und Regeln: `vorlage/ANLEITUNG.md`.
2. Nach dem Veröffentlichen erscheint der Fall ohne Änderung am Code.
3. Fehlerhafte Dateien werden übersprungen. Datei, Feld und Grund stehen im Prüfbericht der App (Hinweis unten auf der Startseite) und als Anmerkung im Actions-Lauf.

Einen Entwurf erzeugt ein anderer Chat mit `vorlage/PROMPT.md`.

**Fehlerprüfung ausprobieren:** `tests/beispiele/beispiel-fehlerhaft.json` (sieben inhaltliche Fehler) oder `tests/beispiele/beispiel-kaputt.json` (fehlendes Komma) nach `faelle/` kopieren. Nach dem Veröffentlichen nennt der Prüfbericht jeden Fehler; die übrigen Fälle laufen weiter. Danach die Datei wieder löschen.

## Lokal starten und testen

Braucht Node.js 18 oder neuer.

```
node tools/fallverzeichnis.js      # Fälle prüfen, faelle/index.json schreiben
node --test tests/*.test.js        # Tests
python3 -m http.server 8000        # dann http://localhost:8000
```

Direktes Öffnen von `index.html` per Doppelklick funktioniert nicht, weil der Browser dann keine JSON-Dateien laden darf.

## Neue Version

Bei Änderungen an `css/` oder `js/` in `index.html` und `sw.js` die Zahl hinter `?v=` sowie `VERSION` in `sw.js` erhöhen. Sonst zeigt der Browser eventuell die alte Version aus dem Zwischenspeicher. Neue oder geänderte Fälle brauchen das nicht.

## Inhalte

- Keine echten Patientendaten.
- Keine wörtlichen Inhalte aus Vorlesungen, Büchern oder Lernplattformen.
- Jede fachliche Aussage mit Quelle; neue Fälle immer als `entwurf`, bis sie fachlich durchgesehen sind.

Version 1.0.0
