const test = require("node:test"), assert = require("node:assert");
const {build} = require("../js/records-build.js");

const tables = year => ({
  Tournaments: [{Tournament: "2030", Location: "Tampa, FL"}], Entries: [{Tournament: year, Golfer: "A"}, {Tournament: year, Golfer: "B"}],
  Courses: [{"Course ID": "c", Course: "Test Club", Par: "72", Rating: "70", Slope: "120", Yards: "6000", Tee: "White"}], Holes: [],
  Rounds: [{Tournament: year, Round: "R4", "Course ID": "c"}], Scores: [], Matches: [], "Round Points": [],
  "Round Results": [["A", 80, 70, 74], ["B", 100, 80, 80]].map(([g, gross, max, net]) => ({Tournament: year, Round: "R4", Golfer: g, "Holes played": "18", Par: "72", Gross: String(gross), Net: String(net), "Net (max score applied)": String(max), Birdies: g === "A" ? "2" : "0", Eagles: "0", Aces: "0", Pars: "5"})),
  "Final Results": [{Tournament: year, Golfer: "A", "Sunday finish": "1", Champion: "Y"}, {Tournament: year, Golfer: "B", "Sunday finish": "2", Champion: ""}],
});

test("a finished year reaches the record book, with the max score net", () => {
  const d = build(tables("2030"));
  assert.deepStrictEqual(Object.keys(d.recapData), ["2030"]);
  assert.strictEqual(d.recapData["2030"].champion, "A");
  assert.deepStrictEqual(d.roundsData[0], [2030, "Championship", "Test Club", "A", 76, 70, 4, -2]);   // 4 strokes over the max come off gross too
  assert.strictEqual(d.golferData.A.titles, 1);
  assert.strictEqual(d.hof["by-round-best-net-round"][0].val, "−2 net");
});

test("a year with no champion is left out", () => {
  const t = tables("2030"); t["Final Results"].forEach(r => { r.Champion = ""; });
  assert.strictEqual(build(t).roundsData.length, 0);
});

test("a test tournament shows only in its own preview", () => {
  assert.strictEqual(build(tables("")).roundsData.length, 0);
  assert.deepStrictEqual(Object.keys(build(tables(""), {name: "TEST-2030", year: "2030"}).recapData), ["2030"]);
});

test("hole scores drive scoring stats and the Sunday replay, capped from 2026", () => {
  const t = tables("2030");
  t.Holes = [...Array(18)].map((_, i) => ({"Course ID": "c", Hole: String(i + 1), Par: "4", "Stroke index": String(i + 1)}));
  t.Scores = t.Holes.map((h, i) => ({Tournament: "2030", Round: "R4", Golfer: "A", Team: "", Hole: h.Hole, "Gross score": i === 0 ? "12" : "4"}));
  t["Round Results"][0]["Course handicap"] = "0";
  t["Final Results"][0]["Sunday total (net to par)"] = "2";
  Object.assign(t["Final Results"][0], {"Starting strokes": "-2", "Moving Day seed": "5"});
  const d = build(t);
  assert.strictEqual(d.cards[0].scores[0], 8);                     // double par
  assert.strictEqual(d.golferData.A.holes.streak, 17);
  assert.strictEqual(d.replay["2030"][0].run[18], 2);
  assert.strictEqual(d.hof["championships-biggest-comeback"][0].val, "+4 places");
});

test("a Sunday that does not add up to the recorded total is not replayed", () => {
  const t = tables("2030"); t["Final Results"][0]["Sunday total (net to par)"] = "9";
  assert.deepStrictEqual(build(t).replay, {});
});
