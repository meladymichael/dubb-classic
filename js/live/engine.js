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

  const netOnHole = (gross, handicap, si) => gross - strokesOnHole(handicap, si);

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
      return gr == null ? null : netOnHole(gr, g.handicap, h.si);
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

  // SCRAMBLE: one team gross per hole. A team in strokeTeams gets one stroke on the hardest hole of the nine.
  function scrambleTeam(holes, teamScores, getsStroke) {
    let hardest = 0;
    holes.forEach((h, i) => { if (h.si < holes[hardest].si) hardest = i; });
    let total = 0, holesDone = 0;
    holes.forEach((h, i) => {
      const s = teamScores[i];
      if (s == null) return;
      holesDone++;
      total += s - (getsStroke && i === hardest ? 1 : 0);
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
    const net = netOnHole(gross, handicap, si);
    if (net <= 1) return 10;
    const d = net - par;
    return d <= -3 ? 7 : d === -2 ? 5 : d === -1 ? 3 : d === 0 ? 2 : d === 1 ? 1 : 0;
  }

  return { netPoints, strokesOnHole, netOnHole, placementPoints, fourBall, scrambleTeam, makeScrambleTeams };
});
