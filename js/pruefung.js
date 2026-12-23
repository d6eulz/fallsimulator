/*
 * Prüfung der Falldateien und Kataloge.
 * Läuft im Browser (window.Pruefung) und in Node (require), ohne Abhängigkeiten.
 * Jede Meldung nennt Datei und Feld, z. B. "therapie[2].katalog_id".
 */
(function (root) {
  "use strict";

  const SCHEMA = 1;
  const SCHWIERIGKEIT = ["leicht", "mittel", "schwer"];
  const STATUS = ["demo", "entwurf", "geprueft"];
  const BEWERTUNG = ["obligat", "sinnvoll", "ueberfluessig", "kontraindiziert"];
  const GESCHLECHT = ["w", "m", "d"];
  const VITAL = ["RR", "HF", "AF", "SpO2", "Temp"];
  const FELDER_FALL = ["$schema", "schema", "id", "kurztitel", "krankheitsname", "module", "fachgebiete", "schwierigkeit", "status",
    "patient", "anamnese", "untersuchung", "diagnostik", "differenzialdiagnosen", "therapie", "cave", "musterloesung",
    "merksatz", "quellen", "stand"];

  const istText = (v) => typeof v === "string" && v.trim().length > 0;
  const istZahl = (v) => typeof v === "number" && Number.isFinite(v);
  const istObjekt = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
  const zitat = (v) => "„" + String(v) + "“";

  /** JSON lesen; Syntaxfehler mit Zeile und Spalte melden. */
  function leseJson(text, datei) {
    try {
      return { ok: true, daten: JSON.parse(text) };
    } catch (e) {
      let ort = "";
      const m = String(e.message).match(/position (\d+)/i);
      if (m) {
        const pos = parseInt(m[1], 10);
        const vor = text.slice(0, pos).split("\n");
        ort = " (Zeile " + vor.length + ", Spalte " + (vor[vor.length - 1].length + 1) + ")";
      } else {
        const lc = String(e.message).match(/line (\d+) column (\d+)/i);
        if (lc) ort = " (Zeile " + lc[1] + ", Spalte " + lc[2] + ")";
      }
      return { ok: false, fehler: [{ datei, feld: "", meldung: "Kein gültiges JSON" + ort + ". Häufige Ursachen: fehlendes oder überzähliges Komma, fehlende Anführungszeichen." }] };
    }
  }

  /** Kataloge vorbereiten: Maps nach ID. */
  function indexKataloge(k) {
    const map = (liste) => new Map((liste || []).map((e) => [e.id, e]));
    return {
      parameter: map(k.diagnostik && k.diagnostik.parameter),
      diagnostik: map(k.diagnostik && k.diagnostik.eintraege),
      therapie: map(k.therapie && k.therapie.eintraege),
      anamnese: map(k.anamnese && k.anamnese.eintraege),
      untersuchung: map(k.untersuchung && k.untersuchung.eintraege),
      module: map(k.module && k.module.module),
    };
  }

  /** Kataloge und module.json prüfen. */
  function pruefeKataloge(k) {
    const fehler = [];
    const add = (datei, feld, meldung) => fehler.push({ datei, feld, meldung });
    const eindeutig = (datei, liste, feldname) => {
      const gesehen = new Set();
      (liste || []).forEach((e, i) => {
        const pfad = feldname + "[" + i + "]";
        if (!istText(e && e.id)) add(datei, pfad + ".id", "fehlt");
        else if (gesehen.has(e.id)) add(datei, pfad + ".id", zitat(e.id) + " ist doppelt vergeben");
        else gesehen.add(e.id);
        if (!istText(e && e.name)) add(datei, pfad + ".name", "fehlt");
      });
    };
    const d = k.diagnostik || {};
    eindeutig("katalog/diagnostik.json", d.parameter, "parameter");
    eindeutig("katalog/diagnostik.json", d.eintraege, "eintraege");
    const params = new Set((d.parameter || []).map((p) => p.id));
    (d.parameter || []).forEach((p, i) => {
      const pfad = "parameter[" + i + "]";
      if (!istZahl(p.normal)) add("katalog/diagnostik.json", pfad + ".normal", "muss eine Zahl sein");
      if (!p.referenz && !p.referenz_w && !p.referenz_m) add("katalog/diagnostik.json", pfad + ".referenz", "fehlt");
    });
    (d.eintraege || []).forEach((e, i) => {
      const pfad = "eintraege[" + i + "]";
      if (!istText(e.kategorie)) add("katalog/diagnostik.json", pfad + ".kategorie", "fehlt");
      if (Array.isArray(e.parameter)) {
        e.parameter.forEach((p, j) => {
          if (!params.has(p)) add("katalog/diagnostik.json", pfad + ".parameter[" + j + "]", zitat(p) + " ist kein bekannter Parameter");
        });
      } else if (!istText(e.normalbefund)) {
        add("katalog/diagnostik.json", pfad + ".normalbefund", "fehlt (oder parameter angeben)");
      }
    });
    const t = k.therapie || {};
    eindeutig("katalog/therapie.json", t.eintraege, "eintraege");
    (t.eintraege || []).forEach((e, i) => {
      if (!["Medikament", "Eingriff", "Allgemeinmaßnahme"].includes(e.kategorie))
        add("katalog/therapie.json", "eintraege[" + i + "].kategorie", "muss Medikament, Eingriff oder Allgemeinmaßnahme sein");
      if (e.kategorie === "Medikament" && !istText(e.applikationsweg))
        add("katalog/therapie.json", "eintraege[" + i + "].applikationsweg", "fehlt bei Medikamenten");
    });
    eindeutig("katalog/anamnese.json", (k.anamnese || {}).eintraege, "eintraege");
    eindeutig("katalog/untersuchung.json", (k.untersuchung || {}).eintraege, "eintraege");
    const m = k.module || {};
    eindeutig("module.json", m.module, "module");
    (m.module || []).forEach((e, i) => {
      if (!Array.isArray(e.semester) || !e.semester.length || !e.semester.every((s) => Number.isInteger(s) && s >= 1 && s <= 12))
        add("module.json", "module[" + i + "].semester", "muss eine Liste von Semestern sein, z. B. [5] oder [7, 8]");
    });
    return fehler;
  }

  /** Einen Fall prüfen. Gibt { fehler, warnungen } zurück. */
  function pruefeFall(fall, datei, kat) {
    const fehler = [];
    const warnungen = [];
    const F = (feld, meldung) => fehler.push({ datei, feld, meldung });
    const W = (feld, meldung) => warnungen.push({ datei, feld, meldung });

    if (!istObjekt(fall)) {
      F("", "Die Datei muss ein JSON-Objekt { … } enthalten");
      return { fehler, warnungen };
    }
    Object.keys(fall).forEach((k) => {
      if (!FELDER_FALL.includes(k)) W(k, "unbekanntes Feld, wird ignoriert");
    });

    const pflichtText = (feld) => {
      if (!istText(fall[feld])) F(feld, fall[feld] === undefined ? "fehlt" : "darf nicht leer sein");
    };
    const liste = (feld, min) => {
      const v = fall[feld];
      if (v === undefined) { F(feld, "fehlt"); return []; }
      if (!Array.isArray(v)) { F(feld, "muss eine Liste [ … ] sein"); return []; }
      if (v.length < min) F(feld, "braucht mindestens " + min + (min === 1 ? " Eintrag" : " Einträge"));
      return v;
    };
    const enumFeld = (pfad, wert, erlaubt) => {
      if (wert === undefined) F(pfad, "fehlt");
      else if (!erlaubt.includes(wert)) F(pfad, zitat(wert) + " ist ungültig; erlaubt: " + erlaubt.join(", "));
    };

    if (fall.schema !== SCHEMA) F("schema", fall.schema === undefined ? "fehlt (aktuell 1)" : "Version " + zitat(fall.schema) + " wird nicht unterstützt; erwartet " + SCHEMA);

    if (!istText(fall.id)) F("id", "fehlt");
    else {
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(fall.id)) F("id", zitat(fall.id) + " darf nur Kleinbuchstaben, Ziffern und Bindestriche enthalten");
      const name = String(datei).split("/").pop().replace(/\.json$/i, "");
      if (name && name !== fall.id) F("id", zitat(fall.id) + " muss dem Dateinamen entsprechen (" + name + ".json)");
    }
    pflichtText("kurztitel");
    pflichtText("krankheitsname");
    if (istText(fall.kurztitel) && istText(fall.krankheitsname) &&
        fall.kurztitel.toLowerCase().includes(fall.krankheitsname.toLowerCase()))
      F("kurztitel", "verrät den Krankheitsnamen");

    liste("module", 1).forEach((m, i) => {
      if (!istText(m)) F("module[" + i + "]", "muss eine Modul-ID sein");
      else if (!kat.module.has(m)) F("module[" + i + "]", zitat(m) + " ist nicht in module.json");
    });
    liste("fachgebiete", 1).forEach((g, i) => { if (!istText(g)) F("fachgebiete[" + i + "]", "darf nicht leer sein"); });
    enumFeld("schwierigkeit", fall.schwierigkeit, SCHWIERIGKEIT);
    enumFeld("status", fall.status, STATUS);

    // Patient
    const p = fall.patient;
    if (!istObjekt(p)) F("patient", p === undefined ? "fehlt" : "muss ein Objekt { … } sein");
    else {
      if (!istZahl(p.alter) || p.alter < 0 || p.alter > 120) F("patient.alter", "muss eine Zahl zwischen 0 und 120 sein");
      enumFeld("patient.geschlecht", p.geschlecht, GESCHLECHT);
      if (p.gewicht_kg !== undefined && (!istZahl(p.gewicht_kg) || p.gewicht_kg <= 0)) F("patient.gewicht_kg", "muss eine positive Zahl sein");
      if (!istText(p.vorstellung)) F("patient.vorstellung", "fehlt");
      if (!Array.isArray(p.leitsymptome) || !p.leitsymptome.length || !p.leitsymptome.every(istText))
        F("patient.leitsymptome", "braucht mindestens ein Leitsymptom");
      if (!istObjekt(p.vitalwerte)) F("patient.vitalwerte", "fehlt");
      else VITAL.forEach((v) => { if (!istText(p.vitalwerte[v])) F("patient.vitalwerte." + v, "fehlt"); });
    }

    // Anamnese und Untersuchung
    const abschnitt = (feld, katalog, katName, textFeld) => {
      const ids = new Set();
      liste(feld, 1).forEach((e, i) => {
        const pfad = feld + "[" + i + "]";
        if (!istObjekt(e)) { F(pfad, "muss ein Objekt sein"); return; }
        if (!istText(e.katalog_id)) F(pfad + ".katalog_id", "fehlt");
        else if (!katalog.has(e.katalog_id)) F(pfad + ".katalog_id", zitat(e.katalog_id) + " ist nicht im " + katName);
        else if (ids.has(e.katalog_id)) F(pfad + ".katalog_id", zitat(e.katalog_id) + " kommt doppelt vor");
        ids.add(e.katalog_id);
        if (!istText(e[textFeld])) F(pfad + "." + textFeld, "fehlt");
        if (e.wichtig !== undefined && typeof e.wichtig !== "boolean") F(pfad + ".wichtig", "muss true oder false sein");
        if (e.auffaellig !== undefined && typeof e.auffaellig !== "boolean") F(pfad + ".auffaellig", "muss true oder false sein");
      });
    };
    abschnitt("anamnese", kat.anamnese, "Anamnesekatalog (katalog/anamnese.json)", "antwort");
    abschnitt("untersuchung", kat.untersuchung, "Untersuchungskatalog (katalog/untersuchung.json)", "befund");

    // Diagnostik
    const paramWerte = new Map();
    const dIds = new Set();
    const diagnostik = liste("diagnostik", 1);
    diagnostik.forEach((e, i) => {
      const pfad = "diagnostik[" + i + "]";
      if (!istObjekt(e)) { F(pfad, "muss ein Objekt sein"); return; }
      const k = istText(e.katalog_id) ? kat.diagnostik.get(e.katalog_id) : null;
      if (!istText(e.katalog_id)) F(pfad + ".katalog_id", "fehlt");
      else if (!k) F(pfad + ".katalog_id", zitat(e.katalog_id) + " ist nicht im Diagnostikkatalog (katalog/diagnostik.json)");
      else if (dIds.has(e.katalog_id)) F(pfad + ".katalog_id", zitat(e.katalog_id) + " kommt doppelt vor");
      dIds.add(e.katalog_id);
      enumFeld(pfad + ".bewertung", e.bewertung, BEWERTUNG);
      if (!istText(e.begruendung)) F(pfad + ".begruendung", "fehlt");
      if (k && Array.isArray(k.parameter)) {
        const hatWert = e.wert !== undefined;
        const hatWerte = e.werte !== undefined;
        if (hatWert) {
          if (k.parameter.length !== 1) F(pfad + ".wert", "nur bei Einzelwerten erlaubt; für " + zitat(k.name) + " werte { … } verwenden");
          else if (!istZahl(e.wert)) F(pfad + ".wert", "muss eine Zahl sein (Dezimalpunkt, ohne Einheit)");
          else paramWerte.set(k.parameter[0], { wert: e.wert, pfad: pfad + ".wert" });
        }
        if (hatWerte) {
          if (!istObjekt(e.werte)) F(pfad + ".werte", "muss ein Objekt { \"parameter-id\": Zahl } sein");
          else Object.entries(e.werte).forEach(([pid, w]) => {
            if (!k.parameter.includes(pid)) F(pfad + ".werte." + pid, zitat(pid) + " gehört nicht zu " + zitat(k.name) + "; erlaubt: " + k.parameter.join(", "));
            else if (!istZahl(w)) F(pfad + ".werte." + pid, "muss eine Zahl sein (Dezimalpunkt, ohne Einheit)");
            else {
              const alt = paramWerte.get(pid);
              if (alt && alt.wert !== w) F(pfad + ".werte." + pid, "widerspricht " + alt.pfad + " (" + alt.wert + ")");
              paramWerte.set(pid, { wert: w, pfad: pfad + ".werte." + pid });
            }
          });
        }
        if (!hatWert && !hatWerte && !istText(e.befund)) F(pfad, "braucht wert, werte oder befund");
      } else if (k) {
        if (!istText(e.befund)) F(pfad + ".befund", "fehlt");
        if (e.wert !== undefined || e.werte !== undefined) F(pfad + ".wert", "nur bei Laborwerten erlaubt; hier befund als Text angeben");
      }
    });
    if (diagnostik.length && !diagnostik.some((e) => e && e.bewertung === "obligat")) W("diagnostik", "keine obligate Diagnostik angegeben");

    // Differenzialdiagnosen
    const dd = liste("differenzialdiagnosen", 2);
    const namen = new Set([String(fall.krankheitsname || "").toLowerCase()]);
    dd.forEach((e, i) => {
      const pfad = "differenzialdiagnosen[" + i + "]";
      if (!istObjekt(e)) { F(pfad, "muss ein Objekt sein"); return; }
      if (!istText(e.name)) F(pfad + ".name", "fehlt");
      else if (namen.has(e.name.toLowerCase())) F(pfad + ".name", zitat(e.name) + " ist doppelt oder gleich dem Krankheitsnamen");
      else namen.add(e.name.toLowerCase());
      if (!istText(e.spricht_dagegen)) F(pfad + ".spricht_dagegen", "fehlt");
    });

    // Therapie
    const tIds = new Set();
    const therapie = liste("therapie", 1);
    const gruppen = new Map();
    therapie.forEach((e, i) => {
      const pfad = "therapie[" + i + "]";
      if (!istObjekt(e)) { F(pfad, "muss ein Objekt sein"); return; }
      if (!istText(e.katalog_id)) F(pfad + ".katalog_id", "fehlt");
      else if (!kat.therapie.has(e.katalog_id)) F(pfad + ".katalog_id", zitat(e.katalog_id) + " ist nicht im Therapiekatalog (katalog/therapie.json)");
      else if (tIds.has(e.katalog_id)) F(pfad + ".katalog_id", zitat(e.katalog_id) + " kommt doppelt vor");
      tIds.add(e.katalog_id);
      enumFeld(pfad + ".bewertung", e.bewertung, BEWERTUNG);
      if (!istText(e.begruendung)) F(pfad + ".begruendung", "fehlt");
      if (e.alternativgruppe !== undefined && e.alternativgruppe !== null && !istText(e.alternativgruppe))
        F(pfad + ".alternativgruppe", "muss null oder ein Gruppenname sein");
      if (istText(e.alternativgruppe)) {
        const g = gruppen.get(e.alternativgruppe) || new Set();
        g.add(e.bewertung);
        gruppen.set(e.alternativgruppe, g);
      }
      if (e.dosierung !== undefined && e.dosierung !== null && typeof e.dosierung !== "string") F(pfad + ".dosierung", "muss Text sein");
    });
    gruppen.forEach((bew, name) => {
      if (bew.has("ueberfluessig") || bew.has("kontraindiziert"))
        F("therapie", "Alternativgruppe " + zitat(name) + " darf nur obligate oder sinnvolle Maßnahmen enthalten");
      else if (bew.size > 1) W("therapie", "Alternativgruppe " + zitat(name) + " mischt obligat und sinnvoll; gewertet wird die höchste Stufe");
    });
    if (therapie.length && !therapie.some((e) => e && e.bewertung === "obligat")) W("therapie", "keine obligate Therapie angegeben");

    // CAVE, Lösung, Quellen
    liste("cave", 1).forEach((e, i) => {
      const pfad = "cave[" + i + "]";
      if (!istObjekt(e)) { F(pfad, "muss ein Objekt sein"); return; }
      if (!istText(e.hinweis)) F(pfad + ".hinweis", "fehlt");
      if (!istText(e.warum)) F(pfad + ".warum", "fehlt");
    });
    pflichtText("musterloesung");
    pflichtText("merksatz");
    liste("quellen", 1).forEach((q, i) => {
      const pfad = "quellen[" + i + "]";
      if (!istObjekt(q)) { F(pfad, "muss ein Objekt { titel, herausgeber, jahr, url } sein"); return; }
      if (!istText(q.titel)) F(pfad + ".titel", "fehlt");
      if (q.jahr !== undefined && !(Number.isInteger(q.jahr) && q.jahr > 1900 && q.jahr < 2100)) F(pfad + ".jahr", "muss eine Jahreszahl sein");
      if (q.url !== undefined && q.url !== "" && !/^https?:\/\//.test(q.url)) F(pfad + ".url", "muss mit http:// oder https:// beginnen");
    });
    if (fall.stand === undefined) F("stand", "fehlt");
    else if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(fall.stand))) F("stand", zitat(fall.stand) + " muss das Format JJJJ-MM haben, z. B. 2026-12");

    return { fehler, warnungen };
  }

  const api = { SCHEMA, SCHWIERIGKEIT, STATUS, BEWERTUNG, leseJson, indexKataloge, pruefeKataloge, pruefeFall };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Pruefung = api;
})(typeof window !== "undefined" ? window : globalThis);
