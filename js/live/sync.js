/* Live sync: every phone scoring a round shares one set of scores through the Google Sheet.
   - saves what changed on this phone, fetches what changed on the others, every few seconds
   - keeps working offline: scores stay on the phone and go out when the signal is back
   - a scorer's phone also publishes the "Live Board" the website's Live Leaderboard reads
   Needs: window.DUBB_SHEET_URL (js/live/config.js) and the scorer PIN, asked once per phone. */
(function(){
  const URL_ = window.DUBB_SHEET_URL, S = window.DubbStore;
  const onScoring = /score\.html/.test(location.pathname);
  const q = new URLSearchParams(location.search);
  const TID = (q.get("tournament") || "").trim() || String(new Date().getFullYear());
  const PIN_KEY = "dubb-scorer-key", PUSHED_KEY = "dubb-sync-pushed", SINCE_KEY = "dubb-sync-since-" + TID;
  const API = { enabled: !!URL_, tournament: TID, state: "off", active: () => false };
  window.DubbSync = API;
  if(!URL_ || !S) return;

  const getPin = () => localStorage.getItem(PIN_KEY) || "";
  const pushed = () => { try { return JSON.parse(localStorage.getItem(PUSHED_KEY + "-" + TID)) || {}; } catch(e){ return {}; } };
  const setPushed = o => localStorage.setItem(PUSHED_KEY + "-" + TID, JSON.stringify(o));
  let boardFn = null, lastBoard = "", inFlight = false, timer = null, wantAgain = false, lastOkAt = 0;
  API.active = () => !!getPin() && API.state !== "badpin";
  API.setBoard = fn => { boardFn = fn; };

  // small status bar on the scoring page
  let bar = null;
  function ui(state, text){
    API.state = state;
    if(!onScoring) return;
    if(!bar){
      bar = document.createElement("div"); bar.className = "sync-bar"; bar.setAttribute("role", "status");
      const host = document.querySelector("main") || document.body; host.insertBefore(bar, host.firstChild);
      bar.addEventListener("click", e => { if(e.target.id === "syncPinGo") savePin(); });
      bar.addEventListener("keydown", e => { if(e.key === "Enter" && e.target.id === "syncPin") savePin(); });
    }
    bar.dataset.state = state;
    bar.innerHTML = state === "needpin" || state === "badpin"
      ? `<span class="sync-dot"></span><label for="syncPin">${state === "badpin" ? "That PIN was wrong. Try again" : "Enter the scorer PIN to share scores live"}</label><input id="syncPin" type="password" inputmode="numeric" autocomplete="off" aria-label="Scorer PIN"><button type="button" id="syncPinGo">Go live</button>`
      : `<span class="sync-dot"></span><span>${text}</span>`;
  }
  function savePin(){
    const v = (document.getElementById("syncPin") || {}).value || "";
    if(!v.trim()) return;
    localStorage.setItem(PIN_KEY, v.trim()); localStorage.removeItem(SINCE_KEY); ui("connecting", "Connecting…"); cycle();
  }

  async function cycle(){
    if(!getPin()) { ui("needpin"); return; }
    if(inFlight) { wantAgain = true; return; }
    inFlight = true; wantAgain = false;
    try{
      const sent = pushed(), dump = S.dump();
      const dirty = dump.filter(it => it.ts > (sent[it.k] || 0) && (onScoring || it.k === "u|setup"));
      let board = null;
      if(onScoring && boardFn){ try { const j = JSON.stringify(boardFn()); if(j !== lastBoard) board = j; } catch(e){ /* a half-built board is not worth failing the sync */ } }
      const since = Number(localStorage.getItem(SINCE_KEY)) || 0;
      const res = await fetch(URL_, { method: "POST", headers: {"Content-Type": "text/plain;charset=utf-8"},
        body: JSON.stringify({ action: "sync", key: getPin(), tournament: TID, items: dirty, since, board }) });
      const j = await res.json();
      if(!j.ok){
        if(/pin/i.test(j.error || "")){ localStorage.removeItem(PIN_KEY); ui("badpin"); return; }
        throw new Error(j.error || "sync failed");
      }
      dirty.forEach(it => { sent[it.k] = it.ts; }); setPushed(sent);
      if(board) lastBoard = board;
      let changed = false;
      (j.rows || []).forEach(r => { if(S.applyRemote(r, { applySetup: onScoring })) changed = true; });
      // anything we merged that the Sheet doesn't have yet goes out on the next round
      localStorage.setItem(SINCE_KEY, String(Math.max(0, (Number(j.now) || Date.now()) - 15000)));
      lastOkAt = Date.now();
      ui("live", `Live · shared with every phone · ${new Date().toLocaleTimeString([], {hour: "numeric", minute: "2-digit", second: "2-digit"})}`);
      if(changed) wantAgain = true;
    }catch(e){
      ui("offline", "Offline: scores are saved on this phone and will send when the signal is back");
    }finally{
      inFlight = false;
      if(wantAgain){ wantAgain = false; setTimeout(cycle, 600); }
    }
  }
  const soon = () => { clearTimeout(timer); timer = setTimeout(cycle, 900); };
  window.addEventListener("dubb-local-change", soon);
  window.addEventListener("online", cycle);
  document.addEventListener("visibilitychange", () => { if(document.visibilityState === "visible") cycle(); });
  setInterval(() => { if(document.visibilityState === "visible") cycle(); }, 6000);
  if(onScoring) ui(getPin() ? "connecting" : "needpin", "Connecting…");
  cycle();
})();
