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
  const slug = t => String(t).toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const nameOf = c => c.course_name && c.course_name !== c.club_name ? c.club_name + " (" + c.course_name + ")" : c.club_name || c.course_name;

  // Ask the Google script, which holds the course service key. Needs the admin PIN.
  async function ask(pin, what){
    const res = await fetch(window.DUBB_SHEET_URL, {method: "POST", headers: {"Content-Type": "text/plain;charset=utf-8"}, body: JSON.stringify({key: pin, action: "course", ...what})});
    const j = await res.json();
    if(!j.ok) throw new Error(j.error === "Bad request" ? "The Google script needs its course lookup update first."
      : /permission/i.test(j.error) ? "Google still needs your OK. In Apps Script, run allowCourseLookup and allow it, then deploy a new version." : j.error);
    return j.data;
  }
  const search = async (pin, q) => ((await ask(pin, {q})).courses || []).map(c => ({apiId: c.id, name: nameOf(c), city: (c.location || {}).city || "", state: (c.location || {}).state || ""}));
  // every full 18-hole set of tees (men's, or women's if that is all there is)
  function teesOf(data){
    const c = data.course || data, all = c.tees || {}, list = (all.male && all.male.length ? all.male : all.female) || [];
    return list.map(t => ({tee: t.tee_name, yards: t.total_yards, rating: t.course_rating, slope: t.slope_rating, par: t.par_total,
      holes: (t.holes || []).map(h => ({par: h.par, si: h.handicap}))})).filter(t => complete(t.holes));
  }
  // the tees we usually play: closest to 6,000 yards
  const usualTee = tees => tees.slice().sort((a, b) => Math.abs(a.yards - 6000) - Math.abs(b.yards - 6000))[0];
  // one course as played from one tee; the other tees ride along so an admin can switch
  const withTee = (info, tees, t) => ({id: slug(info.name) + "-" + slug(t.tee), name: info.name, city: info.city, state: info.state, tee: t.tee, par: t.par, rating: t.rating, slope: t.slope, yards: t.yards, holes: t.holes, tees});
  async function find(pin, pick){ const tees = teesOf(await ask(pin, {id: pick.apiId})); return tees.length ? withTee(pick, tees, usualTee(tees)) : null; }
  window.DubbCourses = {fromSheet, complete, search, find, withTee, usualTee, teesOf};
})();
