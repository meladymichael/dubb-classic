(function(){
  const D = window.DUBB_DEMO, E = window.DubbEngine, S = window.DubbStore;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const fmt = n => (n % 1 === 0 ? String(n) : n.toFixed(1));
  const roundDef = id => D.rounds.find(r => r.id === id);
  // Courses picked on the Setup page replace the made-up ones, round by round.
  const picked = (S.setup() || {}).courses || {};
  D.rounds.forEach(r => { const c = picked[r.id]; if(!c || !Array.isArray(c.holes) || c.holes.length !== 18) return;
    // the same course can be played from different tees in different rounds, so those need their own entry
    const had = D.courses[c.name], key = had && had.info && had.info.id !== c.id ? c.name + " (" + c.tee + ")" : c.name;
    D.courses[key] = {par: c.holes.map(h => h.par), si: c.holes.map(h => h.si), info: c}; r.course = key; });
  const holesOf = id => { const c = D.courses[roundDef(id).course]; return c.par.map((p, i) => ({par: p, si: c.si[i]})); };
  const R1HOLES = holesOf("R1");
  let ROUND = roundDef("R1"), holes = R1HOLES;      // the round on screen
  const isR2 = () => ROUND.id === "R2";
  const isR3 = () => ROUND.id === "R3";
  const isR4 = () => ROUND.id === "R4";
  // Golfers, handicaps and groups come from the Setup page when it has a full field of 8; otherwise the fake demo set.
  const SU = S.setup && S.setup(), okSetup = SU && Array.isArray(SU.golfers) && SU.golfers.length === 8 && SU.r1Groups && SU.r2Groups
    && SU.r2Groups.A && SU.r2Groups.B && [...SU.r2Groups.A, ...SU.r2Groups.B].every(n => SU.golfers.some(g => g.name === n));
  const GOLFERS = okSetup ? SU.golfers : D.golfers, R1G = okSetup ? SU.r1Groups : D.r1Groups, R2G = okSetup ? SU.r2Groups : D.r2Groups;
  window.addEventListener("dubb-setup", () => location.reload());
  const hcap = Object.fromEntries(GOLFERS.map(g => [g.name, g.handicap]));
  // Strokes for one golfer on one round's course. Scramble teams are still set from the plain index.
  const ch = (rid, name) => { const set = (((S.setup() || {}).strokes || {})[rid] || {})[name]; if(Number.isFinite(set)) return set;   // an admin typed it
    const c = D.courses[roundDef(rid).course]; return E.courseHandicap(hcap[name], c.info, c.par.reduce((a, v) => a + v, 0)); };
  const teams = E.makeScrambleTeams(GOLFERS).map(m => ({members: m, name: m.join(" & ")}));
  const groups = {A: R1G.A.map(i => teams[i]), B: R1G.B.map(i => teams[i])};
  const r1Players = g => groups[g].flatMap(t => t.members).map(n => ({name: n, handicap: ch("R1", n)}));
  const r2Players = g => R2G[g].map(n => ({name: n, handicap: ch("R2", n)}));
  const groupPlayers = g => isR4() ? r4Players(g) : isR2() ? r2Players(g) : r1Players(g);   // players of a group in the round on screen
  const state = {round: "R1", group: "A", team: 0, match: 1, hole: 0, draft: {}};
  // Remember this phone's group, hole and untapped-save drafts, so switching apps (or a page reload) loses nothing.
  const DEV_KEY = "dubb-live-device-v1";
  try {
    const mem = JSON.parse(localStorage.getItem(DEV_KEY)) || {};
    if (mem.round === "R1" || mem.round === "R2" || mem.round === "R3" || mem.round === "R4") { state.round = mem.round; ROUND = roundDef(mem.round); holes = holesOf(mem.round); }
    if (mem.group === "A" || mem.group === "B") state.group = mem.group;
    if (Number.isInteger(mem.match) && mem.match >= 1 && mem.match <= 8) state.match = mem.match;
    if (Number.isInteger(mem.hole) && mem.hole >= 0 && mem.hole < 18) state.hole = mem.hole;
    if (mem.draft && typeof mem.draft === "object") state.draft = mem.draft;
  } catch (e) {}
  const urlGroup = new URLSearchParams(location.search).get("group");     // score.html?group=B
  if (urlGroup && /^[ab]$/i.test(urlGroup)) { state.group = urlGroup.toUpperCase(); }
  const rememberDevice = () => { try { localStorage.setItem(DEV_KEY, JSON.stringify({round: state.round, group: state.group, match: state.match, hole: state.hole, draft: state.draft})); } catch (e) {} };

  const LIVE_ROUNDS = ["R1", "R2", "R3", "R4"];
  function renderTabs(){
    $("lvSub").textContent = `${ROUND.day} · ${ROUND.course}`;
    $("roundTabs").innerHTML = D.rounds.map(r => { const on = LIVE_ROUNDS.includes(r.id);
      return `<button type="button" role="tab" data-r="${r.id}" aria-selected="${r.id===ROUND.id}" ${on?"":"disabled"}>${esc(r.id)} · ${esc(r.day)}<small>${on?esc(r.course):"Coming next"}</small></button>`; }).join("");
  }
  $("roundTabs").addEventListener("click", e => { const b = e.target.closest("button[data-r]"); if(!b || b.disabled || b.dataset.r === ROUND.id) return;
    state.round = b.dataset.r; ROUND = roundDef(state.round); holes = holesOf(state.round); state.hole = 0; state.team = 0;
    $("savedNote").textContent = ""; renderAll(); });

  // ---------- Moving Day match model ----------
  const nineOf = m => m <= 4 ? 0 : 9;                                   // first hole index of a match's nine
  const bounds = () => {
    if(isR4() && state.group === "P"){ const po = playoff(); return [0, po ? po.k : 0]; }
    if(!isR3()) return [0, 17];
    const lo = nineOf(state.match);
    if(state.match <= 4){ const mt = matchupList()[state.match-1]; if(mt.sd) return [0, Math.min(17, mt.sd.decidedAt != null ? mt.sd.decidedAt : mt.sd.next)]; }
    return [lo, lo + 8];
  };
  const r3Scores = (name, lo) => S.get("R3", "player:"+name).slice(lo, lo + 9);
  // getScores(name, ri) -> 18 gross scores (saved, plus any unsaved tap when called from the live status)
  const seedMap = () => Object.fromEntries(seedingData().ranked.map(r => [r.name, r.seed]));
  function evalMatch(no, a, b, getScores, seedOf){
    const lo = nineOf(no), H = holesOf("R3"), sa = getScores(a, 0), sb = getScores(b, 1);
    const m = E.matchPlay(H.slice(lo, lo + 9), {name:a, handicap:ch("R3", a)}, {name:b, handicap:ch("R3", b)}, sa.slice(lo, lo + 9), sb.slice(lo, lo + 9));
    let winner = m.winner === "A" ? a : m.winner === "B" ? b : null, sd = null, tb = null;
    if(m.halved){
      if(no <= 4){   // front 9: next hole decides, and those scores also count in the back-9 matches
        sd = E.suddenDeath(H, {name:a, handicap:ch("R3", a)}, {name:b, handicap:ch("R3", b)}, sa, sb);
        winner = sd.winner === "A" ? a : sd.winner === "B" ? b : null;
      } else if(m.thru === 9){   // back 9: no extra hole. Lower net over the nine wins; still level, the higher seed going into the day
        seedOf = seedOf || seedMap();
        tb = E.backNineTiebreak(H.slice(lo, lo + 9), {name:a, handicap:ch("R3", a)}, {name:b, handicap:ch("R3", b)}, sa.slice(lo, lo + 9), sb.slice(lo, lo + 9), seedOf[a], seedOf[b]);
        winner = tb.winner === "A" ? a : b; tb = {...tb, seedA: seedOf[a], seedB: seedOf[b]};
      }
    }
    return {...m, no, a, b, winner, loser: winner ? (winner === a ? b : a) : null, lo, sd, tb};
  }
  const savedScores = n => S.get("R3", "player:"+n);
  const playMatch = (no, a, b, seedOf) => evalMatch(no, a, b, n => savedScores(n), seedOf);

  function matchupList(){
    const {ranked} = seedingData(), nm = n => ranked[n-1].name, list = [], seedOf = Object.fromEntries(ranked.map(r => [r.name, r.seed]));
    [[1,2],[3,4],[5,6],[7,8]].forEach(([x, y], i) => list.push({...playMatch(i+1, nm(x), nm(y), seedOf), seeds:[x, y]}));
    const W = i => list[i].winner, L = i => list[i].loser;
    const slots = [["Winner of Match 1","Winner of Match 2"],["Loser of Match 1","Winner of Match 3"],["Loser of Match 2","Winner of Match 4"],["Loser of Match 3","Loser of Match 4"]];
    [[W(0), W(1)], [L(0), W(2)], [L(1), W(3)], [L(2), L(3)]].forEach(([a, b], k) => {
      if(a && b) list.push({...playMatch(5+k, a, b, seedOf), seeds:[seedOf[a], seedOf[b]]});
      else if(a || b) list.push({no:5+k, a:a||null, b:b||null, partial:true, slots:slots[k], known:a||b, lo:9, thru:0, res:Array(9).fill(null), strokes:{a:0,b:0}});   // one golfer is already in: they can score now
      else list.push({no:5+k, a:null, b:null, tbd:true, lo:9});
    });
    return list;
  }
  function sundaySeeds(list){
    const seat = {1:[4,"winner"],3:[4,"loser"],2:[5,"winner"],5:[5,"loser"],4:[6,"winner"],6:[6,"loser"],7:[7,"winner"],8:[7,"loser"]};
    const out = {}; for(const sd in seat){ const [i, k] = seat[sd]; out[sd] = list[i][k] || null; } return out;
  }
  const SEED_STROKES = {1:"−6",2:"−4",3:"−4",4:"−3",5:"−2",6:"−2",7:"−1",8:"E"};
  function matchLine(m){
    if(m.tbd) return "Waiting for the front 9 matches";
    if(m.partial) return `${m.known} can score now · opponent is the ${(m.a ? m.slots[1] : m.slots[0]).toLowerCase()}, not decided yet`;
    if(m.thru === 0) return "All square · not started";
    if(m.sd){
      if(m.sd.winner) return `${m.winner} wins on hole ${m.sd.decidedAt + 1}`;
      return `All square after 9 · sudden death, play hole ${m.sd.next + 1}`;
    }
    if(m.tb) return m.tb.by === "net" ? `Level after 9 · ${m.winner} wins on lower back 9 net (${m.winner === m.a ? m.tb.netA : m.tb.netB} v ${m.winner === m.a ? m.tb.netB : m.tb.netA})`
      : `Level after 9 and on net (${m.tb.netA}) · ${m.winner} wins as the higher seed (#${m.winner === m.a ? m.tb.seedA : m.tb.seedB})`;
    if(m.winner && (m.closed || m.finished)) return `${m.winner} wins ${m.margin || "on a tiebreak"}`;
    if(m.up === 0) return `All square thru ${m.thru}`;
    return `${m.up > 0 ? m.a : m.b} ${Math.abs(m.up)} up thru ${m.thru}`;
  }

  // ---------- Sunday: net stroke play, starting strokes by seed ----------
  // Groups come from the Moving Day seeds (D.r4GroupSeeds). Not known until all 8 matches are decided.
  const signed = n => n === 0 ? "E" : n > 0 ? "+" + n : "−" + Math.abs(n);
  function r4Roster(){
    const sd = sundaySeeds(matchupList()); if(Object.values(sd).some(v => !v)) return null;
    const mk = seed => ({name: sd[seed], seed, handicap: ch("R4", sd[seed]), start: E.SUNDAY_START[seed]});
    return {A: D.r4GroupSeeds.A.map(mk), B: D.r4GroupSeeds.B.map(mk)};
  }
  const R4_NAME = {A:"Final pairings", B:"Others"};
  const r4Ready = () => !!r4Roster();
  const r4Players = g => { const r = r4Roster(); return r ? r[g] : []; };
  // PLAYOFF: tied for first after 18 -> everyone tied replays one hole (net). Lowest net wins; still level, the level golfers go again.
  // Scores live under "playoff:<name>", slot k = k-th playoff hole.
  const poHole = () => holesOf("R4")[D.r4PlayoffHole];
  function r4Leaders(){ const d = r4Data(); if(!d || !d.all.every(p => p.thru === 18)) return []; const l = d.all.filter(p => p.pos === 1); return l.length > 1 ? l : []; }
  const poNet = (p, k) => { const v = S.get("R4", "playoff:"+p.name)[k]; return v == null ? null : E.counted(v, poHole().par) - E.strokesOnHole(p.handicap, poHole().si); };
  function playoff(){
    const lead = r4Leaders(); if(!lead.length) return null;
    if(S.meta("r4seedwin")){ const w = lead.slice().sort((a, b) => a.seed - b.seed)[0]; return {lead, rounds: [], k: 0, survivors: lead, winner: w, bySeed: true}; }
    let surv = lead; const rounds = [];
    for(let k = 0; k < 18; k++){
      const nets = surv.map(p => poNet(p, k));
      if(nets.some(n => n == null)) return {lead, rounds, k, survivors: surv, winner: null};
      const low = Math.min(...nets), keep = surv.filter((p, i) => nets[i] === low);
      rounds.push({k, players: surv, nets});
      if(keep.length === 1) return {lead, rounds, k, survivors: surv, winner: keep[0]};
      surv = keep;
    }
    return {lead, rounds, k: 17, survivors: surv, winner: null};
  }
  function survivorsAt(k){ const po = playoff(); if(!po) return []; let surv = po.lead; for(let j = 0; j < k; j++){ const nets = surv.map(p => poNet(p, j)); const low = Math.min(...nets); surv = surv.filter((p, i) => nets[i] === low); } return surv; }
  function r4Data(){
    const r = r4Roster(); if(!r) return null;
    const hs = holesOf("R4");
    const all = [...r.A.map(p => ({...p, grp:"A"})), ...r.B.map(p => ({...p, grp:"B"}))].map(p => ({...p, ...E.sundayTotal(hs, S.get("R4", "player:"+p.name), p.handicap, p.start)}));
    const order = all.slice().sort((a, b) => a.total - b.total || b.thru - a.thru);
    all.forEach(p => { const better = all.filter(o => o.total < p.total).length; const tied = all.filter(o => o.total === p.total).length; p.pos = better + 1; p.tie = tied > 1; });
    return {all: order};
  }

  // ---------- entry ----------
  // Every row is editable. Tapping +, - or the number "touches" a row; Save writes only touched rows,
  // so a scorer who never touches the other team's rows can't overwrite what that team's scorer entered.
  const draftKey = () => state.round + ":" + (isR3() ? "M"+state.match : state.group) + ":" + state.hole;
  const drafts = () => state.draft[draftKey()] || {};
  function currentRows(){
    const h = holes[state.hole];
    if(isR3()){
      const mt = matchupList()[state.match-1]; if(mt.tbd) return [];
      if(mt.partial) return [{team:0, kind:"player", key:"player:"+mt.known, label:mt.known, sub:"Opponent not set yet · strokes get worked out later", par:h.par, dots:0, strokes:0}];
      const diff = E.strokeDiff(ch("R3", mt.a), ch("R3", mt.b));
      return [mt.a, mt.b].map((n, i) => {
        const st = i === 0 ? (diff > 0 ? E.matchStrokesOnHole(diff, h.si) : 0) : (diff < 0 ? E.matchStrokesOnHole(-diff, h.si) : 0);
        return {team:i, kind:"player", key:"player:"+n, label:n, sub: st > 0 ? "Gets "+st+" stroke"+(st>1?"s":"")+" on this hole" : "No stroke here", par:h.par, dots:st, strokes:st};
      });
    }
    if(isR4() && state.group === "P"){
      const ph = poHole();
      return survivorsAt(state.hole).map((p, i) => { const st = E.strokesOnHole(p.handicap, ph.si);
        return {team:i, kind:"player", key:"playoff:"+p.name, label:p.name, sub: (st>0 ? "gets "+st+" stroke"+(st>1?"s":"")+" here" : st<0 ? "gives back a stroke" : "no stroke here"), par:ph.par, dots:st, strokes:st}; });
    }
    if(isR4()){
      return r4Players(state.group).map((g, gi) => {
        const st = E.strokesOnHole(g.handicap, h.si);
        return {team: gi, kind:"player", key:"player:"+g.name, label:g.name, sub: `#${g.seed} · starts ${signed(g.start)} · ` + (st>0 ? "gets "+st+" stroke"+(st>1?"s":"")+" here" : st<0 ? "gives back a stroke" : "no stroke here"), par:h.par, dots:st, g};
      });
    }
    if(isR2()){
      return r2Players(state.group).map((g, gi) => {
        const st = E.strokesOnHole(g.handicap, h.si);
        return {team: gi, kind:"player", key:"player:"+g.name, label:g.name, sub: st>0 ? "Gets "+st+" stroke"+(st>1?"s":"")+" on this hole" : (st<0 ? "Gives back a stroke" : "No stroke here"), par:h.par, dots:st, g};
      });
    }
    if(state.hole < 9){
      return groups[state.group].map((t, ti) => ({team: ti, kind:"team", key:"team:"+t.name, label:t.name, sub:"", par:h.par}));
    }
    return groupPlayers(state.group).map(g => {
      const st = E.strokesOnHole(g.handicap, h.si);
      return {team: groups[state.group].findIndex(t => t.members.includes(g.name)), kind:"player", key:"player:"+g.name, label:g.name, sub: st>0 ? "Gets "+st+" stroke"+(st>1?"s":"")+" on this hole" : (st<0 ? "Gives back a stroke" : "No stroke here"), par:h.par, dots:st};
    });
  }
  const savedVal = row => { const v = S.get(ROUND.id, row.key)[state.hole]; return v != null ? v : null; };
  const touchedVal = row => { const v = drafts()[row.key]; return v != null ? v : null; };
  const realVal = row => touchedVal(row) ?? savedVal(row);          // an actual entered score, or null
  const valueFor = row => realVal(row) ?? row.par;                   // what the screen shows (par until entered)
  const rowState = row => touchedVal(row) != null ? "touched" : (savedVal(row) != null ? "saved" : "default");
  const STATE_TXT = {touched:"Ready to save", saved:"Saved", default:"Not entered · tap the number to accept par"};
  // live look at the four-ball hole being entered; anyone not entered yet counts as par
  function liveHole(){
    const h = holes[state.hole], rows = currentRows();
    const gross = rows.map(valueFor);
    if(isR3()){
      if(rows.length < 2) return rows.map(() => ({net:"–", tag:"wait"}));
      const net = rows.map((r, i) => E.counted(gross[i], h.par) - r.strokes);
      return rows.map((r, i) => ({net: net[i], tag: net[i] < net[1-i] ? "win" : net[i] > net[1-i] ? "lose" : "halve"}));
    }
    if(isR4() && state.group === "P"){ const net = rows.map((r, i) => E.counted(gross[i], h.par) - r.strokes), low = Math.min(...net);
      return rows.map((r, i) => ({net: net[i], tag: rows.length < 2 ? "run" : net[i] === low ? (net.filter(n => n === low).length > 1 ? "halve" : "win") : "lose", label: rows.length < 2 ? "" : undefined})); }
    const gl = groupPlayers(state.group);
    if(isR4()) return gl.map((g, i) => {
      const sc = S.get("R4", "player:"+g.name).slice(), v = realVal(rows[i]); if(v != null) sc[state.hole] = v;
      const t = E.sundayTotal(holes, sc, g.handicap, g.start);
      return {net: E.netOnHole(gross[i], g.handicap, h.si, h.par), tag:"run", label: `Total ${signed(t.total)}`};
    });
    if(isR2()) return gl.map((g, i) => ({net: E.netOnHole(gross[i], g.handicap, h.si, h.par), pts: E.netPoints(gross[i], h.par, g.handicap, h.si)}));
    const fb = E.fourBall([h], gl, Object.fromEntries(gl.map((g, i) => [g.name, [gross[i]]])));
    return gl.map((g, i) => ({net: fb.net[i][0], pts: fb.perHole[0][i]}));
  }
  // ---- hole strip: which holes are complete / missing a team ----
  function holeStatus(g, i){
    if(isR3()){
      const mt = matchupList()[state.match-1]; if(mt.tbd) return {state:"empty", missing:[]};
      if(mt.partial){ const has = S.get("R3", "player:"+mt.known)[i] != null; return {state: has ? "done" : "empty", missing: has ? [] : [mt.known]}; }
      const lastPlayed = mt.res.reduce((m, r, k) => r != null ? k : m, -1);
      if((mt.closed || mt.finished) && i - mt.lo < 9 && i - mt.lo > lastPlayed && mt.winner) return {state:"na", missing:[]};
      const miss = [mt.a, mt.b].filter(n => S.get("R3", "player:"+n)[i] == null);
      return {state: miss.length === 0 ? "done" : miss.length === 2 ? "empty" : "partial", missing: miss};
    }
    if(isR4() && g === "P"){ const rs = survivorsAt(i), miss = rs.filter(p => S.get("R4", "playoff:"+p.name)[i] == null).map(p => p.name);
      return {state: miss.length === 0 ? "done" : miss.length === rs.length ? "empty" : "partial", missing: miss}; }
    if(isR4()){ const miss = r4Players(g).filter(p => S.get("R4", "player:"+p.name)[i] == null).map(p => p.name), n = r4Players(g).length;
      return {state: miss.length === 0 ? "done" : miss.length === n ? "empty" : "partial", missing: miss}; }
    const keys = !isR2() && i < 9 ? groups[g].map(t => "team:"+t.name) : groupPlayers(g).map(p => "player:"+p.name);
    const have = keys.filter(k => S.get(ROUND.id, k)[i] != null).length;
    const missing = isR2() ? groupPlayers(g).filter(p => S.get(ROUND.id, "player:"+p.name)[i] == null).map(p => p.name) : i < 9 ? groups[g].filter(t => S.get(ROUND.id, "team:"+t.name)[i] == null).map(t => t.name)
      : groups[g].filter(t => t.members.some(m => S.get(ROUND.id, "player:"+m)[i] == null)).map(t => t.name);
    return {state: have === keys.length ? "done" : have === 0 ? "empty" : "partial", missing};
  }
  function renderStrip(){
    const g = state.group, [lo, hi] = bounds(), st = holes.map((h, i) => (i < lo || i > hi) ? null : holeStatus(g, i));
    const furthest = st.reduce((m, x, i) => x && x.state !== "empty" && x.state !== "na" ? i : m, -1);
    const flag = i => st[i] && i <= furthest && st[i].state !== "done" && st[i].state !== "na";
    $("holeStrip").innerHTML = st.map((x, i) => !x ? "" : (() => {
      const cls = x.state === "na" ? "na" : (isR3() && state.match <= 4 && i > 8) ? (x.state === "done" ? "done sd" : "partial sd") : x.state === "done" ? "done" : flag(i) ? (x.state === "partial" ? "partial" : "skipped") : "todo";
      const label = `Hole ${i+1}: ` + (x.state === "na" ? "match is over, enter it only if the golfers play it out (counts toward their round score)" : x.state === "done" ? "complete" : flag(i) ? (x.state === "partial" ? "missing " + x.missing.join(" and ") : "no scores yet, skipped?") : "not played yet");
      return `<button type="button" class="hs ${cls}${i===state.hole?" cur":""}" data-h="${i}" aria-label="${esc(label)}" ${i===state.hole?'aria-current="true"':""}>${i+1}</button>`;
    })()).join("");
    $("holeStrip").classList.toggle("nine", isR3());
    const bad = st.map((x, i) => flag(i) ? {i, x} : null).filter(Boolean);
    $("missingNote").innerHTML = bad.length
      ? `<strong>Needs a score:</strong> ` + bad.map(b => `<button type="button" class="miss-link" data-h="${b.i}">Hole ${b.i+1}${b.x.state==="partial" ? " (" + esc(b.x.missing.join(" & ")) + ")" : ""}</button>`).join(" ")
      : "";
    $("missingNote").hidden = bad.length === 0;
  }
  // Championship Sunday masthead: who is leading right now (or who won)
  function renderSundayBand(){
    const el = $("sunBand"); el.hidden = !isR4(); document.body.classList.toggle("sunday", isR4());
    if(!isR4()) return;
    const d = r4Data(), po = d ? playoff() : null;
    let lead = "";
    if(!d) lead = `<p class="sun-wait">The finalists are set when the last Moving Day match ends.</p>`;
    else {
      const top = d.all[0], done = d.all.every(p => p.thru === 18), champ = po ? po.winner : (done ? top : null);
      const tag = champ ? "Champion" : top.thru ? (d.all.filter(p => p.pos === 1).length > 1 ? "Tied for the lead" : "In the lead") : "Starts in front";
      const who = champ || top;
      lead = `<div class="sun-lead${champ ? " is-champ" : ""}"><span class="sun-tag">${tag}</span><span class="sun-name">${esc(who.name)}</span><span class="sun-tot">${signed(who.total)}</span><span class="sun-thru">${who.thru === 18 ? "Final" : who.thru ? "thru " + who.thru : "starting strokes " + signed(who.start)}</span></div>`;
    }
    el.innerHTML = `<div class="sun-top"><img class="sun-seal" src="assets/seal.png" alt="" width="56" height="56"><div><h2>Championship Sunday</h2><p>${esc(ROUND.course)} · 18 holes · net stroke play</p></div></div>${lead}`;
  }
  function renderEntry(){
    rememberDevice(); renderSundayBand();
    const wait = isR4() && !r4Ready();
    $("entry").hidden = wait; if(wait) return renderBoard();
    const ro = isR4() ? r4Roster() : null;
    const po = isR4() ? playoff() : null;
    let popt = [...$("groupSel").options].find(o => o.value === "P");
    if(po && !popt){ popt = new Option("Playoff hole", "P"); $("groupSel").add(popt); }
    if(!po && popt){ popt.remove(); if(state.group === "P") state.group = "A"; }
    [...$("groupSel").options].filter(o => o.value !== "P").forEach(o => { o.textContent = isR4() ? R4_NAME[o.value] : `Group ${o.value}`; });
    if(!isR4() && state.group === "P") state.group = "A";
    $("groupSel").value = state.group;
    $("groupSel").closest("label").hidden = isR3();
    $("matchSel").hidden = !isR3(); $("matchStatus").hidden = !isR3();
    if(isR3()){ const [lo, hi] = bounds(); if(state.hole < lo || state.hole > hi) state.hole = lo; renderMatchBar(); }
    renderStrip();
    const isPO = isR4() && state.group === "P", h = isPO ? poHole() : holes[state.hole];
    $("holeNum").textContent = isPO ? "Playoff hole " + (state.hole+1) : "Hole " + (state.hole+1);
    if(isPO) $("holeMeta").textContent = `Par ${h.par} · Stroke index ${h.si} · Net · replay hole ${D.r4PlayoffHole+1}`; else $("holeMeta").textContent = `Par ${h.par} · Stroke index ${h.si} · ${isR4() ? "Net stroke play" : isR3() ? "Match play, net" : isR2() ? "Net points (each golfer)" : state.hole<9 ? "Scramble (team score)" : "Four-ball (each golfer)"}`;
    $("prevHole").disabled = state.hole === bounds()[0];
    $("nextHole").disabled = state.hole === bounds()[1];
    const rows = currentRows(), live = (isR3() ? rows.length : (isR2() || isR4() || state.hole >= 9)) ? liveHole() : null;
    $("rows").innerHTML = rows.map((r, i) => {
      const st = rowState(r), v = valueFor(r);
      return `
      <div class="srow is-${st}" data-i="${i}">
        <div class="who">${esc(r.label)}<span class="sub">${r.dots>0?'<span class="dots" aria-hidden="true">'+"●".repeat(r.dots)+" </span>":""}${esc(r.sub)}</span><span class="state-tag">${STATE_TXT[st]}${st === "default" ? "" : ` · <button type="button" class="clear-score" data-clear aria-label="Clear ${esc(r.label)}'s score for this hole">Clear</button>`}</span></div>
        <div class="entry-right">
          <div class="counter">
            <button type="button" class="step" data-d="-1" aria-label="One fewer stroke for ${esc(r.label)}">−</button>
            <button type="button" class="val" data-d="0" aria-label="${esc(r.label)}: ${v}. Tap to accept this score">${v}</button>
            <button type="button" class="step" data-d="1" aria-label="One more stroke for ${esc(r.label)}">+</button>
          </div>
          ${live?`<div class="result" aria-live="polite"><span>Net <strong>${live[i].net}</strong></span>${live[i].tag ? `<span class="hole-tag t-${live[i].tag}">${live[i].label || {win:"Wins hole",lose:"Loses",halve:"Halved",wait:"Opponent TBD"}[live[i].tag]}</span>` : `<span class="pts p${live[i].pts}">${live[i].pts + " pt" + (live[i].pts===1?"":"s")}</span>`}</div>`:""}
        </div>
      </div>`; }).join("");
    const touched = rows.filter(r => touchedVal(r) != null);
    const tn = isR2() || isR3() || isR4() ? touched.map(r => r.label) : [...new Set(touched.map(r => groups[state.group][r.team].name))];
    const btn = $("saveHole");
    btn.disabled = touched.length === 0;
    const hn = isPO ? "playoff hole " + (state.hole+1) : "hole " + (state.hole+1);
    btn.textContent = touched.length === 0 ? `${hn[0].toUpperCase()+hn.slice(1)}: tap a score to enter it`
      : isR3() ? `Save ${hn} for ${tn.join(" & ")}`
      : (isR2() || isR4()) ? `Save ${hn} for ${tn.length === rows.length ? (rows.length === 4 ? "all four" : "everyone") : tn.join(" & ")}`
      : `Save ${hn} for ${tn.length === 2 ? "both teams" : tn[0]}`;
    renderBoard();
  }
  function renderMatchBar(){
    const list = matchupList();
    $("matchSel").innerHTML = `<label class="grp">Match<select id="matchPick" aria-label="Match you are scoring">` + list.map(m =>
      `<option value="${m.no}" ${m.no===state.match?"selected":""} ${m.tbd?"disabled":""}>Match ${m.no} · ${m.tbd ? "waiting on the front 9" : m.partial ? esc(m.known)+" v "+(m.a ? esc(m.slots[1]) : esc(m.slots[0])) : esc(m.a)+" v "+esc(m.b)}</option>`).join("") + `</select></label>`;
    const mt = list[state.match-1], live = liveMatch(mt);
    let txt = matchLine(live);
    $("matchStatus").innerHTML = `<strong>${esc(txt)}</strong>`;
  }
  // match status using what's on screen too (saved scores + taps not yet saved for the hole being entered)
  function liveMatch(mt){
    if(mt.tbd || mt.partial) return mt;
    const rows = currentRows();
    const seedOf = mt.no > 4 ? seedMap() : null;
    return evalMatch(mt.no, mt.a, mt.b, (n, ri) => { const a = savedScores(n).slice(); const v = rows[ri] ? realVal(rows[ri]) : null; if(v != null) a[state.hole] = v; return a; }, seedOf);
  }
  $("matchSel").addEventListener("change", e => { if(e.target.id !== "matchPick") return; state.match = +e.target.value; state.hole = nineOf(state.match); $("savedNote").textContent = ""; renderEntry(); });
  $("rows").addEventListener("click", e => {
    const c = e.target.closest("button[data-clear]");
    if(c){   // clear a score: drop any unsaved tap, and blank the saved one so it clears on every phone
      const row = currentRows()[+c.closest(".srow").dataset.i], had = savedVal(row) != null;
      if(state.draft[draftKey()]) delete state.draft[draftKey()][row.key];
      if(had) S.set(ROUND.id, row.key, state.hole, null);
      $("savedNote").textContent = had ? `${row.label}: hole ${state.hole+1} cleared.` : "";
      renderEntry(); return;
    }
    const b = e.target.closest("button[data-d]"); if(!b) return;
    const row = currentRows()[+b.closest(".srow").dataset.i];
    const next = Math.max(1, Math.min(12, valueFor(row) + (+b.dataset.d)));
    (state.draft[draftKey()] = state.draft[draftKey()] || {})[row.key] = next;
    renderEntry();
  });
  $("saveHole").addEventListener("click", () => {
    const touched = currentRows().filter(r => touchedVal(r) != null);
    touched.forEach(r => S.set(ROUND.id, r.key, state.hole, touchedVal(r)));
    $("savedNote").textContent = `Hole ${state.hole+1} saved.`;
    delete state.draft[draftKey()];
    if(state.hole < bounds()[1]) state.hole++;
    renderEntry();
  });
  $("prevHole").addEventListener("click", () => { state.hole = Math.max(bounds()[0], state.hole-1); $("savedNote").textContent=""; renderEntry(); });
  $("nextHole").addEventListener("click", () => { state.hole = Math.min(bounds()[1], state.hole+1); $("savedNote").textContent=""; renderEntry(); });
  const jump = e => { const b = e.target.closest("[data-h]"); if(!b) return; state.hole = +b.dataset.h; $("savedNote").textContent=""; renderEntry(); };
  $("holeStrip").addEventListener("click", jump); $("missingNote").addEventListener("click", jump);
  $("groupSel").addEventListener("change", e => { state.group = e.target.value; $("savedNote").textContent=""; renderEntry(); });

  // ---------- board ----------
  function boardData(){
    const holes = R1HOLES, ROUND = roundDef("R1"), groupPlayers = r1Players;
    const front = holes.slice(0,9);
    const t = teams.map((tm, i) => {
      const sc = S.get(ROUND.id, "team:"+tm.name).slice(0,9);
      const r = E.scrambleTeam(front, sc);
      const parPlayed = front.reduce((s, h, k) => s + (sc[k] != null ? h.par : 0), 0);
      return {team: tm, thru: r.holesDone, toPar: r.holesDone ? r.total - parPlayed : null};
    });
    const place = E.placementPoints(t.map(x => x.toPar), D.placementTable);
    t.forEach((x, i) => { x.place = place[i].place; x.points = place[i].points; });

    const back = holes.slice(9);
    const byGroup = {};
    ["A","B"].forEach(g => {
      const gl = groupPlayers(g);
      const scores = Object.fromEntries(gl.map(p => [p.name, S.get(ROUND.id, "player:"+p.name).slice(9)]));
      const fb = E.fourBall(back, gl, scores);
      const pl = fb.holesDone ? E.placementPoints(fb.totals, D.placementTable, true) : gl.map(() => ({place:null, points:null}));
      byGroup[g] = {players: gl, fb, pl};
    });
    return {t, byGroup};
  }
  function r2Data(){
    const hs = holesOf("R2"), tbl = D.placementTableR2;
    const all = GOLFERS.map(g => {
      const grp = R2G.A.includes(g.name) ? "A" : "B";
      const sc = S.get("R2", "player:"+g.name);
      const hc = ch("R2", g.name);
      const per = hs.map((h, i) => sc[i] == null ? null : E.netPoints(sc[i], h.par, hc, h.si));
      const thru = sc.filter(v => v != null).length;
      const netStrokes = hs.reduce((s2, h, i) => s2 + (sc[i] == null ? 0 : E.netOnHole(sc[i], hc, h.si, h.par)), 0);
      return {name:g.name, grp, per, thru, netStrokes, pts: per.reduce((a, b) => a + (b || 0), 0)};
    });
    const pl = E.placementPoints(all.map(x => x.thru ? x.pts : null), tbl, true);
    all.forEach((x, i) => { x.place = pl[i].place; x.pp = pl[i].points; });
    return all;
  }
  function fridayRows(){
    const {t, byGroup} = boardData();
    return GOLFERS.map(g => {
      const tm = teams.findIndex(x => x.members.includes(g.name));
      const f = t[tm].points || 0;
      const grp = groups.A.includes(teams[tm]) ? "A" : "B";
      const gi = byGroup[grp].players.findIndex(p => p.name === g.name);
      const b = byGroup[grp].pl[gi].points || 0;
      const sc = S.get("R1", "player:"+g.name);
      const b9net = R1HOLES.reduce((s2, h, i) => (i < 9 || sc[i] == null) ? s2 : s2 + E.netOnHole(sc[i], ch("R1", g.name), h.si, h.par), 0);
      const b9n = sc.slice(9).filter(v => v != null).length;
      return {name:g.name, hcap:g.handicap, f, b, tot:f+b, b9net, b9n};
    });
  }
  function seedingData(){
    const fr = fridayRows(), r2 = Object.fromEntries(r2Data().map(x => [x.name, x]));
    const rows = fr.map(r => { const x = r2[r.name];
      return {name:r.name, fri:r.tot, r2pp:x.pp || 0, pts:r.tot + (x.pp || 0), r2Net: x.thru ? x.netStrokes : 9999, r1b9Net: r.b9n ? r.b9net : 9999, chip: S.meta("chip:"+r.name)}; });
    return E.rankStandings(rows);
  }
  const FRONT_PAIRS = [[1,2],[3,4],[5,6],[7,8]];
  // Why is this golfer ranked where they are? Plain-language reason, shown on hover (title) and on tap.
  const whyOpen = new Set();
  let seedOpen = null;            // null = default (open until matches start); true/false once the user toggles it
  function whyText(r, ranked){
    if(r.by === "points") return "";
    const level = ranked.filter(o => o.name !== r.name && o.pts === r.pts);
    const names = level.map(o => o.name).join(", ");
    const v = x => x === 9999 ? "–" : x;
    if(r.by === "R2 net strokes"){
      return `Level on ${fmt(r.pts)} points with ${names}. Separated by Round 2 net strokes (lowest wins): ${esc(r.name)} ${v(r.r2Net)}` + level.map(o => `, ${esc(o.name)} ${v(o.r2Net)}`).join("") + ".";
    }
    if(r.by === "R1 back 9 net strokes"){
      const same = level.filter(o => o.r2Net === r.r2Net);
      return `Level on ${fmt(r.pts)} points and ${v(r.r2Net)} Round 2 net strokes with ${same.map(o => o.name).join(", ")}. Separated by Round 1 back 9 net strokes (lowest wins): ${esc(r.name)} ${v(r.r1b9Net)}` + same.map(o => `, ${esc(o.name)} ${v(o.r1b9Net)}`).join("") + ".";
    }
    if(r.by === "chip-off") return `Level on points, Round 2 net strokes and Round 1 back 9 net strokes, so the chip-off decided it.`;
    return `Level with ${names} on points, Round 2 net strokes and Round 1 back 9 net strokes. A chip-off decides it.`;
  }
  function renderBoardR3(){
    const {ranked, chipGroups} = seedingData(), list = matchupList();
    const nameAt = n => ranked[n-1].name + (ranked[n-1].by === "chip-off needed" ? " ?" : "");
    const front = nineOf(state.match) === 0;
    let html = "";
    // matches of the nine being scored
    const ms = list.filter(m => front ? m.no <= 4 : m.no > 4);
    html += `<div class="bd-card"><h3>${front ? "Front 9" : "Back 9"} matches</h3><p class="fig-sub">${front ? "Matched by seed." : "Winners of Match 1 and 2 meet. The other winners and losers drop into the next matches."} Net, full handicap difference. Stroke placement still to be confirmed against 18Birdies.</p>` +
      ms.map(m => {
        if(m.partial) return `<div class="mcard${m.no===state.match?" cur":""}"><div class="mhead"><strong>Match ${m.no}</strong><span class="mline">${esc(matchLine(m))}</span></div><p class="fig-sub">${esc(m.known)} v ${esc(m.a ? m.slots[1] : m.slots[0])}. Scores entered now count once the opponent is set.</p></div>`;
        if(m.tbd) return `<div class="mcard tbd"><div class="mhead"><strong>Match ${m.no}</strong><span>Waiting on the front 9</span></div></div>`;
        const allRes = m.res.concat(m.sd ? m.sd.res : []);
        const cells = who => allRes.map((r, i) => { const mine = who === "a" ? "A" : "B"; return `<td class="pt">${r == null ? "·" : r === "H" ? "–" : r === mine ? "✓" : ""}</td>`; }).join("");
        return `<div class="mcard${m.no===state.match?" cur":""}"><div class="mhead"><strong>Match ${m.no}</strong><span class="mline">${esc(matchLine(m))}</span></div>
          <div class="hole-grid tbl-scroll"><table><thead><tr><th>Golfer</th>${allRes.map((r, i) => `<th class="pt">${m.lo + i + 1}</th>`).join("")}</tr></thead><tbody>
          <tr><td>${esc(m.a)}${m.seeds ? ` <span class="seedtag">#${m.seeds[0]}</span>` : ""}${m.strokes.a ? ` <span class="seedtag">+${m.strokes.a}</span>` : ""}</td>${cells("a")}</tr>
          <tr><td>${esc(m.b)}${m.seeds ? ` <span class="seedtag">#${m.seeds[1]}</span>` : ""}${m.strokes.b ? ` <span class="seedtag">+${m.strokes.b}</span>` : ""}</td>${cells("b")}</tr></tbody></table></div></div>`;
      }).join("") + `</div>`;
    // Sunday seeds once every match has a winner
    if(list.every(m => m.winner)){
      const sd = sundaySeeds(list);
      html += `<div class="bd-card"><h3>Sunday seeds</h3><p class="fig-sub">Starting strokes for the Championship round.</p><div class="tbl-scroll"><table><thead><tr><th class="num">Seed</th><th>Golfer</th><th class="num">Starting strokes</th></tr></thead><tbody>` +
        [1,2,3,4,5,6,7,8].map(n => `<tr class="${n===1?"top":""}"><td class="num">${n}</td><td>${esc(sd[n])}</td><td class="num">${SEED_STROKES[n]}</td></tr>`).join("") + `</tbody></table></div></div>`;
    }
    chipGroups.forEach(grp => {
      html += `<div class="bd-card chip-card"><h3>Chip-off needed</h3><p class="fig-sub">${esc(grp.join(", "))} are level on every tiebreaker. Tap them in the order they finish the chip-off, best first.</p>
        <div class="chip-btns">` + grp.map(n => `<button type="button" class="tool" data-chip="${esc(n)}" data-grp="${esc(grp.join("|"))}">${esc(n)}</button>`).join("") + `</div></div>`;
    });
    // seeding, with the reason for any tie on hover / tap
    html += `<details class="bd-card seed-card"${(seedOpen != null ? seedOpen : !list.some(m => m.thru)) ? " open" : ""}><summary><h3>Moving Day seeding</h3></summary><p class="fig-sub">Friday points plus Saturday morning placement points. Level on points? Hover over a row, or tap it, to see why one golfer is ahead.</p>
      <div class="tbl-scroll"><table class="seed-table"><thead><tr><th class="num">Seed</th><th>Golfer</th><th class="num">Fri</th><th class="num">Sat AM</th><th class="num">Total</th></tr></thead><tbody>` +
      ranked.map(r => { const why = whyText(r, ranked), tie = r.by !== "points";
        return `<tr class="${r.by === "chip-off needed" ? "needs-chip" : r.seed<=4 ? "top" : ""}${tie ? " tie-row" : ""}" data-seed-row="${esc(r.name)}"${tie ? ` tabindex="0" title="${esc(why.replace(/&amp;/g,"&"))}"` : ""}><td class="num"><strong>${r.seed}</strong></td><td>${esc(r.name)}${tie ? ` <span class="why-mark" aria-hidden="true">ⓘ</span>` : ""}</td><td class="num">${fmt(r.fri)}</td><td class="num">${fmt(r.r2pp)}</td><td class="num"><strong>${fmt(r.pts)}</strong></td></tr>` +
          (tie && whyOpen.has(r.name) ? `<tr class="why-row"><td></td><td colspan="4">${why}</td></tr>` : ""); }).join("") +
      `</tbody></table></div></details>`;
    $("boardTitle").textContent = "Moving Day";
    $("boardSub").textContent = `${ROUND.day} · ${ROUND.course} · ${front ? "front 9" : "back 9"} matches`;
    $("boardBody").innerHTML = html;
  }
  $("boardBody").addEventListener("toggle", e => { if(e.target.classList && e.target.classList.contains("seed-card")) seedOpen = e.target.open; }, true);
  $("boardBody").addEventListener("click", e => {
    const row = e.target.closest("tr[data-seed-row]");
    if(row && row.classList.contains("tie-row")){ const n = row.dataset.seedRow; whyOpen.has(n) ? whyOpen.delete(n) : whyOpen.add(n); renderBoardR3(); }
  });
  $("boardBody").addEventListener("keydown", e => { const row = e.target.closest && e.target.closest("tr.tie-row"); if(row && (e.key === "Enter" || e.key === " ")){ e.preventDefault(); row.click(); } });
  $("boardBody").addEventListener("click", e => {
    const b = e.target.closest("button[data-chip]"); if(!b) return;
    const grp = b.dataset.grp.split("|"), n = b.dataset.chip;
    if(S.meta("chip:"+n) != null) return;
    const taken = grp.map(x => S.meta("chip:"+x)).filter(v => v != null).length;
    S.setMeta("chip:"+n, taken + 1);
  });
  function renderBoardR2(){
    const hs = holes, tbl = D.placementTableR2;
    const all = r2Data();
    let html = `<div class="bd-card"><h3>Round 2 · Net points</h3><p class="fig-sub">Bogey 1, par 2, birdie 3, eagle 5, ace 10, on net score. Placement points ${tbl.join(" / ")}, ties split. Provisional until everyone has finished.</p>`;
    html += `<div class="tbl-scroll"><table><thead><tr><th>Golfer</th><th class="num">Group</th><th class="num">Thru</th><th class="num">Net strokes</th><th class="num">Points</th><th class="num">Place</th><th class="num">Placement pts</th></tr></thead><tbody>` +
      all.slice().sort((a, b) => (a.thru ? 0 : 1) - (b.thru ? 0 : 1) || b.pts - a.pts || a.netStrokes - b.netStrokes).map(x =>
        `<tr class="${x.place===1?'top':''}"><td>${esc(x.name)}</td><td class="num">${x.grp}</td><td class="num">${x.thru}</td><td class="num">${x.thru ? x.netStrokes : "–"}</td><td class="num"><strong>${x.pts}</strong></td><td class="num">${x.place||"–"}</td><td class="num">${x.pp==null?"–":fmt(x.pp)}</td></tr>`).join("") + `</tbody></table></div></div>`;
    [state.group].forEach(g => {
      html += `<div class="bd-card"><h3>Points by hole · Group ${g}</h3><p class="fig-sub">Net points earned on each hole.</p><div class="hole-grid tbl-scroll wide"><table><thead><tr><th>Golfer</th>${hs.map((h,i)=>`<th class="pt">${i+1}</th>`).join("")}<th class="num">Total</th></tr></thead><tbody>` +
        all.filter(x => x.grp === g).map(x => `<tr><td>${esc(x.name)}</td>${x.per.map(v => `<td class="pt">${v == null ? "·" : v}</td>`).join("")}<td class="num"><strong>${x.pts}</strong></td></tr>`).join("") + `</tbody></table></div></div>`;
    });
    $("boardTitle").textContent = "Live board";
    $("boardSub").textContent = `${ROUND.day} · ${ROUND.course} · Net points`;
    $("boardBody").innerHTML = html;
  }
  // Tied for first after 18 -> playoff hole, entered on the Playoff hole entry screen.
  function playoffNote(d, done){
    const po = playoff(); if(!po) return "";
    if(po.bySeed) return `<p class="match-status"><strong>${esc(po.winner.name)} wins as the higher seed (#${po.winner.seed})</strong>, no playoff played. <button type="button" class="tool" data-seedwin="0">Undo</button></p>`;
    if(po.winner){ const last = po.rounds[po.rounds.length-1], i = last.players.indexOf(po.winner), low = last.nets[i];
      return `<p class="match-status"><strong>${esc(po.winner.name)} wins the playoff${po.rounds.length > 1 ? " on hole " + po.rounds.length : " hole"}</strong> with a net ${low}: ` + last.players.map((p, j) => `${esc(p.name)} ${last.nets[j]}`).join(", ") + `.</p>`; }
    return `<p class="match-status"><strong>Tied for first · playoff hole ${po.k + 1}.</strong> ${po.survivors.map(p => esc(p.name)).join(", ")} play ${D.r4PlayoffHole+1} again (net). Enter it under "Playoff hole" in the dropdown. <button type="button" class="tool" data-seedwin="1">Can't play it off: higher seed wins</button></p>`;
  }
  let lbTops = null;                 // row positions from the last draw, so a golfer who moves up or down glides there
  $("boardBody").addEventListener("click", e => { const b = e.target.closest("button[data-seedwin]"); if(b) S.setMeta("r4seedwin", b.dataset.seedwin === "1"); });
  function renderBoardR4(){
    const d = r4Data();
    $("boardTitle").textContent = "Leaderboard";
    $("boardSub").textContent = `${ROUND.day} · ${ROUND.course} · lowest net total wins`;
    if(!d){ lbTops = null; $("boardBody").innerHTML = `<div class="bd-card"><h3>Waiting on Moving Day</h3><p class="fig-sub">Sunday's seeds, starting strokes and groups are set once all 8 Moving Day matches are decided. ${matchupList().filter(m => m.winner).length} of 8 decided.</p></div>`; return; }
    const done = d.all.every(p => p.thru === 18), po = playoff(), champ = po ? po.winner : (done ? d.all[0] : null);
    const prev = lbTops;
    $("boardBody").innerHTML = `<div class="lb">
      <p class="lb-sub">Total = net strokes to par on the holes played, plus the starting strokes from Moving Day.${done ? "" : " Provisional until everyone has finished."}</p>
      ${playoffNote(d, done)}
      <ol class="lb-list">` + d.all.map(p => {
        const lead = champ ? p.name === champ.name : (p.pos === 1 && p.thru > 0);
        return `<li class="lb-row${lead ? " is-lead" : ""}" data-name="${esc(p.name)}"><span class="lb-pos">${p.thru || done ? (p.tie ? "T" : "") + p.pos : "–"}</span>
          <span class="lb-who"><strong>${esc(p.name)}${champ && p.name === champ.name ? ' <em class="lb-crown">Champion</em>' : ""}</strong><small>${p.thru === 18 ? "Final" : p.thru ? "Thru " + p.thru : "Not started"} · net ${p.thru ? signed(p.toPar) : "–"} · starts ${signed(p.start)} · #${p.seed}</small></span>
          <span class="lb-tot">${signed(p.total)}</span></li>`; }).join("") + `</ol></div>`;
    const rows = [...$("boardBody").querySelectorAll(".lb-row")];
    lbTops = Object.fromEntries(rows.map(r => [r.dataset.name, r.getBoundingClientRect().top]));
    if(prev && !matchMedia("(prefers-reduced-motion: reduce)").matches) rows.forEach(r => {
      const was = prev[r.dataset.name], dy = was == null ? 0 : was - lbTops[r.dataset.name];
      if(Math.abs(dy) > 2 && r.animate) r.animate([{transform:`translateY(${dy}px)`}, {transform:"none"}], {duration:480, easing:"cubic-bezier(.23,1,.32,1)"});
    });
  }
  function renderBoard(){
    if(!isR4()) lbTops = null;
    if(isR4()) return renderBoardR4();
    if(isR3()) return renderBoardR3();
    if(isR2()) return renderBoardR2();
    const {t, byGroup} = boardData();
    const front9 = state.hole < 9;
    $("boardTitle").textContent = "Live board";
    $("boardSub").textContent = front9 ? `${ROUND.day} · ${ROUND.course} · Front 9 scramble · placement points ${D.placementTable.join(" / ")}, ties split`
      : `${ROUND.day} · ${ROUND.course} · Back 9 four-ball · Group ${state.group} · placement points ${D.placementTable.join(" / ")}, ties split`;
    let html = !front9 ? "" : `<div class="bd-card"><h3>Front 9 · Two-man scramble</h3><p class="fig-sub">Gross score to par, no handicap strokes. Provisional until every team has finished.</p>`;
    if(front9) html += `<div class="tbl-scroll"><table><thead><tr><th>Team</th><th class="num">Thru</th><th class="num">To par</th><th class="num">Place</th><th class="num">Points</th></tr></thead><tbody>` +
      t.slice().sort((a,b) => (a.toPar==null)-(b.toPar==null) || a.toPar-b.toPar).map(x =>
        `<tr class="${x.place===1?'top':''}"><td>${esc(x.team.name)}</td><td class="num">${x.thru}</td><td class="num">${x.toPar==null?"–":(x.toPar>0?"+":"")+x.toPar}</td><td class="num">${x.place||"–"}</td><td class="num">${x.points==null?"–":fmt(x.points)}</td></tr>`).join("") +
      `</tbody></table></div></div>`;
    (front9 ? [] : [state.group]).forEach(g => {
      const {players, fb, pl} = byGroup[g];
      html += `<div class="bd-card"><h3>Back 9 · Four-ball · Group ${g}</h3><p class="fig-sub">Each hole, each golfer earns a point for every other golfer they beat on net. A tie is 0. ${fb.holesDone} of 9 holes complete.</p>`;
      html += `<div class="hole-grid tbl-scroll"><table><thead><tr><th>Golfer</th>${holes.slice(9).map((h,i)=>`<th class="pt">${i+10}</th>`).join("")}<th class="num">Total</th><th class="num">Place</th><th class="num">Pts</th></tr></thead><tbody>` +
        players.map((p, gi) => `<tr class="${pl[gi].place===1?'top':''}"><td>${esc(p.name)}</td>${fb.perHole.map((row,hi)=>`<td class="pt">${fb.net[gi][hi]==null||!players.every((q,qi)=>fb.net[qi][hi]!=null)?"·":row[gi]}</td>`).join("")}<td class="num"><strong>${fb.totals[gi]}</strong></td><td class="num">${pl[gi].place||"–"}</td><td class="num">${pl[gi].points==null?"–":fmt(pl[gi].points)}</td></tr>`).join("") +
        `</tbody></table></div></div>`;
    });
    $("boardBody").innerHTML = html;
  }
  function renderAll(){
    renderTabs(); renderEntry(); renderBoard();
    $("simBtn").textContent = isR4() ? "Simulate the whole tournament" : isR3() ? "Simulate through Moving Day" : isR2() ? "Simulate Saturday morning" : "Simulate Friday";
  }
  window.addEventListener("dubb-scores", renderEntry);

  // ---------- demo tools ----------
  function rng(seed){ return () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296; }
  function simFriday(r){
    teams.forEach(tm => R1HOLES.slice(0,9).forEach((h, i) => {
      const x = r(); const d = x < .05 ? -2 : x < .35 ? -1 : x < .80 ? 0 : x < .96 ? 1 : 2;
      S.set("R1", "team:"+tm.name, i, Math.max(1, h.par + d));
    }));
    GOLFERS.forEach(g => R1HOLES.slice(9).forEach((h, k) => {
      const i = k + 9, hc = ch("R1", g.name), base = Math.floor(hc/18) + (r() < (hc % 18)/18 ? 1 : 0);
      const x = r(); const d = x < .15 ? -1 : x < .6 ? 0 : x < .9 ? 1 : 2;
      S.set("R1", "player:"+g.name, i, Math.max(1, h.par + base + d));
    }));
  }
  function simSaturdayAM(r){
    const hs = holesOf("R2");
    GOLFERS.forEach(g => hs.forEach((h, i) => {
      const hc = ch("R2", g.name), base = Math.floor(hc/18) + (E.strokesOnHole(hc, h.si) > Math.floor(hc/18) ? 1 : 0) + (r() < .35 ? 1 : 0);
      const x = r(); const d = x < .12 ? -1 : x < .55 ? 0 : x < .88 ? 1 : 2;
      S.set("R2", "player:"+g.name, i, Math.max(1, h.par + d + (r() < .5 ? base : Math.max(0, base - 1))));
    }));
  }
  function simMoving(r){
    const hs = holesOf("R3");
    for(let no = 1; no <= 8; no++){
      const m = matchupList()[no-1]; if(m.tbd || m.partial) break;
      const lo = nineOf(no);
      for(let i = 0; i < 9; i++){
        [m.a, m.b].forEach(n => {
          if(S.get("R3", "player:"+n)[lo+i] != null) return;      // a sudden-death hole from the front 9 is already in: it counts here too
          const h = hs[lo+i], x = r(), d = x < .1 ? -1 : x < .5 ? 0 : x < .85 ? 1 : 2;
          S.set("R3", "player:"+n, lo+i, Math.max(1, h.par + d + (r() < .5 ? 1 : 0)));
        });
        if(playMatch(no, m.a, m.b).winner) { /* match closed out: remaining holes aren't played */ break; }
      }
      let done = playMatch(no, m.a, m.b);
      if(done.halved && no <= 4){
        for(let i = 9; i < 18 && !done.winner; i++){
          [m.a, m.b].forEach(n => { if(S.get("R3", "player:"+n)[i] == null){ const h = hs[i], x = r(); S.set("R3", "player:"+n, i, Math.max(1, h.par + (x < .3 ? -1 : x < .7 ? 0 : 1))); } });
          done = playMatch(no, m.a, m.b);
        }
      }
    }
  }
  function simSunday(r){
    const ro = r4Roster(); if(!ro) return;
    const hs = holesOf("R4");
    [...ro.A, ...ro.B].forEach(p => hs.forEach((h, i) => {
      const base = Math.floor(p.handicap/18) + (r() < (p.handicap % 18)/18 ? 1 : 0), x = r(), d = x < .2 ? -1 : x < .65 ? 0 : x < .92 ? 1 : 2;
      S.set("R4", "player:"+p.name, i, Math.max(1, h.par + base + d));
    }));
  }
  $("simBtn").addEventListener("click", () => {
    const r = rng(20271);
    S.reset(); simFriday(r);
    if(isR2() || isR3() || isR4()) simSaturdayAM(r);
    if(isR3() || isR4()) simMoving(r);
    if(isR4()) simSunday(r);
    $("savedNote").textContent = (isR2() || isR3() || isR4()) ? "Simulated the tournament so far with fake scores." : "Simulated a full Friday with fake scores.";
  });
  $("resetBtn").addEventListener("click", () => { S.reset(); $("savedNote").textContent = "Demo scores cleared."; });

  // ---------- Admin: last-minute changes to the round on screen (tees, or the strokes a golfer gets) ----------
  const adm = id => $(id);
  function renderAdminRound(){
    const rid = ROUND.id, c = D.courses[ROUND.course], info = c.info;
    adm("admTitle").textContent = rid + " · " + ROUND.course;
    adm("admTeeWrap").hidden = !(info && info.tees && info.tees.length > 1);
    if(info && info.tees) adm("admTee").innerHTML = info.tees.map((t, i) => `<option value="${i}" ${t.tee === info.tee ? "selected" : ""}>${esc(t.tee)} · ${esc(t.yards)} yds · ${esc(t.rating)} / ${esc(t.slope)}</option>`).join("");
    adm("admStrokes").innerHTML = GOLFERS.map(g => `<label>${esc(g.name)}<input type="number" step="1" inputmode="numeric" data-n="${esc(g.name)}" value="${Math.round(ch(rid, g.name))}"></label>`).join("");
    adm("admMsg").textContent = okSetup ? "" : "Fill in the Setup page first. These are the example golfers.";
    adm("admSave").disabled = !okSetup;
  }
  adm("admBtn").addEventListener("click", () => { const p = adm("admPanel"); p.hidden = false; renderAdminRound(); p.scrollIntoView({block: "start"}); adm("admTitle").focus({preventScroll: true}); });
  adm("admClose").addEventListener("click", () => { adm("admPanel").hidden = true; adm("adminBtn").focus(); });
  // keep a practice or past tournament when going over to setup
  document.querySelectorAll('a[href="setup.html"]').forEach(a => { a.href = "setup.html" + location.search; });
  adm("admForm").addEventListener("submit", async e => {
    e.preventDefault(); if(!okSetup) return;
    const pin = adm("admPin").value.trim();
    const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(pin)))].map(b => b.toString(16).padStart(2, "0")).join("");
    if(hash !== "0985b889a1fe4f4e1fb925061ac6fb2247f10875f5fcbe63eec2ab55ed68970e"){ adm("admMsg").textContent = "That PIN isn't right."; return; }
    const rid = ROUND.id, setup = S.setup(), info = D.courses[ROUND.course].info;
    const courses = {...(setup.courses || {})}, strokes = {...(setup.strokes || {})}, typed = {};
    const tee = info && info.tees && info.tees[+adm("admTee").value];
    if(tee && tee.tee !== info.tee){ courses[rid] = window.DubbCourses.withTee(info, info.tees, tee); delete strokes[rid]; }   // new tees: strokes are worked out again
    else {
      adm("admStrokes").querySelectorAll("input").forEach(i => { const v = i.value === "" ? NaN : Math.round(Number(i.value)); if(Number.isFinite(v) && v !== Math.round(ch(rid, i.dataset.n))) typed[i.dataset.n] = v; });
      strokes[rid] = {...strokes[rid], ...typed};
    }
    S.setSetup({...setup, courses, strokes});   // shared with every phone; the page reloads itself
  });

  // ---------- Finish tournament: send the results to the Sheet (database structure) ----------
  const X = window.DubbExport;
  const FIN_URL = "dubb-finish-url", FIN_KEY = "dubb-finish-key";
  function buildSnapshot(){
    const tid0 = DubbSync.tournament, tid = /^DUBB-\d{4}$/.test(tid0) ? tid0.slice(5) : tid0, year = Number((/\d{4}/.exec(tid0) || [new Date().getFullYear()])[0]);   /* history tabs keep the plain year; DUBB-2026 -> 2026 */   // ?tournament=TEST-2026 sends a test without touching a real year
    const scores = {}; D.rounds.forEach(r => { scores[r.id] = S.all(r.id); });
    const courses = {}; D.rounds.forEach(r => { const c = D.courses[r.course]; courses[r.course] = {holes: c.par.map((p, i) => ({par: p, si: c.si[i]})), info: c.info}; });
    const bd = boardData(), front = R1HOLES.slice(0, 9);
    const teamResults = teams.map((tm, i) => { const sc = S.get("R1", "team:"+tm.name).slice(0, 9), done = sc.filter(v => v != null).length;
      if(done < 9) return null;
      const r = E.scrambleTeam(front, sc), par = front.reduce((a, h) => a + h.par, 0);
      return {team: tm.name, members: tm.name, gross: sc.reduce((a, v) => a + v, 0), score: r.total, toPar: r.total - par, birdies: sc.filter((v, k) => v < front[k].par).length, place: bd.t[i].place, points: bd.t[i].points}; }).filter(Boolean);
    const roundPoints = [];
    bd.t.forEach(x => x.team.members.forEach(n => roundPoints.push({round: "R1 scramble", golfer: n, place: x.place, points: x.points})));
    ["A", "B"].forEach(g => bd.byGroup[g].players.forEach((p, i) => roundPoints.push({round: "R1 4-ball", golfer: p.name, place: bd.byGroup[g].pl[i].place, points: bd.byGroup[g].pl[i].points})));
    r2Data().forEach(x => roundPoints.push({round: "R2 points", golfer: x.name, place: x.place, points: x.pp}));
    const matches = matchupList().filter(m => m.a && m.b && !m.partial && !m.tbd && m.winner).map(m => {
      const wins = k => m.res.filter(v => v === k).length;
      return {round: "R3", stage: "Moving Day " + (m.no <= 4 ? "front 9" : "back 9"), match: "Match " + m.no, p1: m.a, p2: m.b, winner: m.winner, p1holes: wins("A"), p2holes: wins("B"), margin: m.margin || (m.sd ? "Sudden death" : m.up ? Math.abs(m.up) + " up" : ""),
        how: m.sd ? "Sudden death" : m.tb ? (m.tb.by === "net" ? "Lower back 9 net" : "Higher seed") : "Net match play"}; });
    const ranked = seedingData().ranked, r4 = r4Data(), po = playoff();
    const champ = po && po.winner ? po.winner.name : (r4 && r4.all.filter(p => p.pos === 1).length === 1 && r4.all.every(p => p.thru === 18) ? r4.all.find(p => p.pos === 1).name : null);
    const final = ranked.map(r => { const p = r4 && r4.all.find(x => x.name === r.name);
      return {golfer: r.name, mdSeed: r.seed, seedPts: r.pts, sunSeed: p ? p.seed : null, finish: p && p.thru === 18 ? p.pos : "", total: p && p.thru === 18 ? p.total : "", champion: champ === r.name}; });
    const rr = r4Roster();
    return {tournament: tid, year, location: SU && SU.location || "", strokes: (SU && SU.strokes) || {}, golfers: GOLFERS.map(g => ({name: g.name, handicap: g.handicap, rookie: !!g.rookie})),
      rounds: D.rounds.map(r => ({id: r.id, day: r.day, course: r.course, format: r.title})), courses, scores,
      r1Groups: {A: groups.A.flatMap(t => t.members), B: groups.B.flatMap(t => t.members)}, r2Groups: R2G,
      r4Groups: rr ? {"Final pairings": rr.A.map(p => p.name), "Others": rr.B.map(p => p.name)} : {}, teams: teams.map(t => ({name: t.name, members: t.members})),
      teamResults, matches, roundPoints, final};
  }
  const finMsg = (t, bad) => { const m = $("finishMsg"); m.textContent = t; m.style.color = bad ? "#B3261E" : ""; };
  const PIN_HASH = "0985b889a1fe4f4e1fb925061ac6fb2247f10875f5fcbe63eec2ab55ed68970e";
  const sha = async t => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, "0")).join("");
  const sheetUrl = () => (window.DUBB_SHEET_URL || $("finishUrl").value || "").trim();
  function finShow(){
    $("finishUrlRow").hidden = !!window.DUBB_SHEET_URL; $("finishUrl").value = localStorage.getItem(FIN_URL) || "";
    const snap = buildSnapshot(), T = X.buildTables(snap);
    $("finishSummary").textContent = `Ready to send ${T["Scores"].length} hole scores, ${T["Round Results"].length} round results, ${T["Matches"].length} matches and ${T["Final Results"].length} final results for ${snap.tournament}. Sending again replaces this year's rows, so a fixed score can be re-sent.`;
    $("finishPin").value = ""; finMsg(""); $("finishPanel").hidden = false; $("finishPanel").scrollIntoView({block: "nearest"});
  }
  async function finSend(){
    const pin = $("finishPin").value.trim();
    if(await sha(pin) !== PIN_HASH) throw new Error("Wrong PIN.");
    const url = sheetUrl();
    if(!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url)) throw new Error("The Sheet address must start with https://script.google.com/ and end in /exec.");
    const snap = buildSnapshot(), tables = X.buildTables(snap);
    let res; try { res = await fetch(url, {method: "POST", headers: {"Content-Type": "text/plain;charset=utf-8"}, body: JSON.stringify({key: pin, action: "finish", tournament: snap.tournament, headers: X.HEADERS, tables})}); }
    catch(e){ throw new Error("Could not reach the Sheet. In Apps Script, Deploy > Manage deployments: 'Who has access' must be Anyone, and the address must end in /exec. Then try again."); }
    const j = await res.json(); if(!j.ok) throw new Error(j.error || "The Sheet said no.");
    localStorage.setItem(FIN_URL, url);      // remember the address only once it has worked
    return j;
  }
  $("finishBtn").addEventListener("click", finShow);
  $("finishClose").addEventListener("click", () => { $("finishPanel").hidden = true; });
  $("finishSend").addEventListener("click", async () => { try { finMsg("Sending..."); const j = await finSend();
    finMsg("Sent to " + j.sheet + ": " + Object.entries(j.written).map(([k, v]) => v + " " + k).join(", ")); } catch(e){ finMsg(e.message, true); } });
  $("finishDownload").addEventListener("click", () => { const snap = buildSnapshot(), blob = new Blob([JSON.stringify({tournament: snap.tournament, headers: X.HEADERS, tables: X.buildTables(snap)}, null, 1)], {type: "application/json"});
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "dubb-" + snap.tournament + ".json"; a.click(); finMsg("Downloaded a copy."); });

  // ---------- Live Board: what the website's Live Leaderboard shows, kept up to date from this phone ----------
  // Every scorer's phone works this out from the same shared scores, so they all publish the same thing.
  function buildLiveBoard(){
    const sd = seedingData(), r2 = Object.fromEntries(r2Data().map(x => [x.name, x]));
    const list = matchupList(), seeds = sundaySeeds(list), r4 = r4Data(), po = playoff();
    const frm = Object.fromEntries(fridayRows().map(r => [r.name, r]));
    const standings = sd.ranked.map(r => ({name: r.name, seed: r.seed, fri: r.fri, f: frm[r.name].f, b: frm[r.name].b, r2: r.r2pp, pts: r.pts, r2thru: r2[r.name].thru}));
    const sunday = r4 ? r4.all.map(p => ({name: p.name, seed: p.seed, start: p.start, thru: p.thru, total: p.total, pos: p.pos, tie: p.tie, grp: p.grp === "A" ? "Final pairings" : "Others"})) : null;
    const anyR4 = !!(r4 && r4.all.some(p => p.thru > 0));
    const anyR3 = list.some(m => (m.thru || 0) > 0 || m.winner);
    const anyR2 = Object.values(r2).some(x => x.thru > 0);
    const stage = anyR4 || (r4 && !anyR3) ? "R4" : anyR3 ? "R3" : anyR2 ? "R2" : "R1";
    const done = !!(r4 && r4.all.every(p => p.thru === 18));
    const champ = po && po.winner ? po.winner.name : (done && r4.all.filter(p => p.pos === 1).length === 1 ? r4.all.find(p => p.pos === 1).name : null);
    // Hole-by-hole progress for the early rounds, so the website shows scores as they come in, not just points
    const parOf = (hs, sc) => hs.reduce((t, h, i) => t + (sc[i] != null ? h.par : 0), 0);
    const sgn = n => n === 0 ? "E" : n > 0 ? "+" + n : "−" + Math.abs(n);
    let scoring = null;
    if(stage === "R1"){
      const bd = boardData(), sec = [];
      const fr = R1HOLES.slice(0, 9), bk = R1HOLES.slice(9);
      const holeInfo = (hs, from) => hs.map((h, i) => ({n: from + i, par: h.par, si: h.si}));
      const backStarted = ["A", "B"].some(g => bd.byGroup[g].players.some(p => S.get("R1", "player:" + p.name).slice(9).some(v => v != null)));
      const lead0 = bd.t.filter(x => x.thru).sort((a, b) => a.toPar - b.toPar || b.thru - a.thru)[0];
      const rank = (items, key, better) => items.map(o => { const done = o.started, pos = done ? 1 + items.filter(q => q.started && better(q[key], o[key])).length : null;
        return {...o, pos: pos ? ((items.filter(q => q.started && q[key] === o[key]).length > 1 ? "T" : "") + pos) : "–", lead: pos === 1}; });
      // Front 9: one row per scramble team, gross, no strokes.
      const teamRows = rank(bd.t.map((x, ti) => ({x, started: !!x.thru, toPar: x.toPar, sc: S.get("R1", "team:" + x.team.name).slice(0, 9), ti})), "toPar", (a, b) => a < b)
        .sort((a, b) => (a.started === b.started ? 0 : a.started ? -1 : 1) || (a.toPar - b.toPar) || (b.x.thru - a.x.thru));
      sec.push({head: "Front 9 scramble, hole by hole", open: !backStarted, sum: lead0 ? "Leader: " + lead0.team.name + " " + sgn(lead0.toPar) : "", grid: true, totalLabel: "Total", holes: holeInfo(fr, 1),
        players: teamRows.map(o => ({pos: o.pos, name: o.x.team.name, metric: o.started ? sgn(o.toPar) : "Not started", meta: o.started ? ["thru " + o.x.thru] : [], lead: o.lead,
          cells: o.sc.map(v => ({v, s: 0}))}))});
      // Back 9: four-ball. One row per golfer; points won per hole sit under the net score.
      ["A", "B"].forEach(g => { const d = bd.byGroup[g], started = d.fb.holesDone > 0;
        const items = rank(d.players.map((p, i) => ({p, i, started, pts: d.fb.totals[i], sc: S.get("R1", "player:" + p.name).slice(9)})), "pts", (a, b) => a > b);
        const ordered = started ? items.slice().sort((a, b) => b.pts - a.pts) : items;
        const anyScore = d.players.some(p => S.get("R1", "player:" + p.name).slice(9).some(v => v != null));
        sec.push({head: "Back 9 four-ball, group " + g + (started ? "" : " (not started)"), open: anyScore, grid: true, totalLabel: "Total", holes: holeInfo(bk, 10),
          players: ordered.map(o => ({pos: o.pos, name: o.p.name, metric: started ? o.pts + " pts" : "Not started", meta: ["HCP " + Math.round(o.p.handicap)], lead: o.lead,
            cells: o.sc.map((v, k) => ({v, s: E.strokesOnHole(o.p.handicap, bk[k].si), hp: v == null ? null : (d.fb.net.every(n => n[k] != null) ? d.fb.perHole[k][o.i] : null)}))}))}); });
      scoring = {title: "Friday scoring", sections: sec};
    } else if(stage === "R2"){
      const hs = holesOf("R2"), all = r2Data(), started = all.some(x => x.thru > 0);
      const ranked = all.map(x => ({...x, started: x.thru > 0}));
      const rows = ranked.slice().sort((a, b) => (a.started === b.started ? 0 : a.started ? -1 : 1) || (b.pts - a.pts) || (b.thru - a.thru));
      const lead2 = rows[0] && rows[0].started ? rows[0] : null;
      scoring = {title: "Saturday morning scoring", sections: [{head: "Round 2, net points by hole", open: true, sum: lead2 ? "Leader: " + lead2.name + " " + lead2.pts + " pts" : "", grid: true, second: "pts", totalLabel: "Total",
        holes: hs.map((h, i) => ({n: i + 1, par: h.par, si: h.si})),
        players: rows.map(x => { const pos = x.started ? 1 + ranked.filter(q => q.started && q.pts > x.pts).length : null, tie = pos && ranked.filter(q => q.started && q.pts === x.pts).length > 1;
          const sc = S.get("R2", "player:" + x.name);
          return {pos: pos ? (tie ? "T" : "") + pos : "–", name: x.name, metric: x.started ? x.pts + " pts" : "Not started", meta: ["HCP " + Math.round(ch("R2", x.name))], lead: pos === 1,
            cells: sc.map((v, i) => ({v, s: E.strokesOnHole(ch("R2", x.name), hs[i].si)})), pts: x.per.map(v => v == null ? null : v)}; })}]};
    } else if(stage === "R3"){
      // Moving Day: one section per match. Each golfer gets a Gross and a Net row; the net score that wins a hole is marked.
      const H = holesOf("R3"), secs = list.map(m => {
        if(m.tbd) return {head: "Match " + m.no + ": waiting", open: false, empty: true, mpRow: {no: m.no, a: "TBD", b: "TBD", tag: "Waiting", kind: "wait"}};
        if(m.partial) return {head: "Match " + m.no + ": " + (m.known) + " v TBD", open: false, empty: true, mpRow: {no: m.no, a: m.a || "TBD", b: m.b || "TBD", tag: "Waiting", kind: "wait"}};
        const extra = m.sd ? (m.sd.decidedAt != null ? m.sd.decidedAt : m.sd.next) - 8 : 0;       // sudden-death holes after the front 9
        const n = 9 + Math.max(0, extra), res = m.res.concat(m.sd ? m.sd.res : []);
        const diff = E.strokeDiff(ch("R3", m.a), ch("R3", m.b));
        const row = (who, sideKey, dsgn) => {
          const sc = S.get("R3", "player:" + who);
          const cells = Array.from({length: n}, (_, i) => { const hi = m.lo + i, v = sc[hi];
            return {v, s: dsgn > 0 ? E.matchStrokesOnHole(dsgn, H[hi].si) : 0, w: res[i] === sideKey ? 1 : 0}; });
          return {who, cells, won: res.filter(r => r === sideKey).length};
        };
        const A = row(m.a, "A", diff), B = row(m.b, "B", -diff);
        const status = side => m.winner ? (m.winner === side.who ? "Won" + (m.margin ? " " + m.margin : "") : "Lost") : m.thru === 0 ? "Not started"
          : m.up === 0 ? "All square" : (m.up > 0) === (side === A) ? Math.abs(m.up) + " up" : Math.abs(m.up) + " down";
        const lead = side => m.winner ? m.winner === side.who : m.up !== 0 && (m.up > 0) === (side === A);
        const seedOf = {}; sd.ranked.forEach(r => seedOf[r.name] = r.seed);
        const tag = m.winner ? (m.margin || (m.sd ? "Extra hole" : m.tb ? "Tiebreak" : "Won")) : m.thru === 0 ? "Not started" : m.sd && !m.winner ? "Sudden death" : m.up === 0 ? "All square thru " + m.thru : Math.abs(m.up) + " up thru " + m.thru;
        return {head: "Match " + m.no + ": " + m.a + " v " + m.b, open: !m.winner && m.thru > 0, sum: matchLine(m), mpRow: {no: m.no, a: m.a, b: m.b, winner: m.winner || null, leader: !m.winner && m.up !== 0 ? (m.up > 0 ? m.a : m.b) : null, tag, kind: m.winner ? "done" : m.thru ? "live" : "wait"}, grid: true, mp: true, totalLabel: "Won",
          holes: Array.from({length: n}, (_, i) => ({n: m.lo + i + 1, par: H[m.lo + i].par, si: H[m.lo + i].si})),
          players: [A, B].map(x => ({pos: String(seedOf[x.who] || ""), name: x.who, metric: status(x), meta: ["HCP " + Math.round(ch("R3", x.who))], lead: lead(x), cells: x.cells, tot: ["", x.won]}))};
      });
      scoring = {title: "Saturday afternoon scoring", sections: secs};
    } else if(stage === "R4" && r4){
      // Championship Sunday: net stroke play. Starting strokes by seed come off the total.
      const H = holesOf("R4"), started = r4.all.some(p => p.thru > 0);
      const lead4 = started ? r4.all[0] : null;
      scoring = {title: "Sunday scoring", sections: [{head: "Championship round, net stroke play", open: true, grid: true, totalLabel: "Total",
        sum: lead4 ? "Leader: " + lead4.name + " " + sgn(lead4.total) : "",
        holes: H.map((h, i) => ({n: i + 1, par: h.par, si: h.si})),
        players: r4.all.map(p => { const sc = S.get("R4", "player:" + p.name), played = sc.filter(v => v != null);
          return {pos: (p.tie ? "T" : "") + p.pos, name: p.name, metric: p.thru ? sgn(p.total) : "Not started",
            meta: [...(p.thru ? ["thru " + p.thru] : []), "Start " + (p.start === 0 ? "E" : sgn(p.start)), "HCP " + Math.round(p.handicap)], lead: p.thru > 0 && p.pos === 1,
            cells: sc.map((v, i) => ({v, s: E.strokesOnHole(p.handicap, H[i].si)})),
            tot: [played.length ? played.reduce((t, v) => t + v, 0) : "–", p.thru ? p.netStrokes + p.start : "–"]}; })}]};
    }
    return {tournament: DubbSync.tournament, updated: Date.now(), stage, scoring, standings,
      matches: list.map(m => ({no: m.no, a: m.a || null, b: m.b || null, winner: m.winner || null, thru: m.thru || 0, line: matchLine(m), tag: m.winner ? (m.margin || (m.sd ? "Extra hole" : m.tb ? "Tiebreak" : "Won")) : null})),
      seeds, sunday, playoff: po ? {leaders: po.lead.map(p => p.name), winner: po.winner ? po.winner.name : null, bySeed: !!po.bySeed} : null,
      champion: champ, finished: done && !!champ};
  }
  if(window.DubbSync && DubbSync.enabled){
    DubbSync.setBoard(() => { const b = buildLiveBoard(); b.updated = 0; return b; });   // "updated" is stamped by the Sheet, so identical boards don't re-send
    // The sample-score buttons would write fake scores into the real tournament, so they only show on a test name (?tournament=TEST-...).
    if(!(new URLSearchParams(location.search).get("tournament"))){ $("simBtn").hidden = true; $("resetBtn").hidden = true; }
  }
  renderAll();
})();
