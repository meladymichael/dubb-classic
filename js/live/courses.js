/* Courses for the next tournament: the ones already on the Sheet (Courses + Holes tabs), plus any new one typed in on Setup.
   A course = {id, name, city, state, tee, par, rating, slope, yards, holes: [{par, si}] x18}. */
(function(){
  const SHEET_ID = "1TkmJ3fWUI5G_2M5MVg6dG-jldJ6HTPD6iTMNNRxtiGc";
  async function rows(tab){
    const res = await fetch("https://docs.google.com/spreadsheets/d/" + SHEET_ID + "/gviz/tq?tqx=out:json&headers=1&sheet=" + encodeURIComponent(tab) + "&_ts=" + Date.now(), {cache: "no-store"});
    const text = await res.text(), j = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    return j.table.rows.map(r => Object.fromEntries(j.table.cols.map((c, i) => [c.label, r.c[i] ? r.c[i].v : ""])));
  }
  // true only for a full 18 with every stroke index from 1 to 18 used once
  const complete = h => Array.isArray(h) && h.length === 18 && h.every(x => x && x.par >= 3 && x.par <= 6 && x.si >= 1 && x.si <= 18) && new Set(h.map(x => x.si)).size === 18;
  async function fromSheet(){
    const [courses, holes] = await Promise.all([rows("Courses"), rows("Holes")]);
    return courses.map(c => {
      const h = Array(18).fill(null);
      holes.filter(x => x["Course ID"] === c["Course ID"]).forEach(x => { h[x["Hole"] - 1] = {par: Number(x["Par"]), si: Number(x["Stroke index"])}; });
      return {id: c["Course ID"], name: c["Course"], city: c["City"] || "", state: c["State"] || "", tee: c["Tee"] || "", par: c["Par"], rating: c["Rating"], slope: c["Slope"], yards: c["Yards"], holes: h};
    }).filter(c => c.id && c.name && complete(c.holes));
  }
  window.DubbCourses = {fromSheet, complete};
})();
