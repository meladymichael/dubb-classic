/* DUBB Classic live-scoring engine. Pure functions, no DOM: runs in the browser and in Node tests.
   Handicap input is the golfer's TOURNAMENT HANDICAP for the round (the number the 18Birdies app shows),
   so we never re-derive 18Birdies' rounding. Strokes are spread hardest-hole-first by stroke index. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.DubbEngine = factory();
})(typeof self !== "undefined" ? self : this, function () {

  // Handicap strokes a golfer receives on one hole. si = stroke index (1 = hardest) over 18 holes.
  // 0-18: one stroke on holes with si <= handicap. 19-36: a second pass. Negative (plus) handicaps give strokes back on the easiest holes.
  function strokesOnHole(handicap, si) {
    const h = Math.round(handicap);
    if (h >= 0) return Math.floor(h / 18) + (si <= (h % 18) ? 1 : 0);
    const give = -h; // plus handicap: gives strokes back on the easiest holes
    const back = Math.floor(give / 18) + (si > 18 - (give % 18) ? 1 : 0);
    return back === 0 ? 0 : -back;
  }

  // COURSE HANDICAP, as on the 18Birdies card: index x slope / 113 + rating - par, to the nearest whole stroke.
  // Without a rating and slope (the made-up demo courses) the index is used as it is.
  function courseHandicap(index, course, par) {
    const slope = course && Number(course.slope), rating = course && Number(course.rating);
    return slope > 0 && rating > 0 ? Math.round(index * slope / 113 + rating - par) : index;
  }
  // MAX SCORE (owner rule, from 2026): a score on a hole counts at most double par (8 on a par 4), then handicap strokes come off.
  // The golfer's real gross is still what is saved and shown; only the NET used for points, matches and Sunday is capped.
  const MAX_SCORE_TIMES_PAR = 2;
  const counted = (gross, par) => (gross == null || par == null) ? gross : Math.min(gross, MAX_SCORE_TIMES_PAR * par);
  const netOnHole = (gross, handicap, si, par) => counted(gross, par) - strokesOnHole(handicap, si);

  // Placement points with ties split: values[i] is the score, lower is better unless higherIsBetter.
  // table e.g. [15,10,5,3]. Players tied for places k..m share the average of those places' points.
  function placementPoints(values, table, higherIsBetter) {
    const idx = values.map((v, i) => i).filter(i => values[i] !== null && values[i] !== undefined);
    const order = idx.slice().sort((a, b) => higherIsBetter ? values[b] - values[a] : values[a] - values[b]);
    const out = values.map(() => ({ place: null, points: null }));
    let pos = 0;
    while (pos < order.length) {
      let end = pos;
      while (end + 1 < order.length && values[order[end + 1]] === values[order[pos]]) end++;
      let sum = 0;
      for (let k = pos; k <= end; k++) sum += table[k] || 0;
      const avg = sum / (end - pos + 1);
      for (let k = pos; k <= end; k++) out[order[k]] = { place: pos + 1, points: avg };
      pos = end + 1;
    }
    return out;
  }

  // FOUR-BALL (a 4-person version of 3-ball): every golfer plays a match against each of the other golfers on every hole.
  // Beat a golfer on net = 1 point. Tie with that golfer = 0. So 0..3 points a hole.
  // holes: [{si, par}] for the nine; golfers: [{name, handicap}]; scores: {name: [gross|null per hole]}
  function fourBall(holes, golfers, scores) {
    const n = golfers.length;
    const perHole = holes.map(() => golfers.map(() => 0));
    const net = golfers.map(g => holes.map((h, i) => {
      const gr = (scores[g.name] || [])[i];
      return gr == null ? null : netOnHole(gr, g.handicap, h.si, h.par);
    }));
    let holesDone = 0;
    holes.forEach((h, i) => {
      if (!golfers.every((g, gi) => net[gi][i] != null)) return; // a hole counts once all four have a score
      holesDone++;
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
        if (a !== b && net[a][i] < net[b][i]) perHole[i][a] += 1;
      }
    });
    const totals = golfers.map((g, gi) => perHole.reduce((s, row) => s + row[gi], 0));
    const netTotals = golfers.map((g, gi) => net[gi].reduce((s, v) => s + (v == null ? 0 : v), 0));
    return { perHole, totals, net, netTotals, holesDone };
  }

  // SCRAMBLE: one team gross per hole. Scored GROSS: no handicap strokes are given for the front 9 (owner rule).
  function scrambleTeam(holes, teamScores) {
    let total = 0, holesDone = 0;
    holes.forEach((h, i) => {
      const s = teamScores[i];
      if (s == null) return;
      holesDone++;
      total += s;
    });
    return { total, holesDone };
  }

  // Scramble teams: best (lowest) handicap paired with worst (highest), 2nd best with 2nd worst, and so on, going into the week.
  function makeScrambleTeams(golfers) {
    const sorted = golfers.slice().sort((a, b) => a.handicap - b.handicap);
    const teams = [];
    for (let i = 0; i < sorted.length / 2; i++) teams.push([sorted[i].name, sorted[sorted.length - 1 - i].name]);
    return teams;
  }

  // ROUND 2 points for one hole, all from the NET score (gross minus handicap strokes on that hole):
  // net 1 or better (a net hole-in-one) = 10; net albatross (3 under par, e.g. a 2 on a par 5) = 7; net eagle (2 under) = 5; birdie 3; par 2; bogey 1; double bogey or worse 0.
  function netPoints(gross, par, handicap, si) {
    if (gross == null) return null;
    const net = netOnHole(gross, handicap, si, par);
    if (net <= 1) return 10;
    const d = net - par;
    return d <= -3 ? 7 : d === -2 ? 5 : d === -1 ? 3 : d === 0 ? 2 : d === 1 ? 1 : 0;
  }

  // MOVING DAY SEEDING. rows: [{name, pts, r2Net, r1b9Net, chip?}]. Order: most points; ties go to lowest Round 2 net strokes,
  // then lowest Round 1 back-9 net strokes, then the chip-off (chip = finishing order, 1 = won). Golfers still level after
  // that, with no chip-off result yet, are flagged in `chipGroup` and keep a provisional order.
  function rankStandings(rows) {
    const by = {};            // name -> what separated this golfer from the others level on points
    const chipGroups = [];    // arrays of names that need a chip-off
    const byPts = {};
    rows.forEach(r => { (byPts[r.pts] = byPts[r.pts] || []).push(r); });
    const split = (group, keys, depth) => {
      if (group.length === 1) return group;
      if (depth === keys.length) {
        const withChip = group.filter(r => r.chip != null);
        if (withChip.length === group.length) {
          group.forEach(r => { by[r.name] = "chip-off"; });
          return group.slice().sort((a, b) => a.chip - b.chip);
        }
        group.forEach(r => { by[r.name] = "chip-off needed"; });
        chipGroups.push(group.map(r => r.name));
        return group;
      }
      const k = keys[depth], buckets = {};
      group.forEach(r => { (buckets[r[k]] = buckets[r[k]] || []).push(r); });
      const label = depth === 0 ? "R2 net strokes" : "R1 back 9 net strokes";
      return Object.keys(buckets).map(Number).sort((a, b) => a - b).flatMap(v => {
        const g = buckets[v];
        if (g.length === 1) { by[g[0].name] = label; return g; }
        return split(g, keys, depth + 1);
      });
    };
    const ordered = Object.keys(byPts).map(Number).sort((a, b) => b - a).flatMap(pt => {
      const g = byPts[pt];
      if (g.length === 1) { by[g[0].name] = "points"; return g; }
      return split(g, ["r2Net", "r1b9Net"], 0);
    });
    return { ranked: ordered.map((r, i) => ({ ...r, seed: i + 1, by: by[r.name] })), chipGroups };
  }

  // MATCH PLAY (Moving Day), scored on NET. The golfer with the higher handicap gets the FULL handicap difference in strokes.
  // Which holes those strokes go on is still being confirmed against 18Birdies, so it lives in ONE swappable function:
  // Handicaps are decimals (11.9). Each golfer plays to the whole-number strokes (rounded), and a match is played off the difference of those.
  const strokeDiff = (ha, hb) => Math.round(ha) - Math.round(hb);
  function matchStrokesOnHole(diff, si) { return strokesOnHole(diff, si); }   // placeholder: standard stroke-index order over 18

  // holes: the nine being played [{par, si}]; a, b: {name, handicap}; sa, sb: gross scores per hole (null = not played)
  function matchPlay(holes, a, b, sa, sb, strokeFn) {
    strokeFn = strokeFn || matchStrokesOnHole;
    const diff = strokeDiff(a.handicap, b.handicap);
    const raw = holes.map((h, i) => {
      if (sa[i] == null || sb[i] == null) return null;
      const na = counted(sa[i], h.par) - (diff > 0 ? strokeFn(diff, h.si) : 0), nb = counted(sb[i], h.par) - (diff < 0 ? strokeFn(-diff, h.si) : 0);
      return na < nb ? "A" : na > nb ? "B" : "H";
    });
    // Replay the holes in order. The match is over at the first hole where the leader is ahead by more than the holes left;
    // that score stands (5&4) even if more holes are entered afterwards. Those later scores are kept but don't count.
    const n = holes.length, res = holes.map(() => null);
    let up = 0, thru = 0, closed = false;
    for (let i = 0; i < n; i++) {
      if (raw[i] == null) continue;
      res[i] = raw[i]; thru++;
      if (raw[i] === "A") up++; else if (raw[i] === "B") up--;
      if (up !== 0 && Math.abs(up) > n - thru) { closed = true; break; }
    }
    const remaining = n - thru;
    const finished = thru === n;
    const winner = closed ? (up > 0 ? "A" : "B") : null;
    const halved = finished && up === 0;
    const margin = closed ? (remaining > 0 ? `${Math.abs(up)}&${remaining}` : `${Math.abs(up)} up`) : null;
    return { res, up, thru, winner, halved, closed, finished, margin, strokes: { a: diff > 0 ? diff : 0, b: diff < 0 ? -diff : 0 } };
  }

  // SUDDEN DEATH for a FRONT-9 match that is level after nine: it goes to the next hole (10, then 11...), first hole won decides it.
  // Those scores are the same ones the golfers use in their back-9 matches. holes18 [{par,si}], sa/sb: 18 gross scores.
  function suddenDeath(holes18, a, b, sa, sb, strokeFn) {
    strokeFn = strokeFn || matchStrokesOnHole;
    const diff = strokeDiff(a.handicap, b.handicap), res = [];
    for (let i = 9; i < holes18.length; i++) {
      if (sa[i] == null || sb[i] == null) return { winner: null, decidedAt: null, next: i, res };
      const na = counted(sa[i], holes18[i].par) - (diff > 0 ? strokeFn(diff, holes18[i].si) : 0), nb = counted(sb[i], holes18[i].par) - (diff < 0 ? strokeFn(-diff, holes18[i].si) : 0);
      res.push(na < nb ? "A" : na > nb ? "B" : "H");
      if (na !== nb) return { winner: na < nb ? "A" : "B", decidedAt: i, next: i, res };
    }
    return { winner: null, decidedAt: null, next: holes18.length - 1, res };
  }

  // BACK-9 match level after nine (no extra hole): lower total NET over the nine wins; still level, the higher seed going into the day
  // (smaller seed number) wins. Net uses the same match strokes as the match itself.
  function backNineTiebreak(holes, a, b, sa, sb, seedA, seedB, strokeFn) {
    strokeFn = strokeFn || matchStrokesOnHole;
    const diff = strokeDiff(a.handicap, b.handicap);
    let na = 0, nb = 0;
    holes.forEach((h, i) => { na += counted(sa[i], h.par) - (diff > 0 ? strokeFn(diff, h.si) : 0); nb += counted(sb[i], h.par) - (diff < 0 ? strokeFn(-diff, h.si) : 0); });
    if (na !== nb) return { winner: na < nb ? "A" : "B", by: "net", netA: na, netB: nb };
    return { winner: seedA < seedB ? "A" : "B", by: "seed", netA: na, netB: nb };
  }

  // SUNDAY: net stroke play. Starting strokes by Moving Day seed (negative = starts under par).
  const SUNDAY_START = {1:-6, 2:-4, 3:-4, 4:-3, 5:-2, 6:-2, 7:-1, 8:0};
  // holes [{par,si}], gross: 18 scores (null = not played). total = net to par for the holes played + starting strokes.
  function sundayTotal(holes, gross, handicap, start) {
    let thru = 0, net = 0, par = 0;
    holes.forEach((h, i) => { if (gross[i] == null) return; thru++; net += netOnHole(gross[i], handicap, h.si, h.par); par += h.par; });
    const toPar = net - par;
    return { thru, netStrokes: net, toPar, total: toPar + start };
  }

  return { strokeDiff, SUNDAY_START, sundayTotal, backNineTiebreak, suddenDeath, matchPlay, matchStrokesOnHole, rankStandings, netPoints, strokesOnHole, netOnHole, counted, MAX_SCORE_TIMES_PAR, placementPoints, fourBall, scrambleTeam, courseHandicap, makeScrambleTeams };
});
