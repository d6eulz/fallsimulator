/*
 * Spiellogik: Befunde, Bewertung, Punkte, Sterne, Serie.
 * Ohne Oberfläche, testbar mit "node --test".
 */
(function (root) {
  "use strict";

  const PUNKTE = {
    obligat: 10,
    sinnvoll: 5,
    wichtig: 2,
    ueberfluessig: -3,
    kontraindiziert: -15,
    diagnose: 20,
  };
  const STERNE = [
    { ab: 85, sterne: 3 },
    { ab: 60, sterne: 2 },
    { ab: 35, sterne: 1 },
  ];
  const RANG = { obligat: 2, sinnvoll: 1 };

  /* ---------- Referenzbereiche ---------- */
  function referenz(param, geschlecht) {
    if (geschlecht === "w" && param.referenz_w) return param.referenz_w;
    if (geschlecht === "m" && param.referenz_m) return param.referenz_m;
    if (param.referenz) return param.referenz;
    // ohne Angabe zum Geschlecht: weitester Bereich
    const a = param.referenz_w || {};
    const b = param.referenz_m || {};
    const min = [a.min, b.min].filter((x) => x !== null && x !== undefined);
    const max = [a.max, b.max].filter((x) => x !== null && x !== undefined);
    return { min: min.length ? Math.min(...min) : null, max: max.length ? Math.max(...max) : null };
  }

  function bewerteWert(wert, ref) {
    if (ref.min !== null && ref.min !== undefined && wert < ref.min) return "niedrig";
    if (ref.max !== null && ref.max !== undefined && wert > ref.max) return "hoch";
    return "normal";
  }

  function formatZahl(x) {
    if (x === null || x === undefined) return "";
    return String(x).replace(".", ",").replace(/^-/, "−");
  }

  function referenzText(ref) {
    const hasMin = ref.min !== null && ref.min !== undefined;
    const hasMax = ref.max !== null && ref.max !== undefined;
    if (hasMin && hasMax) return formatZahl(ref.min) + (ref.min < 0 ? " bis " : "–") + formatZahl(ref.max);
    if (hasMax) return "≤ " + formatZahl(ref.max);
    if (hasMin) return "≥ " + formatZahl(ref.min);
    return "";
  }

  /* ---------- Befunde ---------- */
  /** Alle im Fall festgelegten Laborwerte, nach Parameter-ID. */
  function fallParameter(fall, kat) {
    const werte = new Map();
    (fall.diagnostik || []).forEach((d) => {
      const k = kat.diagnostik.get(d.katalog_id);
      if (!k || !Array.isArray(k.parameter)) return;
      if (d.wert !== undefined && k.parameter.length === 1) werte.set(k.parameter[0], d.wert);
      if (d.werte) Object.entries(d.werte).forEach(([p, w]) => werte.set(p, w));
    });
    return werte;
  }

  /** Befund einer angeforderten Untersuchung. */
  function befundDiagnostik(fall, kat, katalogId) {
    const k = kat.diagnostik.get(katalogId);
    if (!k) return null;
    const eintrag = (fall.diagnostik || []).find((d) => d.katalog_id === katalogId) || null;
    const geschlecht = fall.patient && fall.patient.geschlecht;
    const res = { id: katalogId, name: k.name, kategorie: k.kategorie, imFall: !!eintrag, eintrag };
    if (Array.isArray(k.parameter)) {
      const imFall = fallParameter(fall, kat);
      res.werte = k.parameter.map((pid) => {
        const p = kat.parameter.get(pid);
        const ref = referenz(p, geschlecht);
        const wert = imFall.has(pid) ? imFall.get(pid) : (geschlecht === "w" && p.normal_w !== undefined ? p.normal_w : geschlecht === "m" && p.normal_m !== undefined ? p.normal_m : p.normal);
        return { id: pid, name: p.name, wert, einheit: p.einheit || "", referenz: referenzText(ref), flag: bewerteWert(wert, ref), hinweis: p.hinweis || "" };
      });
      if (eintrag && eintrag.befund) res.text = eintrag.befund;
      res.auffaellig = res.werte.some((w) => w.flag !== "normal") || !!(eintrag && eintrag.auffaellig);
    } else {
      res.text = eintrag ? eintrag.befund : k.normalbefund;
      res.auffaellig = !!(eintrag && eintrag.auffaellig);
    }
    return res;
  }

  function antwortAnamnese(fall, kat, katalogId) {
    const k = kat.anamnese.get(katalogId);
    if (!k) return null;
    const e = (fall.anamnese || []).find((a) => a.katalog_id === katalogId);
    let text = e ? e.antwort : k.normal;
    if (!e && k.nur_geschlecht && fall.patient && fall.patient.geschlecht !== k.nur_geschlecht) text = "Nicht zutreffend.";
    return { id: katalogId, name: k.name, text, imFall: !!e };
  }

  function befundUntersuchung(fall, kat, katalogId) {
    const k = kat.untersuchung.get(katalogId);
    if (!k) return null;
    const e = (fall.untersuchung || []).find((a) => a.katalog_id === katalogId);
    return { id: katalogId, name: k.name, text: e ? e.befund : k.normal, auffaellig: !!(e && e.auffaellig), imFall: !!e };
  }

  /* ---------- Diagnoseauswahl ---------- */
  function mischen(liste, seed) {
    const a = liste.slice();
    let s = seed >>> 0 || 1;
    const rnd = () => {
      s ^= s << 13; s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function diagnoseOptionen(fall, seed) {
    const opts = [{ name: fall.krankheitsname, richtig: true }].concat(
      (fall.differenzialdiagnosen || []).map((d) => ({ name: d.name, richtig: false, spricht_dagegen: d.spricht_dagegen }))
    );
    return mischen(opts, seed);
  }

  /* ---------- Auswertung ---------- */
  /**
   * auswahl: { anamnese: [], untersuchung: [], diagnostik: [], therapie: [], diagnose: "Name" | null }
   * modus: "zufall" | "modul" | "gezielt"  (gezielt: keine Punkte für die Diagnose)
   */
  function auswerten(fall, kat, auswahl, modus) {
    const set = (x) => new Set(x || []);
    const gewaehlt = {
      anamnese: set(auswahl.anamnese),
      untersuchung: set(auswahl.untersuchung),
      diagnostik: set(auswahl.diagnostik),
      therapie: set(auswahl.therapie),
    };
    let punkte = 0;
    let max = 0;
    const gut = [];
    const fehlte = [];
    const ueberfluessig = [];
    const gefaehrlich = [];
    const nichtBewertet = [];
    const tName = (id) => {
      const k = kat.therapie.get(id);
      return k ? k.name + (k.applikationsweg ? " (" + k.applikationsweg + ")" : "") : id;
    };
    const dName = (id) => (kat.diagnostik.get(id) || { name: id }).name;

    // Anamnese und Untersuchung: wichtige Punkte
    [["anamnese", kat.anamnese, "Anamnese"], ["untersuchung", kat.untersuchung, "Untersuchung"]].forEach(([feld, k, label]) => {
      (fall[feld] || []).forEach((e) => {
        if (!e.wichtig) return;
        max += PUNKTE.wichtig;
        const name = (k.get(e.katalog_id) || { name: e.katalog_id }).name;
        if (gewaehlt[feld].has(e.katalog_id)) {
          punkte += PUNKTE.wichtig;
          gut.push({ bereich: label, name, begruendung: label === "Anamnese" ? "Wichtige Frage gestellt." : "Wichtige Untersuchung durchgeführt.", punkte: PUNKTE.wichtig });
        } else {
          fehlte.push({ bereich: label, name, begruendung: label === "Anamnese" ? "Nicht erfragt: " + e.antwort : "Nicht untersucht: " + e.befund });
        }
      });
    });

    // Diagnostik
    const dImFall = new Map((fall.diagnostik || []).map((d) => [d.katalog_id, d]));
    dImFall.forEach((d, id) => {
      const chosen = gewaehlt.diagnostik.has(id);
      if (d.bewertung === "obligat" || d.bewertung === "sinnvoll") {
        const p = PUNKTE[d.bewertung];
        max += p;
        if (chosen) { punkte += p; gut.push({ bereich: "Diagnostik", name: dName(id), stufe: d.bewertung, begruendung: d.begruendung, punkte: p }); }
        else if (d.bewertung === "obligat") fehlte.push({ bereich: "Diagnostik", name: dName(id), stufe: d.bewertung, begruendung: d.begruendung });
        else fehlte.push({ bereich: "Diagnostik", name: dName(id), stufe: d.bewertung, begruendung: d.begruendung, optional: true });
      } else if (chosen) {
        const p = PUNKTE[d.bewertung];
        punkte += p;
        (d.bewertung === "kontraindiziert" ? gefaehrlich : ueberfluessig).push({ bereich: "Diagnostik", name: dName(id), stufe: d.bewertung, begruendung: d.begruendung, punkte: p });
      }
    });
    gewaehlt.diagnostik.forEach((id) => {
      if (!dImFall.has(id)) nichtBewertet.push({ bereich: "Diagnostik", name: dName(id), begruendung: "Für diesen Fall nicht bewertet. Angezeigt wurde der Normalbefund aus dem Katalog." });
    });

    // Therapie mit Alternativgruppen
    const tImFall = new Map((fall.therapie || []).map((t) => [t.katalog_id, t]));
    const gruppen = new Map();
    tImFall.forEach((t, id) => {
      if ((t.bewertung === "obligat" || t.bewertung === "sinnvoll") && t.alternativgruppe) {
        const g = gruppen.get(t.alternativgruppe) || [];
        g.push(t);
        gruppen.set(t.alternativgruppe, g);
      }
    });
    const erledigteGruppen = new Set();
    tImFall.forEach((t, id) => {
      const chosen = gewaehlt.therapie.has(id);
      if (t.bewertung === "obligat" || t.bewertung === "sinnvoll") {
        if (t.alternativgruppe) {
          if (erledigteGruppen.has(t.alternativgruppe)) return;
          erledigteGruppen.add(t.alternativgruppe);
          const g = gruppen.get(t.alternativgruppe);
          const stufe = g.some((x) => x.bewertung === "obligat") ? "obligat" : "sinnvoll";
          const p = PUNKTE[stufe];
          max += p;
          const treffer = g.filter((x) => gewaehlt.therapie.has(x.katalog_id));
          const optionen = g.map((x) => tName(x.katalog_id)).join(" oder ");
          if (treffer.length) {
            const best = treffer.sort((a, b) => RANG[b.bewertung] - RANG[a.bewertung])[0];
            const pp = PUNKTE[best.bewertung];
            punkte += pp;
            gut.push({ bereich: "Therapie", name: treffer.map((x) => tName(x.katalog_id)).join(", "), stufe: best.bewertung, begruendung: best.begruendung, dosierung: best.dosierung, gruppe: t.alternativgruppe, punkte: pp });
          } else {
            fehlte.push({ bereich: "Therapie", name: t.alternativgruppe + ": " + optionen, stufe, begruendung: g[0].begruendung, dosierung: g.map((x) => x.dosierung).filter(Boolean).join(" · "), optional: stufe === "sinnvoll" });
          }
          return;
        }
        const p = PUNKTE[t.bewertung];
        max += p;
        if (chosen) { punkte += p; gut.push({ bereich: "Therapie", name: tName(id), stufe: t.bewertung, begruendung: t.begruendung, dosierung: t.dosierung, punkte: p }); }
        else fehlte.push({ bereich: "Therapie", name: tName(id), stufe: t.bewertung, begruendung: t.begruendung, dosierung: t.dosierung, optional: t.bewertung === "sinnvoll" });
      } else if (chosen) {
        const p = PUNKTE[t.bewertung];
        punkte += p;
        (t.bewertung === "kontraindiziert" ? gefaehrlich : ueberfluessig).push({ bereich: "Therapie", name: tName(id), stufe: t.bewertung, begruendung: t.begruendung, punkte: p });
      }
    });
    gewaehlt.therapie.forEach((id) => {
      if (!tImFall.has(id)) nichtBewertet.push({ bereich: "Therapie", name: tName(id), begruendung: "Für diesen Fall nicht bewertet. Das heißt nicht, dass die Maßnahme hier unbedenklich ist." });
    });

    // Verdachtsdiagnose
    const diagnose = { gewaehlt: auswahl.diagnose || null, richtig: auswahl.diagnose === fall.krankheitsname, gewertet: modus !== "gezielt" };
    if (diagnose.gewertet) {
      max += PUNKTE.diagnose;
      if (diagnose.richtig) punkte += PUNKTE.diagnose;
      else {
        const dd = (fall.differenzialdiagnosen || []).find((d) => d.name === auswahl.diagnose);
        diagnose.sprichtDagegen = dd ? dd.spricht_dagegen : "";
      }
    }

    const roh = punkte;
    punkte = Math.max(0, punkte);
    const prozent = max ? Math.round((punkte / max) * 100) : 0;
    let sterne = 0;
    for (const s of STERNE) if (prozent >= s.ab) { sterne = s.sterne; break; }
    const begrenzt = gefaehrlich.length > 0 && sterne > 1;
    if (begrenzt) sterne = 1;
    return { punkte, roh, max, prozent, sterne, begrenzt, gut, fehlte, ueberfluessig, gefaehrlich, nichtBewertet, diagnose };
  }

  /* ---------- Serie ---------- */
  function tagString(d) {
    const z = (n) => String(n).padStart(2, "0");
    return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate());
  }
  function plusTage(tag, n) {
    const [y, m, d] = tag.split("-").map(Number);
    const dt = new Date(y, m - 1, d + n, 12);
    return tagString(dt);
  }
  /** Tage in Folge mit mindestens einem abgeschlossenen Fall; ein heute noch offener Tag bricht die Serie nicht. */
  function serie(tage, heute) {
    const s = tage instanceof Set ? tage : new Set(tage || []);
    let tag = s.has(heute) ? heute : plusTage(heute, -1);
    let n = 0;
    while (s.has(tag)) { n++; tag = plusTage(tag, -1); }
    return n;
  }

  const api = { PUNKTE, STERNE, referenz, bewerteWert, referenzText, formatZahl, fallParameter, befundDiagnostik, antwortAnamnese,
    befundUntersuchung, mischen, diagnoseOptionen, auswerten, serie, tagString, plusTage };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Logik = api;
})(typeof window !== "undefined" ? window : globalThis);
