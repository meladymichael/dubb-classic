const test = require("node:test"), assert = require("node:assert/strict");
const R = require("../js/live/records.js");
const par72 = [4,5,4,3,4,4,5,3,4, 4,4,3,5,4,4,3,5,4];
const H = par72.map((p, i) => ({par: p, si: i + 1}));
const RAW_COLS = ["Year","Round","Course","Par","Golfer","Score","Net Score","Gross to Par","Net to Par","Hole in 1","Eagle","Birdies","Pars","Pars or Better","Champion","Rookie","Eligable"];

test("an 18-hole round produces every Raw Data column with the sheet's arithmetic", () => {
  // Melady, 2026 R2 in the sheet: gross 89, net 78, 17 over gross, 6 over net, 2 birdies, 3 pars, 5 pars-or-better
  const gross = par72.slice(); let extra = 17;                       // start at par (72), add 17 bogeys' worth
  for (let i = 0; i < 18 && extra > 0; i++) { gross[i] += 1; extra--; }
  gross[2] = 3; gross[3] = 2; extra = 0;                             // two birdies...
  const tot = gross.reduce((a, b) => a + b, 0);                      // ...then rebalance to exactly 89
  gross[17] += 89 - tot;
  const row = R.individualRow({year: 2026, round: "R2", course: "Pembroke Lakes Golf & Country Club", holes: H, golfer: "Melady", gross, handicap: 11});
  assert.deepEqual(Object.keys(row), RAW_COLS);
  assert.equal(row.Score, 89); assert.equal(row["Net Score"], 78); assert.equal(row["Gross to Par"], 17); assert.equal(row["Net to Par"], 6);
  assert.equal(row.Par, 72);
});

test("birdies, eagles, aces and pars are counted on gross; pars-or-better adds them up", () => {
  const g = par72.slice(); g[0] = 3; g[1] = 3; g[3] = 1; g[4] = 5;   // birdie, eagle (par 5 -> 3), ace on the par 3, bogey; rest pars
  const row = R.individualRow({year: 2026, round: "C", course: "x", holes: H, golfer: "G", gross: g, handicap: 0});
  assert.equal(row.Birdies, 1); assert.equal(row.Eagle, 1); assert.equal(row["Hole in 1"], 1);
  assert.equal(row.Pars, 14); assert.equal(row["Pars or Better"], 17);
});

test("an unfinished round gives no record row yet", () => {
  const g = par72.slice(); g[5] = null;
  assert.equal(R.individualRow({year: 2026, round: "R2", course: "x", holes: H, golfer: "G", gross: g, handicap: 5}), null);
});

test("scramble row: par 36, net equals score, team names joined like the sheet", () => {
  const holes9 = H.slice(0, 9).map((h, i) => ({par: [4,4,4,4,4,4,4,4,4][i], si: h.si}));
  const g = [4,3,4,4,5,4,3,4,5];
  const row = R.scrambleRow({year: 2026, course: "Plantation Preserve Golf Course & Club", holes: holes9, members: ["Melady", "Brown"], gross: g});
  assert.equal(row.Par, 36); assert.equal(row.Golfer, "Melady, Brown"); assert.equal(row.Score, 36); assert.equal(row["Net Score"], 36); assert.equal(row["Gross to Par"], 0);
  assert.equal(row.Birdies, 2); assert.equal(row.Pars, 5);
});

test("supplementary and match-result rows use the sheet's headers", () => {
  const s = R.supplementaryRow({year: 2026, golfer: "Melady", rookie: false, champion: true, standing: 1, finalNet: -4});
  assert.deepEqual(Object.keys(s), ["Year","Golfer","Rookie","Champion","Eligible?","Missed Rounds?","Standings","Final Net","Buy in"]);
  assert.equal(s.Champion, "Y");
  assert.deepEqual(R.matchRow({year: 2026, stage: "Match 1", p1: "Wicker", p2: "Brown", winner: "Brown"}), {Year: 2026, Stage: "Match 1", "Player 1": "Wicker", "Player 2": "Brown", Result: "Brown"});
});
