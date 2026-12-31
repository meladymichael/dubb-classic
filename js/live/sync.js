/* Live sync: every phone scoring a round shares one set of scores through the Google Sheet.
   - saves what changed on this phone, fetches what changed on the others, every few seconds
   - keeps working offline: scores stay on the phone and go out when the signal is back
   - a scorer's phone also publishes the "Live Board" the website's Live Leaderboard reads
   Needs: window.DUBB_SHEET_URL (js/live/config.js). No PIN: live scoring can only touch the two Live tabs. */
(function(){
  const URL_ = window.DUBB_SHEET_URL, S = window.DubbStore;
  const onScoring = !!document.getElementById("saveHole");   // not the address: Netlify serves this page as /score
  const q = new URLSearchParams(location.search);
  const TID = window.DubbTournament();   // the real tournament; test with ?tournament=TEST-...
  const PUSHED_KEY = "dubb-sync-pushed", SINCE_KEY = "dubb-sync-since-" + TID;
  const API = { enabled: !!URL_, tournament: TID, state: "off", active: () => false };
  window.DubbSync = API;
  if(!URL_ || !S) return;
  const onSetup = !!document.getElementById("setupMain");
  // Safety: a page running on this computer (testing) only syncs when the address names a TEST- tournament,
  // so test scores can never land in the real year's scores.
  if(/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && !/^TEST-/i.test((q.get("tournament") || "").trim())){ API.enabled = false; return; }

  const pushed = () => { try { return JSON.parse(localStorage.getItem(PUSHED_KEY + "-" + TID)) || {}; } catch(e){ return {}; } };
  const setPushed = o => localStorage.setItem(PUSHED_KEY + "-" + TID, JSON.stringify(o));
  let boardFn = null, lastBoard = "", inFlight = false, timer = null, wantAgain = false, lastOkAt = 0;
  API.active = () => true;
  API.setBoard = fn => { boardFn = fn; };

  // small status bar on the scoring page
  let bar = null;
  function ui(state, text){
    API.state = state;
    if(!onScoring) return;
    if(!bar){
      bar = document.createElement("div"); bar.className = "sync-bar"; bar.setAttribute("role", "status");
      const host = document.querySelector("main") || document.body; host.insertBefore(bar, host.firstChild);
    }
    bar.dataset.state = state;
    bar.innerHTML = `<span class="sync-dot"></span><span>${text}</span>`;
  }

  async function cycle(){
    if(inFlight) { wantAgain = true; return; }
    inFlight = true; wantAgain = false;
    try{
      const sent = pushed(), dump = S.dump();
      const dirty = dump.filter(it => it.ts > (sent[it.k] || 0) && (onScoring || it.k === "u|setup"));
      let board = null;
      if(onScoring && boardFn){ try { const b = boardFn(), j = b && JSON.stringify(b); if(j && j !== lastBoard) board = j; } catch(e){ /* a half-built board is not worth failing the sync */ } }
      const since = Number(localStorage.getItem(SINCE_KEY)) || 0;
      const res = await fetch(URL_, { method: "POST", headers: {"Content-Type": "text/plain;charset=utf-8"},
        body: JSON.stringify({ action: "sync", tournament: TID, items: dirty, since, board }) });
      const j = await res.json();
      if(!j.ok){
        throw new Error(j.error || "sync failed");
      }
      dirty.forEach(it => { sent[it.k] = it.ts; }); setPushed(sent);
      if(board) lastBoard = board;
      let changed = false;
      (j.rows || []).forEach(r => { if(S.applyRemote(r, { applySetup: onScoring || onSetup })) changed = true; });
      // anything we merged that the Sheet doesn't have yet goes out on the next round
      localStorage.setItem(SINCE_KEY, String(Math.max(0, (Number(j.now) || Date.now()) - 15000)));
      lastOkAt = Date.now();
      API.synced = true; window.dispatchEvent(new Event("dubb-synced"));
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
  if(onScoring) ui("connecting", "Connecting…");
  cycle();
})();
