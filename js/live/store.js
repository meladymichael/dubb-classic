/* Score store: saves to this phone (localStorage) and remembers when each piece last changed,
   so js/live/sync.js can share it with the other phones through the Google Sheet. */
(function(){
  // Scores are kept per tournament name in this browser, so a TEST- name always starts empty and test scores can never
  // follow you into the real tournament. (The tournament setup is shared on purpose: it is not a score.)
  const BASE = "dubb-live-demo-v1";
  const TID = (new URLSearchParams(location.search).get("tournament") || "").trim() || "DUBB-" + new Date().getFullYear();
  const KEY = "dubb-live-v2-" + TID;
  const SETUP_KEY = BASE + "-setup";
  const TSK = KEY + "-ts";                       // when each piece last changed on this phone: {"s|R1|player:Melady": ms, "m|chip:Ange": ms, "u|setup": ms}
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch(e){ return {}; } };
  const save = d => localStorage.setItem(KEY, JSON.stringify(d));
  const metaAll = () => { try { return JSON.parse(localStorage.getItem(KEY+"-meta")) || {}; } catch(e){ return {}; } };
  const tsAll = () => { try { return JSON.parse(localStorage.getItem(TSK)) || {}; } catch(e){ return {}; } };
  const touch = (k, at) => { const t = tsAll(); t[k] = at || Date.now(); localStorage.setItem(TSK, JSON.stringify(t)); window.dispatchEvent(new CustomEvent("dubb-local-change", {detail: k})); };
  const setTs = (k, at) => { const t = tsAll(); t[k] = at; localStorage.setItem(TSK, JSON.stringify(t)); };
  // A cleared score is kept as 0 inside the saved copy (never a real score), so the clear spreads to the other phones
  // instead of the old number coming back. Everything outside this file sees it as blank (null).
  const open = a => a.map(v => v === 0 ? null : v);
  window.DubbStore = {
    get(round, key){ const d = load(); return d[round] && d[round][key] ? open(d[round][key]) : Array(18).fill(null); },
    set(round, key, hole, value){ const d = load(); d[round] = d[round] || {}; const a = d[round][key] || Array(18).fill(null);
      if(value == null){ if(a[hole] == null || a[hole] === 0) return; value = 0; }   // clearing a score that was entered
      a[hole] = value; d[round][key] = a; save(d); touch("s|"+round+"|"+key); window.dispatchEvent(new Event("dubb-scores")); },
    all(round){ const d = load(), o = {}; Object.keys(d[round] || {}).forEach(k => { o[k] = open(d[round][k]); }); return o; },
    meta(k){ return metaAll()[k]; },
    setMeta(k, v){ const m = metaAll(); m[k] = v; localStorage.setItem(KEY+"-meta", JSON.stringify(m)); touch("m|"+k); window.dispatchEvent(new Event("dubb-scores")); },
    // Tournament setup (golfers, handicaps, groups). Kept apart from scores so clearing demo scores never wipes it.
    setup(){ try { return JSON.parse(localStorage.getItem(SETUP_KEY)); } catch(e){ return null; } },
    setSetup(o){ localStorage.setItem(SETUP_KEY, JSON.stringify(o)); touch("u|setup"); window.dispatchEvent(new Event("dubb-setup")); },
    clearSetup(){ localStorage.removeItem(SETUP_KEY); window.dispatchEvent(new Event("dubb-setup")); },
    reset(){ localStorage.removeItem(KEY); localStorage.removeItem(KEY+"-meta"); localStorage.removeItem(TSK); window.dispatchEvent(new Event("dubb-scores")); },

    // ---- used by the live sync (js/live/sync.js) ----
    ts: tsAll,
    // everything that can be shared, as {k, v, ts}
    dump(){
      const out = [], t = tsAll(), d = load(), m = metaAll(), su = localStorage.getItem(SETUP_KEY);
      Object.keys(d).forEach(r => Object.keys(d[r]).forEach(key => { const k = "s|"+r+"|"+key; out.push({k, v: JSON.stringify(d[r][key]), ts: t[k] || 0}); }));
      Object.keys(m).forEach(name => { const k = "m|"+name; out.push({k, v: JSON.stringify(m[name]), ts: t[k] || 0}); });
      if(su) out.push({k: "u|setup", v: su, ts: t["u|setup"] || 0});
      return out;
    },
    // take in one piece that came from another phone; returns true if this phone changed
    applyRemote(item, opts){
      const k = item.k, at = Number(item.ts) || 0, t = tsAll(), mine = t[k] || 0;
      if(k.startsWith("s|")){
        const [, round, ...rest] = k.split("|"), key = rest.join("|");
        let remote; try { remote = JSON.parse(item.v); } catch(e){ return false; }
        const d = load(); d[round] = d[round] || {};
        const local = d[round][key] || Array(18).fill(null), merged = window.DubbMerge(local, remote, mine, at);
        if(JSON.stringify(merged) === JSON.stringify(local)) { if(at > mine) setTs(k, at); return false; }
        d[round][key] = merged; save(d); setTs(k, Math.max(mine, at));
        window.dispatchEvent(new Event("dubb-scores")); return true;
      }
      if(k.startsWith("m|")){
        if(at <= mine) return false;
        let v; try { v = JSON.parse(item.v); } catch(e){ return false; }
        const m = metaAll(); if(JSON.stringify(m[k.slice(2)]) === JSON.stringify(v)) { setTs(k, at); return false; }
        m[k.slice(2)] = v; localStorage.setItem(KEY+"-meta", JSON.stringify(m)); setTs(k, at);
        window.dispatchEvent(new Event("dubb-scores")); return true;
      }
      if(k === "u|setup"){
        if(at <= mine || !(opts && opts.applySetup)) return false;
        if(localStorage.getItem(SETUP_KEY) === item.v) { setTs(k, at); return false; }
        localStorage.setItem(SETUP_KEY, item.v); setTs(k, at);
        window.dispatchEvent(new Event("dubb-setup")); return true;
      }
      return false;
    }
  };
  window.addEventListener("storage", e => { if(e.key===KEY) window.dispatchEvent(new Event("dubb-scores")); if(e.key===SETUP_KEY) window.dispatchEvent(new Event("dubb-setup")); });
})();
