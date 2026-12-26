// Saves a copy of the Sheet's history tabs into data/records-snapshot.js, so the site has something to draw at once.
// Run before shipping: node tools/snapshot.js
const fs = require("fs"), path = require("path");
const {TABS, pack} = require("../js/records-build.js");
const ID = "1TkmJ3fWUI5G_2M5MVg6dG-jldJ6HTPD6iTMNNRxtiGc";
(async () => {
  const tables = {};
  for(const t of TABS){
    const body = await (await fetch(`https://docs.google.com/spreadsheets/d/${ID}/gviz/tq?tqx=out:json&headers=1&sheet=${encodeURIComponent(t)}`)).text();
    const table = JSON.parse(body.match(/setResponse\(([\s\S]*)\)\s*;?\s*$/)[1]).table, head = table.cols.map(c => (c.label || "").trim());
    // blank years are test rows (Google drops their text): they don't ship
    tables[t] = table.rows.map(r => Object.fromEntries(head.map((h, i) => { const v = r.c[i] ? r.c[i].v : null; return [h, v == null ? "" : String(v)]; })))
      .filter(r => !("Tournament" in r) || /^\d{4}$/.test(r.Tournament));
  }
  tables.Cards = pack(tables.Scores); delete tables.Scores;      // one row per card instead of per hole
  const out = path.join(__dirname, "..", "data", "records-snapshot.js");
  fs.writeFileSync(out, "// Made by tools/snapshot.js from the Google Sheet. Do not edit: change the Sheet.\nwindow.DUBB_SNAPSHOT = " + JSON.stringify({built: new Date().toISOString(), tables}) + ";\n");
  console.log("saved", Object.entries(tables).map(([k, v]) => k + " " + v.length).join(", "), Math.round(fs.statSync(out).size / 1024) + " KB");
})();
