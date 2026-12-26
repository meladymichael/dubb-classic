// Views built from the hole-by-hole cards: a golfer's scoring, handicap and partners; a year's Sunday replay and scorecards.
// The numbers come from js/records-build.js. These are called by app.js, which owns the shared link helpers.
const signedToPar = (v, places = 0) => v === 0 ? "E" : (v > 0 ? "+" : "−") + Math.abs(v).toFixed(places);

function renderProfileInsights(name, year){
  const d = golferData[name], h = year === "all" ? d.holes : (d.byYear[year] || {}).holes;
  const scoring = document.getElementById("pScoringFig");
  scoring.hidden = !h;
  if(h){
    document.getElementById("pScoringTitle").textContent = `How ${name} Scores`;
    document.getElementById("pScoringSub").textContent = `${h.holes} holes, ${year === "all" ? "career" : year}. Gross scores, before handicap.`;
    // the whole field over the same years, to compare against
    const all = Object.values(golferData).map(g => year === "all" ? g.holes : (g.byYear[year] || {}).holes).filter(Boolean);
    const total = all.reduce((t, x) => t + x.holes, 0), field = f => all.reduce((t, x) => t + f(x) * x.holes, 0) / total;
    const names = [["under", "Birdie or better"], ["par", "Par"], ["bogey", "Bogey"], ["dbl", "Double or worse"]];
    const mix = (label, dist) => `<div class="mix-row"><span>${label}</span>${splitBar(dist.map((v, i) => ({value: Math.round(v), key: names[i][0], name: names[i][1]})), Math.max(100, dist.reduce((t, v) => t + Math.round(v), 0)), "%")}</div>`;
    const pars = [3, 4, 5].filter(n => h["par" + n] != null);
    const top = Math.max(...pars.flatMap(n => [h["par" + n], field(x => x["par" + n] ?? 0)]), .1);
    const parRow = n => {
      const avg = field(x => x["par" + n] ?? 0), diff = h["par" + n] - avg;
      return `<li class="bar"><span class="bar-label">Par ${n}s</span><strong class="bar-val">${signedToPar(h["par" + n], 2)}</strong>
        <span class="bar-track has-mark" aria-hidden="true"><i style="width:${pctOf(h["par" + n], top)}%"></i><b style="left:${pctOf(avg, top)}%"></b></span>
        <span class="bar-sub">Field ${signedToPar(+avg.toFixed(2), 2)} · ${Math.abs(diff) < .005 ? "level with the field" : Math.abs(diff).toFixed(2) + (diff < 0 ? " better" : " worse")}</span></li>`;
    };
    document.getElementById("pScoring").innerHTML = chartLegend(names) + mix(name, h.dist) + mix("Field", [0, 1, 2, 3].map(i => field(x => x.dist[i]))) +
      `<h4 class="chart-h">Average over par <small>the line marks the field, shorter is better</small></h4><ol class="bars">${pars.map(parRow).join("")}</ol>` +
      `<p class="chart-note">Longest run of pars or better: <strong>${h.streak} hole${h.streak === 1 ? "" : "s"}</strong></p>`;
  }

  const hcp = d.handicaps, fig = document.getElementById("pHandicapFig");
  fig.hidden = !hcp.length;
  if(hcp.length){
    const change = +(hcp[hcp.length - 1].index - hcp[0].index).toFixed(1);
    document.getElementById("pHandicapSub").textContent = (hcp.length < 2 || !change ? "Handicap index each tournament." :
      `${change < 0 ? "Down" : "Up"} ${Math.abs(change)} since ${hcp[0].year}.`) + (hcp.some(x => x.estimate) ? " * marks an estimate." : "");
    document.getElementById("pHandicap").innerHTML = columnChart(hcp.map(x => ({label: x.year, value: x.index, text: x.index + (x.estimate ? "*" : "")})));
  }

  const partners = d.partners, pf = document.getElementById("pPartnersFig");
  pf.hidden = !partners.length;
  if(partners.length){
    const names = [...new Set(partners.map(p => p.partner))];
    document.getElementById("pPartners").innerHTML = names.map(n => `<div class="partner"><div class="partner-name">${golferLinkHtml(n)}</div><ul>` +
      partners.filter(p => p.partner === n).map(p => `<li>${yearLinkHtml(p.year)}<span>${ordinal(p.place)}${p.toPar == null ? "" : `, ${signedToPar(p.toPar)}`}</span></li>`).join("") +
      `</ul></div>`).join("");
  }
}

// ---------- Sunday, hole by hole ----------
const replayState = {year: null, hole: 18, pick: null};

function drawReplay(){
  const field = replay[replayState.year], box = document.getElementById("replayChart"), W = box.clientWidth;
  if(!field) return;
  const n = replayState.hole, pick = replayState.pick;

  // standings after the chosen hole; at 18 the recorded finish settles ties
  const order = field.slice().sort((a, b) => a.run[n] - b.run[n] || a.place - b.place);
  document.getElementById("replayWhen").textContent = n === 0 ? "Starting strokes" : n === 18 ? "Final" : `After hole ${n}`;
  document.getElementById("replayHole").value = n;
  document.getElementById("replayBoard").innerHTML = order.map(p => {
    const rank = n === 18 ? p.place : 1 + order.filter(o => o.run[n] < p.run[n]).length;
    const tied = n !== 18 && order.filter(o => o.run[n] === p.run[n]).length > 1;
    return `<li><button type="button" data-golfer="${p.name}" aria-pressed="${p.name === pick}"><span class="rk">${tied ? "T" : ""}${rank}</span><span>${p.name}</span><strong>${signedToPar(p.run[n])}</strong></button></li>`;
  }).join("");

  if(!W) return;                                  // the tab is hidden; the resize observer draws it when it shows
  const H = W < 520 ? 240 : 320, L = 34, R = 12, T = 12, B = 26;
  const all = field.flatMap(p => p.run), lo = Math.min(...all), hi = Math.max(...all);
  const x = i => L + i / 18 * (W - L - R), y = v => T + (v - lo) / ((hi - lo) || 1) * (H - T - B);     // lowest score at the top
  const step = hi - lo > 24 ? 10 : 5, ticks = [];
  for(let v = Math.ceil(lo / step) * step; v <= hi; v += step) ticks.push(v);
  const path = p => p.run.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("");
  const chosen = field.find(p => p.name === pick);
  box.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="Sunday ${replayState.year}, hole by hole, ${pick} highlighted">` +
    ticks.map(v => `<line class="rp-grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="rp-tick" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${signedToPar(v)}</text>`).join("") +
    [0, 3, 6, 9, 12, 15, 18].map(i => `<text class="rp-tick" x="${x(i)}" y="${H - 6}" text-anchor="${i === 0 ? "start" : i === 18 ? "end" : "middle"}">${i || "Start"}</text>`).join("") +
    `<line class="rp-now" x1="${x(n)}" x2="${x(n)}" y1="${T}" y2="${H - B}"/>` +
    field.filter(p => p !== chosen).map(p => `<path class="rp-line" d="${path(p)}"/>`).join("") +
    (chosen ? `<path class="rp-line rp-pick" d="${path(chosen)}"/><circle class="rp-dot" cx="${x(n)}" cy="${y(chosen.run[n])}" r="5"/>` : "") + `</svg>`;
}

function renderReplay(year){
  const fig = document.getElementById("replayFig"), field = replay[year];
  fig.hidden = !field;
  if(!field) return;
  if(replayState.year !== year) Object.assign(replayState, {year, hole: 18, pick: recapData[year].champion});
  const seed = recapData[year].championSeed, champ = recapData[year].champion;
  // a tie for first after 18 is settled by a one-hole playoff
  const tied = field.filter(p => p.total === field[0].total);
  document.getElementById("replaySub").textContent = `Starting strokes plus net score on each hole.` +
    (tied.length > 1 ? ` ${tied.map(p => p.name).join(" and ")} tied at ${signedToPar(field[0].total)}; ${champ} won the playoff.` : "") +
    (seed ? ` ${champ} went into Moving Day as the ${ordinal(seed)} seed.` : "");
  drawReplay();
}

// ---------- scorecards ----------
function scorecardTable(cards, first){
  const holes = [...Array(9)].map((_, i) => first + i);
  const sum = a => a.every(v => v != null) ? a.reduce((s, v) => s + v, 0) : "—";
  const cell = (v, par) => v == null ? `<td>—</td>` : `<td><span class="${v < par ? "sc-under" : v - par >= 2 ? "sc-over" : ""}">${v}</span></td>`;
  const half = c => holes.map(h => c.scores[h]);
  const pars = holes.map(h => cards[0].pars[h]);
  return `<div class="tbl-scroll"><table class="sc"><thead><tr><th scope="col">Hole</th>${holes.map(h => `<th scope="col">${h + 1}</th>`).join("")}<th scope="col">${first ? "In" : "Out"}</th></tr></thead><tbody>` +
    `<tr class="sc-par"><th scope="row">Par</th>${pars.map(p => `<td>${p ?? "—"}</td>`).join("")}<td>${sum(pars)}</td></tr>` +
    cards.map(c => `<tr><th scope="row">${c.golfer ? golferLinkHtml(c.golfer) : c.team.replace("&", "&amp;")}</th>${half(c).map((v, i) => cell(v, pars[i])).join("")}<td class="sc-sum">${sum(half(c))}</td></tr>`).join("") +
    `</tbody></table></div>`;
}

function renderScorecards(year){
  const fig = document.getElementById("cardsFig");
  const mine = cards.filter(c => c.year === year);
  fig.hidden = !mine.length;
  const label = {R1: "Round 1", R2: "Round 2", R3: "Round 3", R4: "Championship"};
  document.getElementById("recapCards").innerHTML = ["R1", "R2", "R3", "R4"].map(rid => {
    const list = mine.filter(c => c.rid === rid);
    if(!list.length) return "";
    const nine = (first, team) => list.filter(c => !c.golfer === team && c.scores.slice(first, first + 9).some(v => v != null))
      .sort((a, b) => (a.golfer || a.team).localeCompare(b.golfer || b.team));
    const block = (first, team, title) => { const set = nine(first, team); return set.length ? (title ? `<h4>${title}</h4>` : "") + scorecardTable(set, first) : ""; };
    const body = rid === "R1" ? block(0, true, "Front 9: scramble") + block(0, false, "Front 9") + block(9, false, "Back 9: four-ball") : block(0, false) + block(9, false);
    return `<details class="sc-round"><summary>${label[rid]} <span>${courseLinkHtml(list[0].course).replace(/<[^>]+>/g, "")}</span></summary>${body}</details>`;
  }).join("");
}

function renderRecapInsights(year){
  renderReplay(year);
  renderScorecards(year);
}

document.addEventListener("DOMContentLoaded", () => {
  const slider = document.getElementById("replayHole");
  if(!slider) return;
  slider.addEventListener("input", () => { replayState.hole = Number(slider.value); drawReplay(); });
  document.getElementById("replayBoard").addEventListener("click", e => {
    const b = e.target.closest("button[data-golfer]");
    if(!b) return;
    replayState.pick = b.dataset.golfer;
    drawReplay();
    document.querySelector(`#replayBoard button[data-golfer="${replayState.pick}"]`).focus();
  });
  new ResizeObserver(() => drawReplay()).observe(document.getElementById("replayChart"));
});
