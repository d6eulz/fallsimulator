#!/usr/bin/env node
/*
 * Erzeugt faelle/index.json und prüft alle Fälle.
 * Aufruf im Projektordner:  node tools/fallverzeichnis.js
 * Läuft beim Veröffentlichen automatisch (GitHub Actions). Fehlerhafte Fälle
 * brechen den Lauf nicht ab: Sie werden gemeldet und von der App übersprungen.
 */
"use strict";
const fs = require("fs");
const path = require("path");
const P = require("../js/pruefung.js");

const ROOT = path.join(__dirname, "..");
const lies = (rel) => {
  const text = fs.readFileSync(path.join(ROOT, rel), "utf8");
  const r = P.leseJson(text, rel);
  if (!r.ok) {
    r.fehler.forEach(melde);
    process.exitCode = 1;
    return null;
  }
  return r.daten;
};
const inGitHub = !!process.env.GITHUB_ACTIONS;
function melde(f, art) {
  const text = (f.feld ? f.feld + ": " : "") + f.meldung;
  if (inGitHub) console.log("::" + (art === "warnung" ? "warning" : "error") + " file=" + f.datei + "::" + text);
  console.log((art === "warnung" ? "  Warnung  " : "  Fehler   ") + f.datei + (f.feld ? " · " + f.feld : "") + ": " + f.meldung);
}

const kataloge = {
  diagnostik: lies("katalog/diagnostik.json"),
  therapie: lies("katalog/therapie.json"),
  anamnese: lies("katalog/anamnese.json"),
  untersuchung: lies("katalog/untersuchung.json"),
  module: lies("module.json"),
};
if (Object.values(kataloge).some((k) => k === null)) {
  console.log("Kataloge nicht lesbar, Abbruch.");
  process.exit(1);
}
const katFehler = P.pruefeKataloge(kataloge);
katFehler.forEach((f) => melde(f));
const kat = P.indexKataloge(kataloge);

const dateien = fs.readdirSync(path.join(ROOT, "faelle"))
  .filter((f) => f.toLowerCase().endsWith(".json") && f !== "index.json")
  .sort((a, b) => a.localeCompare(b, "de"));

const gueltig = [];
const pruefung = [];
const ids = new Map();
for (const datei of dateien) {
  const rel = "faelle/" + datei;
  const r = P.leseJson(fs.readFileSync(path.join(ROOT, rel), "utf8"), rel);
  let fehler = r.ok ? [] : r.fehler;
  let warnungen = [];
  if (r.ok) {
    const e = P.pruefeFall(r.daten, rel, kat);
    fehler = e.fehler;
    warnungen = e.warnungen;
    if (r.daten && r.daten.id) {
      if (ids.has(r.daten.id)) fehler.push({ datei: rel, feld: "id", meldung: "„" + r.daten.id + "“ wird schon in " + ids.get(r.daten.id) + " verwendet" });
      else ids.set(r.daten.id, rel);
    }
  }
  fehler.forEach((f) => melde(f));
  warnungen.forEach((f) => melde(f, "warnung"));
  if (fehler.length || warnungen.length) pruefung.push({ datei: rel, fehler, warnungen });
  if (!fehler.length) gueltig.push(datei);
}

const index = {
  erzeugt: new Date().toISOString(),
  dateien,
  gueltig: gueltig.length,
  pruefung,
  kataloge: katFehler,
};
fs.writeFileSync(path.join(ROOT, "faelle", "index.json"), JSON.stringify(index, null, 2) + "\n");
console.log("Fallverzeichnis: " + dateien.length + " Datei(en), " + gueltig.length + " gültig, " + (dateien.length - gueltig.length) + " übersprungen.");
