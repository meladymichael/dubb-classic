/* Demo score store: saves to this browser (localStorage). The real version will write to the Google Sheet through a small Apps Script. */
(function(){
  const KEY = "dubb-live-demo-v1";
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch(e){ return {}; } };
  const save = d => localStorage.setItem(KEY, JSON.stringify(d));
  window.DubbStore = {
    get(round, key){ const d = load(); return (d[round] && d[round][key]) || Array(18).fill(null); },
    set(round, key, hole, value){ const d = load(); d[round] = d[round] || {}; const a = d[round][key] || Array(18).fill(null); a[hole] = value; d[round][key] = a; save(d); window.dispatchEvent(new Event("dubb-scores")); },
    all(round){ const d = load(); return d[round] || {}; },
    meta(k){ try { return (JSON.parse(localStorage.getItem(KEY+"-meta")) || {})[k]; } catch(e){ return undefined; } },
    setMeta(k, v){ let m = {}; try { m = JSON.parse(localStorage.getItem(KEY+"-meta")) || {}; } catch(e){} m[k] = v; localStorage.setItem(KEY+"-meta", JSON.stringify(m)); window.dispatchEvent(new Event("dubb-scores")); },
    // Tournament setup (golfers, handicaps, groups). Kept apart from scores so clearing demo scores never wipes it.
    setup(){ try { return JSON.parse(localStorage.getItem(KEY+"-setup")); } catch(e){ return null; } },
    setSetup(o){ localStorage.setItem(KEY+"-setup", JSON.stringify(o)); window.dispatchEvent(new Event("dubb-setup")); },
    clearSetup(){ localStorage.removeItem(KEY+"-setup"); window.dispatchEvent(new Event("dubb-setup")); },
    reset(){ localStorage.removeItem(KEY); localStorage.removeItem(KEY+"-meta"); window.dispatchEvent(new Event("dubb-scores")); }
  };
  window.addEventListener("storage", e => { if(e.key===KEY) window.dispatchEvent(new Event("dubb-scores")); if(e.key===KEY+"-setup") window.dispatchEvent(new Event("dubb-setup")); });
})();
