(function(){
  const D = window.DUBB_DEMO, E = window.DubbEngine, S = window.DubbStore;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const fmt = n => (n % 1 === 0 ? String(n) : n.toFixed(1));
  const ROUND = D.rounds[0];
  const course = D.courses[ROUND.course];
  const holes = course.par.map((p, i) => ({par: p, si: course.si[i]}));
  const hcap = Object.fromEntries(D.golfers.map(g => [g.name, g.handicap]));
  const teams = E.makeScrambleTeams(D.golfers).map(m => ({members: m, name: m.join(" & ")}));
  const groups = {A: D.r1Groups.A.map(i => teams[i]), B: D.r1Groups.B.map(i => teams[i])};
  const groupPlayers = g => groups[g].flatMap(t => t.members).map(n => ({name: n, handicap: hcap[n]}));
  const state = {group: "A", team: 0, hole: 0, draft: {}};

  $("lvSub").textContent = `${ROUND.day} · ${ROUND.course}`;
  $("roundTabs").innerHTML = D.rounds.map((r, i) =>
    `<button type="button" role="tab" aria-selected="${i===0}" ${i===0?"":"disabled"}>${esc(r.id)} · ${esc(r.day)}<small>${i===0?esc(r.course):"Coming next"}</small></button>`).join("");

  // ---------- entry ----------
  const draftKey = () => state.group + ":" + state.hole;
  function currentRows(){
    const h = holes[state.hole];
    if(state.hole < 9){
      return groups[state.group].map((t, ti) => ({team: ti, mine: ti === state.team, kind:"team", key:"team:"+t.name, label:t.name, sub:(teams.indexOf(t) >= 2 && isHardest(state.hole)) ? "Team gets a stroke on this hole" : "", par:h.par}));
    }
    const myMembers = groups[state.group][state.team].members;
    return groupPlayers(state.group).map(g => {
      const st = E.strokesOnHole(g.handicap, h.si);
      return {team: groups[state.group].findIndex(t => t.members.includes(g.name)), mine: myMembers.includes(g.name), kind:"player", key:"player:"+g.name, label:g.name, sub: st>0 ? "Gets "+st+" stroke"+(st>1?"s":"")+" on this hole" : (st<0 ? "Gives back a stroke" : "No stroke here"), par:h.par, dots:st};
    });
  }
  function isHardest(i){ return holes[i].si === Math.min(...holes.slice(0,9).map(x => x.si)); }
  function valueFor(row){
    if(!row.mine){ const sv = S.get(ROUND.id, row.key)[state.hole]; return sv != null ? sv : null; }
    const d = (state.draft[draftKey()] || {})[row.key];
    if(d != null) return d;
    const saved = S.get(ROUND.id, row.key)[state.hole];
    return saved != null ? saved : row.par;
  }
  // live look at the four-ball hole being entered (uses unsaved taps too)
  function liveHole(){
    const h = holes[state.hole], gl = groupPlayers(state.group);
    const rows = currentRows();
    const gross = rows.map(valueFor);
    const scores = Object.fromEntries(gl.map((g, i) => [g.name, [gross[i]]]));
    const fb = E.fourBall([h], gl, scores);
    const all = fb.holesDone === 1;
    return gl.map((g, i) => ({gross: gross[i], net: fb.net[i][0], pts: all ? fb.perHole[0][i] : null}));
  }
  function renderEntry(){
    const h = holes[state.hole];
    $("holeNum").textContent = "Hole " + (state.hole+1);
    $("holeMeta").textContent = `Par ${h.par} · Stroke index ${h.si} · ${state.hole<9 ? "Scramble (team score)" : "Four-ball (each golfer)"}`;
    $("prevHole").disabled = state.hole === 0;
    $("nextHole").disabled = state.hole === 17;
    const live = state.hole >= 9 ? liveHole() : null;
    const myTeam = groups[state.group][state.team];
    $("rows").innerHTML = currentRows().map((r, i) => !r.mine ? `
      <div class="srow theirs" data-i="${i}" data-team="${r.team}" role="button" tabindex="0" aria-label="Score for ${esc(groups[state.group][r.team].name)} instead">
        <div class="who">${esc(r.label)}<span class="sub">${esc(r.sub)}</span><span class="tap-hint">Tap to score ${esc(groups[state.group][r.team].name)}</span></div>
        <div class="entry-right">
          <div class="val-ro">${valueFor(r) == null ? "–" : valueFor(r)}</div>
          ${live ? (live[i].net != null && valueFor(r) != null ? `<div class="result"><span>Net <strong>${live[i].net}</strong></span><span class="pts p${live[i].pts == null ? 0 : live[i].pts}">${live[i].pts == null ? "wait" : live[i].pts + " pt" + (live[i].pts===1?"":"s")}</span></div>` : `<div class="result"><span>waiting on their scorer</span></div>`) : ""}
        </div>
      </div>` : `
      <div class="srow" data-i="${i}">
        <div class="who">${esc(r.label)}<span class="sub">${r.dots>0?'<span class="dots" aria-hidden="true">'+"●".repeat(r.dots)+" </span>":""}${esc(r.sub)}</span></div>
        <div class="entry-right">
          <div class="counter">
            <button type="button" class="step" data-d="-1" aria-label="One fewer stroke for ${esc(r.label)}">−</button>
            <div class="val">${valueFor(r)}</div>
            <button type="button" class="step" data-d="1" aria-label="One more stroke for ${esc(r.label)}">+</button>
          </div>
          ${live?`<div class="result" aria-live="polite"><span>Net <strong>${live[i].net}</strong></span><span class="pts p${live[i].pts == null ? 0 : live[i].pts}">${live[i].pts == null ? "wait" : live[i].pts + " pt" + (live[i].pts===1?"":"s")}</span></div>`:""}
        </div>
      </div>`).join("");
    const done = currentRows().filter(r => r.mine).every(r => S.get(ROUND.id, r.key)[state.hole] != null);
    $("saveHole").textContent = (done ? "Update" : "Save") + ` hole ${state.hole+1} for ${myTeam.name}`;
  }
  $("rows").addEventListener("click", e => {
    const b = e.target.closest("button[data-d]"); if(!b) return;
    const row = currentRows()[+b.closest(".srow").dataset.i];
    const next = Math.max(1, Math.min(12, valueFor(row) + (+b.dataset.d)));
    (state.draft[draftKey()] = state.draft[draftKey()] || {})[row.key] = next;
    renderEntry();
  });
  $("saveHole").addEventListener("click", () => {
    currentRows().filter(r => r.mine).forEach(r => S.set(ROUND.id, r.key, state.hole, valueFor(r)));
    $("savedNote").textContent = `Hole ${state.hole+1} saved.`;
    delete state.draft[draftKey()];
    if(state.hole < 17) state.hole++;
    renderEntry();
  });
  $("prevHole").addEventListener("click", () => { state.hole = Math.max(0, state.hole-1); $("savedNote").textContent=""; renderEntry(); });
  $("nextHole").addEventListener("click", () => { state.hole = Math.min(17, state.hole+1); $("savedNote").textContent=""; renderEntry(); });
  const pickTeam = e => { const r = e.target.closest(".srow.theirs"); if(!r) return; state.team = +r.dataset.team; $("savedNote").textContent=""; renderEntry(); };
  $("rows").addEventListener("click", pickTeam);
  $("rows").addEventListener("keydown", e => { if((e.key==="Enter"||e.key===" ") && e.target.matches(".srow.theirs")){ e.preventDefault(); pickTeam(e); } });
  $("groupSel").addEventListener("change", e => { state.group = e.target.value; state.team = 0; $("savedNote").textContent=""; renderEntry(); });

  // ---------- board ----------
  function boardData(){
    const front = holes.slice(0,9);
    const t = teams.map((tm, i) => {
      const sc = S.get(ROUND.id, "team:"+tm.name).slice(0,9);
      const r = E.scrambleTeam(front, sc, i >= 2);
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
  function renderBoard(){
    const {t, byGroup} = boardData();
    $("boardSub").textContent = `${ROUND.day} · ${ROUND.course} · placement points ${D.placementTable.join(" / ")}, ties split`;
    let html = `<div class="bd-card"><h3>Front 9 · Two-man scramble</h3><p class="fig-sub">Score to par. Teams 3 and 4 take a stroke off the hardest hole. Provisional until every team has finished.</p>`;
    html += `<div class="tbl-scroll"><table><thead><tr><th>Team</th><th class="num">Thru</th><th class="num">To par</th><th class="num">Place</th><th class="num">Points</th></tr></thead><tbody>` +
      t.slice().sort((a,b) => (a.toPar==null)-(b.toPar==null) || a.toPar-b.toPar).map(x =>
        `<tr class="${x.place===1?'top':''}"><td>${esc(x.team.name)}</td><td class="num">${x.thru}</td><td class="num">${x.toPar==null?"–":(x.toPar>0?"+":"")+x.toPar}</td><td class="num">${x.place||"–"}</td><td class="num">${x.points==null?"–":fmt(x.points)}</td></tr>`).join("") +
      `</tbody></table></div></div>`;
    ["A","B"].forEach(g => {
      const {players, fb, pl} = byGroup[g];
      html += `<div class="bd-card"><h3>Back 9 · Four-ball · Group ${g}</h3><p class="fig-sub">Each hole, each golfer earns a point for every other golfer they beat on net. A tie is 0. ${fb.holesDone} of 9 holes complete.</p>`;
      html += `<div class="hole-grid tbl-scroll"><table><thead><tr><th>Golfer</th>${holes.slice(9).map((h,i)=>`<th class="pt">${i+10}</th>`).join("")}<th class="num">Total</th><th class="num">Place</th><th class="num">Pts</th></tr></thead><tbody>` +
        players.map((p, gi) => `<tr class="${pl[gi].place===1?'top':''}"><td>${esc(p.name)}</td>${fb.perHole.map((row,hi)=>`<td class="pt">${fb.net[gi][hi]==null||!players.every((q,qi)=>fb.net[qi][hi]!=null)?"·":row[gi]}</td>`).join("")}<td class="num"><strong>${fb.totals[gi]}</strong></td><td class="num">${pl[gi].place||"–"}</td><td class="num">${pl[gi].points==null?"–":fmt(pl[gi].points)}</td></tr>`).join("") +
        `</tbody></table></div></div>`;
    });
    // Friday points so far per golfer
    const rows = D.golfers.map(g => {
      const tm = teams.findIndex(x => x.members.includes(g.name));
      const f = t[tm].points || 0;
      const grp = groups.A.includes(teams[tm]) ? "A" : "B";
      const gi = byGroup[grp].players.findIndex(p => p.name === g.name);
      const b = byGroup[grp].pl[gi].points || 0;
      return {name:g.name, hcap:g.handicap, f, b, tot:f+b};
    }).sort((a,b) => b.tot - a.tot);
    html += `<div class="bd-card"><h3>Friday points so far</h3><p class="fig-sub">Front 9 team points plus back 9 four-ball points. These feed the Rounds 1 and 2 standings.</p><div class="tbl-scroll"><table><thead><tr><th>Golfer</th><th class="num">Handicap</th><th class="num">Front 9</th><th class="num">Back 9</th><th class="num">Total</th></tr></thead><tbody>` +
      rows.map(r => `<tr><td>${esc(r.name)}</td><td class="num">${r.hcap}</td><td class="num">${fmt(r.f)}</td><td class="num">${fmt(r.b)}</td><td class="num"><strong>${fmt(r.tot)}</strong></td></tr>`).join("") + `</tbody></table></div></div>`;
    $("boardBody").innerHTML = html;
  }
  window.addEventListener("dubb-scores", () => { renderBoard(); renderEntry(); });

  // ---------- demo tools ----------
  function rng(seed){ return () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296; }
  $("simBtn").addEventListener("click", () => {
    const r = rng(20271);
    S.reset();
    teams.forEach(tm => holes.slice(0,9).forEach((h, i) => {
      const x = r(); const d = x < .05 ? -2 : x < .35 ? -1 : x < .80 ? 0 : x < .96 ? 1 : 2;
      S.set(ROUND.id, "team:"+tm.name, i, Math.max(1, h.par + d));
    }));
    D.golfers.forEach(g => holes.slice(9).forEach((h, k) => {
      const i = k + 9, base = Math.floor(g.handicap/18) + (r() < (g.handicap % 18)/18 ? 1 : 0);
      const x = r(); const d = x < .15 ? -1 : x < .6 ? 0 : x < .9 ? 1 : 2;
      S.set(ROUND.id, "player:"+g.name, i, Math.max(1, h.par + base + d));
    }));
    $("savedNote").textContent = "Simulated a full Friday with fake scores.";
  });
  $("resetBtn").addEventListener("click", () => { S.reset(); $("savedNote").textContent = "Demo scores cleared."; });

  renderEntry(); renderBoard();
})();
