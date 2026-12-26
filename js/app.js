/* Fallsimulator – Oberfläche. Daten: module.json, katalog/*.json, faelle/*.json (über faelle/index.json). */
(function () {
  "use strict";

  const P = window.Pruefung;
  const L = window.Logik;
  const VERSION = "1.2.0";
  const KEY = { theme: "fs.theme", fortschritt: "fs.fortschritt", laufend: "fs.laufend", ansicht: "fs.ansicht" };
  const SCHRITTE = ["Vorstellung", "Anamnese und Untersuchung", "Diagnostik", "Verdachtsdiagnose", "Therapie", "Feedback"];
  const SCHWIERIGKEIT = [["leicht", "leicht"], ["mittel", "mittel"], ["schwer", "schwer"]];
  const MODI = {
    zufall: { titel: "Zufälliger Fall", text: "Ein unbekannter Fall aus deiner Auswahl. Bevorzugt Fälle, die du noch nicht gespielt hast." },
    modul: { titel: "Nach Modul", text: "Fälle eines Moduls gezielt durcharbeiten und den Fortschritt im Blick behalten." },
    gezielt: { titel: "Nach Krankheitsbild", text: "Ein bekanntes Krankheitsbild üben. Die Diagnose ist bekannt und gibt keine Punkte." },
  };

  const $app = document.getElementById("app");
  const $center = document.getElementById("topbarCenter");

  /* ---------------- Speicher ---------------- */
  const store = {
    get(k, f) { try { const v = localStorage.getItem(k); return v === null ? f : JSON.parse(v); } catch (e) { return f; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { toast("Speichern im Browser nicht möglich (privater Modus?)"); return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} },
  };

  const state = {
    geladen: false,
    ladefehler: "",
    roh: {},
    kat: null,
    faelle: [],
    byId: new Map(),
    pruefung: [],
    module: [],
    modus: "zufall",
    filter: { semester: [], modul: "", fachgebiet: [], schwierigkeit: [] },
    view: "start",
    spiel: null,
    ui: { dQuery: "", dKat: "", tQuery: "", tKat: "", akteOffen: window.innerWidth > 900 },
  };
  (function () {
    const a = store.get(KEY.ansicht, {}) || {};
    if (MODI[a.modus]) state.modus = a.modus;
    const f = a.filter || {};
    ["semester", "fachgebiet", "schwierigkeit"].forEach((k) => { if (Array.isArray(f[k])) state.filter[k] = f[k]; });
    if (typeof f.modul === "string") state.filter.modul = f.modul;
  })();

  /* ---------------- Hilfen ---------------- */
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const norm = (s) => String(s || "").toLowerCase().replace(/ß/g, "ss").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const fmt = (x) => L.formatZahl(x);
  function toast(msg) {
    const t = document.createElement("div");
    t.className = "toast";
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2800);
  }
  const ICON = {
    zufall: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>',
    modul: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>',
    gezielt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"/></svg>',
    flame: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c1 3.5-1.5 5.2-1.5 7.7 0 1.4 1 2.3 2.1 2.3 1.6 0 2.4-1.3 2.4-3 2.4 2 4 4.6 4 7.4C19 20.2 15.9 23 12 23s-7-2.8-7-6.6C5 10.8 10.4 8.3 12 2z"/></svg>',
    ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    bad: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 2 21h20L12 3z"/><path d="M12 10v5M12 18h.01"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/></svg>',
    minus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 12h12"/></svg>',
    question: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5h.01"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  };
  const sterne = (n, big) => '<span class="stars' + (big ? " big" : "") + '" aria-label="' + n + ' von 3 Sternen">' +
    [1, 2, 3].map((i) => '<span class="' + (i <= n ? "on" : "") + '">' + ICON.star + "</span>").join("") + "</span>";
  function alterText(a) { return a < 1 ? "unter 1 Jahr" : a === 1 ? "1 Jahr" : a + " Jahre"; }
  const geschlechtText = { w: "weiblich", m: "männlich", d: "divers" };
  const heute = () => L.tagString(new Date());

  /* ---------------- Laden ---------------- */
  async function holeJson(url) {
    const r = await fetch(url + (url.includes("?") ? "&" : "?") + "t=" + Date.now(), { cache: "no-store" });
    if (!r.ok) throw new Error(url + ": HTTP " + r.status);
    return r.text();
  }

  async function laden() {
    try {
      const dateien = { module: "module.json", diagnostik: "katalog/diagnostik.json", therapie: "katalog/therapie.json",
        anamnese: "katalog/anamnese.json", untersuchung: "katalog/untersuchung.json" };
      const texte = await Promise.all(Object.values(dateien).map(holeJson));
      Object.keys(dateien).forEach((k, i) => {
        const r = P.leseJson(texte[i], dateien[k]);
        if (!r.ok) throw new Error(r.fehler[0].datei + ": " + r.fehler[0].meldung);
        state.roh[k] = r.daten;
      });
    } catch (e) {
      state.ladefehler = "Die Kataloge konnten nicht geladen werden (" + e.message + ").";
      return render();
    }
    const katFehler = P.pruefeKataloge(state.roh);
    state.kat = P.indexKataloge(state.roh);
    state.module = state.roh.module.module || [];
    if (katFehler.length) state.pruefung.push({ datei: "Kataloge", fehler: katFehler, warnungen: [] });

    let index;
    try {
      const r = P.leseJson(await holeJson("faelle/index.json"), "faelle/index.json");
      if (!r.ok) throw new Error(r.fehler[0].meldung);
      index = r.daten;
    } catch (e) {
      state.ladefehler = "Das Fallverzeichnis faelle/index.json fehlt. Es wird beim Veröffentlichen automatisch erzeugt; lokal mit „node tools/fallverzeichnis.js“.";
      return render();
    }
    const ergebnisse = await Promise.all((index.dateien || []).map(async (datei) => {
      const pfad = "faelle/" + datei;
      try {
        const r = P.leseJson(await holeJson(pfad), pfad);
        if (!r.ok) return { datei: pfad, fehler: r.fehler, warnungen: [] };
        const p = P.pruefeFall(r.daten, pfad, state.kat);
        return { datei: pfad, fall: r.daten, fehler: p.fehler, warnungen: p.warnungen };
      } catch (e) {
        return { datei: pfad, fehler: [{ datei: pfad, feld: "", meldung: "nicht ladbar (" + e.message + ")" }], warnungen: [] };
      }
    }));
    const ids = new Set();
    ergebnisse.forEach((e) => {
      if (e.fall && !e.fehler.length && ids.has(e.fall.id)) e.fehler.push({ datei: e.datei, feld: "id", meldung: "„" + e.fall.id + "“ ist doppelt vergeben" });
      if (e.fehler.length || e.warnungen.length) state.pruefung.push({ datei: e.datei, fehler: e.fehler, warnungen: e.warnungen });
      if (e.fall && !e.fehler.length) {
        ids.add(e.fall.id);
        state.faelle.push(e.fall);
      }
    });
    state.faelle.sort((a, b) => a.kurztitel.localeCompare(b.kurztitel, "de"));
    state.byId = new Map(state.faelle.map((f) => [f.id, f]));
    state.geladen = true;
    const lauf = store.get(KEY.laufend, null);
    if (lauf && state.byId.has(lauf.id) && !lauf.abgeschlossen) state.fortsetzen = lauf;
    render();
  }

  /* ---------------- Fortschritt ---------------- */
  const fortschritt = () => store.get(KEY.fortschritt, { faelle: {}, tage: [] });
  function speichereErgebnis(fall, erg) {
    const f = fortschritt();
    const alt = f.faelle[fall.id] || { versuche: 0, best: 0, sterne: 0 };
    f.faelle[fall.id] = {
      versuche: alt.versuche + 1,
      best: Math.max(alt.best, erg.punkte),
      sterne: Math.max(alt.sterne, erg.sterne),
      prozent: Math.max(alt.prozent || 0, erg.prozent),
      zuletzt: heute(),
    };
    if (!f.tage.includes(heute())) f.tage.push(heute());
    f.tage = f.tage.slice(-400);
    store.set(KEY.fortschritt, f);
  }
  function kennzahlen() {
    const f = fortschritt();
    const ids = Object.keys(f.faelle).filter((id) => state.byId.has(id));
    return {
      gespielt: ids.length,
      punkte: ids.reduce((s, id) => s + f.faelle[id].best, 0),
      sterne: ids.reduce((s, id) => s + f.faelle[id].sterne, 0),
      serie: L.serie(f.tage, heute()),
    };
  }
  function pills() {
    const k = state.geladen ? kennzahlen() : { serie: 0, punkte: 0 };
    document.getElementById("pillSerie").innerHTML = '<span class="flame">' + ICON.flame + "</span>" + k.serie + (k.serie === 1 ? " Tag" : " Tage");
    document.getElementById("pillPunkte").innerHTML = '<span style="color:var(--star)">' + ICON.star.replace("<svg", '<svg fill="currentColor"') + "</span>" + k.punkte;
  }

  /* ---------------- Filter ---------------- */
  const modul = (id) => state.module.find((m) => m.id === id);
  const fallSemester = (fall) => [...new Set(fall.module.flatMap((m) => (modul(m) ? modul(m).semester : [])))];
  function passt(fall, ohneModul) {
    const f = state.filter;
    if (f.semester.length && !fallSemester(fall).some((s) => f.semester.includes(s))) return false;
    if (!ohneModul && f.modul && !fall.module.includes(f.modul)) return false;
    if (f.fachgebiet.length && !fall.fachgebiete.some((g) => f.fachgebiet.includes(g))) return false;
    if (f.schwierigkeit.length && !f.schwierigkeit.includes(fall.schwierigkeit)) return false;
    return true;
  }
  const pool = (ohneModul) => state.faelle.filter((f) => passt(f, ohneModul));
  function speichereAnsicht() {
    store.set(KEY.ansicht, { modus: state.modus, filter: state.filter });
  }

  /* ---------------- Rendering ---------------- */
  function render() {
    pills();
    document.getElementById("version").textContent = "Version " + VERSION + " · " + state.faelle.length + (state.faelle.length === 1 ? " Fall" : " Fälle");
    if (state.view === "fall" && state.spiel) return renderFall();
    if (state.view === "bericht") return renderBericht();
    renderStart();
  }

  function statusHinweis(fall) {
    if (fall.status === "demo") return '<div class="notice notice-warn">' + ICON.warn + "<span><strong>Demofall zum Funktionstest.</strong> Fachlich nicht geprüft.</span></div>";
    if (fall.status === "entwurf") return '<div class="notice notice-warn">' + ICON.warn + "<span><strong>Entwurf:</strong> fachlich nicht geprüft.</span></div>";
    return "";
  }
  const statusTag = (fall) => fall.status === "demo" ? '<span class="tag tag-warn">Demo</span>' : fall.status === "entwurf" ? '<span class="tag tag-warn">fachlich nicht geprüft</span>' : '<span class="tag tag-brand">geprüft</span>';

  function fallKarte(fall, modus) {
    const f = fortschritt().faelle[fall.id];
    const titel = modus === "gezielt" ? fall.krankheitsname : fall.kurztitel;
    return '<button class="card case-card" data-start="' + esc(fall.id) + '" data-modus="' + modus + '">' +
      '<div class="tags">' + fall.fachgebiete.map((g) => '<span class="tag">' + esc(g) + "</span>").join("") + "</div>" +
      "<h3>" + esc(titel) + "</h3>" +
      (modus === "gezielt" ? '<div class="muted">' + esc(fall.kurztitel) + "</div>" : "") +
      '<div class="meta"><span class="tags"><span class="tag tag-info">' + esc(fall.schwierigkeit) + "</span>" + statusTag(fall) + "</span>" +
      (f ? sterne(f.sterne) : '<span class="muted">neu</span>') + "</div></button>";
  }

  function renderStart() {
    state.view = "start";
    $center.innerHTML = "";
    window.scrollTo(0, 0);
    if (state.ladefehler) {
      $app.innerHTML = '<div class="wrap"><div class="notice notice-bad">' + ICON.warn + "<span>" + esc(state.ladefehler) + "</span></div>" + berichtLink() + "</div>";
      bindStart();
      return;
    }
    if (!state.geladen) {
      $app.innerHTML = '<div class="wrap"><p class="muted">Fälle werden geladen …</p></div>';
      return;
    }
    const k = kennzahlen();
    const fp = fortschritt();
    let h = '<div class="wrap">';
    h += '<div class="hello"><h1>Patientenfälle</h1><p>Vorstellung, Anamnese, Diagnostik, Verdachtsdiagnose, Therapie und Feedback. ' +
      state.faelle.length + (state.faelle.length === 1 ? " Fall" : " Fälle") + " verfügbar.</p></div>";
    h += '<div class="stats">' +
      stat(k.gespielt + " / " + state.faelle.length, "Fälle abgeschlossen") +
      stat('<span style="color:var(--star);display:inline-flex">' + ICON.star.replace("<svg", '<svg width="22" height="22" fill="currentColor"') + "</span>" + k.sterne + " / " + state.faelle.length * 3, "Sterne") +
      stat(k.punkte, "Punkte") +
      stat('<span class="flame" style="color:#e8590c;display:inline-flex">' + ICON.flame.replace("<svg", '<svg width="22" height="22"') + "</span>" + k.serie, k.serie === 1 ? "Tag in Folge" : "Tage in Folge") +
      "</div>";
    if (state.fortsetzen) {
      const f = state.byId.get(state.fortsetzen.id);
      h += '<div class="resume"><div><strong>Fall fortsetzen: ' + esc(state.fortsetzen.modus === "gezielt" ? f.krankheitsname : f.kurztitel) + "</strong><br><span>Schritt " +
        (state.fortsetzen.schritt + 1) + " von 6 · " + esc(SCHRITTE[state.fortsetzen.schritt]) + '</span></div><div style="display:flex;gap:8px"><button class="btn btn-sm btn-ghost btn-danger" id="verwerfen">Verwerfen</button><button class="btn btn-primary" id="fortsetzen">Fortsetzen</button></div></div>';
    }

    h += '<h2 class="section-title">Modus</h2><div class="modes">' + Object.entries(MODI).map(([id, m]) =>
      '<button class="mode' + (state.modus === id ? " on" : "") + '" data-mode="' + id + '"><div class="mode-icon">' + ICON[id] + "</div><h3>" + m.titel + "</h3><p>" + m.text + "</p></button>").join("") + "</div>";

    h += filterKarte();

    const liste = pool();
    if (state.modus === "zufall") {
      h += '<div class="card big-start" style="margin-top:16px"><div><h3>Zufälligen Fall starten</h3><div class="muted">' + liste.length +
        (liste.length === 1 ? " passender Fall" : " passende Fälle") + ", davon " + liste.filter((f) => !fp.faelle[f.id]).length + ' noch nicht gespielt.</div></div><button class="btn btn-primary" id="zufallStart"' +
        (liste.length ? "" : " disabled") + ">Fall starten</button></div>";
      h += '<h2 class="section-title">Passende Fälle</h2>' + (liste.length ? '<div class="grid-cases">' + liste.map((f) => fallKarte(f, "zufall")).join("") + "</div>" : leer());
    } else if (state.modus === "modul") {
      const mods = modulUebersicht(true);
      h += '<h2 class="section-title">Module</h2>' + (mods.length ? '<div class="module-list">' + mods.map((m) => modulKachel(m, true)).join("") + "</div>" : leer());
      if (state.filter.modul) {
        h += '<h2 class="section-title">' + esc((modul(state.filter.modul) || {}).name || "") + "</h2>" +
          (liste.length ? '<div class="grid-cases">' + liste.map((f) => fallKarte(f, "modul")).join("") + "</div>" : leer());
      }
    } else {
      const sortiert = liste.slice().sort((a, b) => a.krankheitsname.localeCompare(b.krankheitsname, "de"));
      h += '<h2 class="section-title">Krankheitsbilder</h2>' + (sortiert.length ? '<div class="grid-cases">' + sortiert.map((f) => fallKarte(f, "gezielt")).join("") + "</div>" : leer());
    }

    const fortschrittMods = modulUebersicht(false).filter((m) => m.gesamt);
    if (Object.keys(fp.faelle).length && fortschrittMods.length) {
      h += '<h2 class="section-title">Fortschritt je Modul</h2><div class="module-list">' + fortschrittMods.map((m) => modulKachel(m, false)).join("") + "</div>";
    }
    h += berichtLink();
    h += "</div>";
    $app.innerHTML = h;
    bindStart();
  }

  const stat = (v, l) => '<div class="card stat"><div class="stat-value">' + v + '</div><div class="stat-label">' + l + "</div></div>";
  const leer = () => '<div class="card empty-state">Keine Fälle für diese Auswahl. Filter anpassen oder zurücksetzen.</div>';
  function berichtLink() {
    const n = state.pruefung.filter((p) => p.fehler.length).length;
    const w = state.pruefung.filter((p) => !p.fehler.length && p.warnungen.length).length;
    if (!n && !w) return "";
    return '<div class="report-link notice ' + (n ? "notice-bad" : "notice-info") + '">' + (n ? ICON.warn : ICON.info) + "<span>" +
      (n ? n + (n === 1 ? " Datei wurde" : " Dateien wurden") + " wegen Fehlern übersprungen. " : "") +
      (w ? w + (w === 1 ? " Datei hat" : " Dateien haben") + " Warnungen. " : "") +
      '<button class="btn-ghost" style="border:0;background:none;padding:0;color:inherit;font-weight:700;text-decoration:underline;cursor:pointer" id="zumBericht">Prüfbericht ansehen</button></span></div>';
  }

  function modulUebersicht(nurPassend) {
    const fp = fortschritt();
    return state.module.map((m) => {
      const faelle = state.faelle.filter((f) => f.module.includes(m.id) && (!nurPassend || passt(f, true)));
      const gespielt = faelle.filter((f) => fp.faelle[f.id]);
      return { modul: m, gesamt: faelle.length, gespielt: gespielt.length, sterne: gespielt.reduce((s, f) => s + fp.faelle[f.id].sterne, 0) };
    }).filter((x) => x.gesamt > 0);
  }
  function modulKachel(x, klickbar) {
    const p = x.gesamt ? Math.round((x.gespielt / x.gesamt) * 100) : 0;
    return (klickbar ? '<button class="card module-tile' + (state.filter.modul === x.modul.id ? " on" : "") + '" data-modul="' + esc(x.modul.id) + '">' : '<div class="card module-tile" style="cursor:default">') +
      '<div class="top"><strong>' + esc(x.modul.name) + '</strong><span class="muted">' + x.modul.semester.join(".–") + ". Sem.</span></div>" +
      '<div class="bar"><span style="width:' + p + '%"></span></div>' +
      '<div class="muted">' + x.gespielt + " von " + x.gesamt + (x.gesamt === 1 ? " Fall" : " Fällen") + " · " + x.sterne + " von " + x.gesamt * 3 + " Sternen</div>" +
      (klickbar ? "</button>" : "</div>");
  }

  function filterKarte() {
    const f = state.filter;
    const semester = [...new Set(state.module.flatMap((m) => m.semester))].sort((a, b) => a - b)
      .filter((s) => state.faelle.some((fa) => fallSemester(fa).includes(s)));
    const gebiete = [...new Set(state.faelle.flatMap((x) => x.fachgebiete))].sort((a, b) => a.localeCompare(b, "de"));
    const module = state.module.filter((m) => state.faelle.some((fa) => fa.module.includes(m.id)) && (!f.semester.length || m.semester.some((s) => f.semester.includes(s))));
    const chip = (gruppe, wert, label, an) => '<button class="chip' + (an ? " on" : "") + '" data-filter="' + gruppe + '" data-wert="' + esc(wert) + '">' + esc(label) + "</button>";
    let h = '<div class="card filters">';
    h += '<div class="filter-row"><span class="label">Semester</span><div class="chips">' + (semester.length ? semester.map((s) => chip("semester", s, s + ". Semester", f.semester.includes(s))).join("") : '<span class="muted">–</span>') + "</div></div>";
    if (state.modus !== "modul") {
      h += '<div class="filter-row"><span class="label">Modul</span><select id="filterModul"><option value="">alle Module</option>' +
        module.map((m) => '<option value="' + esc(m.id) + '"' + (f.modul === m.id ? " selected" : "") + ">" + esc(m.name) + "</option>").join("") + "</select></div>";
    }
    h += '<div class="filter-row"><span class="label">Fachgebiet</span><div class="chips">' + gebiete.map((g) => chip("fachgebiet", g, g, f.fachgebiet.includes(g))).join("") + "</div></div>";
    h += '<div class="filter-row"><span class="label">Schwierigkeit</span><div class="chips">' + SCHWIERIGKEIT.map(([w, l]) => chip("schwierigkeit", w, l, f.schwierigkeit.includes(w))).join("") + "</div></div>";
    const n = pool().length;
    h += '<div class="filter-foot"><span class="muted"><strong style="color:var(--ink)">' + n + "</strong> " + (n === 1 ? "Fall passt" : "Fälle passen") + ' zur Auswahl</span><button class="btn btn-sm btn-ghost" id="filterReset">Filter zurücksetzen</button></div>';
    return h + "</div>";
  }

  function bindStart() {
    const on = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
    $app.querySelectorAll("[data-mode]").forEach((b) => (b.onclick = () => {
      state.modus = b.dataset.mode;
      if (state.modus === "modul" && state.filter.modul && !state.module.some((m) => m.id === state.filter.modul)) state.filter.modul = "";
      speichereAnsicht();
      renderStart();
    }));
    $app.querySelectorAll("[data-filter]").forEach((b) => (b.onclick = () => {
      const g = b.dataset.filter;
      const w = g === "semester" ? parseInt(b.dataset.wert, 10) : b.dataset.wert;
      const arr = state.filter[g];
      const i = arr.indexOf(w);
      i >= 0 ? arr.splice(i, 1) : arr.push(w);
      if (g === "semester" && state.filter.modul) {
        const m = modul(state.filter.modul);
        if (m && state.filter.semester.length && !m.semester.some((s) => state.filter.semester.includes(s))) state.filter.modul = "";
      }
      speichereAnsicht();
      renderStart();
    }));
    const sel = document.getElementById("filterModul");
    if (sel) sel.onchange = () => { state.filter.modul = sel.value; speichereAnsicht(); renderStart(); };
    $app.querySelectorAll("[data-modul]").forEach((b) => (b.onclick = () => {
      state.filter.modul = state.filter.modul === b.dataset.modul ? "" : b.dataset.modul;
      speichereAnsicht();
      renderStart();
    }));
    on("filterReset", () => { state.filter = { semester: [], modul: "", fachgebiet: [], schwierigkeit: [] }; speichereAnsicht(); renderStart(); });
    on("zufallStart", () => zufallsFall());
    $app.querySelectorAll("[data-start]").forEach((b) => (b.onclick = () => starteFall(b.dataset.start, b.dataset.modus)));
    on("fortsetzen", () => { state.spiel = state.fortsetzen; state.fortsetzen = null; state.view = "fall"; render(); });
    on("verwerfen", () => { store.del(KEY.laufend); state.fortsetzen = null; renderStart(); });
    on("zumBericht", () => { state.view = "bericht"; render(); });
  }

  function zufallsFall(ausser) {
    const fp = fortschritt();
    let kandidaten = pool().filter((f) => f.id !== ausser);
    if (!kandidaten.length) kandidaten = pool();
    if (!kandidaten.length) return toast("Keine Fälle für diese Auswahl");
    const neu = kandidaten.filter((f) => !fp.faelle[f.id]);
    const aus = neu.length ? neu : kandidaten;
    starteFall(aus[Math.floor(Math.random() * aus.length)].id, "zufall");
  }

  function starteFall(id, modus) {
    state.spiel = { id, modus: modus || "zufall", schritt: 0, seed: Math.floor(Math.random() * 1e9) + 1,
      anamnese: [], untersuchung: [], diagnostik: [], therapie: [], diagnose: null, abgeschlossen: false, ergebnis: null };
    state.fortsetzen = null;
    state.ui.dQuery = state.ui.tQuery = state.ui.dKat = state.ui.tKat = "";
    state.view = "fall";
    speichereSpiel();
    render();
  }
  function speichereSpiel() {
    if (state.spiel) store.set(KEY.laufend, state.spiel);
  }

  /* ---------------- Prüfbericht ---------------- */
  function renderBericht() {
    $center.innerHTML = '<span class="case-title-top">Prüfbericht</span>';
    window.scrollTo(0, 0);
    let h = '<div class="wrap"><button class="btn btn-sm btn-ghost" id="zurueck">' + ICON.back.replace("<svg", '<svg width="18" height="18"') + " Zur Übersicht</button>";
    h += '<h1 style="margin:14px 0 6px;font-size:24px">Prüfbericht</h1><p class="muted" style="margin:0 0 16px">Dateien mit Fehlern werden übersprungen, die App läuft mit den übrigen Fällen weiter. Warnungen verhindern das Laden nicht.</p>';
    if (!state.pruefung.length) h += '<div class="card empty-state">Alle Dateien sind fehlerfrei.</div>';
    else {
      h += '<div class="card panel">' + state.pruefung.map((p) => '<div class="report-item"><strong><code>' + esc(p.datei) + "</code></strong> " +
        (p.fehler.length ? '<span class="tag" style="background:var(--bad-bg);color:var(--bad)">übersprungen</span>' : '<span class="tag tag-info">geladen</span>') +
        "<ul>" + p.fehler.map((f) => '<li class="err">' + (f.feld ? "<code>" + esc(f.feld) + "</code>: " : "") + esc(f.meldung) + "</li>").join("") +
        p.warnungen.map((f) => '<li class="warn">Warnung · ' + (f.feld ? "<code>" + esc(f.feld) + "</code>: " : "") + esc(f.meldung) + "</li>").join("") + "</ul></div>").join("") + "</div>";
    }
    h += "</div>";
    $app.innerHTML = h;
    document.getElementById("zurueck").onclick = () => { state.view = "start"; render(); };
  }

  /* ---------------- Fall ---------------- */
  function renderFall() {
    const s = state.spiel;
    const fall = state.byId.get(s.id);
    if (!fall) { state.view = "start"; store.del(KEY.laufend); return render(); }
    const gezielt = s.modus === "gezielt";
    $center.innerHTML = '<span class="case-title-top">' + esc(gezielt || s.abgeschlossen ? fall.krankheitsname : fall.kurztitel) + "</span>";

    let h = '<div class="case">';
    h += '<div class="case-head"><div><button class="btn btn-sm btn-ghost" id="zurueck" style="margin-left:-10px">' + ICON.back.replace("<svg", '<svg width="18" height="18"') + " Übersicht</button>" +
      "<h1>" + esc(gezielt || s.abgeschlossen ? fall.krankheitsname : fall.kurztitel) + "</h1>" +
      '<div class="tags">' + fall.fachgebiete.map((g) => '<span class="tag">' + esc(g) + "</span>").join("") +
      '<span class="tag tag-info">' + esc(fall.schwierigkeit) + "</span>" + statusTag(fall) +
      '<span class="tag">' + esc(MODI[s.modus].titel) + "</span></div></div></div>";
    const hinweis = statusHinweis(fall);
    if (hinweis) h += '<div style="margin-bottom:14px">' + hinweis + "</div>";

    h += '<nav class="stepper" aria-label="Schritte">' + SCHRITTE.map((t, i) => {
      const dis = i === 5 ? !s.abgeschlossen : false;
      const done = s.abgeschlossen || i < s.schritt;
      return '<button class="step' + (i === s.schritt ? " on" : "") + (done && i !== s.schritt ? " done" : "") + '" data-schritt="' + i + '"' + (dis ? " disabled" : "") +
        '><span class="num">' + (i + 1) + '</span><span class="lbl">' + t + "</span></button>";
    }).join("") + "</nav>";

    const inhalt = [schrittVorstellung, schrittAnamnese, schrittDiagnostik, schrittDiagnose, schrittTherapie, schrittFeedback][s.schritt](fall);
    if (s.schritt === 5) h += inhalt;
    else h += '<div class="case-grid"><div class="card panel">' + inhalt + "</div>" + akte(fall) + "</div>";
    h += "</div>";
    $app.innerHTML = h;
    bindFall(fall);
  }

  function akte(fall) {
    const s = state.spiel;
    const p = fall.patient;
    let h = '<aside class="card akte' + (state.ui.akteOffen ? "" : " collapsed") + '">';
    h += '<button class="akte-toggle" id="akteToggle"><span>Patientenakte</span><span class="muted">' + (state.ui.akteOffen ? "ausblenden" : "anzeigen") + "</span></button>";
    h += '<div class="akte-body"><div class="akte-sec"><h3>Patient</h3><div>' + alterText(p.alter) + ", " + geschlechtText[p.geschlecht] + (p.gewicht_kg ? ", " + fmt(p.gewicht_kg) + " kg" : "") +
      (p.setting ? " · " + esc(p.setting) : "") + "</div>" + vitalwerte(p) + "</div>";
    if (s.anamnese.length) h += '<div class="akte-sec"><h3>Anamnese</h3>' + s.anamnese.map((id) => {
      const a = L.antwortAnamnese(fall, state.kat, id);
      return '<div class="akte-item"><b>' + esc(a.name) + "</b>" + esc(a.text) + "</div>";
    }).join("") + "</div>";
    if (s.untersuchung.length) h += '<div class="akte-sec"><h3>Untersuchung</h3>' + s.untersuchung.map((id) => {
      const u = L.befundUntersuchung(fall, state.kat, id);
      return '<div class="akte-item"><b>' + esc(u.name) + "</b>" + esc(u.text) + "</div>";
    }).join("") + "</div>";
    if (s.diagnostik.length) h += '<div class="akte-sec"><h3>Diagnostik</h3>' + s.diagnostik.map((id) => {
      const b = L.befundDiagnostik(fall, state.kat, id);
      let t;
      if (b.werte) {
        const abn = b.werte.filter((w) => w.flag !== "normal");
        t = abn.length ? abn.map((w) => esc(w.name) + " " + fmt(w.wert) + (w.einheit ? " " + esc(w.einheit) : "") + (w.flag === "hoch" ? " ↑" : " ↓")).join(", ") : "im Normbereich";
      } else t = esc(b.text);
      return '<div class="akte-item"><b>' + esc(b.name) + "</b>" + t + "</div>";
    }).join("") + "</div>";
    if (s.diagnose && s.modus !== "gezielt") h += '<div class="akte-sec"><h3>Verdachtsdiagnose</h3>' + esc(s.diagnose) + "</div>";
    if (s.therapie.length) h += '<div class="akte-sec"><h3>Therapie</h3>' + s.therapie.map((id) => {
      const t = state.kat.therapie.get(id);
      return '<div class="akte-item">' + esc(t.name) + (t.applikationsweg ? ' <span class="muted">' + esc(t.applikationsweg) + "</span>" : "") + "</div>";
    }).join("") + "</div>";
    return h + "</div></aside>";
  }

  function vitalwerte(p) {
    const v = p.vitalwerte;
    const namen = { RR: "Blutdruck", HF: "Herzfrequenz", AF: "Atemfrequenz", SpO2: "SpO₂", Temp: "Temperatur", GCS: "GCS" };
    return '<div class="vitals" style="margin-top:10px">' + Object.keys(v).map((k) => '<div class="vital"><span>' + esc(namen[k] || k) + "</span><strong>" + esc(v[k]) + "</strong></div>").join("") + "</div>";
  }

  const weiter = (schritt, label) => '<div class="nav-row">' + (schritt > 1 ? '<button class="btn btn-ghost" data-geh="' + (schritt - 2) + '">← Zurück</button>' : "<span></span>") +
    '<button class="btn btn-primary" data-geh="' + schritt + '">' + label + " →</button></div>";

  function schrittVorstellung(fall) {
    const p = fall.patient;
    return "<h2>Vorstellung</h2>" +
      '<div class="patient-line">' + alterText(p.alter) + ", " + geschlechtText[p.geschlecht] + (p.gewicht_kg ? ", " + fmt(p.gewicht_kg) + " kg" : "") + (p.setting ? " · " + esc(p.setting) : "") + "</div>" +
      '<p class="quote">' + esc(p.vorstellung) + "</p>" +
      '<div class="subhead">Leitsymptome</div><div class="tags">' + p.leitsymptome.map((x) => '<span class="tag tag-brand">' + esc(x) + "</span>").join("") + "</div>" +
      '<div class="subhead">Vitalwerte</div>' + vitalwerte(p).replace(' style="margin-top:10px"', "") +
      weiter(1, "Anamnese und Untersuchung");
  }

  function schrittAnamnese(fall) {
    const s = state.spiel;
    const g = fall.patient.geschlecht;
    const themen = state.roh.anamnese.eintraege.filter((e) => !e.nur_geschlecht || e.nur_geschlecht === g);
    const bereiche = state.roh.untersuchung.eintraege;
    const karte = (art, e) => {
      const offen = s[art].includes(e.id);
      const r = art === "anamnese" ? L.antwortAnamnese(fall, state.kat, e.id) : L.befundUntersuchung(fall, state.kat, e.id);
      return '<button class="choice' + (offen ? " opened" : "") + '" data-' + art + '="' + esc(e.id) + '"' + (offen || s.abgeschlossen ? " disabled" : "") + ">" +
        '<span class="name">' + esc(e.name) + (offen && r.auffaellig ? '<span class="flag-dot" title="auffällig"></span>' : "") + "</span>" +
        (offen ? '<span class="answer">' + esc(r.text) + "</span>" : '<span class="hint">' + (art === "anamnese" ? "Fragen" : "Untersuchen") + "</span>") + "</button>";
    };
    return "<h2>Anamnese und Untersuchung</h2><p class=\"lead\">Wähle einzeln, was du erfragen und untersuchen möchtest. Die Reihenfolge wird nicht bewertet.</p>" +
      '<div class="subhead">Anamnese <span class="muted">' + s.anamnese.length + " von " + themen.length + "</span></div>" +
      '<div class="choice-grid">' + themen.map((e) => karte("anamnese", e)).join("") + "</div>" +
      '<div class="subhead">Körperliche Untersuchung <span class="muted">' + s.untersuchung.length + " von " + bereiche.length + "</span></div>" +
      '<div class="choice-grid">' + bereiche.map((e) => karte("untersuchung", e)).join("") + "</div>" +
      weiter(2, "Diagnostik");
  }

  function befundKarte(fall, id) {
    const b = L.befundDiagnostik(fall, state.kat, id);
    let h = '<div class="result' + (b.auffaellig ? " abn" : "") + '"><div class="result-head"><strong>' + esc(b.name) + '</strong><span class="tag">' + esc(b.kategorie) + "</span></div>";
    if (b.werte) {
      h += '<table class="lab"><thead><tr><th>Parameter</th><th>Wert</th><th>Referenz</th></tr></thead><tbody>' + b.werte.map((w) =>
        "<tr><td>" + esc(w.name) + (w.hinweis ? ' <span class="muted">(' + esc(w.hinweis) + ")</span>" : "") + '</td><td class="val ' + w.flag + '">' + fmt(w.wert) + (w.einheit ? " " + esc(w.einheit) : "") +
        (w.flag === "hoch" ? '<span class="arrow">▲</span>' : w.flag === "niedrig" ? '<span class="arrow">▼</span>' : "") + '</td><td class="ref">' + esc(w.referenz) + (w.einheit && w.referenz ? " " + esc(w.einheit) : "") + "</td></tr>").join("") + "</tbody></table>";
      if (b.text) h += '<div style="margin-top:8px">' + esc(b.text) + "</div>";
    } else h += "<div>" + esc(b.text) + "</div>";
    return h + "</div>";
  }

  function katalogListe(art) {
    const s = state.spiel;
    const kat = art === "d" ? state.roh.diagnostik.eintraege : state.roh.therapie.eintraege;
    const q = norm(art === "d" ? state.ui.dQuery : state.ui.tQuery);
    const k = art === "d" ? state.ui.dKat : state.ui.tKat;
    const gewaehlt = art === "d" ? s.diagnostik : s.therapie;
    const treffer = kat.filter((e) => (!k || e.kategorie === k) && (!q || norm([e.name, e.kategorie, e.applikationsweg || ""].concat(e.suchbegriffe || []).join(" ")).includes(q)))
      .sort((a, b) => a.kategorie.localeCompare(b.kategorie, "de") || a.name.localeCompare(b.name, "de"));
    if (!treffer.length) return '<div class="muted" style="padding:8px">Kein Eintrag gefunden. Andere Suchbegriffe versuchen.</div>';
    return treffer.map((e) => {
      const an = gewaehlt.includes(e.id);
      const act = art === "d" ? (an ? "angefordert" : "anfordern") : (an ? "ausgewählt ✓" : "auswählen");
      return '<button class="cat-item' + (an ? (art === "d" ? " done" : " chosen") : "") + '" data-' + (art === "d" ? "diag" : "ther") + '="' + esc(e.id) + '"' + ((art === "d" && an) || s.abgeschlossen ? " disabled" : "") + ">" +
        '<span><span class="ci-name">' + esc(e.name) + '</span><br><span class="ci-sub">' + esc(e.kategorie) + (e.applikationsweg ? " · " + esc(e.applikationsweg) : "") + "</span></span>" +
        '<span class="ci-act">' + act + "</span></button>";
    }).join("");
  }

  function kategorieChips(art) {
    const kat = art === "d" ? state.roh.diagnostik.eintraege : state.roh.therapie.eintraege;
    const aktiv = art === "d" ? state.ui.dKat : state.ui.tKat;
    const kats = [...new Set(kat.map((e) => e.kategorie))];
    return '<div class="chips">' + ['<button class="chip' + (!aktiv ? " on" : "") + '" data-kat-' + art + '="">alle</button>']
      .concat(kats.map((k) => '<button class="chip' + (aktiv === k ? " on" : "") + '" data-kat-' + art + '="' + esc(k) + '">' + esc(k) + "</button>")).join("") + "</div>";
  }

  function schrittDiagnostik(fall) {
    const s = state.spiel;
    return "<h2>Diagnostik</h2><p class=\"lead\">Fordere Untersuchungen aus dem Katalog an. Der Befund erscheint sofort; bei Laborwerten mit Referenzbereich.</p>" +
      '<div id="ergebnisse">' + ergebnisseHtml(fall) + "</div>" +
      '<div class="subhead">Katalog</div><div class="search-row"><input type="search" id="dSuche" placeholder="Suchen, z. B. Kalium, Röntgen, EKG …" value="' + esc(state.ui.dQuery) + '" autocomplete="off">' + kategorieChips("d") + "</div>" +
      '<div class="catalog" id="dListe">' + katalogListe("d") + "</div>" +
      weiter(3, "Verdachtsdiagnose");
  }
  function ergebnisseHtml(fall) {
    const s = state.spiel;
    if (!s.diagnostik.length) return '<div class="muted" style="margin-bottom:6px">Noch keine Untersuchung angefordert.</div>';
    return '<div class="subhead">Befunde <span class="muted">' + s.diagnostik.length + "</span></div><div class=\"results\">" + s.diagnostik.slice().reverse().map((id) => befundKarte(fall, id)).join("") + "</div>";
  }

  function schrittDiagnose(fall) {
    const s = state.spiel;
    if (s.modus === "gezielt") {
      return "<h2>Verdachtsdiagnose</h2>" + '<div class="dx-result info">' + ICON.info + '<span class="txt">Im gezielten Modus ist die Diagnose bekannt: <strong>' + esc(fall.krankheitsname) + "</strong>. Dieser Schritt wird nicht bewertet.</span></div>" +
        weiter(4, "Therapie");
    }
    const opts = L.diagnoseOptionen(fall, s.seed);
    return "<h2>Verdachtsdiagnose</h2><p class=\"lead\">Welche Diagnose passt am besten zu Anamnese, Untersuchung und Befunden?</p>" +
      '<div class="dx-options">' + opts.map((o) => '<button class="dx' + (s.diagnose === o.name ? " on" : "") + '" data-dx="' + esc(o.name) + '"' + (s.abgeschlossen ? " disabled" : "") +
        '><span class="radio"></span><span>' + esc(o.name) + "</span></button>").join("") + "</div>" +
      weiter(4, "Therapie");
  }

  function schrittTherapie(fall) {
    const s = state.spiel;
    return "<h2>Therapie</h2><p class=\"lead\">Wähle Medikamente, Eingriffe und Allgemeinmaßnahmen. Dosierungen erscheinen im Feedback.</p>" +
      '<div class="subhead">Ausgewählt <span class="muted">' + s.therapie.length + '</span></div><div class="chosen-list" id="tGewaehlt">' + gewaehltHtml() + "</div>" +
      '<div class="search-row"><input type="search" id="tSuche" placeholder="Suchen, z. B. Heparin, Sauerstoff, Intensivstation …" value="' + esc(state.ui.tQuery) + '" autocomplete="off">' + kategorieChips("t") + "</div>" +
      '<div class="catalog" id="tListe">' + katalogListe("t") + "</div>" +
      '<div class="nav-row"><button class="btn btn-ghost" data-geh="3">← Zurück</button>' +
      (s.abgeschlossen ? '<button class="btn btn-primary" data-geh="5">Zum Feedback →</button>' : '<button class="btn btn-primary" id="abschliessen">Fall abschließen</button>') + "</div>";
  }
  function gewaehltHtml() {
    const s = state.spiel;
    if (!s.therapie.length) return '<span class="muted">Noch nichts ausgewählt.</span>';
    return s.therapie.map((id) => {
      const t = state.kat.therapie.get(id);
      return '<span class="chosen-pill">' + esc(t.name) + (s.abgeschlossen ? "" : '<button data-entf="' + esc(id) + '" aria-label="entfernen">' + ICON.close + "</button>") + "</span>";
    }).join("");
  }

  function abschliessen(fall) {
    const s = state.spiel;
    if (s.modus !== "gezielt" && !s.diagnose && !confirm("Du hast keine Verdachtsdiagnose gewählt. Trotzdem abschließen?")) return;
    if (!s.therapie.length && !confirm("Du hast keine Therapie gewählt. Trotzdem abschließen?")) return;
    const erg = L.auswerten(fall, state.kat, s, s.modus);
    s.ergebnis = erg;
    s.abgeschlossen = true;
    s.schritt = 5;
    speichereErgebnis(fall, erg);
    store.del(KEY.laufend);
    render();
  }

  function fbItem(x, punkteAnzeigen) {
    const pts = punkteAnzeigen && x.punkte ? '<span class="pts ' + (x.punkte > 0 ? "plus" : "minus") + '">' + (x.punkte > 0 ? "+" : "") + x.punkte + "</span>" : "";
    const stufe = x.stufe ? ' <span class="tag' + (x.stufe === "obligat" ? " tag-brand" : "") + '">' + esc(x.stufe === "ueberfluessig" ? "überflüssig" : x.stufe) + "</span>" : "";
    return '<div class="fb-item"><span class="area">' + esc(x.bereich) + '</span><div class="head"><strong>' + esc(x.name) + stufe + "</strong>" + pts + "</div>" +
      '<div class="why">' + esc(x.begruendung) + "</div>" + (x.dosierung ? '<div class="dose"><strong>Dosierung:</strong> ' + esc(x.dosierung) + "</div>" : "") + "</div>";
  }
  function fbSektion(cls, icon, titel, liste, punkte, leerText) {
    if (!liste.length && !leerText) return "";
    return '<section class="card fb-sec ' + cls + '"><h3>' + icon + titel + ' <span class="count">' + liste.length + "</span></h3>" +
      (liste.length ? liste.map((x) => fbItem(x, punkte)).join("") : '<div class="muted">' + leerText + "</div>") + "</section>";
  }

  function schrittFeedback(fall) {
    const s = state.spiel;
    const e = s.ergebnis;
    if (!e) return '<div class="card panel">Noch nicht abgeschlossen.</div>';
    const fehltPflicht = e.fehlte.filter((x) => !x.optional);
    const fehltOpt = e.fehlte.filter((x) => x.optional);
    let h = '<div class="card fb-hero">' + sterne(e.sterne, true) + "<div><h2>" + ["Noch nicht geschafft", "Ein Stern", "Zwei Sterne", "Drei Sterne"][e.sterne] + "</h2>" +
      '<div class="score">' + e.punkte + " von " + e.max + " Punkten · " + e.prozent + " %" + (e.begrenzt ? " · auf einen Stern begrenzt wegen einer gefährlichen Maßnahme" : "") + "</div></div></div>";

    if (e.diagnose.gewertet) {
      h += '<div class="dx-result ' + (e.diagnose.richtig ? "ok" : "bad") + '">' + (e.diagnose.richtig ? ICON.ok : ICON.bad) + '<span class="txt">' +
        (e.diagnose.richtig ? "Verdachtsdiagnose richtig: <strong>" + esc(fall.krankheitsname) + "</strong> (+" + L.PUNKTE.diagnose + ")"
          : (e.diagnose.gewaehlt ? "Gewählt: <strong>" + esc(e.diagnose.gewaehlt) + "</strong>. " + (e.diagnose.sprichtDagegen ? "Dagegen spricht: " + esc(e.diagnose.sprichtDagegen) + " " : "") : "Keine Verdachtsdiagnose gewählt. ") +
            "Richtig ist: <strong>" + esc(fall.krankheitsname) + "</strong>.") + "</span></div>";
    } else {
      h += '<div class="dx-result info">' + ICON.info + '<span class="txt">Gezielter Modus: Die Diagnose war bekannt und wird nicht bewertet.</span></div>';
    }

    h += fbSektion("fb-ok", ICON.ok, "Gut", e.gut, true, "Keine der bewerteten Maßnahmen gewählt.");
    h += fbSektion("fb-miss", ICON.warn, "Fehlte", fehltPflicht, false, "Nichts Wichtiges vergessen.");
    if (fehltOpt.length) h += fbSektion("fb-miss", ICON.info, "Zusätzlich sinnvoll gewesen", fehltOpt, false);
    h += fbSektion("fb-extra", ICON.minus, "Überflüssig", e.ueberfluessig, true, "Keine überflüssigen Maßnahmen.");
    h += fbSektion("fb-bad", ICON.bad, "Gefährlich", e.gefaehrlich, true, "Keine gefährlichen Maßnahmen.");
    if (e.nichtBewertet.length) h += fbSektion("fb-nb", ICON.question, "Für diesen Fall nicht bewertet", e.nichtBewertet, false);

    h += '<section class="card fb-sec"><h3 style="color:var(--bad)">' + ICON.warn + "CAVE</h3>" + fall.cave.map((c) => '<div class="cave"><strong>' + esc(c.hinweis) + "</strong>" + esc(c.warum) + "</div>").join("") + "</section>";
    h += '<section class="card fb-sec"><h3>Musterlösung</h3><div>' + esc(fall.musterloesung) + "</div></section>";
    h += '<section class="card fb-sec"><h3>Merksatz</h3><div class="merksatz">' + esc(fall.merksatz) + "</div></section>";
    h += '<section class="card fb-sec"><h3>Quellen</h3><ul class="sources">' + fall.quellen.map((q) => "<li>" +
      (q.url ? '<a href="' + esc(q.url) + '" target="_blank" rel="noopener">' + esc(q.titel) + "</a>" : esc(q.titel)) +
      (q.herausgeber ? ". " + esc(q.herausgeber) : "") + (q.jahr ? ", " + q.jahr : "") + "</li>").join("") + '</ul><p class="muted" style="margin:10px 0 0">Stand des Falls: ' + esc(fall.stand) + "</p></section>";
    h += statusHinweis(fall) ? '<div style="margin-top:14px">' + statusHinweis(fall) + "</div>" : "";
    h += '<div class="nav-row"><button class="btn" id="zurUebersicht">Zur Übersicht</button><span style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="nochmal">Nochmal spielen</button>' +
      (s.modus !== "gezielt" ? '<button class="btn btn-primary" id="naechster">Nächster Fall →</button>' : "") + "</span></div>";
    return h;
  }

  function bindFall(fall) {
    const s = state.spiel;
    const on = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
    const geh = (i) => { s.schritt = i; speichereSpiel(); renderFall(); window.scrollTo(0, 0); };
    on("zurueck", () => { state.view = "start"; if (!s.abgeschlossen) state.fortsetzen = s; render(); });
    $app.querySelectorAll("[data-schritt]").forEach((b) => (b.onclick = () => geh(parseInt(b.dataset.schritt, 10))));
    $app.querySelectorAll("[data-geh]").forEach((b) => (b.onclick = () => geh(parseInt(b.dataset.geh, 10))));
    on("akteToggle", () => { state.ui.akteOffen = !state.ui.akteOffen; renderFall(); });
    ["anamnese", "untersuchung"].forEach((art) => $app.querySelectorAll("[data-" + art + "]").forEach((b) => (b.onclick = () => {
      if (s.abgeschlossen || s[art].includes(b.dataset[art])) return;
      s[art].push(b.dataset[art]);
      speichereSpiel();
      const y = window.scrollY;
      renderFall();
      window.scrollTo(0, y);
    })));
    // Diagnostik
    const dSuche = document.getElementById("dSuche");
    const bindD = () => $app.querySelectorAll("[data-diag]").forEach((b) => (b.onclick = () => {
      if (s.abgeschlossen || s.diagnostik.includes(b.dataset.diag)) return;
      s.diagnostik.push(b.dataset.diag);
      speichereSpiel();
      document.getElementById("ergebnisse").innerHTML = ergebnisseHtml(fall);
      document.getElementById("dListe").innerHTML = katalogListe("d");
      bindD();
      aktualisiereAkte(fall);
      document.getElementById("ergebnisse").scrollIntoView({ behavior: "smooth", block: "start" });
    }));
    if (dSuche) {
      dSuche.oninput = () => { state.ui.dQuery = dSuche.value; document.getElementById("dListe").innerHTML = katalogListe("d"); bindD(); };
      bindD();
    }
    $app.querySelectorAll("[data-kat-d]").forEach((b) => (b.onclick = () => { state.ui.dKat = b.getAttribute("data-kat-d"); renderFall(); }));
    // Diagnose
    $app.querySelectorAll("[data-dx]").forEach((b) => (b.onclick = () => {
      if (s.abgeschlossen) return;
      s.diagnose = b.dataset.dx;
      speichereSpiel();
      $app.querySelectorAll("[data-dx]").forEach((x) => x.classList.toggle("on", x.dataset.dx === s.diagnose));
      aktualisiereAkte(fall);
    }));
    // Therapie
    const tSuche = document.getElementById("tSuche");
    const toggleT = (id) => {
      if (s.abgeschlossen) return;
      const i = s.therapie.indexOf(id);
      i >= 0 ? s.therapie.splice(i, 1) : s.therapie.push(id);
      speichereSpiel();
      document.getElementById("tGewaehlt").innerHTML = gewaehltHtml();
      document.getElementById("tListe").innerHTML = katalogListe("t");
      const sh = document.querySelector("#tGewaehlt").previousElementSibling;
      if (sh) sh.innerHTML = 'Ausgewählt <span class="muted">' + s.therapie.length + "</span>";
      bindT();
      aktualisiereAkte(fall);
    };
    const bindT = () => {
      $app.querySelectorAll("[data-ther]").forEach((b) => (b.onclick = () => toggleT(b.dataset.ther)));
      $app.querySelectorAll("[data-entf]").forEach((b) => (b.onclick = () => toggleT(b.dataset.entf)));
    };
    if (tSuche) {
      tSuche.oninput = () => { state.ui.tQuery = tSuche.value; document.getElementById("tListe").innerHTML = katalogListe("t"); bindT(); };
      bindT();
    }
    $app.querySelectorAll("[data-kat-t]").forEach((b) => (b.onclick = () => { state.ui.tKat = b.getAttribute("data-kat-t"); renderFall(); }));
    on("abschliessen", () => abschliessen(fall));
    on("zurUebersicht", () => { state.spiel = null; state.view = "start"; render(); });
    on("nochmal", () => starteFall(fall.id, s.modus));
    on("naechster", () => zufallsFall(fall.id));
  }

  function aktualisiereAkte(fall) {
    const alt = $app.querySelector(".akte");
    if (!alt) return;
    const neu = document.createElement("div");
    neu.innerHTML = akte(fall);
    alt.replaceWith(neu.firstChild);
    const t = document.getElementById("akteToggle");
    if (t) t.onclick = () => { state.ui.akteOffen = !state.ui.akteOffen; renderFall(); };
  }

  /* ---------------- Darstellung ---------------- */
  const THEMES = ["auto", "dark", "light"];
  const THEME_LABEL = { auto: "Darstellung: wie System", dark: "Darstellung: Nachtmodus", light: "Darstellung: hell" };
  const THEME_ICON = {
    auto: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg>',
    dark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
    light: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  };
  const dunkelAbfrage = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  let theme = store.get(KEY.theme, "auto");
  if (!THEMES.includes(theme)) theme = "auto";
  function wendeThemeAn() {
    const root = document.documentElement;
    if (theme === "auto") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", theme);
    const dunkel = theme === "dark" || (theme === "auto" && dunkelAbfrage && dunkelAbfrage.matches);
    document.querySelector('meta[name="theme-color"]').setAttribute("content", dunkel ? "#161d25" : "#ffffff");
    const b = document.getElementById("themeBtn");
    b.innerHTML = THEME_ICON[theme];
    b.title = THEME_LABEL[theme] + " (klicken zum Wechseln)";
  }
  document.getElementById("themeBtn").onclick = () => {
    theme = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length];
    store.set(KEY.theme, theme);
    wendeThemeAn();
    toast(THEME_LABEL[theme]);
  };
  if (dunkelAbfrage && dunkelAbfrage.addEventListener) dunkelAbfrage.addEventListener("change", wendeThemeAn);
  wendeThemeAn();

  document.getElementById("brand").onclick = () => {
    if (state.view === "fall" && state.spiel && !state.spiel.abgeschlossen) state.fortsetzen = state.spiel;
    state.view = "start";
    render();
  };

  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }

  render();
  laden();
})();
