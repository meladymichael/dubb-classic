const test = require("node:test");
const assert = require("node:assert/strict");
const E = require("../js/live/engine.js");

test("placement points split on ties (matches the real Sheet: Wicker 52.5, Brown 42.5)", () => {
  // R2 places 3 and 3 tied for 3rd of 8 -> (30+25)/2 = 27.5 each
  const r2 = E.placementPoints([1,2,3,3,5,6,7,8], [40,35,30,25,20,15,10,5]);
  assert.equal(r2[2].points, 27.5); assert.equal(r2[3].points, 27.5); assert.equal(r2[2].place, 3);
  // Wicker: F9 place 2 (10) + B9 place 1 (15) + R2 tied-3rd (27.5) = 52.5
  assert.equal(10 + 15 + r2[2].points, 52.5);
  // Brown: F9 place 2 (10) + B9 place 3 (5) + 27.5 = 42.5
  assert.equal(10 + 5 + r2[3].points, 42.5);
});

test("three-way tie for first of four splits 15+10+5", () => {
  const p = E.placementPoints([4,4,4,6], [15,10,5,3]);
  assert.deepEqual(p.map(x => x.points), [10,10,10,3]);
  assert.deepEqual(p.map(x => x.place), [1,1,1,4]);
});

test("strokes by stroke index, hardest first, second pass above 18", () => {
  assert.equal(E.strokesOnHole(0, 1), 0);
  assert.equal(E.strokesOnHole(9, 9), 1); assert.equal(E.strokesOnHole(9, 10), 0);
  assert.equal(E.strokesOnHole(18, 18), 1);
  assert.equal(E.strokesOnHole(20, 2), 2); assert.equal(E.strokesOnHole(20, 3), 1);
  assert.equal(E.strokesOnHole(36, 18), 2);
  assert.equal(E.strokesOnHole(-2, 18), -1); assert.equal(E.strokesOnHole(-2, 17), -1); assert.equal(E.strokesOnHole(-2, 16), 0);
});

test("four-ball: beat each of the other three = 1 point each; ties are 0", () => {
  const holes = [{si:1,par:4}];
  const golfers = [{name:"A",handicap:0},{name:"B",handicap:0},{name:"C",handicap:0},{name:"D",handicap:0}];
  // A 3, B 4, C 4, D 5: A beats 3 (3 pts); B ties C (0) and beats D (1); C ties B (0) and beats D (1); D beats none
  let r = E.fourBall(holes, golfers, {A:[3],B:[4],C:[4],D:[5]});
  assert.deepEqual(r.perHole[0], [3,1,1,0]);
  // everybody ties -> nobody scores
  r = E.fourBall(holes, golfers, {A:[4],B:[4],C:[4],D:[4]});
  assert.deepEqual(r.perHole[0], [0,0,0,0]);
  // two tie for best: each beats the other two only
  r = E.fourBall(holes, golfers, {A:[3],B:[3],C:[4],D:[5]});
  assert.deepEqual(r.perHole[0], [2,2,1,0]);
});

test("four-ball uses net scores (handicap strokes by stroke index)", () => {
  const holes = [{si:1,par:4},{si:18,par:4}];
  const golfers = [{name:"A",handicap:0},{name:"B",handicap:1}];
  // hole 1 (si 1): B gets a stroke -> B gross 5 = net 4 ties A's 4. hole 2 (si 18): no stroke for B.
  const r = E.fourBall(holes, golfers, {A:[4,4],B:[5,4]});
  assert.deepEqual(r.perHole, [[0,0],[0,0]]);
  assert.deepEqual(r.net[1], [4,4]);
});

test("four-ball only counts a hole once all four have scored", () => {
  const holes = [{si:1,par:4},{si:2,par:4}];
  const g = [{name:"A",handicap:0},{name:"B",handicap:0}];
  const r = E.fourBall(holes, g, {A:[3,3],B:[4,null]});
  assert.equal(r.holesDone, 1); assert.deepEqual(r.totals, [1,0]);
});

test("scramble: scored gross, no handicap strokes", () => {
  const holes = [{si:5},{si:1},{si:9}];
  assert.deepEqual(E.scrambleTeam(holes, [4,4,4]), {total:12, holesDone:3});
  assert.deepEqual(E.scrambleTeam(holes, [4,4,4], true), {total:12, holesDone:3});
  assert.deepEqual(E.scrambleTeam(holes, [4,null,4]), {total:8, holesDone:2});
});

test("scramble teams pair best handicap with worst, 2nd with 2nd-worst", () => {
  const g = [{name:"a",handicap:6},{name:"b",handicap:9},{name:"c",handicap:12},{name:"d",handicap:15},{name:"e",handicap:18},{name:"f",handicap:21},{name:"g",handicap:24},{name:"h",handicap:28}];
  assert.deepEqual(E.makeScrambleTeams(g), [["a","h"],["b","g"],["c","f"],["d","e"]]);
});

test("round 2 net points: bogey 1, par 2, birdie 3, eagle 5, ace 10, double+ 0", () => {
  // scratch golfer, par 4, any stroke index
  assert.equal(E.netPoints(6, 4, 0, 5), 0); assert.equal(E.netPoints(5, 4, 0, 5), 1);
  assert.equal(E.netPoints(4, 4, 0, 5), 2); assert.equal(E.netPoints(3, 4, 0, 5), 3);
  assert.equal(E.netPoints(2, 4, 0, 5), 5); assert.equal(E.netPoints(1, 4, 0, 5), 10);
  assert.equal(E.netPoints(1, 3, 0, 5), 10);
});
test("round 2 net points use handicap strokes: a bogey with a stroke is a net par", () => {
  assert.equal(E.netPoints(5, 4, 10, 3), 2);  // stroke on si 3 -> net 4 = par
  assert.equal(E.netPoints(5, 4, 10, 15), 1); // no stroke on si 15 -> net bogey
  assert.equal(E.netPoints(4, 4, 28, 1), 5);  // 28 hcp gets 2 strokes on si 1 -> net 2 = net eagle
});

test("round 2 is all net: a net 1 (even from a gross 3 with two strokes) is worth 10", () => {
  assert.equal(E.netPoints(3, 4, 36, 5), 10); // 36 hcp = 2 strokes on every hole -> net 1
  assert.equal(E.netPoints(1, 3, 0, 5), 10);  // gross ace
  assert.equal(E.netPoints(4, 5, 0, 5), 3);   // net 4 on a par 5 is a birdie, not an ace
});

test("round 2: a net 2 on a par 5 (albatross) is 7; a net eagle is 5; a net 1 is still 10", () => {
  assert.equal(E.netPoints(2, 5, 0, 5), 7);
  assert.equal(E.netPoints(3, 5, 0, 5), 5);
  assert.equal(E.netPoints(1, 5, 0, 5), 10);
  assert.equal(E.netPoints(2, 4, 0, 5), 5);
});

const R = (name, pts, r2Net, r1b9Net, chip) => ({name, pts, r2Net, r1b9Net, chip});
test("seeding: points decide first", () => {
  const { ranked, chipGroups } = E.rankStandings([R("a",40,80,40), R("b",52,90,50), R("c",30,70,30)]);
  assert.deepEqual(ranked.map(r => r.name), ["b","a","c"]); assert.deepEqual(ranked.map(r => r.seed), [1,2,3]);
  assert.equal(ranked[0].by, "points"); assert.equal(chipGroups.length, 0);
});
test("seeding: tie on points goes to lowest Round 2 net strokes", () => {
  const { ranked } = E.rankStandings([R("a",40,78,40), R("b",40,74,50), R("c",30,70,30)]);
  assert.deepEqual(ranked.map(r => r.name), ["b","a","c"]); assert.equal(ranked[0].by, "R2 net strokes");
});
test("seeding: then lowest Round 1 back-9 net strokes", () => {
  const { ranked } = E.rankStandings([R("a",40,75,38), R("b",40,75,35), R("c",40,80,10)]);
  assert.deepEqual(ranked.map(r => r.name), ["b","a","c"]);
  assert.equal(ranked[0].by, "R1 back 9 net strokes"); assert.equal(ranked[2].by, "R2 net strokes");
});
test("seeding: still level means a chip-off is needed, then the chip-off order decides", () => {
  let out = E.rankStandings([R("a",40,75,35), R("b",40,75,35), R("c",50,60,30)]);
  assert.deepEqual(out.chipGroups, [["a","b"]]); assert.equal(out.ranked[1].by, "chip-off needed");
  out = E.rankStandings([R("a",40,75,35,2), R("b",40,75,35,1), R("c",50,60,30)]);
  assert.deepEqual(out.ranked.map(r => r.name), ["c","b","a"]); assert.equal(out.chipGroups.length, 0); assert.equal(out.ranked[1].by, "chip-off");
});
test("seeding: a three-way tie can be split part way (R2 net separates one, two go to chip-off)", () => {
  const { ranked, chipGroups } = E.rankStandings([R("a",40,75,35), R("b",40,70,35), R("c",40,75,35)]);
  assert.equal(ranked[0].name, "b"); assert.deepEqual(chipGroups, [["a","c"]]);
});

const NINE = [11,9,15,3,1,17,5,13,7].map(si => ({par:4, si}));
const sc = (...v) => v.concat(Array(9 - v.length).fill(null));
test("match play: net, full handicap difference, hole winners", () => {
  const a = {name:"A", handicap:0}, b = {name:"B", handicap:2};   // B gets 2 strokes: on stroke index 1 and 2
  // hole 4 is si 3 (no stroke), hole 5 is si 1 (stroke). gross: A 4,B 4 on hole 4 -> A wins; hole 5 A 4, B 5 -> B net 4 -> halved
  const m = E.matchPlay(NINE, a, b, sc(4,4,4,4,4), sc(5,5,5,5,5));
  assert.deepEqual(m.res.slice(0,5), ["A","A","A","A","H"]);     // si 11,9,15,3 give B no stroke; si 1 gives B a stroke -> net tie
  assert.deepEqual(m.strokes, {a:0, b:2}); assert.equal(m.up, 4); assert.equal(m.thru, 5);
});
test("match play: closed out early, e.g. 5&4, and the winner is set", () => {
  const a = {name:"A", handicap:5}, b = {name:"B", handicap:5};
  const m = E.matchPlay(NINE, a, b, sc(3,3,3,3,3), sc(5,5,5,5,5));
  assert.equal(m.up, 5); assert.equal(m.closed, true); assert.equal(m.winner, "A"); assert.equal(m.margin, "5&4");
});
test("match play: halved holes don't carry, all square after nine is halved with no winner", () => {
  const a = {name:"A", handicap:5}, b = {name:"B", handicap:5};
  const m = E.matchPlay(NINE, a, b, sc(4,4,4,4,4,4,4,4,4), sc(4,4,4,4,4,4,4,4,4));
  assert.equal(m.up, 0); assert.equal(m.halved, true); assert.equal(m.winner, null);
});
test("match play: 1 up after nine wins; not decided while holes remain", () => {
  const a = {name:"A", handicap:0}, b = {name:"B", handicap:0};
  let m = E.matchPlay(NINE, a, b, sc(3,4,4,4), sc(4,4,4,4));
  assert.equal(m.up, 1); assert.equal(m.winner, null); assert.equal(m.closed, false);
  m = E.matchPlay(NINE, a, b, sc(3,4,4,4,4,4,4,4,4), sc(4,4,4,4,4,4,4,4,4));
  assert.equal(m.winner, "A"); assert.equal(m.margin, "1 up");
});

test("sudden death: a front-9 match level after nine goes to hole 10, then 11; first hole won decides", () => {
  const H = Array.from({length:18}, (_, i) => ({par:4, si:i+1}));
  const a = {name:"A", handicap:0}, b = {name:"B", handicap:0};
  const row = (...v) => v.concat(Array(18 - v.length).fill(null));
  const none = row(4,4,4,4,4,4,4,4,4);
  assert.deepEqual(E.suddenDeath(H, a, b, none, none), {winner:null, decidedAt:null, next:9, res:[]});
  assert.equal(E.suddenDeath(H, a, b, row(4,4,4,4,4,4,4,4,4,3), row(4,4,4,4,4,4,4,4,4,4)).winner, "A");
  const tied = E.suddenDeath(H, a, b, row(4,4,4,4,4,4,4,4,4,4), row(4,4,4,4,4,4,4,4,4,4));
  assert.equal(tied.winner, null); assert.equal(tied.next, 10);
  const win = E.suddenDeath(H, a, b, row(4,4,4,4,4,4,4,4,4,4,5), row(4,4,4,4,4,4,4,4,4,4,4));
  assert.equal(win.winner, "B"); assert.equal(win.decidedAt, 10);
});

test("back 9 level after nine: lower total net wins, then the higher seed", () => {
  const H = [11,9,15,3,1,17,5,13,7].map(si => ({par:4, si}));
  const a = {name:"A", handicap:0}, b = {name:"B", handicap:0};
  const sa = [4,4,4,4,4,4,4,4,4], sbHigher = [5,3,4,4,4,4,4,4,4], sbEqual = [5,3,4,4,4,4,4,4,4].map((v,i)=> i===0?4:i===1?4:v); // sbEqual totals 36 = sa
  let t = E.backNineTiebreak(H, a, b, [3,4,4,4,4,4,4,4,4], [4,3,4,4,4,4,4,4,5], 5, 2);
  assert.equal(t.by, "net"); assert.equal(t.netA, 35); assert.equal(t.netB, 36); assert.equal(t.winner, "A");   // lower net wins even though B is the higher seed
  t = E.backNineTiebreak(H, a, b, sa, sa, 5, 2);
  assert.equal(t.by, "seed"); assert.equal(t.winner, "B");                                                       // level on net: seed 2 beats seed 5
  t = E.backNineTiebreak(H, a, b, sa, sa, 1, 8); assert.equal(t.winner, "A");
});

test("Sunday: net to par for holes played plus starting strokes", () => {
  const H = Array.from({length:18}, (_, i) => ({par:4, si:i+1}));
  const none = Array(18).fill(null);
  assert.deepEqual(E.sundayTotal(H, none, 10, -4), {thru:0, netStrokes:0, toPar:0, total:-4});
  const g = none.slice(); g[0] = 5; g[1] = 4; g[17] = 4;               // handicap 10 gets a stroke on SI 1-10
  const t = E.sundayTotal(H, g, 10, -4);                                  // net 4,3,4 = 11 vs par 12
  assert.equal(t.thru, 3); assert.equal(t.toPar, -1); assert.equal(t.total, -5);
  assert.equal(E.SUNDAY_START[1], -6); assert.equal(E.SUNDAY_START[8], 0);
});

test("decimal handicaps: each plays to the rounded number, a match is played off the difference of the rounded numbers", () => {
  assert.equal(E.strokeDiff(11.9, 9.4), 3);
  assert.equal(E.strokeDiff(12.4, 9.6), 2);
  assert.equal(E.strokesOnHole(11.9, 12), 1); assert.equal(E.strokesOnHole(11.9, 13), 0);
  const H = Array.from({length:9}, (_, i) => ({par:4, si:i+1}));
  const m = E.matchPlay(H, {name:"A", handicap:11.9}, {name:"B", handicap:9.4}, Array(9).fill(5), Array(9).fill(5));
  assert.deepEqual(m.strokes, {a:3, b:0});
});

test("match play: scores entered after the match closed are kept but the result stays 5&4", () => {
  const a = {name:"A", handicap:10}, b = {name:"B", handicap:10};
  const m = E.matchPlay(NINE, a, b, sc(3,3,3,3,3,3,3,3,3), sc(5,5,5,5,5,5,5,5,5));
  assert.equal(m.winner, "A"); assert.equal(m.margin, "5&4"); assert.equal(m.thru, 5); assert.equal(m.up, 5);
  assert.equal(m.res.filter(r => r === "A").length, 5);
});

test("max score: a hole counts at most double par before strokes", () => {
  assert.equal(E.counted(9, 4), 8);
  assert.equal(E.counted(7, 4), 7);
  assert.equal(E.counted(null, 4), null);
  assert.equal(E.netOnHole(9, 26, 1, 4), 8 - 2);          // capped at 8, then 2 strokes on the hardest hole
  assert.equal(E.netOnHole(9, 26, 1), 9 - 2);             // no par given: no cap
  assert.equal(E.netPoints(12, 4, 0, 5), 0);
  const holes = [{ par: 4, si: 1 }, { par: 4, si: 2 }];
  const t = E.sundayTotal(holes, [9, 5], 0, 0);
  assert.equal(t.netStrokes, 8 + 5);
});

test("course handicap: index adjusted for slope and rating, plain index without them", () => {
  const C = require("../js/live/engine.js").courseHandicap;
  assert.equal(C(6.4, {slope: 120, rating: 69}, 72), 4);
  assert.equal(C(20, {slope: "135", rating: "70.4"}, 72), 22);
  assert.equal(C(2, {slope: 113, rating: 67}, 72), -3);
  assert.equal(C(9.2, undefined, 72), 9.2);
});
