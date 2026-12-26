// Tests der Spiellogik und der Prüfung. Ausführen im Projektordner:  node --test tests/*.test.js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const L = require("../js/logik.js");
const P = require("../js/pruefung.js");

const ROOT = path.join(__dirname, "..");
const json = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));
const roh = {
  diagnostik: json("katalog/diagnostik.json"),
  therapie: json("katalog/therapie.json"),
  anamnese: json("katalog/anamnese.json"),
  untersuchung: json("katalog/untersuchung.json"),
  module: json("module.json"),
};
const kat = P.indexKataloge(roh);
const dka = json("tests/beispiele/demo-ketoazidose.json");
const le = json("tests/beispiele/demo-lungenembolie.json");

const ideal = (fall) => {
  const ids = (liste, f) => liste.filter(f).map((e) => e.katalog_id);
  return {
    anamnese: ids(fall.anamnese, () => true),
    untersuchung: ids(fall.untersuchung, () => true),
    diagnostik: ids(fall.diagnostik, (e) => e.bewertung === "obligat" || e.bewertung === "sinnvoll"),
    therapie: ids(fall.therapie, (e) => e.bewertung === "obligat" || e.bewertung === "sinnvoll"),
    diagnose: fall.krankheitsname,
  };
};

test("Kataloge sind fehlerfrei", () => assert.deepEqual(P.pruefeKataloge(roh), []));
test("Demofälle sind gültig", () => {
  for (const [f, d] of [[dka, "tests/beispiele/demo-ketoazidose.json"], [le, "tests/beispiele/demo-lungenembolie.json"]]) {
    const r = P.pruefeFall(f, d, kat);
    assert.deepEqual(r.fehler, [], JSON.stringify(r.fehler));
  }
});

test("ideale Lösung ergibt 100 % und drei Sterne", () => {
  for (const f of [dka, le]) {
    const r = L.auswerten(f, kat, ideal(f), "zufall");
    assert.equal(r.prozent, 100);
    assert.equal(r.sterne, 3);
    assert.equal(r.fehlte.filter((x) => !x.optional).length, 0);
  }
});

test("Alternativgruppe: eine Maßnahme genügt", () => {
  const a = ideal(le);
  a.therapie = a.therapie.filter((id) => id !== "med-ufh-iv");
  const r = L.auswerten(le, kat, a, "zufall");
  assert.equal(r.prozent, 100);
});

test("Alternativgruppe zählt nicht doppelt", () => {
  const a = ideal(le);
  const mit = L.auswerten(le, kat, a, "zufall");
  a.therapie = a.therapie.filter((id) => id !== "med-enoxaparin-ther-sc");
  const ohne = L.auswerten(le, kat, a, "zufall");
  assert.equal(mit.punkte, ohne.punkte);
});

test("kontraindizierte Maßnahme: Abzug und höchstens ein Stern", () => {
  const a = ideal(dka);
  a.therapie.push("med-furosemid-iv");
  const r = L.auswerten(dka, kat, a, "zufall");
  assert.equal(r.gefaehrlich.length, 1);
  assert.equal(r.sterne, 1);
  assert.equal(r.roh, r.max + L.PUNKTE.kontraindiziert);
});

test("überflüssige Maßnahme gibt kleinen Abzug", () => {
  const a = ideal(dka);
  a.diagnostik.push("bild-ct-abdomen");
  const r = L.auswerten(dka, kat, a, "zufall");
  assert.equal(r.roh, r.max + L.PUNKTE.ueberfluessig);
  assert.equal(r.ueberfluessig.length, 1);
});

test("nicht definierte Therapie: nicht bewertet, nie unbedenklich", () => {
  const a = ideal(dka);
  a.therapie.push("med-ceftriaxon-iv");
  const r = L.auswerten(dka, kat, a, "zufall");
  assert.equal(r.nichtBewertet.length, 1);
  assert.match(r.nichtBewertet[0].begruendung, /nicht bewertet/);
  assert.match(r.nichtBewertet[0].begruendung, /nicht, dass die Maßnahme hier unbedenklich ist/);
  assert.equal(r.prozent, 100);
});

test("nicht definierte Diagnostik: Normalbefund und keine Punkte", () => {
  const b = L.befundDiagnostik(dka, kat, "bild-sono-abdomen");
  assert.equal(b.imFall, false);
  assert.match(b.text, /unauffällig/);
  const a = ideal(dka);
  a.diagnostik.push("bild-sono-abdomen");
  const r = L.auswerten(dka, kat, a, "zufall");
  assert.equal(r.prozent, 100);
  assert.equal(r.nichtBewertet.length, 1);
});

test("Laborwerte: Referenz nach Geschlecht und Markierung", () => {
  const b = L.befundDiagnostik(dka, kat, "lab-niere");
  const krea = b.werte.find((w) => w.id === "p-krea");
  assert.equal(krea.referenz, "0,5–0,9");
  assert.equal(krea.flag, "hoch");
  const k = L.befundDiagnostik(dka, kat, "lab-bga-venoes").werte.find((w) => w.id === "p-k");
  assert.equal(k.wert, 5.3, "Kalium aus den Elektrolyten erscheint auch in der BGA");
});

test("gezielter Modus: keine Punkte für die Diagnose", () => {
  const a = ideal(dka);
  const z = L.auswerten(dka, kat, a, "zufall");
  const g = L.auswerten(dka, kat, a, "gezielt");
  assert.equal(z.max - g.max, L.PUNKTE.diagnose);
  assert.equal(g.prozent, 100);
});

test("falsche Diagnose zeigt, was dagegen spricht", () => {
  const a = ideal(dka);
  a.diagnose = "Akute Pankreatitis";
  const r = L.auswerten(dka, kat, a, "zufall");
  assert.equal(r.diagnose.richtig, false);
  assert.match(r.diagnose.sprichtDagegen, /Lipase/);
});

test("Diagnoseoptionen enthalten Diagnose und alle Differenzialdiagnosen", () => {
  const o = L.diagnoseOptionen(dka, 42);
  assert.equal(o.length, 1 + dka.differenzialdiagnosen.length);
  assert.equal(o.filter((x) => x.richtig).length, 1);
});

test("Serie: heute offen bricht die Serie nicht", () => {
  assert.equal(L.serie(["2027-01-14", "2027-01-13"], "2027-01-15"), 2);
  assert.equal(L.serie(["2027-01-15", "2027-01-14"], "2027-01-15"), 2);
  assert.equal(L.serie(["2027-01-12"], "2027-01-15"), 0);
  assert.equal(L.serie(["2027-03-01", "2027-02-28"], "2027-03-01"), 2);
});

test("fehlerhafte Falldatei wird mit Datei und Feld gemeldet", () => {
  const d = "tests/beispiele/beispiel-fehlerhaft.json";
  const r = P.pruefeFall(json(d), d, kat);
  const felder = r.fehler.map((f) => f.feld);
  for (const f of ["kurztitel", "schwierigkeit", "module[1]", "merksatz", "therapie[2].katalog_id", "diagnostik[0].wert", "stand"])
    assert.ok(felder.includes(f), "erwartet Meldung zu " + f + ", erhalten: " + felder.join(", "));
  assert.ok(r.fehler.every((f) => f.datei === d));
});

test("kaputtes JSON wird mit Zeile gemeldet", () => {
  const d = "tests/beispiele/beispiel-kaputt.json";
  const r = P.leseJson(fs.readFileSync(path.join(ROOT, d), "utf8"), d);
  assert.equal(r.ok, false);
  assert.match(r.fehler[0].meldung, /Zeile 5/);
});
