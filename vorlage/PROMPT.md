# Prompt: Fälle für den Fallsimulator erzeugen

So verwenden:

1. Neuen Chat öffnen.
2. Diese Dateien anhängen: `module.json`, `katalog/anamnese.json`, `katalog/untersuchung.json`, `katalog/diagnostik.json`, `katalog/therapie.json`, `vorlage/fall-vorlage.json`, `vorlage/fall.schema.json`, `vorlage/ANLEITUNG.md`. Als Muster zusätzlich einen vorhandenen Fall aus `faelle/`, zum Beispiel `faelle/schlaganfall-1.json`.
3. Den Text im Codeblock unten einfügen und die Platzhalter in doppelten geschweiften Klammern ersetzen.
4. Vorgeschlagene Katalogergänzungen zuerst in die Kataloge übernehmen, dann die Fälle unter den genannten Dateinamen in `faelle/` ablegen.
5. Lokal prüfen: `node tools/fallverzeichnis.js` und `node --test tests/*.test.js`. Die Fälle erst hochladen, wenn beide fehlerfrei durchlaufen.

Pro Krankheitsbild entstehen drei Fälle: `-1` leicht, `-2` mittel, `-3` schwer. Jeder Fall hat den Status `entwurf`, bis ihn jemand fachlich durchgesehen hat.

````text
Du erstellst erfundene Patientenfälle für eine öffentliche Lernanwendung für Medizinstudierende. Die Anwendung dient nur dem Lernen, nicht der Behandlung.

ANGABEN (leer = nicht vorhanden)
- Krankheitsbild(er): {{z. B. Akute biliäre Pankreatitis}}
- Modul-ID aus module.json: {{z. B. stoffwechsel-endokrinologie}}
- Eigene Lerninhalte: {{Stichpunkte oder Lernziele}}
- Stand: {{JJJJ-MM}}

ANGEHÄNGT
Kataloge, Modulliste, Fallvorlage, JSON Schema, Anleitung und ein Beispielfall.

UMFANG
Je Krankheitsbild genau drei Fälle:
- <präfix>-1: "schwierigkeit": "leicht". Typische Präsentation, eindeutige Leitbefunde, Standardtherapie.
- <präfix>-2: "schwierigkeit": "mittel". Weniger typische Präsentation, Begleiterkrankung oder Begleitmedikation, die Diagnostik oder Therapie verändert.
- <präfix>-3: "schwierigkeit": "schwer". Komplikation, Notfall, Sonderpopulation (Kind, Schwangerschaft, hohes Alter, Niereninsuffizienz) oder ein naheliegender Behandlungsfehler, der vermieden werden muss.
Die drei Fälle unterscheiden sich in Patient, Setting und Befundkonstellation. <präfix> ist der Name des Krankheitsbilds in Kleinbuchstaben mit Bindestrichen, ohne Umlaute (ä → ae).

FORMAT
1. Jeder Fall ist eine JSON-Datei nach fall.schema.json und ANLEITUNG.md. Keine Kommentare im JSON.
2. "schema": 1, "status": "entwurf" ohne Ausnahme, "stand" aus den Angaben.
3. "id" = Dateiname ohne .json.
4. "module" nur mit IDs aus module.json.
5. "katalog_id" nur mit IDs aus den angehängten Katalogen. Keine IDs erfinden.
6. Laborwerte als Zahl mit Dezimalpunkt ohne Einheit: "wert" bei Einzelparametern, "werte" bei Panels mit Parameter-IDs aus dem Katalog. Derselbe Parameter hat im ganzen Fall denselben Wert, auch wenn er in mehreren Einträgen vorkommt (z. B. Kalium in Elektrolyten und Blutgasanalyse).
7. Vitalwerte als Text mit Einheit: RR, HF, AF, SpO2, Temp; GCS bei neurologischen und Notfallfällen. "alter" in Jahren; Säuglinge unter einem Jahr mit 0.
8. Therapie: Kategorie Medikament, Eingriff oder Allgemeinmaßnahme; jedes Medikament mit Applikationsweg im Katalog.

INHALT
9. Der Fall ist vollständig erfunden. Keine echten Personen, Orte, Daten, Hochschulen, Prüfungen oder Lehrveranstaltungen.
10. Alles in eigenen Worten. Keine Sätze aus Lehrbüchern, Vorlesungsfolien, Lernplattformen oder Leitlinien.
11. "kurztitel", "vorstellung", Anamnese-Antworten und Befunde verraten die Diagnose nicht.
12. Anamnese: 5–8 Themen, die für die Diagnose entscheidenden mit "wichtig": true. Untersuchung: 4–7 Bereiche, pathologische mit "auffaellig": true.
13. Diagnostik: leitliniengerechte Basis als "obligat", mindestens ein obligater Eintrag je Fall. Ergänzendes als "sinnvoll", typische unnötige Untersuchungen als "ueberfluessig", schädliche als "kontraindiziert". Werte realistisch und untereinander stimmig. Für Fragebögen, Scores und Funktionstests die Kategorie "Testverfahren".
14. Mindestens drei plausible Differenzialdiagnosen, jede mit einem konkreten Befund aus dem Fall unter "spricht_dagegen".
15. Therapie: alle leitliniengerechten Maßnahmen einschließlich Setting. Dosierungen mit Bezug zum Gewicht oder zur Nierenfunktion des Patienten. Naheliegende Fehler ausdrücklich nennen: gefährliche Medikamente und falsches Setting als "kontraindiziert", unnötige Maßnahmen als "ueberfluessig". Was nicht genannt ist, gilt in der App als "nicht bewertet".
16. "alternativgruppe" nur für gleichwertige Maßnahmen, von denen eine genügt (z. B. Enoxaparin oder unfraktioniertes Heparin). Eine Gruppe hat mindestens zwei Einträge, nur "obligat" oder "sinnvoll". Maßnahmen, die beide nötig sind, kommen nicht in dieselbe Gruppe. Sonst null.
17. Kein Eintrag, der zum Fall keinen Bezug hat, nur um Punkte für "ueberfluessig" zu verteilen.
18. 2–4 CAVE-Hinweise, eine "musterloesung" als zusammenhängender Text (Diagnose, entscheidende Befunde, Vorgehen) und ein "merksatz" in einem Satz.

QUELLEN
19. Jede fachliche Festlegung (Diagnostik, Grenzwerte, Therapie, Dosierung) ist durch mindestens eine Quelle in "quellen" gedeckt. Bevorzugt aktuelle AWMF-Leitlinien mit Registernummer, Nationale Versorgungsleitlinien, europäische Leitlinien, Onkopedia, Fachinformationen; mit Titel, Herausgeber, Jahr und URL oder DOI.
20. Nur Quellen, die es wirklich gibt. Keine erfundene Registernummer, URL, Zahl oder Dosis. Unsichere Punkte stehen unter "Unsicherheiten".

AUSGABE IN DIESER REIHENFOLGE
1. Je Fall: Dateiname, dann die JSON-Datei in einem Codeblock.
2. "Katalogergänzungen": fehlende Einträge als fertige JSON-Objekte mit Zieldatei, Format nach ANLEITUNG.md Abschnitt 5. In den Fällen erst verwenden, wenn sie im Katalog stehen. Sonst "keine".
3. "Unsicherheiten": Punkte, die vor der Freigabe fachlich geprüft werden sollten.
4. Selbstprüfung je Fall:
   - alle katalog_id vorhanden, alle Pflichtfelder gefüllt, status = entwurf
   - kurztitel ohne Diagnose
   - Suffix -1/-2/-3 passt zu leicht/mittel/schwer
   - mindestens eine obligate Diagnostik
   - kein Parameter mit zwei verschiedenen Werten
   - jede Alternativgruppe mit mindestens zwei gleichwertigen Einträgen
   - wer alle obligaten und sinnvollen Einträge wählt und die Diagnose trifft, erreicht 100 % und drei Sterne
````
