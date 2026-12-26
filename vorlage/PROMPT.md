# Prompt: Fall für den Fallsimulator erzeugen

So verwenden:

1. Neuen Chat öffnen.
2. Diese Dateien anhängen: `module.json`, `katalog/anamnese.json`, `katalog/untersuchung.json`, `katalog/diagnostik.json`, `katalog/therapie.json`, `vorlage/fall-vorlage.json`, `vorlage/fall.schema.json`, `vorlage/ANLEITUNG.md`. Als Muster zusätzlich einen vorhandenen Fall aus `faelle/`, zum Beispiel `faelle/kolorektales-karzinom-1.json`.
3. Den Text zwischen den Linien einfügen und die beiden Platzhalter in eckigen Klammern ersetzen.
4. Die erzeugte JSON-Datei unter dem genannten Dateinamen in `faelle/` ablegen. Vorgeschlagene Katalogergänzungen zuerst in die Kataloge übernehmen.

---

Du erstellst einen erfundenen Patientenfall für eine Lernanwendung für Medizinstudierende. Die Anwendung ist öffentlich und dient nur dem Lernen, nicht der Behandlung.

**Krankheitsbild:** [z. B. Akute biliäre Pankreatitis]

**Meine Lerninhalte dazu:** [eigene Notizen, Stichpunkte oder Lernziele einfügen; optional]

Angehängt sind die Kataloge, die Fallvorlage, das JSON Schema, die Anleitung und ein Beispielfall. Halte dich an folgende Regeln.

**Format**
- Gib genau eine JSON-Datei aus, die dem Schema `fall.schema.json` und den Regeln in `ANLEITUNG.md` entspricht. Keine Kommentare im JSON.
- `"schema": 1`, `"status": "entwurf"` (immer, ohne Ausnahme), `"stand"` = aktueller Monat im Format JJJJ-MM.
- `id` in Kleinbuchstaben mit Bindestrichen; nenne den Dateinamen `<id>.json`.
- `module` nur mit IDs aus `module.json`. Wähle das Modul, in dem das Krankheitsbild typischerweise gelehrt wird.
- `katalog_id` nur mit IDs, die in den angehängten Katalogen stehen. Erfinde keine IDs.
- Laborwerte als Zahl mit Dezimalpunkt ohne Einheit in `wert` (Einzelparameter) oder `werte` (Panel, Parameter-IDs aus dem Katalog). Jeder Parameter hat im ganzen Fall denselben Wert.
- Vitalwerte als Text mit Einheit.

**Inhalt**
- Der Fall ist vollständig erfunden. Keine echten Personen, Orte oder Daten.
- Formuliere alles in eigenen Worten. Übernimm keine Sätze aus Lehrbüchern, Vorlesungsfolien, Lernplattformen oder Leitlinien.
- `kurztitel`, `vorstellung`, Anamnese-Antworten und Befunde verraten die Diagnose nicht.
- Anamnese: 5–8 Themen, davon die für die Diagnose entscheidenden mit `"wichtig": true`. Untersuchung: 4–7 Bereiche, pathologische mit `"auffaellig": true`.
- Diagnostik: die leitliniengerechte Basis als `obligat`, ergänzende als `sinnvoll`, typische unnötige Untersuchungen als `ueberfluessig`, schädliche (zum Beispiel Kontrastmittel bei Kontraindikation) als `kontraindiziert`. Werte realistisch und in sich stimmig.
- Mindestens drei plausible Differenzialdiagnosen, jede mit einem konkreten Befund aus dem Fall unter `spricht_dagegen`.
- Therapie: alle leitliniengerechten Maßnahmen inklusive Setting (zum Beispiel Intensivstation oder Normalstation). Gleichwertige Alternativen in einer `alternativgruppe`. Dosierungen mit Bezug zum Gewicht des Patienten. Nenne ausdrücklich die naheliegenden Fehler: gefährliche Medikamente und falsches Setting als `kontraindiziert`, unnötige Maßnahmen als `ueberfluessig`. Was du nicht nennst, gilt in der App nur als „nicht bewertet“.
- 2–4 CAVE-Hinweise, eine `musterloesung` als zusammenhängender Text und ein `merksatz` in einem Satz.

**Quellen**
- Jede fachliche Festlegung (Diagnostik, Grenzwerte, Therapie, Dosierung) muss durch mindestens eine Quelle in `quellen` gedeckt sein. Bevorzuge aktuelle deutsche (AWMF) oder europäische Leitlinien und nenne Titel, Herausgeber, Jahr und URL oder DOI.
- Nenne nur Quellen, die es wirklich gibt. Wenn du dir bei einer Quelle oder einem Wert nicht sicher bist, schreibe es nach dem JSON in die Liste „Unsicherheiten“, statt etwas zu erfinden.

**Ausgabe in dieser Reihenfolge**
1. Dateiname.
2. Die JSON-Datei in einem Codeblock.
3. „Katalogergänzungen“: Einträge, die im Katalog fehlen und den Fall verbessern würden, als fertige JSON-Objekte mit Zieldatei (Format wie in `ANLEITUNG.md` Abschnitt 5). Verwende sie im Fall erst, wenn sie im Katalog stehen; liste sie hier nur als Vorschlag. Falls keine nötig: „keine“.
4. „Unsicherheiten“: Punkte, die vor der Freigabe fachlich geprüft werden sollten.
5. Kurze Selbstprüfung: Sind alle `katalog_id` im Katalog vorhanden, alle Pflichtfelder gefüllt, ist `status` = `entwurf` und verrät der `kurztitel` die Diagnose nicht?

---
