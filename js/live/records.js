/* Record-book rows built from the per-hole scores the scoring page collects.
   Column names match the "Raw Data" tab of the DUBB Classic Sheet, so a year's rows can be appended as they are.
   Pure functions (browser + Node). */
(function(root, factory){ if(typeof module === "object" && module.exports) module.exports = factory(); else root.DubbRecords = factory(); })(this, function(){
  const sum = a => a.reduce((s, v) => s + v, 0);
  // holes: [{par, si}], gross: scores per hole (null = not played). Counts use GROSS vs par, like the sheet.
  function tally(holes, gross){
    const c = {ace:0, eagle:0, birdie:0, par:0};
    holes.forEach((h, i) => { const g = gross[i]; if(g == null) return;
      if(g === 1) c.ace++; else if(g - h.par <= -2) c.eagle++; else if(g - h.par === -1) c.birdie++; else if(g === h.par) c.par++; });
    return c;
  }
  const blank = n => n ? n : "";                               // the sheet leaves zeros blank in these columns
  // One golfer, one 18-hole round (R2, R3, Championship). Returns null until all 18 holes are in.
  // handicap = the strokes that golfer gets for THIS round (what 18Birdies shows), whole number.
  function individualRow({year, round, course, holes, golfer, gross, handicap, rookie, champion, eligible = 1}){
    if(gross.length !== holes.length || gross.some(v => v == null)) return null;
    const par = sum(holes.map(h => h.par)), score = sum(gross), net = score - handicap, c = tally(holes, gross);
    return {Year: year, Round: round, Course: course, Par: par, Golfer: golfer, Score: score, "Net Score": net, "Gross to Par": score - par, "Net to Par": net - par,
      "Hole in 1": blank(c.ace), Eagle: blank(c.eagle), Birdies: blank(c.birdie), Pars: blank(c.par), "Pars or Better": c.ace + c.eagle + c.birdie + c.par,
      Champion: champion ? 1 : "", Rookie: rookie ? 1 : 0, Eligable: eligible};
  }
  // Friday front 9 scramble: one row per team, par 36, net = score.
  function scrambleRow({year, course, holes, members, gross}){
    if(gross.length !== holes.length || gross.some(v => v == null)) return null;
    const par = sum(holes.map(h => h.par)), score = sum(gross), c = tally(holes, gross);
    return {Year: year, Round: "Scramble", Course: course, Par: par, Golfer: members.join(", "), Score: score, "Net Score": score, "Gross to Par": score - par, "Net to Par": score - par,
      "Hole in 1": blank(c.ace), Eagle: blank(c.eagle), Birdies: blank(c.birdie), Pars: blank(c.par), "Pars or Better": c.ace + c.eagle + c.birdie + c.par, Champion: "", Rookie: 0, Eligable: 0};
  }
  // "Supplementary by Year" row: Standings = Sunday finish, Final Net = Sunday total (net to par + starting strokes).
  const supplementaryRow = ({year, golfer, rookie, champion, eligible = 1, missedRounds = "", standing, finalNet, buyIn}) =>
    ({Year: year, Golfer: golfer, Rookie: rookie ? "Y" : "", Champion: champion ? "Y" : "", "Eligible?": eligible ? "Y" : "", "Missed Rounds?": missedRounds, Standings: standing, "Final Net": finalNet, "Buy in": buyIn == null ? "" : buyIn});
  // "Match Results" row
  const matchRow = ({year, stage, p1, p2, winner}) => ({Year: year, Stage: stage, "Player 1": p1, "Player 2": p2, Result: winner});
  return {tally, individualRow, scrambleRow, supplementaryRow, matchRow};
});
