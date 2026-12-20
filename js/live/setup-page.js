(function(){
  const E = window.DubbEngine, S = window.DubbStore, D = window.DUBB_DEMO;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const shuffle = a => { a = a.slice(); for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const saved = S.setup();
  const st = {golfers: (saved && saved.golfers) || D.golfers.map(g => ({...g})), r1Groups: saved && saved.r1Groups, r2Groups: saved && saved.r2Groups};

  // Admin gate: viewing is open to anyone with the link; changing golfers, handicaps or groups needs the PIN.
  // The page ships to the browser, so this keeps people from editing by accident. It is not strong security.
  const PIN_HASH = "0985b889a1fe4f4e1fb925061ac6fb2247f10875f5fcbe63eec2ab55ed68970e";
  let admin = sessionStorage.getItem("dubb-admin") === "1";
  const sha = async t => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, "0")).join("");
  function renderAdmin(){
    $("suAdminMsg").textContent = admin ? "Admin unlocked. You can change golfers, handicaps and groups." : "Viewing only. Tap Admin to change golfers, handicaps or groups.";
    $("suAdminBtn").textContent = admin ? "Lock" : "Admin";
    $("suPinForm").hidden = true; $("suActions").hidden = !admin;
    document.getElementById("setupMain").classList.toggle("su-locked", !admin);
    renderRows(); renderPreview();
  }
  $("suAdminBtn").addEventListener("click", () => {
    if(admin){ admin = false; sessionStorage.removeItem("dubb-admin"); renderAdmin(); return; }
    $("suPinForm").hidden = !$("suPinForm").hidden; $("suPinErr").textContent = ""; if(!$("suPinForm").hidden) $("suPin").focus();
  });
  $("suPinForm").addEventListener("submit", async e => {
    e.preventDefault();
    if(await sha($("suPin").value.trim()) === PIN_HASH){ admin = true; sessionStorage.setItem("dubb-admin", "1"); $("suPin").value = ""; renderAdmin(); }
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
  const persist = () => { ensureGroups(); S.setSetup({golfers: st.golfers.map(g => ({name: g.name.trim(), handicap: g.handicap})), r1Groups: valid() ? st.r1Groups : null, r2Groups: valid() ? st.r2Groups : null}); };

  function renderRows(){
    $("suRows").innerHTML = st.golfers.map((g, i) => `<div class="su-row" data-i="${i}">
      <label>Name<input type="text" data-f="name" value="${esc(g.name)}" autocomplete="off" maxlength="30" ${admin ? "" : "readonly"}></label>
      <label>Handicap<input type="number" data-f="handicap" value="${Number.isFinite(g.handicap) ? g.handicap : ""}" inputmode="decimal" step="0.1" min="-10" max="54" ${admin ? "" : "readonly"}></label>
      ${admin ? `<button type="button" class="tool" data-rm="${i}" aria-label="Remove ${esc(g.name || "golfer")}">Remove</button>` : ""}</div>`).join("");
  }
  function renderPreview(){
    const ok = valid(), n = st.golfers.length;
    const names = new Set(), dup = st.golfers.some(g => { const k = g.name.trim(); if(!k) return false; if(names.has(k)) return true; names.add(k); return false; });
    $("suStatus").textContent = ok ? "8 golfers. Ready to play." : dup ? "Two golfers have the same name." : n !== 8 ? `${n} golfer${n === 1 ? "" : "s"} so far. The tournament needs exactly 8 (you have ${n < 8 ? 8 - n + " to add" : n - 8 + " too many"}).` : "Every golfer needs a name and a handicap.";
    $("suStatus").className = "su-status " + (ok ? "ok" : "warn");
    $("suPreview").hidden = !ok; if(!ok) return;
    const teams = E.makeScrambleTeams(st.golfers).map(m => ({members: m, name: m.join(" & "), hc: m.reduce((s, x) => s + st.golfers.find(g => g.name === x).handicap, 0)}));
    const hc = n => st.golfers.find(g => g.name === n).handicap;
    $("suPreviewBody").innerHTML = `
      <h3>Friday scramble teams</h3><p class="fig-sub">Lowest handicap with highest, next lowest with next highest, and so on. Set from the handicaps above.</p>
      <ul class="su-list">${teams.map(t => `<li><strong>${esc(t.name)}</strong> <span>${hc(t.members[0])} + ${hc(t.members[1])}</span></li>`).join("")}</ul>
      <h3>Friday groups ${admin ? '<button type="button" class="tool" id="drawR1">Draw again</button>' : ""}</h3>
      <ul class="su-list">${["A","B"].map(g => `<li><strong>Group ${g}</strong> <span>${st.r1Groups[g].map(i => esc(teams[i].name)).join(" · ")}</span></li>`).join("")}</ul>
      <h3>Saturday morning groups ${admin ? '<button type="button" class="tool" id="drawR2">Draw again</button>' : ""}</h3>
      <ul class="su-list">${["A","B"].map(g => `<li><strong>Group ${g}</strong> <span>${st.r2Groups[g].map(esc).join(" · ")}</span></li>`).join("")}</ul>
      <p class="fig-sub">Saturday afternoon and Sunday are set by the results, so nothing to enter for them.</p>`;
  }
  $("suRows").addEventListener("input", e => {
    if(!admin) return;
    const i = +e.target.closest(".su-row").dataset.i, f = e.target.dataset.f; if(!f) return;
    st.golfers[i][f] = f === "name" ? e.target.value : (e.target.value === "" ? NaN : parseFloat(e.target.value));
    persist(); renderPreview();
  });
  $("suRows").addEventListener("click", e => { const b = e.target.closest("button[data-rm]"); if(!b || !admin) return; st.golfers.splice(+b.dataset.rm, 1); persist(); renderRows(); renderPreview(); });
  $("suAdd").addEventListener("click", () => { if(!admin) return; st.golfers.push({name:"", handicap:NaN}); persist(); renderRows(); renderPreview(); const ins = $("suRows").querySelectorAll('input[data-f="name"]'); ins[ins.length - 1].focus(); });
  $("suDemo").addEventListener("click", () => { if(!admin) return; st.golfers = D.golfers.map(g => ({...g})); st.r1Groups = null; st.r2Groups = null; persist(); renderRows(); renderPreview(); });
  $("suPreview").addEventListener("click", e => {
    if(!admin) return;
    if(e.target.id === "drawR1"){ const o = shuffle([0,1,2,3]); st.r1Groups = {A:o.slice(0,2).sort(), B:o.slice(2).sort()}; persist(); renderPreview(); }
    if(e.target.id === "drawR2"){ const o = shuffle(st.golfers.map(g => g.name)); st.r2Groups = {A:o.slice(0,4), B:o.slice(4)}; persist(); renderPreview(); }
  });
  ensureGroups(); if(!saved) persist();
  renderAdmin();
})();
