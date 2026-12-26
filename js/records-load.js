// Gets the record book ready before app.js runs, then checks the Sheet for anything newer.
// The page draws at once from the last copy it saw (or the copy shipped with the site); if the Sheet has changed, it reloads once.
(function(){
  const SHEET_ID = "1TkmJ3fWUI5G_2M5MVg6dG-jldJ6HTPD6iTMNNRxtiGc";
  const name = (new URLSearchParams(location.search).get("tournament") || "").trim();
  const test = /^TEST-(\d{4})$/i.exec(name), preview = test ? {name, year: test[1]} : null;   // ?tournament=TEST-2027 previews a test, and is never remembered
  const KEY = "dubb-records-v1" + (preview ? "-" + name : "");
  const store = preview ? window.sessionStorage : window.localStorage;
  const read = () => { try { return JSON.parse(store.getItem(KEY)); } catch(e){ return null; } };
  const shipped = window.DUBB_SNAPSHOT;

  // a copy saved before this site version was built is out of date
  let saved = read(); if(saved && saved.built !== shipped.built) saved = null;
  let current = saved ? saved.tables : shipped.tables, data;
  try { data = window.DubbRecords.build(current, preview); }
  catch(e){ current = shipped.tables; data = window.DubbRecords.build(current, preview); }
  Object.assign(window, data);

  function parse(body){
    const table = JSON.parse(body.match(/setResponse\(([\s\S]*)\)\s*;?\s*$/)[1]).table;
    const head = table.cols.map(c => (c.label || "").trim());
    return table.rows.map(r => Object.fromEntries(head.map((h, i) => { const v = r.c[i] ? r.c[i].v : null; return [h, v == null ? "" : String(v)]; })));
  }
  async function tab(t){
    // only the scramble rows of Scores are needed, and they are the ones with no golfer
    const only = t === "Scores" ? "&tq=" + encodeURIComponent("select * where C is null") : "";
    const res = await fetch("https://docs.google.com/spreadsheets/d/" + SHEET_ID + "/gviz/tq?tqx=out:json&headers=1&sheet=" + encodeURIComponent(t) + only, {cache: "no-store"});
    if(!res.ok) throw new Error("HTTP " + res.status);
    return parse(await res.text());
  }
  async function refresh(){
    try{
      const tables = {};
      await Promise.all(window.DubbRecords.TABS.map(async t => { tables[t] = await tab(t); }));
      const fresh = window.DubbRecords.build(tables, preview);
      if(!Object.keys(fresh.recapData).length || JSON.stringify(fresh) === JSON.stringify(data)) return;
      store.setItem(KEY, JSON.stringify({built: shipped.built, tables}));
      if(read()) location.reload();        // only if it was really saved, or it would reload for ever
    }catch(e){ /* no signal or a broken tab: keep showing what we have */ }
  }
  window.addEventListener("load", () => setTimeout(refresh, 400));
})();
