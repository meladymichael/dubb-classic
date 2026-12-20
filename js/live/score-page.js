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
  // Remember this phone's group, hole and untapped-save drafts, so switching apps (or a page reload) loses nothing.
  const DEV_KEY = "dubb-live-device-v1";
  try {
    const mem = JSON.parse(localStorage.getItem(DEV_KEY)) || {};
    if (mem.group === "A" || mem.group === "B") state.group = mem.group;
    if (Number.isInteger(mem.hole) && mem.hole >= 0 && mem.hole < 18) state.hole = mem.hole;
    if (mem.draft && typeof mem.draft === "object") state.draft = mem.draft;
  } catch (e) {}
  const urlGroup = new URLSearchParams(location.search).get("group");     // score.html?group=B
  if (urlGroup && /^[ab]$/i.test(urlGroup)) { state.group = urlGroup.toUpperCase(); }
  const rememberDevice = () => { try { localStorage.setItem(DEV_KEY, JSON.stringify({group: state.group, hole: state.hole, draft: state.draft})); } catch (e) {} };

  $("lvSub").textContent = `${ROUND.day} · ${ROUND.course}`;
  $("roundTabs").innerHTML = D.rounds.map((r, i) =>
    `<button type="button" role="tab" aria-selected="${i===0}" ${i===0?"":"disabled"}>${esc(r.id)} · ${esc(r.day)}<small>${i===0?esc(r.course):"Coming next"}</small></button>`).join("");

  // ---------- entry ----------
  // Every row is editable. Tapping +, - or the number "touches" a row; Save writes only touched rows,
  // so a scorer who never touches the other team's rows can't overwrite what that team's scorer entered.
  const draftKey = () => state.group + ":" + state.hole;
  const drafts = () => state.draft[draftKey()] || {};
  function currentRows(){
    const h = holes[state.hole];
    if(state.hole < 9){
      return groups[state.group].map((t, ti) => ({team: ti, kind:"team", key:"team:"+t.name, label:t.name, sub:(teams.indexOf(t) >= 2 && isHardest(state.hole)) ? "Team gets a stroke on this hole" : "", par:h.par}));
    }
    return groupPlayers(state.group).map(g => {
      const st = E.strokesOnHole(g.handicap, h.si);
      return {team: groups[state.group].findIndex(t => t.members.includes(g.name)), kind:"player", key:"player:"+g.name, label:g.name, sub: st>0 ? "Gets "+st+" stroke"+(st>1?"s":"")+" on this hole" : (st<0 ? "Gives back a stroke" : "No stroke here"), par:h.par, dots:st};
    });
  }
  function isHardest(i){ return holes[i].si === Math.min(...holes.slice(0,9).map(x => x.si)); }
  const savedVal = row => { const v = S.get(ROUND.id, row.key)[state.hole]; return v != null ? v : null; };
  const touchedVal = row => { const v = drafts()[row.key]; return v != null ? v : null; };
  const realVal = row => touchedVal(row) ?? savedVal(row);          // an actual entered score, or null
  const valueFor = row => realVal(row) ?? row.par;                   // what the screen shows (par until entered)
  const rowState = row => touchedVal(row) != null ? "touched" : (savedVal(row) != null ? "saved" : "default");
  const STATE_TXT = {touched:"Ready to save", saved:"Saved", default:"Not entered · tap the number to accept par"};
  // live look at the four-ball hole being entered; anyone not entered yet counts as par
  function liveHole(){
    const h = holes[state.hole], gl = groupPlayers(state.group), rows = currentRows();
    const gross = rows.map(valueFor);
    const fb = E.fourBall([h], gl, Object.fromEntries(gl.map((g, i) => [g.name, [gross[i]]])));
    return gl.map((g, i) => ({net: fb.net[i][0], pts: fb.perHole[0][i]}));
  }
  // ---- hole strip: which holes are complete / missing a team ----
  function holeStatus(g, i){
    const keys = i < 9 ? groups[g].map(t => "team:"+t.name) : groupPlayers(g).map(p => "player:"+p.name);
    const have = keys.filter(k => S.get(ROUND.id, k)[i] != null).length;
    const missing = i < 9 ? groups[g].filter(t => S.get(ROUND.id, "team:"+t.name)[i] == null).map(t => t.name)
      : groups[g].filter(t => t.members.some(m => S.get(ROUND.id, "player:"+m)[i] == null)).map(t => t.name);
    return {state: have === keys.length ? "done" : have === 0 ? "empty" : "partial", missing};
  }
  function renderStrip(){
    const g = state.group, st = holes.map((h, i) => holeStatus(g, i));
    const furthest = st.reduce((m, x, i) => x.state !== "empty" ? i : m, -1);
    const flag = i => i <= furthest && st[i].state !== "done";
    $("holeStrip").innerHTML = st.map((x, i) => {
      const cls = x.state === "done" ? "done" : flag(i) ? (x.state === "partial" ? "partial" : "skipped") : "todo";
      const label = `Hole ${i+1}: ` + (x.state === "done" ? "complete" : flag(i) ? (x.state === "partial" ? "missing " + x.missing.join(" and ") : "no scores yet, skipped?") : "not played yet");
      return `<button type="button" class="hs ${cls}${i===state.hole?" cur":""}" data-h="${i}" aria-label="${esc(label)}" ${i===state.hole?'aria-current="true"':""}>${i+1}</button>`;
    }).join("");
    const bad = st.map((x, i) => flag(i) ? {i, x} : null).filter(Boolean);
    $("missingNote").innerHTML = bad.length
      ? `<strong>Needs a score:</strong> ` + bad.map(b => `<button type="button" class="miss-link" data-h="${b.i}">Hole ${b.i+1}${b.x.state==="partial" ? " (" + esc(b.x.missing.join(" & ")) + ")" : ""}</button>`).join(" ")
      : "";
    $("missingNote").hidden = bad.length === 0;
  }
  function renderEntry(){
    rememberDevice();
    $("groupSel").value = state.group;
    renderStrip();
    const h = holes[state.hole];
    $("holeNum").textContent = "Hole " + (state.hole+1);
    $("holeMeta").textContent = `Par ${h.par} · Stroke index ${h.si} · ${state.hole<9 ? "Scramble (team score)" : "Four-ball (each golfer)"}`;
    $("prevHole").disabled = state.hole === 0;
    $("nextHole").disabled = state.hole === 17;
    const rows = currentRows(), live = state.hole >= 9 ? liveHole() : null;
    $("rows").innerHTML = rows.map((r, i) => {
      const st = rowState(r), v = valueFor(r);
      return `
      <div class="srow is-${st}" data-i="${i}">
        <div class="who">${esc(r.label)}<span class="sub">${r.dots>0?'<span class="dots" aria-hidden="true">'+"●".repeat(r.dots)+" </span>":""}${esc(r.sub)}</span><span class="state-tag">${STATE_TXT[st]}</span></div>
        <div class="entry-right">
          <div class="counter">
            <button type="button" class="step" data-d="-1" aria-label="One fewer stroke for ${esc(r.label)}">−</button>
            <button type="button" class="val" data-d="0" aria-label="${esc(r.label)}: ${v}. Tap to accept this score">${v}</button>
            <button type="button" class="step" data-d="1" aria-label="One more stroke for ${esc(r.label)}">+</button>
          </div>
          ${live?`<div class="result" aria-live="polite"><span>Net <strong>${live[i].net}</strong></span><span class="pts p${live[i].pts}">${live[i].pts + " pt" + (live[i].pts===1?"":"s")}</span></div>`:""}
        </div>
      </div>`; }).join("");
    const touched = rows.filter(r => touchedVal(r) != null);
    const tn = [...new Set(touched.map(r => groups[state.group][r.team].name))];
    const btn = $("saveHole");
    btn.disabled = touched.length === 0;
    btn.textContent = touched.length === 0 ? `Hole ${state.hole+1}: tap a score to enter it`
      : `Save hole ${state.hole+1} for ${tn.length === 2 ? "both teams" : tn[0]}`;
  }
  $("rows").addEventListener("click", e => {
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
    if(state.hole < 17) state.hole++;
    renderEntry();
  });
  $("prevHole").addEventListener("click", () => { state.hole = Math.max(0, state.hole-1); $("savedNote").textContent=""; renderEntry(); });
  $("nextHole").addEventListener("click", () => { state.hole = Math.min(17, state.hole+1); $("savedNote").textContent=""; renderEntry(); });
  const jump = e => { const b = e.target.closest("[data-h]"); if(!b) return; state.hole = +b.dataset.h; $("savedNote").textContent=""; renderEntry(); };
  $("holeStrip").addEventListener("click", jump); $("missingNote").addEventListener("click", jump);
  $("groupSel").addEventListener("change", e => { state.group = e.target.value; $("savedNote").textContent=""; renderEntry(); });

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
