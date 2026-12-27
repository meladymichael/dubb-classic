// Record book numbers, worked out from the Sheet's history tabs. Nothing here is typed in by hand.
// build(tables, preview) takes {Tournaments, Entries, Courses, Holes, Rounds, Groups, Scores, "Round Results", Matches, "Round Points", "Final Results"}
// as arrays of rows keyed by column name. Scores only needs the team (scramble) rows, where Golfer is blank.
(function(root){
  const TABS = ["Tournaments", "Entries", "Courses", "Holes", "Rounds", "Groups", "Scores", "Round Results", "Matches", "Round Points", "Final Results"];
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

  // Scores has one row per hole; a card is one golfer's (or scramble team's) round, holes 1-18 in order
  function pack(rows){
    const cards = {};
    (rows || []).forEach(s => {
      const hole = num(s.Hole), gross = num(s["Gross score"]);
      if(!(hole >= 1 && hole <= 18) || gross == null || /^(y|yes|true|1)$/i.test(text(s["Playoff hole"]))) return;
      const k = [s.Tournament, s.Round, s.Golfer, s.Team].join("|");
      (cards[k] = cards[k] || {Tournament: s.Tournament, Round: s.Round, Golfer: s.Golfer, Team: s.Team, holes: Array(18).fill("")}).holes[hole - 1] = gross;
    });
    return Object.values(cards).map(({holes, ...c}) => ({...c, Holes: holes.join(",")}));
  }

  // Google drops text from a number column, so a TEST tournament's year arrives blank. In a preview those rows are the test year.
  function clean(tables, preview){
    const out = {};
    const source = {...tables, Cards: tables.Cards || pack(tables.Scores)};
    [...TABS, "Cards"].forEach(tab => { if(tab === "Scores") return; out[tab] = (source[tab] || []).map(r => {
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
    // a course typed in without its par gets it from its 18 hole pars
    Object.keys(courses).forEach(id => { const p = Object.values(holes[id] || {});
      if(num(courses[id].Par) == null && p.length === 18 && p.every(v => v != null)) courses[id] = {...courses[id], Par: sum(p)}; });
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
      const teams = T.Cards.filter(k => k.Tournament === y && text(k.Round) === "R1" && !text(k.Golfer) && text(k.Team)).map(k => {
        const s = k.Holes.split(",").slice(0, 9).map((g, i) => ({gross: num(g), par: par[i + 1]})).filter(h => h.gross != null && h.par);
        const score = sum(s.map(h => h.gross));
        return {team: amp(text(k.Team).split(/\s*&\s*/)), score, toPar: score - sum(s.map(h => h.par)), b: s.filter(h => h.gross < h.par).length, holes: s.length};
      }).filter(t => t.holes === 9).sort((a, b) => a.score - b.score).map(({holes: _, ...t}) => t);
      if(teams.length) scrambleTeams[y] = teams;
    });

    const matches = T.Matches.filter(inBook).filter(m => /^Moving Day/.test(text(m.Stage)) && text(m.Winner));
    const matchResultsData = matches.map(m => ({year: Number(m.Tournament), p1: text(m["Player 1"]), p2: text(m["Player 2"]), winner: text(m.Winner),
      round: /front/i.test(m.Stage) ? "Front 9" : "Back 9", margin: text(m.Margin), how: text(m["How decided"])}));

    const standing = (y, name) => { const r = final.find(x => x.Tournament === y && text(x.Golfer) === name); return r ? num(r["Sunday finish"]) : null; };
    const firstYear = {}; T.Entries.forEach(e => { const n = text(e.Golfer); if(n && /^\d{4}$/.test(e.Tournament) && (!firstYear[n] || e.Tournament < firstYear[n])) firstYear[n] = e.Tournament; });
    const places = (y, round) => T["Round Points"].filter(p => p.Tournament === y && text(p.Round) === round && num(p.Place) != null)
      .map(p => ({name: text(p.Golfer), place: num(p.Place), pts: num(p.Points) || 0})).sort((a, b) => a.place - b.place);

    // the back nine as recorded, gross capped the same way as everywhere else on the site
    const fourBall = y => places(y, "R1 4-ball").map(x => {
      const r = T["Round Results"].find(k => k.Tournament === y && text(k.Round) === "R1" && text(k.Golfer) === x.name) || {};
      const card = num(r.Net), net = num(r["Net (max score applied)"]) ?? card, real = num(r.Gross);
      return {...x, gross: real == null || card == null || net == null ? real : real - (card - net), net};
    });

    // Saturday's points by hole: net 1 = 10, 3 under = 7, eagle 5, birdie 3, par 2, bogey 1, worse 0
    const saturday = y => {
      const c = roundId[y + "|R2"], par = holes[c] || {}, si = {};
      T.Holes.forEach(h => { if(text(h["Course ID"]) === c) si[num(h.Hole)] = num(h["Stroke index"]); });
      return places(y, "R2 points").map(x => {
        const r = T["Round Results"].find(k => k.Tournament === y && text(k.Round) === "R2" && text(k.Golfer) === x.name) || {};
        const card = T.Cards.find(k => k.Tournament === y && text(k.Round) === "R2" && text(k.Golfer) === x.name), hcp = Math.round(num(r["Course handicap"]) ?? NaN);
        const gross = card ? card.Holes.split(",").map(num) : [];
        if(!Number.isFinite(hcp) || gross.length !== 18 || gross.some((g, i) => g == null || !par[i + 1] || !si[i + 1])) return {...x, scored: null};
        const strokes = s => hcp >= 0 ? Math.floor(hcp / 18) + (s <= hcp % 18 ? 1 : 0) : -(Math.floor(-hcp / 18) + (s > 18 - (-hcp % 18) ? 1 : 0));
        return {...x, scored: sum(gross.map((g, i) => { const net = g - strokes(si[i + 1]), d = net - par[i + 1];
          return net <= 1 ? 10 : d <= -3 ? 7 : d === -2 ? 5 : d === -1 ? 3 : d === 0 ? 2 : d === 1 ? 1 : 0; }))};
      });
    };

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
        // Round 1 is one card: the scramble on the front, four-ball (golfer by golfer) on the back
        const c = courseOf(y, "R1"), par = holes[roundId[y + "|R1"]] || {}, best = (scrambleTeams[y] || [])[0];
        const backs = T.Cards.filter(k => k.Tournament === y && text(k.Round) === "R1" && text(k.Golfer)).map(k => {
          const s = k.Holes.split(",").slice(9).map((g, i) => ({gross: num(g), par: par[i + 10]})).filter(h => h.gross != null && h.par);
          return {name: text(k.Golfer), n: s.length, score: sum(s.map(h => h.gross)), par: sum(s.map(h => h.par))};
        }).filter(b => b.n === 9);
        const low9 = Math.min(...backs.map(b => b.score)), top = backs.filter(b => b.score === low9);
        const extra = {type: "nines"};
        if(best) extra.front = {team: best.team, score: best.score, toPar: best.toPar};
        if(top.length) extra.back = {names: amp(top.map(b => b.name)), score: low9, toPar: low9 - top[0].par};
        list.push(["R1", text(c.Course), num(c.Par), extra]);
      }
      ["R1", "R2", "R3", "R4"].forEach(rid => {
        const s = rs.filter(r => r.rid === rid);
        if(!s.length){
          // Moving Day was played but no card has all 18 holes: keep the box, without lows
          if(T.Matches.some(m => m.Tournament === y && text(m.Round) === rid)) list.push([rid, text(courseOf(y, rid).Course), num(courseOf(y, rid).Par), {type: "match"}]);
          return;
        }
        list.push([rid === "R4" ? "Championship" : rid, s[0].course, num(courseOf(y, rid).Par), {type: "individual", gross: low(s, "gtp", "gross"), net: low(s, "ntp", "net")}]);
      });
      const field = names.map(name => { const s = rs.filter(r => r.golfer === name), a = avgs(s), c = counts(s);
        return {name, r: a.rounds, avgG: a.avgG, gtp: a.gtp, ntp: a.ntp, b: c.birdies, pob: c.pob, standing: standing(y, name)}; }).sort((a, b) => a.ntp - b.ntp);
      const count = (n, k) => sum(rs.filter(r => r.golfer === n).map(r => r[k]));
      const sunday = final.filter(x => x.Tournament === y && num(x["Sunday finish"]) != null)
        .map(x => ({name: text(x.Golfer), place: num(x["Sunday finish"]), total: num(x["Sunday total (net to par)"])})).sort((a, b) => a.place - b.place);
      const seeds = {}; final.forEach(x => { if(x.Tournament === y && num(x["Moving Day seed"]) != null) seeds[text(x.Golfer)] = num(x["Moving Day seed"]); });
      recapData[y] = {seeds, sunday, champion, location: locations[y] || "", rookies: names.filter(n => firstYear[n] === y), rounds: list, field,
        honors: {bestG: honor(rs, "gtp", true, "gross"), worstG: honor(rs, "gtp", false, "gross"), bestN: honor(rs, "ntp", true, "net"), worstN: honor(rs, "ntp", false, "net"),
          mostB: most(names, n => count(n, "birdies")), mostPoB: most(names, n => count(n, "pob")), eagles: most(names, n => count(n, "eagles"))},
        matchplay: matches.filter(m => m.Tournament === y).map(m => ({round: /front/i.test(m.Stage) ? "Match 1" : "Match 2", p1: text(m["Player 1"]), p2: text(m["Player 2"]), winner: text(m.Winner), margin: text(m.Margin), how: text(m["How decided"])}))
          .sort((a, b) => a.round.localeCompare(b.round)),
        scramble: places(y, "R1 scramble"), fourball: fourBall(y), points: saturday(y)};
    });

    const bestFinish = {}; golfers.forEach(n => { const s = years.map(y => standing(y, n)).filter(v => v != null); if(s.length) bestFinish[n] = Math.min(...s); });

    // ---------- hole by hole ----------
    const SI = {}; T.Holes.forEach(h => { (SI[text(h["Course ID"])] = SI[text(h["Course ID"])] || {})[num(h.Hole)] = num(h["Stroke index"]); });
    const results = (y, rid, name) => T["Round Results"].find(r => r.Tournament === y && text(r.Round) === rid && text(r.Golfer) === name) || {};
    const cards = T.Cards.filter(inBook).map(k => {
      const rid = text(k.Round), id = roundId[k.Tournament + "|" + rid], par = holes[id] || {}, golfer = text(k.Golfer);
      // the max score (double par) started in 2026; the site shows the capped score
      const scores = k.Holes.split(",").map((g, i) => { const v = num(g), p = par[i + 1]; return v == null || !p ? null : k.Tournament >= "2026" ? Math.min(v, 2 * p) : v; });
      return {year: k.Tournament, rid, golfer, team: text(k.Team), course: text((courses[id] || {}).Course), scores,
        pars: scores.map((_, i) => par[i + 1] ?? null), si: scores.map((_, i) => (SI[id] || {})[i + 1] ?? null),
        ch: golfer ? num(results(k.Tournament, rid, golfer)["Course handicap"]) : null};
    }).sort((a, b) => a.year.localeCompare(b.year) || a.rid.localeCompare(b.rid));

    // how a golfer scores, over any set of their cards
    const holeStats = list => {
      const all = []; let streak = 0;
      list.forEach(c => { let run = 0; c.scores.forEach((v, i) => {
        if(v == null){ run = 0; return; }
        const d = v - c.pars[i]; all.push({par: c.pars[i], d}); run = d <= 0 ? run + 1 : 0; streak = Math.max(streak, run); }); });
      if(!all.length) return null;
      const avgPar = p => dp(mean(all.filter(h => h.par === p).map(h => h.d)), 2), pct = f => Math.round(all.filter(f).length / all.length * 100);
      const dist = [h => h.d < 0, h => h.d === 0, h => h.d === 1, h => h.d >= 2].map(f => Math.round(all.filter(f).length / all.length * 100));
      return {dist, holes: all.length, par3: avgPar(3), par4: avgPar(4), par5: avgPar(5), parPct: pct(h => h.d <= 0), dblPct: pct(h => h.d >= 2), streak};
    };
    golfers.forEach(n => {
      const d = golferData[n], own = cards.filter(c => c.golfer === n);
      d.holes = holeStats(own);
      d.years.forEach(y => { d.byYear[y].holes = holeStats(own.filter(c => c.year === y)); });
      // handicap index by year; before 2024 it was worked back from course handicaps, so it is an estimate
      d.handicaps = T.Entries.filter(e => text(e.Golfer) === n && years.includes(e.Tournament) && num(e.Handicap) != null)
        .map(e => ({year: e.Tournament, index: num(e.Handicap), estimate: e.Tournament < "2024"})).sort((a, b) => a.year.localeCompare(b.year));
      // Friday scramble partners (the four-ball is scored golfer by golfer, so it has no pairs)
      d.partners = [];
      years.forEach(y => {
        const g = T.Groups.find(x => x.Tournament === y && text(x.Round) === "R1" && text(x.Team).split(/\s*&\s*/).includes(n));
        const place = (places(y, "R1 scramble").find(p => p.name === n) || {}).place;
        if(g && place) text(g.Team).split(/\s*&\s*/).filter(m => m !== n).forEach(partner => {
          const t = (scrambleTeams[y] || []).find(x => x.team.split(" &amp; ").includes(n));
          d.partners.push({year: y, partner, place, toPar: t ? t.toPar : null});
        });
      });
    });

    // Sunday, hole by hole: starting strokes plus net to par. Only for a year where every total matches the Sheet's.
    const replay = {}, climbs = [];
    years.forEach(y => {
      const rows = final.filter(r => r.Tournament === y);
      rows.forEach(r => { const seed = num(r["Moving Day seed"]), place = num(r["Sunday finish"]);
        if(seed != null && place != null) climbs.push({year: y, golfer: text(r.Golfer), seed, place}); });
      const field = rows.filter(r => num(r["Sunday total (net to par)"]) != null).map(r => {
        const name = text(r.Golfer), c = cards.find(k => k.year === y && k.rid === "R4" && k.golfer === name), start = num(r["Starting strokes"]) || 0;
        if(!c || c.ch == null || c.scores.some((v, i) => v == null || c.si[i] == null)) return null;
        let total = start;
        const run = [start].concat(c.scores.map((v, i) => total += v - c.pars[i] - (Math.floor(c.ch / 18) + (c.si[i] <= c.ch % 18 ? 1 : 0))));
        return total === num(r["Sunday total (net to par)"]) ? {name, start, run, total, place: num(r["Sunday finish"])} : null;
      });
      if(field.length && field.every(Boolean)) replay[y] = field.sort((a, b) => a.place - b.place);
      const champ = climbs.find(c => c.year === y && c.golfer === recapData[y].champion);
      recapData[y].championSeed = champ ? champ.seed : null;
    });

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
    // match margins: "5&4" beats "5&3", which beats "4&3"; a sudden-death win has no margin to rank
    const margins = matchResultsData.map(m => { const x = /^(\d+)\s*(?:&\s*(\d+)|up)$/i.exec(m.margin); if(!x || /sudden/i.test(m.how)) return null;
      return one(m.winner, Number(x[1]) * 100 + Number(x[2] || 0), [`over ${m.winner === m.p1 ? m.p2 : m.p1} · ${m.round}, `, yr(String(m.year))]); }).filter(Boolean);
    const margin = v => v % 100 ? `${Math.floor(v / 100)}&${v % 100}` : `${v / 100} up`;
    const seedPoints = golfers.flatMap(n => years.map(y => { const got = ["scramble", "fourball", "points"].map(k => recapData[y][k].find(x => x.name === n)).filter(Boolean);
      return got.length ? one(n, sum(got.map(p => p.pts)), [yr(y)]) : null; })).filter(Boolean);
    const matchWins = list(n => { const m = matchResultsData.filter(x => x.p1 === n || x.p2 === n), w = m.filter(x => x.winner === n).length;
      return w ? one(n, w, [`${w}–${m.length - w} record`]) : null; });
    // one golfer's record against another, once they have met twice and one of them is ahead
    const headToHead = golfers.flatMap(n => golfers.map(o => { const m = matchResultsData.filter(x => (x.p1 === n && x.p2 === o) || (x.p2 === n && x.p1 === o)), w = m.filter(x => x.winner === n).length;
      return m.length > 1 && w > m.length - w ? one(n, (2 * w - m.length) * 100 + w, [`over ${o}`]) : null; })).filter(Boolean);
    const series = v => `${v % 100}–${v % 100 - Math.floor(v / 100)}`;
    const hof = {
      "match-play-most-wins": ranked(matchWins, false, whole),
      "match-play-head-to-head": ranked(headToHead, false, series),
      "championships-most-championships": ranked(list(n => champYears(n).length ? one(n, champYears(n).length, joined(champYears(n).map(y => [yr(y)]))) : null), false, whole),
      "championships-most-top-3-s": ranked(list(n => top3(n).length ? one(n, top3(n).length, joined(top3(n).map(y => [yr(y), ` (${nth(standing(y, n))})`]))) : null), false, whole),
      "championships-championship-round-net-low": ranked(roundList(rounds.filter(r => r.rid === "R4"), "ntp"), true, v => toPar(v) + " net"),
      "championships-biggest-comeback": ranked(climbs.filter(c => c.seed > c.place).map(c => one(c.golfer, c.seed - c.place, [`${nth(c.seed)} seed to ${nth(c.place)} · `, yr(c.year)])), false, v => `+${v} ${v === 1 ? "place" : "places"}`),
      "career-stats-average-net-to-par": ranked(list(n => one(n, golferData[n].avgNtp, [tourneys(n)])), true, net),
      "career-stats-average-gross-to-par": ranked(list(n => one(n, career.find(c => c.name === n).avgGtp, [tourneys(n)])), true, gross),
      "career-stats-match-play-winning": ranked(matchPct, false, v => v.toFixed(1) + "%"),
      "career-stats-most-4-ball-wins": ranked(sideWins("fourball"), false, whole),
      "career-stats-most-stableford-wins": ranked(sideWins("points"), false, whole),
      "career-stats-most-pars": ranked(total("pars"), false, whole),
      "career-stats-most-birdies": ranked(total("birdies"), false, whole),
      "career-stats-most-eagles": ranked(total("eagles"), false, whole),
      "by-tournament-most-seeding-points": ranked(seedPoints, false, whole),
      "by-round-largest-match-win": ranked(margins, false, margin),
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

    return {career, fieldAvg, fieldAvgGtpByYear, scrambleTeams, courseData, courseDetail, recapData, golferData, matchResultsData, bestFinish, roundsData, hof, cards, replay};
  }

  const api = {build, pack, TABS};
  if(typeof module !== "undefined" && module.exports) module.exports = api; else root.DubbRecords = api;
})(typeof window !== "undefined" ? window : globalThis);
