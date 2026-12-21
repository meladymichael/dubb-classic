// Plays one whole fake tournament through the scoring engine, with RANDOM handicaps and RANDOM courses,
// then builds the record-book rows (Raw Data, Supplementary by Year, Match Results). Prints JSON.
// usage: node tools/simulate-year.js [seed]
const E = require("../js/live/engine.js"), R = require("../js/live/records.js");
let seed = +(process.argv[2] || Date.now() % 100000) >>> 0;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const pick = a => a[Math.floor(rnd() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const YEAR = "TEST";
const names = ["Melady","Brown","Ange","Wicker","Homza","Gurgee","Greg","Metzger"];
const golfers = names.map(n => ({name: n, handicap: Math.round((4 + rnd() * 28) * 10) / 10}));   // random decimals 4.0 - 32.0
const hc = Object.fromEntries(golfers.map(g => [g.name, g.handicap]));
const course = name => { const par = []; for (let i = 0; i < 18; i++) { const x = rnd(); par.push(x < .2 ? 3 : x < .85 ? 4 : 5); }
  const si = shuffle(Array.from({length: 18}, (_, i) => i + 1)); return {name, holes: par.map((p, i) => ({par: p, si: si[i]})), rating: +(66 + rnd() * 6).toFixed(1), slope: Math.round(110 + rnd() * 25), yards: Math.round(5500 + rnd() * 900)}; };
const C = {R1: course("Test Course A"), R2: course("Test Course B"), R3: course("Test Course C"), R4: course("Test Course D")};
// a golfer's gross on a hole: around par plus their handicap spread over 18 holes
const grossOn = (g, h) => { const base = hc[g] / 18, x = rnd(); return Math.max(1, Math.round(h.par + base + (x < .12 ? -1.2 : x < .55 ? -.2 : x < .88 ? .8 : 1.8))); };
const scores = {R1: {}, R2: {}, R3: {}, R4: {}};
names.forEach(n => { ["R1","R2","R3","R4"].forEach(r => scores[r][n] = C[r].holes.map(h => grossOn(n, h))); });

// ---- Friday: scramble teams (front 9) + four-ball (back 9)
const teamsRaw = E.makeScrambleTeams(golfers), r1g = (() => { const o = shuffle([0,1,2,3]); return {A: o.slice(0,2), B: o.slice(2)}; })();
const front = C.R1.holes.slice(0, 9), back = C.R1.holes.slice(9);
const scr = teamsRaw.map((m, i) => { const g = front.map(h => Math.max(1, Math.round(h.par + (rnd() < .3 ? -1 : rnd() < .5 ? 0 : 1)))); return {members: m, gross: g, total: E.scrambleTeam(front, g).total}; });
const f9pl = E.placementPoints(scr.map(t => t.total), [15,10,5,3], false);
const fridayPts = Object.fromEntries(names.map(n => [n, 0])), b9net = {};
scr.forEach((t, i) => t.members.forEach(n => fridayPts[n] += f9pl[i].points));
const fbMatches = [], pts = [];
scr.forEach((t, i) => t.members.forEach(n => pts.push({Year: YEAR, Round: "R1 Front 9 (scramble)", Golfer: n, Detail: "Team " + t.members.join(" & ") + ", " + t.total + " gross, place " + f9pl[i].place, Points: f9pl[i].points})));
["A","B"].forEach(gk => { const pl = r1g[gk].flatMap(i => teamsRaw[i]).map(n => ({name: n, handicap: hc[n]}));
  const fb = E.fourBall(back, pl, Object.fromEntries(pl.map(p => [p.name, scores.R1[p.name].slice(9)])));
  const p = E.placementPoints(fb.totals, [15,10,5,3], true); pl.forEach((q, i) => { fridayPts[q.name] += p[i].points;
    pts.push({Year: YEAR, Round: "R1 Back 9 (4-ball)", Golfer: q.name, Detail: "Group " + gk + ", " + fb.totals[i] + " hole points, place " + p[i].place, Points: p[i].points}); });
  for (let x = 0; x < 4; x++) for (let y = x + 1; y < 4; y++) { let wx = 0, wy = 0;
    back.forEach((h, k) => { if (fb.net[x][k] < fb.net[y][k]) wx++; else if (fb.net[x][k] > fb.net[y][k]) wy++; });
    fbMatches.push({Year: YEAR, Stage: "R1 4-Ball (Group " + gk + ")", "Player 1": pl[x].name, "Player 2": pl[y].name, Result: wx === wy ? "Halved" : (wx > wy ? pl[x].name : pl[y].name), Score: wx + "-" + wy}); } });
names.forEach(n => b9net[n] = C.R1.holes.slice(9).reduce((s, h, i) => s + E.netOnHole(scores.R1[n][9 + i], hc[n], h.si, h.par), 0));
// ---- Saturday morning: net points, 40..5
const r2pts = names.map(n => C.R2.holes.reduce((s, h, i) => s + E.netPoints(scores.R2[n][i], h.par, hc[n], h.si), 0));
const r2net = names.map(n => C.R2.holes.reduce((s, h, i) => s + E.netOnHole(scores.R2[n][i], hc[n], h.si, h.par), 0));
const r2pl = E.placementPoints(r2pts, [40,35,30,25,20,15,10,5], true);
names.forEach((n, i) => pts.push({Year: YEAR, Round: "R2 (net points)", Golfer: n, Detail: r2pts[i] + " hole points, place " + r2pl[i].place, Points: r2pl[i].points}));
// ---- Seeding
let rank = E.rankStandings(names.map((n, i) => ({name: n, pts: fridayPts[n] + r2pl[i].points, r2Net: r2net[i], r1b9Net: b9net[n], chip: 99})));
if (rank.chipGroups && rank.chipGroups.length) rank = E.rankStandings(names.map((n, i) => ({name: n, pts: fridayPts[n] + r2pl[i].points, r2Net: r2net[i], r1b9Net: b9net[n], chip: names.indexOf(n) + 1})));
names.forEach(n => pts.push({Year: YEAR, Round: "Friday + R2 total", Golfer: n, Detail: "seeding points", Points: fridayPts[n] + r2pl[names.indexOf(n)].points}));
const seed_ = rank.ranked.map(r => r.name);
// ---- Moving day: net match play, every golfer plays all 18
const H3 = C.R3.holes, G = n => ({name: n, handicap: hc[n]});
const mk = (no, a, b) => { const lo = no <= 4 ? 0 : 9, sa = scores.R3[a], sb = scores.R3[b];
  const m = E.matchPlay(H3.slice(lo, lo + 9), G(a), G(b), sa.slice(lo, lo + 9), sb.slice(lo, lo + 9)); let w = m.winner === "A" ? a : m.winner === "B" ? b : null;
  if (!w && no <= 4) { const sd = E.suddenDeath(H3, G(a), G(b), sa, sb); w = sd.winner === "A" ? a : sd.winner === "B" ? b : null; if (!w) w = seed_.indexOf(a) < seed_.indexOf(b) ? a : b; }
  if (!w && no > 4) { w = E.backNineTiebreak(H3.slice(9), G(a), G(b), sa.slice(9), sb.slice(9), seed_.indexOf(a), seed_.indexOf(b)).winner === "A" ? a : b; }
  return {no, a, b, winner: w, loser: w === a ? b : a}; };
const M = []; [[1,2],[3,4],[5,6],[7,8]].forEach(([x, y], i) => M.push(mk(i + 1, seed_[x - 1], seed_[y - 1])));
[[M[0].winner, M[1].winner], [M[0].loser, M[2].winner], [M[1].loser, M[3].winner], [M[2].loser, M[3].loser]].forEach(([a, b], k) => M.push(mk(5 + k, a, b)));
const sunSeed = {1: M[4].winner, 3: M[4].loser, 2: M[5].winner, 5: M[5].loser, 4: M[6].winner, 6: M[6].loser, 7: M[7].winner, 8: M[7].loser};
// ---- Sunday: net stroke play with starting strokes
const sunday = Object.entries(sunSeed).map(([s, n]) => ({seed: +s, name: n, ...E.sundayTotal(C.R4.holes, scores.R4[n], hc[n], E.SUNDAY_START[s])}));
sunday.sort((a, b) => a.total - b.total || a.seed - b.seed);                 // tie: higher seed (playoff not simulated)
sunday.forEach((p, i) => p.finish = i + 1);
const champion = sunday[0].name, rookie = null;
// ---- record-book rows
const raw = [];
scr.forEach(t => raw.push(R.scrambleRow({year: YEAR, course: C.R1.name, holes: front, members: t.members, gross: t.gross})));
[["R2","R2"],["R3","R3"],["R4","C"]].forEach(([k, label]) => names.forEach(n => raw.push(R.individualRow({year: YEAR, round: label, course: C[k].name, holes: C[k].holes, golfer: n, gross: scores[k][n], handicap: Math.round(hc[n]), rookie: n === rookie, champion: label === "C" && n === champion}))));
const supp = sunday.map(p => R.supplementaryRow({year: YEAR, golfer: p.name, rookie: p.name === rookie, champion: p.name === champion, standing: p.finish, finalNet: p.total}));
const matches = M.map(m => R.matchRow({year: YEAR, stage: "Match " + m.no, p1: m.a, p2: m.b, winner: m.winner}));
const courses = Object.entries(C).map(([k, c]) => ({Round: k, Course: c.name, Par: c.holes.reduce((s, h) => s + h.par, 0), Rating: c.rating, Slope: c.slope, Yards: c.yards}));
const scoresLong = [];
scr.forEach((t, i) => t.gross.forEach((g, k) => scoresLong.push({Year: YEAR, Round: "R1", Entry: t.members.join(" & "), Hole: k + 1, Gross: g})));
names.forEach(n => ["R1","R2","R3","R4"].forEach(r => scores[r][n].forEach((g, k) => { if (r === "R1" && k < 9) return; scoresLong.push({Year: YEAR, Round: r, Entry: n, Hole: k + 1, Gross: g}); })));
const courseHoles = Object.entries(C).flatMap(([k, c]) => c.holes.map((h, i) => ({Round: k, Course: c.name, Hole: i + 1, Par: h.par, SI: h.si})));
console.log(JSON.stringify({seed: process.argv[2] || null, golfers, courses, raw, supp, matches, champion, sunday, seeding: seed_, scoresLong, courseHoles, fbMatches, points: pts, checks: {rawRows: raw.length, allComplete: raw.every(Boolean)}}));
