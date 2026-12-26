const test = require("node:test"), assert = require("node:assert");
const X = require("../js/live/export.js");
const holes = Array.from({length: 18}, (_, i) => ({par: i % 3 === 0 ? 3 : 4, si: i + 1}));
const snap = () => {
  const names = ["A1", "B2", "C3", "D4", "E5", "F6", "G7", "H8"], scores = {R1: {}, R2: {}, R3: {}, R4: {}};
  names.forEach((n, k) => ["R1", "R2", "R3", "R4"].forEach(r => scores[r]["player:" + n] = holes.map((h, i) => h.par + (i + k) % 3)));
  scores.R1["team:T1"] = holes.slice(0, 9).map(h => h.par).concat(Array(9).fill(null)); scores.R4["playoff:A1"] = [4];
  return { tournament: "T-2027", year: 2027, golfers: names.map((n, k) => ({name: n, handicap: 5.4 + k * 3.1, rookie: k === 7})),
    rounds: ["R1", "R2", "R3", "R4"].map(id => ({id, day: id, course: "C1"})), courses: {C1: {holes}}, scores,
    r1Groups: {A: names.slice(0, 4), B: names.slice(4)}, r2Groups: {A: names.slice(0, 4), B: names.slice(4)}, r4Groups: {"Final pairings": names.slice(0, 4), "Others": names.slice(4)},
    teams: [{name: "T1", members: ["A1", "H8"]}], matches: [{round: "R3", stage: "Moving Day front 9", match: "Match 1", p1: "A1", p2: "B2", winner: "A1", how: "Net match play"}],
    roundPoints: [{round: "R2", golfer: "A1", place: 1, points: 40}], final: [{golfer: "A1", mdSeed: 1, seedPts: 50, sunSeed: 1, finish: 1, total: -3, champion: true}] };
};
test("tables have the right shape and counts", () => {
  const T = X.buildTables(snap());
  Object.keys(X.HEADERS).forEach(n => { assert.ok(T[n], n); T[n].forEach(r => assert.equal(r.length, X.HEADERS[n].length, n)); });
  assert.equal(T["Round Results"].length, 32);                 // 8 golfers x 4 rounds
  assert.equal(T["Round Results"].filter(r => r[1] === "R1")[0][3], 9);   // Friday individual = back 9
  assert.equal(T["Matches"].length, 1);                                   // Moving Day only; Friday 4-ball lives in Round Points   // 6 pairings x 2 groups
  assert.equal(T["Scores"].filter(r => r[6] === "Y")[0][4], 19);          // playoff hole numbered 19
  assert.equal(T["Entries"].length, 8);
  assert.ok(T["Groups"].filter(r => r[1] === "R1").every(r => r[3] === "") && T["Groups"].some(r => r[4] === "T1"));   // scramble rows carry the team, never a golfer
  assert.equal(T["Team Results"], undefined);   // place and points are in Round Points, the score is in Scores
});
test("per-hole results are not stored: Scores is the one record of each hole", () => {
  const T = X.buildTables(snap());
  assert.equal(T["Hole Results"], undefined);
  assert.equal(X.HEADERS["Hole Results"], undefined);
});
test("tournament-keyed tabs all start with the tournament id", () => {
  const T = X.buildTables(snap());
  X.BY_TOURNAMENT.forEach(n => T[n].forEach(r => assert.equal(r[0], "T-2027", n)));
});
