/* Turns a finished (or in-progress) tournament into the rows of the new database tabs.
   Pure functions: no page, no network. The score page builds the "snapshot"; this file works out the tables from it. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./engine.js"));
  else root.DubbExport = factory(root.DubbEngine);
})(typeof self !== "undefined" ? self : this, function (E) {
  const nameOf = (g, par) => { const t = g - par; return g === 1 && par > 1 ? "Hole in one" : t <= -2 ? "Eagle or better" : t === -1 ? "Birdie" : t === 0 ? "Par" : t === 1 ? "Bogey" : "Double bogey or worse"; };
  const SUN_START = E.SUNDAY_START;

  // Short course IDs used in the Sheet (Courses, Holes, Rounds, Round Results). A new course gets an ID made from its name.
  const COURSE_IDS = {
    "Eagle Trace Country Club": "eagle-trace", "Heritage Isles Golf & Country Club": "heritage-isles", "Hideaway Hills Golf Club": "hideaway-hills",
    "Jacaranda Golf Club": "jacaranda", "Lake Jovita Golf & Country Club (South)": "lake-jovita-south", "McCabe Golf Course": "mccabe",
    "Pembroke Lakes Golf & Country Club": "pembroke-lakes", "Plantation Preserve Golf Course & Club": "plantation-preserve", "Saddlebrook Resort": "saddlebrook",
    "Seven Springs Golf & Country Club": "seven-springs", "Southmoore Golf Course": "southmoore", "Ted Rhodes Golf Course": "ted-rhodes", "Whitetail Golf Club": "whitetail"
  };
  const cid = name => COURSE_IDS[name] || String(name).toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

  // snapshot: see docs/apps-script/README.md. All names are golfer names (Gurgee, not Gurk).
  function buildTables(s) {
    const Y = /^\d+$/.test(String(s.tournament)) ? Number(s.tournament) : s.tournament, T = {};   // the year is a number in every tab
    const hc = Object.fromEntries(s.golfers.map(g => [g.name, g.handicap]));
    const idOf = name => ((s.courses[name] || {}).info || {}).id || cid(name);   // a course picked on Setup keeps its Sheet ID
    const holesOf = rid => s.courses[s.rounds.find(r => r.id === rid).course].holes;
    const courseHc = (rid, g) => { const set = ((s.strokes || {})[rid] || {})[g.name]; if(Number.isFinite(set)) return set; const c = s.courses[s.rounds.find(r => r.id === rid).course]; return E.courseHandicap(g.handicap, c.info, c.holes.reduce((a, h) => a + h.par, 0)); };
    const sc = (rid, key) => ((s.scores[rid] || {})[key]) || Array(18).fill(null);

    T["Tournaments"] = [[Y, s.location || "", ""]];   // Locked stays blank: a year is only locked once it is history
    T["Entries"] = s.golfers.map(g => [Y, g.name, g.handicap, "Y"]);   // rookie = first year on the roster; rounds missed = rounds with no Round Results row
    T["Courses"] = Object.keys(s.courses).map(c => { const i = s.courses[c].info || {}; return [idOf(c), i.name || c, i.city || "", i.state || "", i.tee || "", i.par || "", i.rating || "", i.slope || "", i.yards || ""]; });
    T["Holes"] = Object.entries(s.courses).flatMap(([c, o]) => o.holes.map((h, i) => [idOf(c), i + 1, h.par, h.si]));
    T["Rounds"] = s.rounds.map(r => [Y, r.id, r.date || "", idOf(r.course)]);
    const teamOf = n => { const t = (s.teams || []).find(t => t.members.includes(n)); return t ? t.name : ""; };   // Friday scramble partners
    T["Groups"] = [
      ...["A", "B"].flatMap(g => [...new Set((s.r1Groups[g] || []).map(teamOf))].map(t => [Y, "R1", g === "A" ? 1 : 2, "", t])),   // scramble: one row per team
      ...["A", "B"].flatMap(g => (s.r2Groups[g] || []).map(n => [Y, "R2", g === "A" ? 1 : 2, n, ""])),
      ...Object.entries(s.r4Groups || {}).flatMap(([g, list], k) => list.map(n => [Y, "R4", k + 1, n, ""]))];   // R4 group 1 = final pairing

    // Scores: only holes that were entered
    const SC = [];
    Object.keys(s.scores).forEach(rid => Object.entries(s.scores[rid]).forEach(([key, arr]) => {
      const [kind, who] = [key.slice(0, key.indexOf(":")), key.slice(key.indexOf(":") + 1)];
      arr.forEach((v, i) => {
        if (v == null) return;
        if (kind === "player") SC.push([Y, rid, who, "", i + 1, v, ""]);
        else if (kind === "team") SC.push([Y, rid, "", who, i + 1, v, ""]);
        else if (kind === "playoff") SC.push([Y, rid, who, "", 19 + i, v, "Y"]);
      });
    }));
    T["Scores"] = SC;

    // Round Results (individual rounds; R1 individual = back nine only). Per-hole net is never stored: it is worked out from Scores + Holes + the handicap.
    const RR = [];
    s.rounds.forEach(r => {
      const hs = holesOf(r.id);
      s.golfers.forEach(g => {
        const hcp = courseHc(r.id, g), arr = sc(r.id, "player:" + g.name), lo = r.id === "R1" ? 9 : 0, a = { par: 0, g: 0, n: 0, nc: 0, ace: 0, eag: 0, bir: 0, par_: 0, h: 0 };
        for (let i = lo; i < 18; i++) {
          if (arr[i] == null) continue;
          const h = hs[i], gr = arr[i], st = E.strokesOnHole(hcp, h.si), net = gr - st, nm = nameOf(gr, h.par);
          a.par += h.par; a.g += gr; a.n += net; a.nc += E.netOnHole(gr, hcp, h.si, h.par); a.h++;
          if (nm === "Hole in one") a.ace++; else if (nm === "Eagle or better") a.eag++; else if (nm === "Birdie") a.bir++; else if (nm === "Par") a.par_++;
        }
        if (a.h) RR.push([Y, r.id, g.name, a.h, a.par, a.g, a.n, a.ace || "", a.eag || "", a.bir || "", a.par_ || "", Math.round(hcp), a.nc]);
      });
    });
    T["Round Results"] = RR;

    // Matches: Moving Day only. Friday 4-ball places are in Round Points and the holes are in Scores.
    const M = (s.matches || []).map(m => [Y, m.round, m.stage, m.p1, m.p2, m.winner || "", m.p1holes == null ? "" : m.p1holes, m.p2holes == null ? "" : m.p2holes, m.how || "", m.margin || ""]);
    T["Matches"] = M;
    T["Round Points"] = (s.roundPoints || []).map(p => [Y, p.round, p.golfer, p.place == null ? "" : p.place, p.points == null ? "" : p.points]);
    T["Final Results"] = (s.final || []).map(f => [Y, f.golfer, f.mdSeed, f.seedPts, f.sunSeed, f.sunSeed ? SUN_START[f.sunSeed] : "", f.finish, f.total, f.champion ? "Y" : ""]);
    return T;
  }

  const HEADERS = {
    "Tournaments": ["Tournament", "Location", "Locked"],
    "Entries": ["Tournament", "Golfer", "Handicap", "Eligible"],
    "Courses": ["Course ID", "Course", "City", "State", "Tee", "Par", "Rating", "Slope", "Yards"],
    "Holes": ["Course ID", "Hole", "Par", "Stroke index"],
    "Rounds": ["Tournament", "Round", "Date", "Course ID"],
    "Groups": ["Tournament", "Round", "Group", "Golfer", "Team"],
    "Scores": ["Tournament", "Round", "Golfer", "Team", "Hole", "Gross score", "Playoff hole"],
    "Round Results": ["Tournament", "Round", "Golfer", "Holes played", "Par", "Gross", "Net", "Aces", "Eagles", "Birdies", "Pars", "Course handicap", "Net (max score applied)"],
    "Matches": ["Tournament", "Round", "Stage", "Player 1", "Player 2", "Winner", "Holes won P1", "Holes won P2", "How decided", "Margin"],
    "Round Points": ["Tournament", "Round", "Golfer", "Place", "Points"],
    "Final Results": ["Tournament", "Golfer", "Moving Day seed", "Seeding points", "Sunday seed", "Starting strokes", "Sunday finish", "Sunday total (net to par)", "Champion"]
  };
  // Tabs whose rows belong to a tournament (replaced each time Finish is pressed). Courses and Holes are shared, matched on course ID.
  const BY_TOURNAMENT = ["Tournaments", "Entries", "Rounds", "Groups", "Scores", "Round Results", "Matches", "Round Points", "Final Results"];
  return { buildTables, HEADERS, BY_TOURNAMENT };
});
