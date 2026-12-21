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
    const Y = s.tournament, T = {};
    const hc = Object.fromEntries(s.golfers.map(g => [g.name, g.handicap]));
    const holesOf = rid => s.courses[s.rounds.find(r => r.id === rid).course].holes;
    const sc = (rid, key) => ((s.scores[rid] || {})[key]) || Array(18).fill(null);

    T["Tournaments"] = [[Y, s.year, s.location || "", s.startDate || "", s.endDate || "", s.notes || ""]];
    T["Entries"] = s.golfers.map(g => [Y, g.name, g.handicap, g.rookie ? "Y" : "", "Y", 0]);
    T["Courses"] = Object.keys(s.courses).map(c => [cid(c), c, "", "", "", "", "", "", ""]);
    T["Holes"] = Object.entries(s.courses).flatMap(([c, o]) => o.holes.map((h, i) => [cid(c), i + 1, h.par, h.si]));
    T["Rounds"] = s.rounds.map(r => [Y, r.id, r.day, "", cid(r.course), "", r.format || ""]);
    T["Groups"] = [
      ...["A", "B"].flatMap(g => (s.r1Groups[g] || []).map(n => [Y, "R1", "Group " + g, n])),
      ...["A", "B"].flatMap(g => (s.r2Groups[g] || []).map(n => [Y, "R2", "Group " + g, n])),
      ...Object.entries(s.r4Groups || {}).flatMap(([g, list]) => list.map(n => [Y, "R4", g, n]))];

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
        const arr = sc(r.id, "player:" + g.name), lo = r.id === "R1" ? 9 : 0, a = { par: 0, g: 0, n: 0, nc: 0, ace: 0, eag: 0, bir: 0, par_: 0, h: 0 };
        for (let i = lo; i < 18; i++) {
          if (arr[i] == null) continue;
          const h = hs[i], gr = arr[i], st = E.strokesOnHole(g.handicap, h.si), net = gr - st, nm = nameOf(gr, h.par);
          a.par += h.par; a.g += gr; a.n += net; a.nc += E.netOnHole(gr, g.handicap, h.si, h.par); a.h++;
          if (nm === "Hole in one") a.ace++; else if (nm === "Eagle or better") a.eag++; else if (nm === "Birdie") a.bir++; else if (nm === "Par") a.par_++;
        }
        if (a.h) RR.push([Y, r.id, g.name, cid(r.course), a.h, a.par, a.g, a.n, a.g - a.par, a.n - a.par, a.ace || "", a.eag || "", a.bir || "", a.par_ || "", a.ace + a.eag + a.bir + a.par_, "scores", Math.round(g.handicap), a.nc]);
      });
    });
    T["Round Results"] = RR;
    T["Team Results"] = (s.teamResults || []).map(t => [Y, "R1", t.team, t.gross, t.toPar, t.birdies, t.place, t.points]);

    // Matches: Moving Day (given) + Friday 4-ball pairings (worked out here)
    const M = (s.matches || []).map(m => [Y, m.round, m.stage, m.match, m.p1, m.p2, m.winner || "", m.p1holes == null ? "" : m.p1holes, m.p2holes == null ? "" : m.p2holes, m.how || "", m.margin || ""]);
    const back = holesOf("R1").slice(9);
    ["A", "B"].forEach(g => {
      const pl = (s.r1Groups[g] || []);
      for (let x = 0; x < pl.length; x++) for (let y = x + 1; y < pl.length; y++) {
        let wx = 0, wy = 0, played = 0;
        back.forEach((h, k) => {
          const ga = sc("R1", "player:" + pl[x])[9 + k], gb = sc("R1", "player:" + pl[y])[9 + k];
          if (ga == null || gb == null) return; played++;
          const na = E.netOnHole(ga, hc[pl[x]], h.si, h.par), nb = E.netOnHole(gb, hc[pl[y]], h.si, h.par);
          if (na < nb) wx++; else if (nb < na) wy++;
        });
        if (played) M.push([Y, "R1", "R1 4-Ball (Group " + g + ")", "4-ball", pl[x], pl[y], wx === wy ? "" : wx > wy ? pl[x] : pl[y], wx, wy, wx === wy ? "Halved" : "Won on holes", wx === wy ? "Halved" : Math.abs(wx - wy) + " up"]);
      }
    });
    T["Matches"] = M;
    T["Round Points"] = (s.roundPoints || []).map(p => [Y, p.round, p.golfer, p.place == null ? "" : p.place, p.points == null ? "" : p.points]);
    T["Final Results"] = (s.final || []).map(f => [Y, f.golfer, f.mdSeed, f.seedPts, f.sunSeed, f.sunSeed ? SUN_START[f.sunSeed] : "", f.finish, f.total, f.champion ? "Y" : ""]);
    return T;
  }

  const HEADERS = {
    "Tournaments": ["Tournament", "Year", "Location", "Start date", "End date", "Notes"],
    "Entries": ["Tournament", "Golfer", "Handicap", "Rookie", "Eligible", "Rounds missed"],
    "Courses": ["Course ID", "Course", "City", "State", "Tee", "Par", "Rating", "Slope", "Yards"],
    "Holes": ["Course ID", "Hole", "Par", "Stroke index"],
    "Rounds": ["Tournament", "Round", "Day", "Date", "Course ID", "Tee", "Format"],
    "Groups": ["Tournament", "Round", "Group", "Golfer"],
    "Scores": ["Tournament", "Round", "Golfer", "Team", "Hole", "Gross score", "Playoff hole"],
    "Round Results": ["Tournament", "Round", "Golfer", "Course ID", "Holes played", "Par", "Gross", "Net", "Gross to par", "Net to par", "Aces", "Eagles", "Birdies", "Pars", "Pars or better", "Source", "Course handicap", "Net (max score applied)"],
    "Team Results": ["Tournament", "Round", "Team", "Gross", "To par", "Birdies", "Place", "Points each"],
    "Matches": ["Tournament", "Round", "Stage", "Match", "Player 1", "Player 2", "Winner", "Holes won P1", "Holes won P2", "How decided", "Margin"],
    "Round Points": ["Tournament", "Round", "Golfer", "Place", "Points"],
    "Final Results": ["Tournament", "Golfer", "Moving Day seed", "Seeding points", "Sunday seed", "Starting strokes", "Sunday finish", "Sunday total (net to par)", "Champion"]
  };
  // Tabs whose rows belong to a tournament (replaced each time Finish is pressed). Courses and Holes are shared, matched on course ID.
  const BY_TOURNAMENT = ["Tournaments", "Entries", "Rounds", "Groups", "Scores", "Round Results", "Team Results", "Matches", "Round Points", "Final Results"];
  return { buildTables, HEADERS, BY_TOURNAMENT };
});
