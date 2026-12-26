// Small HTML charts used across the site. HTML rather than scaled drawings, so the text stays readable on a phone.
const pctOf = (v, max) => max > 0 ? Math.max(0, Math.min(100, v / max * 100)) : 0;

// Horizontal bars: [{label, value, text, sub, lead}] - label and sub may hold links
function barList(rows, max){
  const top = max || Math.max(1, ...rows.map(r => r.value));
  return `<ol class="bars">${rows.map(r => `<li class="bar${r.lead ? " lead" : ""}">
    <span class="bar-label">${r.label}</span><strong class="bar-val">${r.text}</strong>
    <span class="bar-track" aria-hidden="true"><i style="width:${pctOf(r.value, top)}%"></i></span>
    ${r.sub ? `<span class="bar-sub">${r.sub}</span>` : ""}</li>`).join("")}</ol>`;
}

// Upright columns, for a handful of years: [{label, value, text, sub, lead}]
function columnChart(items){
  const top = Math.max(1, ...items.map(i => i.value));
  return `<ol class="cols">${items.map(i => `<li class="col${i.lead ? " lead" : ""}">
    <strong class="col-val">${i.text}</strong>
    <span class="col-track" aria-hidden="true"><i style="height:${pctOf(i.value, top)}%"></i></span>
    <span class="col-label">${i.label}</span>${i.sub ? `<span class="col-sub">${i.sub}</span>` : ""}</li>`).join("")}</ol>`;
}

// One bar split into parts that add up to a whole: parts = [{value, key}], labelled where there is room
function splitBar(parts, max, unit){
  return `<span class="split" style="width:${pctOf(parts.reduce((s, p) => s + p.value, 0), max)}%">${parts.filter(p => p.value > 0).map(p =>
    `<i class="pc ${p.key}" style="flex:${p.value} 1 0" title="${p.name}: ${p.value}${unit || ""}">${p.value / max >= .075 ? p.value + (unit || "") : ""}</i>`).join("")}</span>`;
}
const chartLegend = items => `<ul class="legend-row">${items.map(([key, name]) => `<li><i class="pc ${key}"></i>${name}</li>`).join("")}</ul>`;
