# Anleitung: Fälle anlegen und Kataloge erweitern

Ein Fall ist eine JSON-Datei in `faelle/`. Beim Veröffentlichen prüft GitHub alle Dateien und erzeugt `faelle/index.json` neu. Eine fehlerhafte Datei wird übersprungen und im Prüfbericht der App mit Datei und Feld genannt. Die übrigen Fälle laufen weiter.

## 1. Neuer Fall in fünf Schritten

1. `vorlage/fall-vorlage.json` kopieren und in `faelle/` ablegen.
2. Dateiname = `id` + `.json`, zum Beispiel `faelle/akute-pankreatitis.json` mit `"id": "akute-pankreatitis"`.
3. Felder ausfüllen (Abschnitt 3). Nur IDs verwenden, die in den Katalogen stehen (Abschnitt 4).
4. `"status": "entwurf"` lassen, bis der Fall fachlich durchgesehen ist.
5. Hochladen. Nach etwa einer Minute erscheint der Fall in der App. Erscheint er nicht, steht der Grund im Prüfbericht (Link unten auf der Startseite) und in GitHub unter **Actions**.

Lokal prüfen (optional, braucht Node.js): `node tools/fallverzeichnis.js`.

## 2. Grundregeln für Inhalte

- Alle Fälle sind erfunden. Keine echten Patientendaten, keine Namen, Daten oder Orte, die auf reale Personen schließen lassen.
- Keine wörtlichen Texte aus Vorlesungen, Büchern, Lernplattformen oder Leitlinien. Inhalte in eigenen Worten.
- Jede fachliche Aussage braucht eine Quelle in `quellen`, bevorzugt aktuelle Leitlinien.
- Zahlen in JSON mit Dezimalpunkt und ohne Einheit: `7.12`, nicht `"7,12"` oder `"7,12 mg/dl"`. Die App zeigt Komma und Einheit selbst an.
- Texte, die der Spieler vor der Auflösung sieht (`kurztitel`, `vorstellung`, Antworten, Befunde), dürfen die Diagnose nicht verraten.

## 3. Felder

Pflichtfelder sind mit **P** markiert, optionale mit **o**.

### Kopf

| Feld | | Bedeutung | Beispiel |
|---|---|---|---|
| `schema` | P | Formatversion, immer `1` | `1` |
| `id` | P | Kleinbuchstaben, Ziffern, Bindestriche; gleich dem Dateinamen | `"akute-pankreatitis"` |
| `kurztitel` | P | Titel vor dem Lösen, ohne Diagnose | `"Gürtelförmige Oberbauchschmerzen nach Feier"` |
| `krankheitsname` | P | Richtige Diagnose, so wie sie als Option erscheinen soll | `"Akute biliäre Pankreatitis"` |
| `module` | P | Liste von Modul-IDs aus `module.json`; das Semester ergibt sich daraus | `["innere-chirurgie-1"]` |
| `fachgebiete` | P | Freie Liste; erscheint als Filter | `["Innere", "Gastroenterologie"]` |
| `schwierigkeit` | P | `leicht`, `mittel` oder `schwer` | `"mittel"` |
| `status` | P | `entwurf` (Hinweis „fachlich nicht geprüft“), `geprueft`, `demo` (nur Funktionstest) | `"entwurf"` |
| `stand` | P | Monat der letzten inhaltlichen Prüfung, JJJJ-MM | `"2026-12"` |

### patient

| Feld | | Bedeutung | Beispiel |
|---|---|---|---|
| `alter` | P | Jahre, 0–120 | `54` |
| `geschlecht` | P | `w`, `m` oder `d`; steuert geschlechtsspezifische Referenzbereiche und die gynäkologische Anamnese | `"m"` |
| `gewicht_kg` | o | für gewichtsbezogene Dosierungen | `92` |
| `setting` | o | Ort der Vorstellung | `"Notaufnahme"` |
| `vorstellung` | P | Einstiegstext aus Sicht der Ärztin oder des Arztes | `"Herr K. kommt mit seit sechs Stunden zunehmenden …"` |
| `leitsymptome` | P | mindestens ein Symptom | `["Oberbauchschmerz", "Erbrechen"]` |
| `vitalwerte` | P | Texte mit Einheit; `RR`, `HF`, `AF`, `SpO2`, `Temp` Pflicht, `GCS` optional | `{"RR": "100/60 mmHg", "HF": "112/min", …}` |

### anamnese und untersuchung

Jeder Eintrag verweist auf ein Thema aus `katalog/anamnese.json` (IDs `an-…`) beziehungsweise `katalog/untersuchung.json` (IDs `ku-…`). Themen, die der Fall nicht nennt, beantwortet die App mit dem unauffälligen Standardtext aus dem Katalog.

| Feld | | Bedeutung |
|---|---|---|
| `katalog_id` | P | Thema aus dem Katalog, jedes nur einmal |
| `antwort` (Anamnese) / `befund` (Untersuchung) | P | Text, den der Spieler nach dem Klick sieht |
| `wichtig` | o | `true`: gibt +2 Punkte, wenn erfragt oder untersucht; fehlt sonst im Feedback |
| `auffaellig` | o | nur Untersuchung: markiert den Befund als pathologisch |

Verfügbare Anamnese-Themen: `an-aktuell`, `an-vorerkrankungen`, `an-voroperationen`, `an-medikamente`, `an-allergien`, `an-vegetativ`, `an-familie`, `an-sozial`, `an-reise`, `an-gyn` (nur bei `w`), `an-impfungen`.

Untersuchungsbereiche: `ku-allgemein`, `ku-haut`, `ku-kopf-hals`, `ku-lunge`, `ku-herz`, `ku-abdomen`, `ku-extremitaeten`, `ku-neuro`, `ku-wirbelsaeule`.

### diagnostik

Jeder Eintrag verweist auf einen Eintrag in `katalog/diagnostik.json`. Fordert der Spieler etwas an, das der Fall nicht nennt, zeigt die App den Normalbefund aus dem Katalog und wertet es nicht (keine Punkte, kein Abzug).

| Feld | | Bedeutung |
|---|---|---|
| `katalog_id` | P | Eintrag aus dem Diagnostikkatalog, jeder nur einmal |
| `wert` | o | Zahl; nur bei Laboreinträgen mit genau einem Parameter, zum Beispiel `lab-glukose` |
| `werte` | o | Objekt Parameter-ID → Zahl bei Panels, zum Beispiel `{"p-na": 131, "p-k": 5.3}`; nicht genannte Parameter zeigen den Normalwert |
| `befund` | P bei Text-Einträgen | Text für Bildgebung, EKG, Urinstatus usw. |
| `auffaellig` | o | markiert einen Textbefund als pathologisch; Laborwerte außerhalb der Referenz werden automatisch mit ▲▼ markiert |
| `bewertung` | P | `obligat` (+10), `sinnvoll` (+5), `ueberfluessig` (−3), `kontraindiziert` (−15) |
| `begruendung` | P | Erklärung im Feedback |

Ein Parameterwert gilt im ganzen Fall. Steht `p-k` im Elektrolyt-Panel, zeigt auch die Blutgasanalyse dasselbe Kalium. Widersprüchliche Werte für denselben Parameter meldet die Prüfung als Fehler.

### differenzialdiagnosen

Mindestens zwei, Namen eindeutig. Sie erscheinen zusammen mit `krankheitsname` in zufälliger Reihenfolge.

| Feld | | Bedeutung |
|---|---|---|
| `name` | P | Name der Differenzialdiagnose |
| `spricht_dagegen` | P | Wird angezeigt, wenn der Spieler diese Diagnose wählt |

Im Modus „Nach Krankheitsbild“ ist die Diagnose bekannt und gibt keine Punkte.

### therapie

Jeder Eintrag verweist auf `katalog/therapie.json`. Wählt der Spieler eine Maßnahme, die der Fall nicht nennt, erscheint sie als „Für diesen Fall nicht bewertet“ mit dem Hinweis, dass das nicht „unbedenklich“ bedeutet. Deshalb gehören alle naheliegenden Fehler (gefährliche Medikamente, falsches Setting) ausdrücklich als `kontraindiziert` oder `ueberfluessig` in den Fall.

| Feld | | Bedeutung |
|---|---|---|
| `katalog_id` | P | Eintrag aus dem Therapiekatalog, jeder nur einmal |
| `bewertung` | P | wie bei Diagnostik |
| `alternativgruppe` | o | Gleicher Text bei gleichwertigen Maßnahmen, zum Beispiel `"Initiale Antikoagulation"` für Enoxaparin und unfraktioniertes Heparin. Eine genügt; die Gruppe zählt einmal. Nur für `obligat` und `sinnvoll`. Sonst `null`. |
| `dosierung` | o | Dosis, Intervall und Bezug zum Patienten; erscheint im Feedback |
| `begruendung` | P | Erklärung im Feedback |

### Abschluss

| Feld | | Bedeutung |
|---|---|---|
| `cave` | P | mindestens ein Objekt `{ "hinweis": "kurz", "warum": "Erklärung" }` |
| `musterloesung` | P | zusammenhängender Text: Diagnose, entscheidende Befunde, Vorgehen |
| `merksatz` | P | ein Satz |
| `quellen` | P | mindestens eine: `{ "titel": …, "herausgeber": …, "jahr": 2024, "url": "https://…" }`; nur `titel` ist Pflicht |

## 4. Punkte und Sterne

| Ereignis | Punkte |
|---|---|
| obligate Diagnostik oder Therapie gewählt | +10 |
| sinnvolle Diagnostik oder Therapie gewählt | +5 |
| wichtige Anamnesefrage oder Untersuchung | +2 |
| richtige Verdachtsdiagnose (nicht im Modus „Nach Krankheitsbild“) | +20 |
| überflüssige Maßnahme | −3 |
| kontraindizierte Maßnahme | −15 |

Sterne nach Anteil an der Höchstpunktzahl: ab 85 % drei, ab 60 % zwei, ab 35 % einer. Eine kontraindizierte Maßnahme begrenzt auf höchstens einen Stern. Die Punktzahl fällt nicht unter 0.

## 5. Kataloge erweitern

Fehlt eine Untersuchung oder Therapie, wird sie zuerst im Katalog ergänzt und danach im Fall verwendet. Neue Einträge gelten für alle Fälle; in Fällen, die sie nicht nennen, erscheinen sie als Normalbefund beziehungsweise „nicht bewertet“.

### Laborparameter (`katalog/diagnostik.json` → `parameter`)

```json
{ "id": "p-amylase", "name": "Amylase", "einheit": "U/l", "normal": 60, "referenz": { "min": 28, "max": 100 } }
```

- `normal`: Wert, der angezeigt wird, wenn der Fall nichts festlegt. Muss im Referenzbereich liegen.
- `referenz`: `min` oder `max` darf `null` sein (zum Beispiel CRP nur mit `max`).
- Geschlechtsabhängig: statt `referenz` die Felder `referenz_w` und `referenz_m`.
- `hinweis` (optional): kurzer Zusatz in Klammern, zum Beispiel `"nicht nüchtern"`.

### Diagnostik-Eintrag (`eintraege`)

Labor oder Blutgase, aus Parametern zusammengesetzt:

```json
{ "id": "lab-amylase", "name": "Amylase", "kategorie": "Labor", "parameter": ["p-amylase"], "suchbegriffe": ["Pankreas"] }
```

Textbefund mit Normalbefund:

```json
{ "id": "bild-mrcp", "name": "MRCP", "kategorie": "Bildgebung", "normalbefund": "Gallenwege und Pankreasgang regelrecht.", "suchbegriffe": ["MRT", "Gallengang"] }
```

Kategorien: `Labor`, `Blutgase`, `Urin`, `Mikrobiologie`, `EKG und Funktion`, `Bildgebung`, `Endoskopie`, `Histologie und Genetik`, `Testverfahren`, `Sonstige`. Eine neue Kategorie erscheint automatisch als Filter.

### Therapie-Eintrag (`katalog/therapie.json`)

```json
{ "id": "med-ringer-iv", "name": "Ringer-Laktat", "kategorie": "Medikament", "applikationsweg": "i.v.", "suchbegriffe": ["Infusion", "Volumen"] }
```

- Präfixe: `med-` Medikament, `ein-` Eingriff, `allg-` Allgemeinmaßnahme.
- Kategorien: `Medikament`, `Eingriff`, `Allgemeinmaßnahme`.
- Keine Dosis im Katalog; die gehört in den Fall, weil sie vom Patienten abhängt.
- Unterschiedliche Dosisstufen mit unterschiedlicher Bedeutung als eigene Einträge, zum Beispiel `med-enoxaparin-ther-sc` und `med-enoxaparin-proph-sc`.

### Anamnese- und Untersuchungskatalog

```json
{ "id": "an-beruf", "name": "Beruf und Exposition", "normal": "Bürotätigkeit, keine besonderen Belastungen." }
```

`nur_geschlecht: "w"` blendet ein Thema bei anderen Geschlechtern aus.

### Module (`module.json`)

```json
{ "id": "neues-modul", "name": "Neues Modul", "semester": [7, 8] }
```

Das Semester steht nur hier. Ein Fall nennt nur das Modul.

IDs in Katalogen nie umbenennen oder löschen, solange ein Fall sie verwendet; die Prüfung meldet sonst alle betroffenen Fälle.

## 6. Häufige Fehlermeldungen

| Meldung | Lösung |
|---|---|
| `Kein gültiges JSON (Zeile 5, Spalte 3)` | Komma oder Anführungszeichen in oder vor dieser Zeile prüfen |
| `id: … muss dem Dateinamen entsprechen` | Datei umbenennen oder `id` anpassen |
| `kurztitel: verrät den Krankheitsnamen` | Titel ohne Diagnose formulieren |
| `… ist nicht im Therapiekatalog` | Tippfehler prüfen oder Eintrag im Katalog ergänzen |
| `muss eine Zahl sein (Dezimalpunkt, ohne Einheit)` | `"486 mg/dl"` → `486` |
| `widerspricht diagnostik[3].werte.p-k` | gleichen Parameter überall mit demselben Wert angeben |
| `Alternativgruppe … darf nur obligate oder sinnvolle Maßnahmen enthalten` | überflüssige oder kontraindizierte Einträge aus der Gruppe nehmen (`null`) |

Warnungen (zum Beispiel „unbekanntes Feld“) verhindern das Laden nicht.

## 7. Fälle mit einem anderen Chat erzeugen

Die Datei `vorlage/PROMPT.md` enthält einen fertigen Prompt. Er erzeugt je Krankheitsbild drei Fälle (`-1` leicht, `-2` mittel, `-3` schwer). Mitgeben: den Prompt, die in `PROMPT.md` genannten Dateien, das Krankheitsbild und eigene Lerninhalte. Das Ergebnis ist immer ein `entwurf` und muss vor dem Status `geprueft` fachlich durchgesehen werden.
