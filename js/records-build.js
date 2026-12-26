// Record book numbers, worked out from the Sheet's history tabs. Nothing here is typed in by hand.
// build(tables, preview) takes {Tournaments, Entries, Courses, Holes, Rounds, Groups, Scores, "Round Results", Matches, "Round Points", "Final Results"}
// as arrays of rows keyed by column name. Scores only needs the team (scramble) rows, where Golfer is blank.
(function(root){
  const TABS = ["Tournaments", "Entries", "Courses", "Holes", "Rounds", "Scores", "Round Results", "Matches", "Round Points", "Final Results"];
  const LABEL = {R1: "Round 1", R2: "Round 2", R3: "Round 3", R4: "Championship"};
  const MIN_COURSE_ROUNDS = 4;

  const text = v => v == null ? "" : String(v).trim().replace(/[<>"]/g, "");     // names go into page markup
  const num = v => v === "" || v == null || !isFinite(Number(v)) ? null : Number(v);
  const sum = a => a.reduce((x, y) => x + y, 0);
  const mean = a => a.length ? sum(a) / a.length : null;
  const dp = (v, n = 1) => v == null ? null : Number((v + Math.sign(v) * 1e-9).toFixed(n));
  const uniq = a => [...new Set(a)];
  const toPar = (v, places = 0) => v === 0 ? "E" : (v > 0 ? "+" : "−") + Math.abs(v).toFixed(places);
  const amp = names => names.join(" &amp; ");

  // Google drops text from a number column, so a TEST tournament's year arrives blank. In a preview those rows are the test year.
  function clean(tables, preview){
    const out = {};
    TABS.forEach(tab => { out[tab] = (tables[tab] || []).map(r => {
      if(!("Tournament" in r)) return r;
      let y = text(r.Tournament).replace(/\.0$/, "");
      if(preview && (y === "" || y === preview.name)) y = preview.year;
      return {...r, Tournament: y};
    }); });
    return out;
  }

  function build(tables, preview){
    const T = clean(tables, preview);
    const final = T["Final Results"].filter(r => /^\d{4}$/.test(r.Tournament) && text(r.Golfer));
    // a year is on the record once it has a champion
    const years = uniq(final.filter(r => text(r.Champion) === "Y").map(r => r.Tournament)).sort();
    const inBook = r => years.includes(r.Tournament);
    const courses = {}; T.Courses.forEach(c => { courses[text(c["Course ID"])] = c; });
    const holes = {}; T.Holes.forEach(h => { (holes[text(h["Course ID"])] = holes[text(h["Course ID"])] || {})[num(h.Hole)] = num(h.Par); });
    const roundId = {}; T.Rounds.forEach(r => { roundId[r.Tournament + "|" + text(r.Round)] = text(r["Course ID"]); });
    const courseOf = (y, r) => courses[roundId[y + "|" + r]] || {};
    const locations = {}; T.Tournaments.forEach(t => { locations[t.Tournament] = text(t.Location); });

    // every 18-hole round, one golfer each
    const rounds = [];
    T["Round Results"].filter(inBook).forEach(r => {
      const golfer = text(r.Golfer), rid = text(r.Round), c = courseOf(r.Tournament, rid);
      const par = num(r.Par), card = num(r.Net), net = num(r["Net (max score applied)"]) ?? card;
      // the site shows capped scores: whatever the max score took off the net comes off the gross too
      const real = num(r.Gross), gross = real == null || card == null || net == null ? real : real - (card - net);
      if(!golfer || num(r["Holes played"]) !== 18 || gross == null || par == null || net == null) return;
      const birdies = num(r.Birdies) || 0, eagles = (num(r.Eagles) || 0) + (num(r.Aces) || 0), pars = num(r.Pars) || 0;
      rounds.push({year: r.Tournament, rid, round: LABEL[rid] || rid, course: text(c.Course), golfer, gross, net, gtp: gross - par, ntp: net - par, birdies, eagles, pars, pob: pars + birdies + eagles});
    });
    rounds.sort((a, b) => a.year.localeCompare(b.year) || a.rid.localeCompare(b.rid));
    const roundsData = rounds.map(r => [Number(r.year), r.round, r.course, r.golfer, r.gross, r.net, r.gtp, r.ntp]);
    const golfers = uniq(rounds.map(r => r.golfer));
    const mine = name => rounds.filter(r => r.golfer === name);

    // best / worst round of a set: gross or net, to par
    const pick = (rs, field, low) => { let best = null; rs.forEach(r => { if(!best || (low ? r[field] < best[field] : r[field] > best[field])) best = r; });
      return best && {val: best[field], year: best.year, round: best.round, course: best.course}; };
    const marks = rs => ({bestG: pick(rs, "gtp", true), worstG: pick(rs, "gtp", false), bestN: pick(rs, "ntp", true), worstN: pick(rs, "ntp", false)});
    const avgs = rs => ({rounds: rs.length, avgG: dp(mean(rs.map(r => r.gross))), gtp: dp(mean(rs.map(r => r.gtp))), ntp: dp(mean(rs.map(r => r.ntp)))});
    const counts = rs => ({birdies: sum(rs.map(r => r.birdies)), eagles: sum(rs.map(r => r.eagles)), pob: sum(rs.map(r => r.pob))});
    const byCourse = rs => uniq(rs.map(r => r.course)).map(course => { const s = rs.filter(r => r.course === course), a = avgs(s); return {course, gtp: a.gtp, ntp: a.ntp, n: s.length}; })
      .sort((a, b) => a.ntp - b.ntp);

    const titles = name => final.filter(r => inBook(r) && text(r.Golfer) === name && text(r.Champion) === "Y").length;
    const golferData = {}, career = [];
    golfers.forEach(name => {
      const rs = mine(name), ys = uniq(rs.map(r => r.year)), all = avgs(rs), byYear = {};
      ys.forEach(y => { const s = rs.filter(r => r.year === y); byYear[y] = {...avgs(s), ...counts(s), ...marks(s), courses: byCourse(s)}; });
      golferData[name] = {rounds: rs.length, years: ys, avgG: all.avgG, avgN: dp(mean(rs.map(r => r.net))), avgNtp: all.ntp, ...counts(rs), titles: titles(name), ...marks(rs),
        seasons: ys.map(y => ({year: y, rounds: byYear[y].rounds, avgG: byYear[y].avgG, gtp: byYear[y].gtp, ntp: byYear[y].ntp})), courses: byCourse(rs), byYear};
      career.push({name, yrs: ys.length, ntp: all.ntp, avgGtp: all.gtp, t: titles(name)});
    });
    career.sort((a, b) => a.ntp - b.ntp);

    const fieldAvg = years.map(y => [y, dp(mean(rounds.filter(r => r.year === y).map(r => r.gross)))]).filter(x => x[1] != null);
    const fieldAvgGtpByYear = {}; years.forEach(y => { const a = rounds.filter(r => r.year === y); if(a.length) fieldAvgGtpByYear[y] = dp(mean(a.map(r => r.gtp)), 2); });

    const courseNames = uniq(rounds.map(r => r.course));
    const courseDetail = {}, courseData = [];
    courseNames.forEach(name => {
      const rs = rounds.filter(r => r.course === name), c = Object.values(courses).find(x => text(x.Course) === name) || {}, a = avgs(rs);
      const place = locations[rs[0].year] || [text(c.City), text(c.State)].filter(Boolean).join(", ");
      courseDetail[name] = {location: place, rating: num(c.Rating) || 0, slope: num(c.Slope) || 0, yards: num(c.Yards) || 0, tee: text(c.Tee),
        rounds: uniq(rs.map(r => r.year + r.rid)).length, avgNtp: a.ntp, avgGtp: a.gtp};
      if(rs.length >= MIN_COURSE_ROUNDS) courseData.push({course: name, ntp: a.ntp, gtp: a.gtp, n: rs.length});
    });
    courseData.sort((a, b) => b.ntp - a.ntp);

    // Friday scramble, where the hole scores were recorded
    const scrambleTeams = {};
    years.forEach(y => {
      const c = roundId[y + "|R1"], par = holes[c] || {};
      const rows = T.Scores.filter(s => s.Tournament === y && text(s.Round) === "R1" && !text(s.Golfer) && text(s.Team) && num(s["Gross score"]) != null);
      const teams = uniq(rows.map(s => text(s.Team))).map(team => {
        const s = rows.filter(x => text(x.Team) === team), score = sum(s.map(x => num(x["Gross score"])));
        const p = sum(s.map(x => par[num(x.Hole)] || 0));
        return {team: amp(team.split(/\s*&\s*/)), score, toPar: score - p, b: s.filter(x => num(x["Gross score"]) < par[num(x.Hole)]).length, holes: s.length};
      }).filter(t => t.holes === 9).sort((a, b) => a.score - b.score).map(({holes: _, ...t}) => t);
      if(teams.length) scrambleTeams[y] = teams;
    });

    const matches = T.Matches.filter(inBook).filter(m => /^Moving Day/.test(text(m.Stage)) && text(m.Winner));
    const matchResultsData = matches.map(m => ({year: Number(m.Tournament), p1: text(m["Player 1"]), p2: text(m["Player 2"]), winner: text(m.Winner),
      round: /front/i.test(m.Stage) ? "Front 9" : "Back 9", margin: text(m.Margin), how: text(m["How decided"])}));

    const standing = (y, name) => { const r = final.find(x => x.Tournament === y && text(x.Golfer) === name); return r ? num(r["Sunday finish"]) : null; };
    const firstYear = {}; T.Entries.forEach(e => { const n = text(e.Golfer); if(n && /^\d{4}$/.test(e.Tournament) && (!firstYear[n] || e.Tournament < firstYear[n])) firstYear[n] = e.Tournament; });
    const places = (y, round) => T["Round Points"].filter(p => p.Tournament === y && text(p.Round) === round && num(p.Place) != null)
      .map(p => ({name: text(p.Golfer), place: num(p.Place)})).sort((a, b) => a.place - b.place);

    // "Name · +3 net (Round 2)"; a tie across two rounds names both
    const honor = (rs, field, low, word) => {
      const v = (low ? Math.min : Math.max)(...rs.map(r => r[field])), tied = rs.filter(r => r[field] === v), rids = uniq(tied.map(r => r.rid));
      if(rids.length === 1) return `${amp(tied.map(r => r.golfer))} · ${toPar(v)} ${word} (${tied[0].round})`;
      return tied.map(r => `${r.golfer} · ${toPar(v)} ${word} (${r.rid})`).join(" &amp; ");
    };
    const most = (names, value) => { const top = Math.max(0, ...names.map(value)); return top ? `${amp(names.filter(n => value(n) === top))} · ${top}` : "None"; };
    // low score of one round, for the recap's round list
    const low = (rs, field, word) => { const v = Math.min(...rs.map(r => r[field])); return `${amp(rs.filter(r => r[field] === v).map(r => r.golfer))} · ${toPar(v)} ${word}`; };

    const recapData = {};
    years.forEach(y => {
      const rs = rounds.filter(r => r.year === y), names = uniq(rs.map(r => r.golfer));
      const champion = text((final.find(x => x.Tournament === y && text(x.Champion) === "Y") || {}).Golfer);
      const list = [];
      const nine = T["Round Results"].some(r => r.Tournament === y && text(r.Round) === "R1" && num(r["Holes played"]) === 9);
      if(nine){
        const c = courseOf(y, "R1"), par = holes[roundId[y + "|R1"]] || {}, front = [1,2,3,4,5,6,7,8,9].map(h => par[h]);
        const best = (scrambleTeams[y] || [])[0];
        list.push(["Scramble", text(c.Course), front.every(Boolean) ? sum(front) : 36].concat(best ? [{type: "scramble", team: best.team, score: best.score, toPar: best.toPar}] : []));
      }
      ["R1", "R2", "R3", "R4"].forEach(rid => {
        const s = rs.filter(r => r.rid === rid); if(!s.length) return;
        list.push([rid === "R4" ? "Championship" : rid, s[0].course, num(courseOf(y, rid).Par), {type: "individual", gross: low(s, "gtp", "gross"), net: low(s, "ntp", "net")}]);
      });
      const field = names.map(name => { const s = rs.filter(r => r.golfer === name), a = avgs(s), c = counts(s);
        return {name, r: a.rounds, avgG: a.avgG, ntp: a.ntp, b: c.birdies, pob: c.pob, standing: standing(y, name)}; }).sort((a, b) => a.ntp - b.ntp);
      const count = (n, k) => sum(rs.filter(r => r.golfer === n).map(r => r[k]));
      recapData[y] = {champion, location: locations[y] || "", rookies: names.filter(n => firstYear[n] === y), rounds: list, field,
        honors: {bestG: honor(rs, "gtp", true, "gross"), worstG: honor(rs, "gtp", false, "gross"), bestN: honor(rs, "ntp", true, "net"), worstN: honor(rs, "ntp", false, "net"),
          mostB: most(names, n => count(n, "birdies")), mostPoB: most(names, n => count(n, "pob")), eagles: most(names, n => count(n, "eagles"))},
        matchplay: matches.filter(m => m.Tournament === y).map(m => ({round: /front/i.test(m.Stage) ? "Match 1" : "Match 2", p1: text(m["Player 1"]), p2: text(m["Player 2"]), winner: text(m.Winner)}))
          .sort((a, b) => a.round.localeCompare(b.round)),
        fourball: places(y, "R1 4-ball"), points: places(y, "R2 points")};
    });

    const bestFinish = {}; golfers.forEach(n => { const s = years.map(y => standing(y, n)).filter(v => v != null); if(s.length) bestFinish[n] = Math.min(...s); });

    // ---------- Record Books: every list, ranked, ties sharing a rank ----------
    // an entry is {v, golfers | course, detail}; detail is a list of parts the page turns into links
    const ranked = (entries, low, show) => {
      const out = [];
      entries.slice().sort((a, b) => low ? a.v - b.v : b.v - a.v).forEach(e => {
        const last = out[out.length - 1];
        if(last && last.v === e.v) last.entries.push(e); else out.push({v: e.v, val: show(e.v), entries: [e]});
      });
      return out;
    };
    const yr = y => ({year: y}), one = (name, v, detail = []) => ({golfers: [name], v, detail});
    const list = fn => golfers.map(fn).filter(Boolean);
    const champYears = n => years.filter(y => recapData[y].champion === n);
    const top3 = n => years.filter(y => { const s = standing(y, n); return s != null && s <= 3; });
    const nth = n => n + (["th","st","nd","rd"][(n % 100 - 20) % 10] || ["th","st","nd","rd"][n % 100] || "th");
    const joined = parts => parts.flatMap((p, i) => i ? [" · ", ...p] : p);
    const sideWins = key => list(n => { const p = years.map(y => recapData[y][key].find(x => x.name === n)).filter(Boolean), w = p.filter(x => x.place === 1).length;
      return w ? one(n, w, [p.length + " played"]) : null; });
    const matchPct = list(n => { const m = matchResultsData.filter(x => x.p1 === n || x.p2 === n), w = m.filter(x => x.winner === n).length;
      return m.length ? one(n, w / m.length * 100, [`${w}–${m.length - w} record`]) : null; });
    const total = field => list(n => { const v = sum(mine(n).map(r => r[field])); return v ? one(n, v) : null; });
    const perYear = value => golfers.flatMap(n => golferData[n].years.map(y => { const v = value(mine(n).filter(r => r.year === y)); return v == null ? null : one(n, v, [yr(y)]); })).filter(Boolean);
    const roundList = (rs, field) => rs.map(r => one(r.golfer, r[field], [{course: r.course}, ` · ${r.round}, `, yr(r.year)]));
    const net = v => toPar(v, 1) + " net", gross = v => toPar(v, 1) + " gross", whole = v => String(v);
    const tourneys = n => golferData[n].years.length + " tournaments";
    const courseList = () => courseData.map(c => ({course: c.course, v: c.ntp, detail: [`${toPar(c.gtp, 1)} gross · ${c.n} rounds`]}));
    const hof = {
      "championships-most-championships": ranked(list(n => champYears(n).length ? one(n, champYears(n).length, joined(champYears(n).map(y => [yr(y)]))) : null), false, whole),
      "championships-most-top-3-s": ranked(list(n => top3(n).length ? one(n, top3(n).length, joined(top3(n).map(y => [yr(y), ` (${nth(standing(y, n))})`]))) : null), false, whole),
      "championships-championship-round-net-low": ranked(roundList(rounds.filter(r => r.rid === "R4"), "ntp"), true, v => toPar(v) + " net"),
      "career-stats-average-net-to-par": ranked(list(n => one(n, golferData[n].avgNtp, [tourneys(n)])), true, net),
      "career-stats-average-gross-to-par": ranked(list(n => one(n, career.find(c => c.name === n).avgGtp, [tourneys(n)])), true, gross),
      "career-stats-match-play-winning": ranked(matchPct, false, v => v.toFixed(1) + "%"),
      "career-stats-most-4-ball-wins": ranked(sideWins("fourball"), false, whole),
      "career-stats-most-stableford-wins": ranked(sideWins("points"), false, whole),
      "career-stats-most-pars": ranked(total("pars"), false, whole),
      "career-stats-most-birdies": ranked(total("birdies"), false, whole),
      "career-stats-most-eagles": ranked(total("eagles"), false, whole),
      "by-tournament-best-gross-to-par": ranked(perYear(rs => dp(mean(rs.map(r => r.gtp)))), true, gross),
      "by-tournament-worst-gross-to-par": ranked(perYear(rs => dp(mean(rs.map(r => r.gtp)))), false, gross),
      "by-tournament-best-net-to-par": ranked(perYear(rs => dp(mean(rs.map(r => r.ntp)))), true, net),
      "by-tournament-worst-net-to-par": ranked(perYear(rs => dp(mean(rs.map(r => r.ntp)))), false, net),
      "by-tournament-most-pars": ranked(perYear(rs => sum(rs.map(r => r.pars)) || null), false, whole),
      "by-tournament-most-birdies": ranked(perYear(rs => sum(rs.map(r => r.birdies)) || null), false, whole),
      "by-round-best-net-round": ranked(roundList(rounds, "ntp"), true, v => toPar(v) + " net"),
      "by-round-worst-net-round": ranked(roundList(rounds, "ntp"), false, v => toPar(v) + " net"),
      "by-round-best-gross-round": ranked(roundList(rounds, "gtp"), true, v => toPar(v) + " gross"),
      "by-round-worst-gross-round": ranked(roundList(rounds, "gtp"), false, v => toPar(v) + " gross"),
      "by-round-best-scramble-scores": ranked(Object.keys(scrambleTeams).flatMap(y => scrambleTeams[y].map(t => ({golfers: t.team.split(" &amp; "), v: t.score, toPar: t.toPar, detail: [t.score + " strokes · ", yr(y)]}))), true, v => v),
      "by-course-best-average-net-to-par": ranked(courseList(), true, net),
      "by-course-worst-average-net-to-par": ranked(courseList(), false, net),
    };
    hof["by-round-best-scramble-scores"].forEach(row => { row.val = toPar(row.entries[0].toPar) + " team"; });

    return {career, fieldAvg, fieldAvgGtpByYear, scrambleTeams, courseData, courseDetail, recapData, golferData, matchResultsData, bestFinish, roundsData, hof};
  }

  const api = {build, TABS};
  if(typeof module !== "undefined" && module.exports) module.exports = api; else root.DubbRecords = api;
})(typeof window !== "undefined" ? window : globalThis);
