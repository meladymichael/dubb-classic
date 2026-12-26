(function(){
  const E = window.DubbEngine, S = window.DubbStore, D = window.DUBB_DEMO;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const shuffle = a => { a = a.slice(); for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  let saved = S.setup();
  const st = {golfers: (saved && saved.golfers) || D.golfers.map(g => ({...g})), r1Groups: saved && saved.r1Groups, r2Groups: saved && saved.r2Groups,
    courses: (saved && saved.courses) || {}, added: (saved && saved.added) || [], strokes: (saved && saved.strokes) || {}};
  const ROUNDS = D.rounds, C = window.DubbCourses;
  const found = {};   // per round: what was typed and what came back
  let sheetCourses = null, newFor = null, pin = "";

  // Admin gate: viewing is open to anyone with the link; changing golfers, handicaps or groups needs the PIN.
  // The page ships to the browser, so this keeps people from editing by accident. It is not strong security.
  const PIN_HASH = "0985b889a1fe4f4e1fb925061ac6fb2247f10875f5fcbe63eec2ab55ed68970e";
  let admin = sessionStorage.getItem("dubb-admin") === "1";
  const sha = async t => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, "0")).join("");
  const canEdit = () => admin && !(window.DubbSync && DubbSync.enabled && !DubbSync.synced);
  function renderAdmin(){
    $("suAdminMsg").textContent = admin ? "Admin unlocked. You can change courses, golfers and groups." : "Viewing only. Tap Admin to change courses, golfers or groups.";
    $("suAdminBtn").textContent = admin ? "Lock" : "Admin";
    const wait = !!(window.DubbSync && DubbSync.enabled && !DubbSync.synced), edit = admin && !wait;
    if(wait) $("suAdminMsg").textContent = "Checking the Sheet for a saved setup. Editing opens once it answers.";
    $("suPinForm").hidden = true; $("suActions").hidden = !edit;
    document.getElementById("setupMain").classList.toggle("su-locked", !edit);
    document.getElementById("setupMain").classList.toggle("su-waiting", wait);
    renderCourses(); renderRows(); renderPreview(); renderSave();
  }
  $("suAdminBtn").addEventListener("click", () => {
    if(admin){ admin = false; sessionStorage.removeItem("dubb-admin"); renderAdmin(); return; }
    $("suPinForm").hidden = !$("suPinForm").hidden; $("suPinErr").textContent = ""; if(!$("suPinForm").hidden) $("suPin").focus();
  });
  $("suPinForm").addEventListener("submit", async e => {
    e.preventDefault();
    if(await sha($("suPin").value.trim()) === PIN_HASH){ pin = $("suPin").value.trim(); admin = true; sessionStorage.setItem("dubb-admin", "1"); $("suPin").value = ""; renderAdmin(); }
    else { $("suPinErr").textContent = "That PIN isn't right."; $("suPin").select(); }
  });
  const valid = () => st.golfers.length === 8 && st.golfers.every(g => g.name.trim() && Number.isFinite(g.handicap)) && new Set(st.golfers.map(g => g.name.trim())).size === 8;
  function ensureGroups(){
    if(!valid()){ return; }
    const names = st.golfers.map(g => g.name);
    if(!st.r1Groups || ![0,1,2,3].every(i => [...st.r1Groups.A, ...st.r1Groups.B].includes(i))) { const o = shuffle([0,1,2,3]); st.r1Groups = {A:o.slice(0,2).sort(), B:o.slice(2).sort()}; }
    const r2 = st.r2Groups, ok2 = r2 && r2.A && r2.B && [...r2.A, ...r2.B].length === 8 && [...r2.A, ...r2.B].every(n => names.includes(n));
    if(!ok2){ const o = shuffle(names); st.r2Groups = {A:o.slice(0,4), B:o.slice(4)}; }
  }
  const persist = () => { ensureGroups(); S.setSetup({golfers: st.golfers.map(g => ({name: g.name.trim(), handicap: g.handicap})), r1Groups: valid() ? st.r1Groups : null, r2Groups: valid() ? st.r2Groups : null, courses: st.courses, added: st.added, strokes: st.strokes}); renderSave(); };

  function renderRows(){
    $("suRows").innerHTML = st.golfers.map((g, i) => `<div class="su-row" data-i="${i}">
      <label>Name<input type="text" data-f="name" value="${esc(g.name)}" autocomplete="off" maxlength="30" ${canEdit() ? "" : "readonly"}></label>
      <label>Handicap<input type="number" data-f="handicap" value="${Number.isFinite(g.handicap) ? g.handicap : ""}" inputmode="decimal" step="0.1" min="-10" max="54" ${canEdit() ? "" : "readonly"}></label>
      ${canEdit() ? `<button type="button" class="tool" data-rm="${i}" aria-label="Remove ${esc(g.name || "golfer")}">Remove</button>` : ""}</div>`).join("");
  }
  function renderPreview(){
    const ok = valid(), n = st.golfers.length;
    const names = new Set(), dup = st.golfers.some(g => { const k = g.name.trim(); if(!k) return false; if(names.has(k)) return true; names.add(k); return false; });
    $("suStatus").textContent = !S.setup() ? "Nothing saved yet. The golfers shown are made-up examples." : ok ? "8 golfers. Ready to play." : dup ? "Two golfers have the same name." : n !== 8 ? `${n} golfer${n === 1 ? "" : "s"} so far. The tournament needs exactly 8 (you have ${n < 8 ? 8 - n + " to add" : n - 8 + " too many"}).` : "Every golfer needs a name and a handicap.";
    $("suStatus").className = "su-status " + (ok && S.setup() ? "ok" : "warn");
    $("suPreview").hidden = !ok; if(!ok) return;
    const teams = E.makeScrambleTeams(st.golfers).map(m => ({members: m, name: m.join(" & "), hc: m.reduce((s, x) => s + st.golfers.find(g => g.name === x).handicap, 0)}));
    const hc = n => st.golfers.find(g => g.name === n).handicap;
    $("suPreviewBody").innerHTML = `
      <h3>Friday scramble teams</h3><p class="fig-sub">Lowest handicap with highest, next lowest with next highest, and so on. Set from the handicaps above.</p>
      <ul class="su-list">${teams.map(t => `<li><strong>${esc(t.name)}</strong> <span>${hc(t.members[0])} + ${hc(t.members[1])}</span></li>`).join("")}</ul>
      <h3>Friday groups ${canEdit() ? '<button type="button" class="tool" id="drawR1">Draw at random</button>' : ""}</h3>
      ${picks("r1", st.r1Groups, teams.map((t, i) => [i, t.name]))}
      <h3>Saturday morning groups ${canEdit() ? '<button type="button" class="tool" id="drawR2">Draw at random</button>' : ""}</h3>
      ${picks("r2", st.r2Groups, st.golfers.map(g => [g.name, g.name]))}
      <p class="fig-sub">Saturday afternoon and Sunday are set by the results, so nothing to enter for them.</p>`;
  }
  function picks(round, grp, options){
    return `<div class="su-picks${round === "r1" ? " teams" : ""}">${["A","B"].map(g => `<fieldset><legend>Group ${g}</legend>${grp[g].map((v, k) => `<select data-pick="${round}" data-g="${g}" data-k="${k}" aria-label="Group ${g}, spot ${k + 1}" ${canEdit() ? "" : "disabled"}>${options.map(([val, label]) => `<option value="${esc(val)}" ${String(val) === String(v) ? "selected" : ""}>${esc(label)}</option>`).join("")}</select>`).join("")}</fieldset>`).join("")}</div>`;
  }
  $("suPreview").addEventListener("change", e => {
    const el = e.target.closest("select[data-pick]"); if(!el || !canEdit()) return;
    const {pick, g, k} = el.dataset, grp = pick === "r1" ? st.r1Groups : st.r2Groups, val = pick === "r1" ? +el.value : el.value, was = grp[g][+k];
    ["A","B"].forEach(x => { const i = grp[x].indexOf(val); if(i >= 0) grp[x][i] = was; });
    grp[g][+k] = val; persist(); renderPreview();
    const again = $("suPreview").querySelector(`select[data-pick="${pick}"][data-g="${g}"][data-k="${k}"]`); if(again) again.focus();
  });

  // ---------- courses: one per round ----------
  const allCourses = () => [...(sheetCourses || []), ...st.added.filter(a => !(sheetCourses || []).some(c => c.id === a.id))];
  function renderCourses(){
    const list = allCourses();
    const label = c => c.name + (c.tee ? " (" + c.tee + ")" : "");
    $("suCourses").innerHTML = ROUNDS.map(r => {
      const cur = st.courses[r.id], opts = cur && !list.some(c => c.id === cur.id) ? [cur, ...list] : list, off = canEdit() ? "" : "disabled", f = found[r.id] || {}, choosing = !!(f.matches && f.matches.length);
      return `<fieldset class="su-course" data-round="${r.id}"><legend>${esc(r.id)} · ${esc(r.day)}</legend>
        <form class="su-find" data-find="${r.id}"><input type="text" name="q" maxlength="80" placeholder="Course name" aria-label="Course name for ${esc(r.day)}" value="${esc(f.q || "")}" ${off}><button type="submit" class="tool" ${off}>Find</button></form>
        ${choosing ? `<ul class="su-matches" aria-label="Search results">${f.matches.map((m, i) => `<li><button type="button" data-match="${r.id}" data-i="${i}" ${off}><strong>${esc(m.name)}</strong><span>${esc([m.city, m.state].filter(Boolean).join(", "))}</span></button></li>`).join("")}</ul><button type="button" class="tool" data-cancel="${r.id}" ${off}>Cancel search</button>` : ""}
        <p class="su-note" role="status">${esc(f.msg || "")}</p>
        ${choosing ? "" : `<label>Or a course already saved<select data-course="${r.id}" ${off}><option value="">Not picked yet</option>${opts.map(c => `<option value="${esc(c.id)}" ${cur && cur.id === c.id ? "selected" : ""}>${esc(label(c))}</option>`).join("")}<option value="+new">Type in a scorecard…</option></select></label>
        ${cur ? `<p class="su-picked"><strong>${esc(cur.name)}</strong><br>${esc([cur.tee && cur.tee + " tees", cur.yards && cur.yards + " yds", cur.rating && "rating " + cur.rating, cur.slope && "slope " + cur.slope, "par " + cur.par].filter(Boolean).join(" · "))}</p>` : ""}
        ${cur && cur.tees && cur.tees.length > 1 ? `<label>Tees<select data-tee="${r.id}" ${off}>${cur.tees.map((t, i) => `<option value="${i}" ${t.tee === cur.tee ? "selected" : ""}>${esc(t.tee)} · ${esc(t.yards)} yds</option>`).join("")}</select></label>` : ""}`}
      </fieldset>`;
    }).join("");
    const n = ROUNDS.filter(r => st.courses[r.id]).length;
    $("suCourseStatus").textContent = sheetCourses === null ? "Loading past courses from the Sheet…" : `${n} of ${ROUNDS.length} rounds have a course.`;
  }
  const setCourse = (rid, c) => { if(c) st.courses[rid] = c; else delete st.courses[rid]; delete st.strokes[rid]; persist(); renderCourses(); };
  const note = (rid, msg) => { found[rid] = {...found[rid], msg}; renderCourses(); };
  function needPin(rid){ if(pin) return false; $("suPinForm").hidden = false; $("suPin").focus(); note(rid, "Type the PIN at the top, then try again."); return true; }
  $("suCourses").addEventListener("submit", async e => {
    e.preventDefault(); const form = e.target.closest("form[data-find]"); if(!form || !canEdit()) return;
    const rid = form.dataset.find, q = form.q.value.trim(); if(q.length < 3) return note(rid, "Type at least 3 letters.");
    found[rid] = {q}; if(needPin(rid)) return;
    note(rid, "Searching…");
    try{ const matches = await C.search(pin, q); found[rid] = {q, matches, msg: matches.length ? "" : "No course by that name. Try fewer words."}; }
    catch(err){ found[rid] = {q, msg: err.message || "Couldn't search. Check the signal."}; }
    renderCourses();
  });
  $("suCourses").addEventListener("click", async e => {
    if(!canEdit()) return;
    const cancel = e.target.closest("button[data-cancel]"), match = e.target.closest("button[data-match]");
    if(cancel){ found[cancel.dataset.cancel] = {}; return renderCourses(); }
    if(!match) return;
    const rid = match.dataset.match, m = found[rid].matches[+match.dataset.i]; if(!m || needPin(rid)) return;
    note(rid, "Getting the scorecard…");
    try{ const c = await C.find(pin, m); if(!c){ found[rid] = {q: found[rid].q, msg: "That course has no full scorecard on file. Type it in instead."}; return renderCourses(); }
      found[rid] = {msg: "Picked the tees closest to 6,000 yards."}; setCourse(rid, c); }
    catch(err){ note(rid, err.message || "Couldn't get the scorecard."); }
  });
  $("suCourses").addEventListener("change", e => {
    if(!canEdit()) return;
    const tee = e.target.closest("select[data-tee]");
    if(tee){ const rid = tee.dataset.tee, cur = st.courses[rid]; setCourse(rid, C.withTee(cur, cur.tees, cur.tees[+tee.value])); return; }
    const el = e.target.closest("select[data-course]"); if(!el) return;
    const rid = el.dataset.course;
    if(el.value === "+new"){ openNew(rid); el.value = st.courses[rid] ? st.courses[rid].id : ""; return; }
    const c = allCourses().find(x => x.id === el.value);
    found[rid] = {}; setCourse(rid, c);
  });
  function openNew(rid){
    newFor = rid;
    $("ncHoles").innerHTML = Array.from({length: 18}, (_, i) => `<tr><th scope="row">${i + 1}</th>
      <td><input type="number" inputmode="numeric" min="3" max="6" data-par="${i}" aria-label="Hole ${i + 1} par"></td>
      <td><input type="number" inputmode="numeric" min="1" max="18" data-si="${i}" aria-label="Hole ${i + 1} stroke index"></td></tr>`).join("");
    $("ncForm").reset(); $("ncErr").textContent = ""; $("ncForm").hidden = false; $("ncName").focus();
  }
  $("ncCancel").addEventListener("click", () => { $("ncForm").hidden = true; });
  $("ncForm").addEventListener("submit", e => {
    e.preventDefault(); if(!canEdit()) return;
    const v = id => $(id).value.trim(), num = id => v(id) === "" ? "" : Number(v(id));
    const holes = Array.from({length: 18}, (_, i) => ({par: Number($("ncForm").querySelector(`[data-par="${i}"]`).value), si: Number($("ncForm").querySelector(`[data-si="${i}"]`).value)}));
    const name = v("ncName"), id = name.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    if(!id){ $("ncErr").textContent = "Give the course a name."; return; }
    if(allCourses().some(c => c.id === id)){ $("ncErr").textContent = "That course is already in the list. Pick it there, or change the name."; return; }
    if(!C.complete(holes)){ $("ncErr").textContent = "Every hole needs a par (3 to 6) and a stroke index, using each number from 1 to 18 once."; return; }
    const c = {id, name, city: v("ncCity"), state: v("ncState"), tee: v("ncTee"), par: holes.reduce((a, h) => a + h.par, 0), rating: num("ncRating"), slope: num("ncSlope"), yards: num("ncYards"), holes};
    st.added.push(c); $("ncForm").hidden = true; setCourse(newFor, c);
  });

  // ---------- save to the Sheet's tabs ----------
  const exampleHandicaps = () => st.golfers.every(g => D.golfers.some(d => d.name === g.name && d.handicap === g.handicap));
  function renderSave(){
    const on = window.DubbSync && DubbSync.enabled;
    const why = !on ? "This is a practice copy, so saving to the Sheet is off here." : !canEdit() ? "Unlock with Admin to save to the Sheet."
      : !valid() ? "Needs exactly 8 golfers, each with a name and handicap." : exampleHandicaps() ? "These are still the example handicaps. Enter the real ones first." : "";
    $("suSave").disabled = !!why;
    $("suSaveMsg").textContent = why || "Writes golfers to Entries, groups to Groups, and courses to Rounds, Courses and Holes.";
    $("suSaveMsg").className = "su-status";
  }
  function sheetTables(){
    const tid = window.DubbTournament(), m = /^DUBB-(\d{4})$/.exec(tid), Y = m ? Number(m[1]) : tid;
    const teams = E.makeScrambleTeams(st.golfers).map(t => t.join(" & "));
    const picked = ROUNDS.filter(r => st.courses[r.id]), used = [...new Map(picked.map(r => [st.courses[r.id].id, st.courses[r.id]])).values()];
    const T = {
      "Entries": st.golfers.map(g => [Y, g.name.trim(), g.handicap, "Y"]),
      "Groups": [...["A","B"].flatMap((g, k) => st.r1Groups[g].map(i => [Y, "R1", k + 1, "", teams[i]])), ...["A","B"].flatMap((g, k) => st.r2Groups[g].map(n => [Y, "R2", k + 1, n, ""]))]
    };
    if(picked.length){
      T["Courses"] = used.map(c => [c.id, c.name, c.city, c.state, c.tee, c.par, c.rating, c.slope, c.yards]);
      T["Holes"] = used.flatMap(c => c.holes.map((h, i) => [c.id, i + 1, h.par, h.si]));
      T["Rounds"] = picked.map(r => [Y, r.id, "", st.courses[r.id].id]);
    }
    return {tournament: String(Y), tables: T};
  }
  $("suSave").addEventListener("click", async () => {
    if(!canEdit()) return;
    const say = (text, kind) => { $("suSaveMsg").textContent = text; $("suSaveMsg").className = "su-status " + (kind || ""); };
    // the PIN is only kept in memory, so after a reload it has to be typed once more
    if(!pin){ $("suPinForm").hidden = false; $("suPin").focus(); say("Type the PIN at the top, then tap Save again.", "warn"); return; }
    const out = sheetTables(); $("suSave").disabled = true; say("Saving…");
    try{
      const res = await fetch(window.DUBB_SHEET_URL, {method: "POST", headers: {"Content-Type": "text/plain;charset=utf-8"},
        body: JSON.stringify({key: pin, action: "finish", tournament: out.tournament, headers: window.DubbExport.HEADERS, tables: out.tables})});
      const j = await res.json();
      if(!j.ok) throw new Error(j.error || "The Sheet refused it.");
      say(`Saved to the Sheet for ${out.tournament}.`, "ok");
    }catch(e){ say("Not saved. " + (e.message || "Check the signal and try again."), "warn"); }
    $("suSave").disabled = false;
  });
  C.fromSheet().then(list => { sheetCourses = list; }, () => { sheetCourses = []; }).then(renderCourses);

  $("suRows").addEventListener("input", e => {
    if(!canEdit()) return;
    const i = +e.target.closest(".su-row").dataset.i, f = e.target.dataset.f; if(!f) return;
    const old = st.golfers[i].name;
    st.golfers[i][f] = f === "name" ? e.target.value : (e.target.value === "" ? NaN : parseFloat(e.target.value));
    if(f === "name" && st.r2Groups) ["A","B"].forEach(x => { const k = st.r2Groups[x].indexOf(old); if(k >= 0) st.r2Groups[x][k] = e.target.value; });
    persist(); renderPreview();
  });
  $("suRows").addEventListener("click", e => { const b = e.target.closest("button[data-rm]"); if(!b || !canEdit()) return; st.golfers.splice(+b.dataset.rm, 1); persist(); renderRows(); renderPreview(); });
  $("suAdd").addEventListener("click", () => { if(!canEdit()) return; st.golfers.push({name:"", handicap:NaN}); persist(); renderRows(); renderPreview(); const ins = $("suRows").querySelectorAll('input[data-f="name"]'); ins[ins.length - 1].focus(); });
  $("suDemo").addEventListener("click", () => { if(!canEdit()) return; st.golfers = D.golfers.map(g => ({...g})); st.r1Groups = null; st.r2Groups = null; persist(); renderRows(); renderPreview(); });
  $("suPreview").addEventListener("click", e => {
    if(!canEdit()) return;
    if(e.target.id === "drawR1"){ const o = shuffle([0,1,2,3]); st.r1Groups = {A:o.slice(0,2).sort(), B:o.slice(2).sort()}; persist(); renderPreview(); }
    if(e.target.id === "drawR2"){ const o = shuffle(st.golfers.map(g => g.name)); st.r2Groups = {A:o.slice(0,4), B:o.slice(4)}; persist(); renderPreview(); }
  });
  // Opening this page never saves anything: only an unlocked admin's own change does.
  // Before that, wait to hear what is already saved, so a new phone can't write over it with the demo golfers.
  const sync = window.DubbSync, tid = window.DubbTournament();
  const waiting = () => !!(sync && sync.enabled && !sync.synced);
  window.addEventListener("dubb-synced", () => { if($("setupMain").classList.contains("su-waiting")) renderAdmin(); });
  window.addEventListener("dubb-setup-remote", () => {
    saved = S.setup(); if(!saved) return;
    Object.assign(st, {golfers: saved.golfers, r1Groups: saved.r1Groups, r2Groups: saved.r2Groups, courses: saved.courses || {}, added: saved.added || [], strokes: saved.strokes || {}});
    ensureGroups(); renderAdmin();
  });

  const year = new Date().getFullYear();
  const names = [...new Set(["DUBB-" + year, "DUBB-" + (year + 1), window.DubbTournament.next, tid])].sort();
  $("suYear").innerHTML = names.map(n => `<option value="${esc(n)}" ${n === tid ? "selected" : ""}>${esc(n.replace("DUBB-", "DUBB "))}</option>`).join("");
  $("suYear").addEventListener("change", e => { location.search = "?tournament=" + encodeURIComponent(e.target.value); });
  const other = tid !== window.DubbTournament.next;
  if(other) $("suBack").href = "score.html?tournament=" + encodeURIComponent(tid);
  $("suYearNote").textContent = other ? "The scoring page only uses this one if you open it with the Live scoring link above." : "The scoring page uses this one automatically.";
  $("suBanner").textContent = sync && sync.enabled ? "Your changes are saved to the Google Sheet and reach every scoring phone." : "Practice copy. Changes stay in this browser only.";

  ensureGroups();
  renderAdmin();
})();
