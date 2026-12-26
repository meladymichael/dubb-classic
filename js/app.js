function matchupRecordsFor(name, year){
  const records = {};
  matchResultsData.filter(m=>!year || String(m.year)===year).forEach(m=>{
    let opp = null, won = null;
    if(m.p1===name){ opp = m.p2; won = (m.winner===name); }
    else if(m.p2===name){ opp = m.p1; won = (m.winner===name); }
    if(opp){
      if(!records[opp]) records[opp] = {wins:0, losses:0};
      if(won) records[opp].wins++; else records[opp].losses++;
    }
  });
  return Object.keys(records).map(opp=>{
    const r = records[opp], total = r.wins + r.losses;
    return {opp, wins:r.wins, losses:r.losses, total, pct: total ? (r.wins/total*100) : 0};
  }).sort((a,b)=> b.pct-a.pct || b.total-a.total || a.opp.localeCompare(b.opp));
}
// career results by format, for the profile's "Results" panel — each format pairs a win/top-3 count
// with that format's average finish, career-wide (independent of the profile's All-Time/year filter)
function avgOf(arr){ return arr.length ? arr.reduce((s,v)=>s+v,0)/arr.length : null; }
function careerResultsFor(name){
  const years = Object.keys(recapData);

  const standings = [];
  years.forEach(y=>{
    const f = recapData[y].field && recapData[y].field.find(x=>x.name===name);
    if(f && f.standing!=null) standings.push(f.standing);
  });
  const top3 = {count: standings.filter(s=>s<=3).length, avg: avgOf(standings)};

  const scramblePlaces = [];
  years.forEach(y=>{
    const f = recapData[y].scramble && recapData[y].scramble.find(x=>x.name===name);
    if(f) scramblePlaces.push(f.place);
  });
  const scramble = {count: scramblePlaces.filter(p=>p===1).length, avg: avgOf(scramblePlaces)};

  const fourballPlaces = [];
  years.forEach(y=>{
    const f = recapData[y].fourball && recapData[y].fourball.find(x=>x.name===name);
    if(f) fourballPlaces.push(f.place);
  });
  const fourball = {count: fourballPlaces.filter(p=>p===1).length, avg: avgOf(fourballPlaces)};

  const pointsPlaces = [];
  years.forEach(y=>{
    const f = recapData[y].points && recapData[y].points.find(x=>x.name===name);
    if(f) pointsPlaces.push(f.place);
  });
  const points = {count: pointsPlaces.filter(p=>p===1).length, avg: avgOf(pointsPlaces)};

  let mpWins=0, mpLosses=0;
  matchResultsData.forEach(m=>{
    if(m.p1===name || m.p2===name){
      if(m.winner===name) mpWins++; else mpLosses++;
    }
  });
  const mpTotal = mpWins+mpLosses;
  const matchplay = {wins:mpWins, losses:mpLosses, pct: mpTotal ? Math.round(mpWins/mpTotal*100) : null};

  return {top3, scramble, fourball, points, matchplay};
}

// ---------- shared helpers: link any golfer name / year to their profile or recap ----------
const KNOWN_GOLFERS = new Set(Object.keys(golferData));
function golferLinkHtml(name){
  return `<button type="button" class="golfer-link" data-name="${name}">${name}</button>`;
}
function yearLinkHtml(yr){
  return `<button type="button" class="year-link" data-year="${yr}">${yr}</button>`;
}
function courseLinkHtml(course){
  // only courses with individually-scored rounds get a profile (courseDetail); a scramble-only host has none
  const safe = String(course).replace(/[&<>"]/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  if(!courseDetail[course]) return safe;
  return `<button type="button" class="course-link" data-course="${safe}">${safe}</button>`;
}
// turns "Name · rest" or "Name1 &amp; Name2 · rest" (or a bare "Name" / "Name1 &amp; Name2") into the same
// string with each recognized golfer name swapped for a clickable link; strings that don't start with a
// known name (e.g. "None") are returned unchanged.
function linkifyGolferMention(str){
  if(str==null) return str;
  const dotIdx = str.indexOf(" · ");
  const namePart = dotIdx===-1 ? str : str.slice(0, dotIdx);
  const rest = dotIdx===-1 ? "" : str.slice(dotIdx);
  const names = namePart.split(" &amp; ");
  if(names.length && names.every(n=>KNOWN_GOLFERS.has(n))){
    return names.map(golferLinkHtml).join(" &amp; ") + rest;
  }
  return str;
}
// one delegated handler covers every .golfer-link / .year-link / .course-link anywhere on the page, present now or rendered later
document.addEventListener("click", (e)=>{
  const gl = e.target.closest(".golfer-link");
  if(gl){ location.hash = "profile-"+encodeURIComponent(gl.dataset.name); return; }
  const yl = e.target.closest(".year-link");
  if(yl){ selectTab("recap"); renderRecap(yl.dataset.year); return; }
  const cl = e.target.closest(".course-link");
  if(cl){ location.hash = "course-"+encodeURIComponent(cl.dataset.course); return; }
});

// ---------- photo lightbox ----------
const TROPHY = '<svg class="trophy" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v2h3v3a4 4 0 0 1-4 4h-.3A5 5 0 0 1 13 14.9V17h3v2H8v-2h3v-2.1A5 5 0 0 1 8.3 12H8a4 4 0 0 1-4-4V5h3V3Zm-1 4v1a2 2 0 0 0 1 1.7V7H6Zm12 0h-1v2.7A2 2 0 0 0 18 8V7Z"/></svg>';
const trophies = n => TROPHY.repeat(n);
const photoLightbox = document.getElementById("photoLightbox");
const lbImg = document.getElementById("lbImg");
const lbCaption = document.getElementById("lbCaption");
let lbReturnFocus = null;
function openPhotoLightbox(src, caption, returnEl){
  if(!src) return;
  lbImg.src = src;
  lbImg.alt = caption ? `${caption} player photo` : "Player photo";
  lbCaption.textContent = caption || "";
  photoLightbox.hidden = false;
  lbReturnFocus = returnEl || null;
  document.getElementById("lbClose").focus();
}
function closePhotoLightbox(){
  photoLightbox.hidden = true;
  lbImg.src = "";
  if(lbReturnFocus){ lbReturnFocus.focus(); lbReturnFocus = null; }
}
document.getElementById("lbClose").addEventListener("click", closePhotoLightbox);
photoLightbox.addEventListener("click", (e)=>{ if(e.target===photoLightbox) closePhotoLightbox(); });
document.addEventListener("keydown", (e)=>{
  if(e.key==="Escape" && !photoLightbox.hidden) closePhotoLightbox();
});
document.addEventListener("click", (e)=>{
  const card = e.target.closest(".p-card.has-photo");
  if(!card) return;
  const img = card.querySelector("img");
  if(!img) return;
  openPhotoLightbox(img.src, currentProfile, card);
});
document.addEventListener("keydown", (e)=>{
  if(e.key!=="Enter" && e.key!==" ") return;
  const card = e.target.closest && e.target.closest(".p-card.has-photo");
  if(!card) return;
  e.preventDefault();
  const img = card.querySelector("img");
  if(img) openPhotoLightbox(img.src, currentProfile, card);
});

// ---------- drill-through data (Raw Data / Supplementary by Year) ----------
// "rounds" below counts times the group played that course (one shared round = one, regardless of how many
// golfers posted a score, and two 9-hole rounds at the same course in the same year count as one) — not the
// number of individual scorecards (that count is avgNtp/avgGtp's sample size, computed separately from roundsData).

const US_MAP={"ak":{l:"Alaska",d:"M456.2,521.8L453.2,671.8L461.0,673.7L467.8,671.3L467.0,675.3L479.3,688.2L480.6,693.1L487.2,689.1L489.0,682.2L495.4,679.1L497.1,680.6L499.8,686.6L512.6,699.2L527.2,725.4L542.4,731.8L543.7,743.0L539.9,751.2L537.5,750.9L535.4,745.9L537.7,743.3L534.3,732.2L528.4,735.9L527.1,741.0L525.6,740.2L527.5,731.7L529.9,730.8L524.5,728.1L518.5,719.1L513.2,717.7L511.3,710.7L515.6,711.6L512.0,707.9L514.7,707.0L510.5,707.8L507.9,704.5L508.7,697.7L506.4,702.1L501.7,699.1L496.5,684.7L499.4,702.3L492.9,700.2L491.5,693.9L493.2,692.7L490.6,690.5L490.1,694.8L484.0,691.1L483.6,693.3L491.6,699.4L487.4,702.7L472.2,689.1L462.4,683.6L464.5,677.1L466.2,682.4L468.4,679.0L465.1,676.3L457.5,680.8L449.9,677.7L450.0,674.4L448.0,676.6L438.3,674.4L429.1,675.2L423.7,670.0L425.6,665.0L421.1,669.1L416.3,667.3L418.2,664.7L411.6,663.0L411.8,658.1L414.2,657.3L402.0,659.7L403.5,654.8L397.0,660.2L399.0,662.7L395.8,665.3L400.9,665.8L396.6,673.0L389.5,670.4L387.3,675.3L386.7,673.0L376.1,681.9L369.8,682.0L369.1,678.9L376.3,673.9L373.0,675.4L370.2,672.9L375.9,659.2L383.3,655.5L393.2,659.0L386.4,653.6L391.6,649.1L374.7,655.1L366.1,664.9L362.5,663.9L364.6,668.8L360.1,670.5L360.7,672.6L356.3,672.9L351.1,679.6L356.4,683.5L355.8,686.5L348.1,692.1L348.0,694.3L341.7,695.4L328.7,703.0L326.2,707.8L310.2,713.3L308.7,714.8L310.5,717.0L297.5,722.7L297.3,719.4L282.6,723.1L282.6,720.9L284.7,721.0L282.4,719.2L276.1,724.9L273.2,725.6L272.0,722.3L270.7,725.8L267.3,723.9L264.6,726.6L266.2,722.7L281.9,714.8L286.2,714.2L288.6,715.2L288.6,718.8L289.7,717.4L292.9,719.1L291.6,715.7L294.5,711.7L307.5,706.0L309.1,707.7L313.5,701.0L318.0,698.4L320.9,699.4L321.4,691.1L325.1,689.7L323.2,685.8L328.4,682.0L330.8,676.4L327.5,679.7L318.6,681.9L317.0,677.9L318.1,675.9L320.6,676.7L318.4,674.5L315.1,675.6L312.1,683.8L308.3,675.1L306.1,676.0L303.5,671.8L294.6,675.5L288.5,674.4L292.3,673.0L294.1,668.5L291.7,667.4L294.5,661.2L292.7,649.8L297.7,644.6L290.8,649.5L290.5,653.8L281.6,654.4L272.4,640.0L277.9,636.0L280.9,638.8L279.8,641.4L283.2,639.6L284.4,642.7L287.3,640.8L284.2,638.4L286.7,638.4L285.8,637.0L283.6,638.1L275.9,634.8L278.4,632.7L276.2,629.4L273.4,631.3L273.3,624.3L271.2,623.5L274.3,622.0L272.9,619.9L276.4,619.9L276.8,616.3L282.0,611.8L285.1,612.3L286.6,605.9L290.0,605.0L290.6,602.2L293.9,602.6L294.3,606.4L297.6,606.8L306.4,601.3L314.5,603.0L317.7,599.5L317.9,592.5L315.2,588.9L320.7,584.9L319.5,581.8L314.9,582.5L306.2,587.5L304.8,582.5L304.2,586.1L301.1,582.6L292.2,582.3L285.1,578.0L282.8,567.7L288.3,567.3L281.0,562.7L277.8,557.6L290.9,553.5L295.6,555.2L295.6,552.0L305.1,550.2L310.2,551.9L308.6,551.4L306.1,556.8L307.7,559.5L318.7,563.1L322.7,560.1L325.0,562.2L325.0,559.8L320.3,557.3L318.0,550.1L319.7,548.1L322.5,557.1L328.2,559.9L331.4,558.4L328.0,554.9L323.2,555.0L321.8,552.9L324.0,548.0L313.1,543.7L311.7,534.7L299.4,518.0L302.1,517.7L305.4,510.6L319.7,512.2L336.7,493.9L334.9,496.4L341.6,495.6L347.7,492.0L347.9,497.6L349.0,494.0L351.5,494.1L348.1,491.3L350.9,489.3L361.0,490.2L370.9,482.4L374.9,488.3L371.1,491.0L371.8,492.6L377.1,489.1L381.6,495.1L391.4,495.2L391.3,499.8L394.7,501.3L393.5,503.0L408.9,504.1L417.4,509.9L428.2,511.8L431.7,514.6L443.3,513.4L456.2,521.8ZM293.1,552.8L295.4,551.8L293.1,552.8ZM245.5,580.4L253.4,582.6L261.2,593.1L257.0,592.4L253.8,594.8L248.5,584.8L242.8,584.3L244.0,578.8L245.5,580.4ZM401.6,660.8L400.4,659.2L401.6,660.8ZM219.3,623.3L222.0,626.9L219.3,623.3ZM370.1,664.2L370.9,662.1L370.1,664.2ZM403.1,666.7L401.7,670.7L403.1,666.7ZM412.6,667.5L414.7,668.3L410.6,670.1L410.2,668.0L412.6,667.5ZM422.1,669.9L422.1,669.9ZM266.1,640.7L268.7,642.6L268.0,648.7L263.2,649.6L255.9,640.3L266.1,640.7ZM401.6,676.3L407.0,668.4L407.8,670.1L401.6,676.3ZM399.7,672.3L397.8,672.3L399.7,672.3ZM425.8,678.1L428.5,675.2L425.8,678.1ZM297.6,677.7L296.3,676.0L300.0,674.9L297.6,677.7ZM362.5,691.8L363.5,689.9L362.5,691.8ZM362.8,693.7L366.1,695.0L364.7,697.0L363.7,695.5L358.0,698.5L354.6,696.6L359.8,694.5L359.6,692.4L362.8,693.7ZM502.7,703.4L506.2,703.5L509.9,711.0L505.7,705.2L509.5,715.2L504.8,720.1L500.6,701.0L502.7,703.4ZM505.5,702.3L502.8,701.2L505.5,702.3ZM494.3,702.6L495.4,706.3L497.4,704.2L500.6,705.7L500.6,708.7L497.7,709.6L500.6,710.1L501.1,713.7L496.0,711.2L495.1,714.9L493.3,714.5L487.8,706.9L489.6,703.1L491.1,704.9L494.3,702.6ZM357.8,701.1L361.5,701.7L362.7,705.6L356.7,705.9L358.5,708.4L349.4,711.5L346.3,715.1L348.7,712.3L345.5,709.5L344.2,712.6L342.8,704.4L347.8,702.2L350.3,707.8L350.4,699.4L352.9,701.8L356.1,698.6L357.8,701.1ZM355.2,700.3L353.2,698.4L355.2,700.3ZM500.9,715.7L504.2,724.9L504.1,732.4L502.1,725.6L498.4,723.7L499.3,720.6L497.1,717.3L494.3,721.0L497.0,713.1L500.9,715.7ZM221.1,676.6L219.4,675.7L221.1,676.6ZM355.4,711.3L352.2,711.9L353.3,710.1L355.4,711.3ZM514.2,720.1L517.2,721.0L517.8,724.8L514.6,722.7L516.4,727.1L513.7,728.4L509.2,720.4L514.2,720.1ZM509.2,722.8L511.5,725.5L510.2,733.4L508.2,734.2L508.8,728.6L506.1,723.0L509.2,722.8ZM519.7,726.9L518.6,722.9L521.1,726.0L519.7,726.9ZM221.4,685.4L223.4,686.7L221.4,685.4ZM344.2,718.7L345.3,717.6L344.2,718.7ZM340.2,719.2L342.4,717.2L340.2,719.2ZM525.4,732.6L524.1,735.4L520.9,733.4L522.8,727.0L525.4,732.6ZM519.7,731.0L517.5,729.8L518.5,728.0L520.8,728.5L519.7,731.0ZM513.2,730.1L516.2,730.2L525.6,741.9L522.6,740.5L521.8,742.3L527.6,745.8L527.4,753.1L517.9,744.7L518.3,740.8L512.8,738.3L516.3,736.1L515.1,734.5L512.1,735.7L513.2,730.1ZM535.5,741.0L534.2,745.3L531.7,742.5L529.4,746.3L529.7,736.4L532.8,734.4L535.5,741.0ZM331.4,726.9L331.5,725.4L331.4,726.9ZM516.1,741.7L513.4,745.9L512.5,742.6L516.1,741.7ZM288.1,725.4L289.2,727.6L286.6,727.6L288.1,725.4ZM291.0,725.7L289.5,725.4L291.0,725.7ZM520.4,751.0L522.5,750.8L521.1,753.6L515.2,745.3L520.4,751.0ZM294.1,729.6L290.5,731.9L291.6,729.1L294.4,727.5L294.1,729.6ZM533.0,747.2L534.2,749.7L531.0,748.2L530.9,744.7L533.0,747.2ZM297.1,729.9L295.9,731.1L297.1,729.9ZM297.8,732.8L297.2,731.4L297.8,732.8ZM264.1,724.2L266.1,729.5L250.8,729.1L251.0,726.3L255.6,723.0L264.1,724.2ZM273.2,728.7L274.0,726.9L273.2,728.7ZM269.4,734.5L267.6,732.6L269.4,734.5ZM243.6,731.3L244.3,729.2L243.6,731.3ZM241.0,731.5L239.4,729.5L241.0,731.5ZM233.9,731.9L237.2,732.4L233.7,734.5L235.1,735.8L221.6,737.2L229.7,733.7L231.2,735.0L230.6,730.3L233.9,731.9ZM236.5,735.4L237.8,734.0L236.5,735.4ZM220.3,736.1L208.6,740.0L218.3,733.0L222.1,734.2L220.3,736.1ZM203.6,738.1L201.1,737.4L203.6,738.1ZM193.7,738.6L195.2,737.6L193.7,738.6ZM158.2,733.4L153.0,731.4L165.2,731.0L163.3,733.9L158.2,733.4ZM177.7,737.5L178.3,735.9L177.7,737.5ZM168.0,735.8L172.1,738.3L165.2,736.0L164.3,734.5L168.0,735.8ZM146.9,729.2L146.4,727.4L146.9,729.2ZM141.4,728.9L141.8,731.2L136.9,731.1L141.3,727.0L141.4,728.9ZM136.0,728.9L131.6,727.2L137.4,726.2L136.0,728.9ZM129.6,727.1L128.8,722.7L132.6,725.7L129.6,727.1ZM145.9,731.7L144.8,730.1L145.9,731.7ZM143.5,731.0L143.5,731.0Z"},"al":{l:"Alabama",d:"M955.4,371.4L975.5,430.0L972.8,439.4L977.4,458.7L927.7,464.0L932.1,471.7L928.7,480.5L921.3,482.0L925.4,480.2L920.3,471.6L918.5,479.1L913.4,479.5L908.9,445.7L908.3,375.6L955.4,371.4ZM920.0,481.6L915.3,482.3L920.0,481.6Z"},"ar":{l:"Arkansas",d:"M879.4,356.1L872.8,376.3L857.2,402.6L856.9,424.1L802.5,426.2L802.2,414.1L794.0,412.1L790.5,348.7L870.4,345.5L872.3,349.9L867.2,357.0L876.1,356.3Z"},"az":{l:"Arizona",d:"M533.9,321.1L515.8,446.3L504.7,444.7L477.9,440.4L411.7,401.0L419.8,395.1L418.3,381.7L432.7,364.8L426.7,349.5L429.4,324.9L434.2,322.7L439.4,326.6L442.5,323.8L446.2,305.9L528.4,320.3Z"},"ca":{l:"California",d:"M371.8,174.3L354.3,238.7L427.1,347.7L432.8,364.3L418.3,381.7L420.3,393.6L417.4,397.1L369.5,391.0L367.2,373.0L358.3,361.0L352.5,359.1L352.3,352.8L317.3,330.5L320.3,318.8L306.4,286.9L310.8,276.1L303.0,265.5L303.4,257.8L305.9,252.7L310.2,261.4L309.5,248.9L323.1,251.7L309.0,245.6L304.8,251.7L297.8,245.8L300.7,241.9L292.2,222.7L295.8,203.6L291.3,188.3L302.8,168.3L304.5,154.4L371.8,174.3ZM327.9,344.9L333.6,347.6L327.9,344.9ZM320.0,344.0L317.6,343.2L320.0,344.0ZM324.1,347.6L320.9,344.5L324.1,347.6ZM351.7,367.1L348.1,364.4L351.7,367.1ZM330.9,365.6L328.8,363.7L330.9,365.6ZM348.6,379.1L345.2,374.1L348.6,379.1Z"},"co":{l:"Colorado",d:"M662.8,267.7L658.6,334.2L533.9,321.1L546.6,233.1L664.2,245.5L663.0,264.9Z"},"ct":{l:"Connecticut",d:"M1162.8,173.2L1166.1,187.9L1148.8,193.6L1138.9,202.9L1136.8,200.8L1140.1,197.4L1135.6,179.3L1162.7,172.9Z"},"dc":{l:"Washington, DC",d:"M1092.8,261.5L1093.3,263.3Z"},"de":{l:"Delaware",d:"M1115.5,235.4L1114.6,243.4L1128.8,263.4L1117.4,266.0L1109.8,238.8L1113.8,235.2Z"},"fl":{l:"Florida",d:"M1045.3,455.3L1057.6,482.2L1072.6,501.9L1076.1,514.7L1070.8,501.4L1069.8,505.6L1065.4,496.9L1068.5,505.0L1088.5,537.6L1090.8,559.7L1087.9,571.8L1081.0,577.0L1073.4,578.7L1072.2,575.0L1076.4,575.3L1065.7,564.0L1058.0,561.7L1051.3,551.1L1053.2,546.3L1049.4,550.0L1048.5,540.8L1044.3,544.0L1039.6,539.9L1032.7,530.8L1037.6,521.8L1032.0,520.3L1031.4,526.2L1029.0,523.5L1029.4,499.7L1005.7,479.4L993.4,477.9L992.4,481.6L974.8,488.9L966.7,479.9L967.7,476.0L964.4,479.0L951.0,475.3L957.4,474.5L954.6,472.8L936.7,478.1L940.1,472.6L930.9,479.4L932.0,471.8L927.7,464.1L977.3,458.7L980.4,464.7L1031.7,461.1L1034.8,465.1L1036.2,454.8L1045.3,455.3ZM983.0,488.8L978.9,489.5L983.0,488.8ZM1083.9,527.6L1076.7,515.7L1083.9,527.6ZM1048.6,550.1L1046.3,547.1L1048.6,550.1ZM1049.8,552.2L1046.2,550.6L1049.8,552.2ZM1088.3,576.1L1085.0,581.0L1088.3,576.1ZM1084.0,582.4L1084.0,582.4ZM1080.4,585.3L1080.4,585.3ZM1076.3,588.0L1078.5,586.6L1076.3,588.0ZM1070.6,590.5L1068.5,588.5L1070.6,590.5ZM1066.0,592.4L1066.0,592.4ZM1061.7,594.3L1061.7,594.3Z"},"ga":{l:"Georgia",d:"M1052.5,424.6L1045.4,441.1L1045.3,455.3L1036.4,454.8L1034.9,465.1L1031.8,461.1L980.5,464.7L973.1,441.8L975.6,430.0L955.4,371.5L1001.0,365.6L997.5,372.7L1007.6,377.3L1052.5,424.6ZM1046.0,449.7L1046.1,455.2L1046.0,449.7Z"},"hi":{l:"Hawaii",d:"M590.5,592.7L587.1,587.8L593.4,589.7L590.5,592.7ZM581.2,586.6L584.1,586.0L581.2,586.6ZM602.6,611.7L602.2,614.7L598.1,610.6L598.8,606.2L603.2,607.6L602.6,611.7ZM606.7,619.5L611.5,624.5L609.1,624.4L604.9,620.0L606.7,619.5ZM612.0,629.0L615.8,635.2L609.9,633.4L609.5,627.6L611.0,626.5L612.0,629.0ZM606.6,627.7L605.7,624.4L606.6,627.7ZM604.6,659.1L601.8,655.8L606.1,646.4L611.0,645.3L613.2,642.2L617.7,650.8L617.9,659.7L604.6,659.1Z"},"ia":{l:"Iowa",d:"M853.8,212.6L862.5,226.1L858.6,233.6L848.7,238.4L850.7,246.2L844.0,260.3L838.0,255.5L769.7,257.7L764.3,230.6L755.5,210.3L756.0,193.2L842.9,191.1L846.6,206.9L853.7,212.4Z"},"id":{l:"Idaho",d:"M526.1,151.0L516.9,206.0L419.8,186.4L432.7,139.1L429.4,132.9L446.7,109.2L442.0,90.8L455.4,33.8L469.8,37.1L464.9,58.9L467.1,72.3L478.2,91.0L484.1,94.0L476.3,117.2L487.6,118.9L489.9,135.3L497.3,148.2L519.2,148.8L522.0,144.7L525.1,150.2Z"},"il":{l:"Illinois",d:"M900.5,209.5L906.9,226.1L912.9,292.2L906.1,303.8L905.2,319.9L898.7,324.2L899.6,330.3L889.3,329.0L887.7,333.4L881.4,328.9L880.1,319.4L864.4,306.9L867.6,293.5L858.2,290.9L845.0,274.7L842.4,264.2L850.7,246.2L848.7,238.4L858.6,233.6L862.5,226.1L853.8,212.6L898.4,209.7Z"},"in":{l:"Indiana",d:"M952.1,221.8L959.9,285.4L949.7,288.6L940.9,306.3L934.5,302.6L931.0,309.8L904.8,312.3L913.0,290.6L906.9,226.1L952.0,220.5Z"},"ks":{l:"Kansas",d:"M790.3,337.6L658.6,334.2L662.8,267.7L783.1,273.4L781.9,281.9L789.5,290.4L790.3,334.7Z"},"ky":{l:"Kentucky",d:"M998.8,288.4L1000.4,296.0L1013.1,306.6L994.8,326.8L985.1,332.1L907.1,338.4L908.1,342.7L883.2,344.6L887.4,341.5L889.3,329.0L899.7,330.2L898.7,324.2L905.3,319.8L908.3,311.1L931.0,309.7L934.5,302.6L940.9,306.3L949.7,288.6L959.9,285.3L959.7,278.5L979.6,286.6L993.3,283.3L998.8,288.4ZM882.5,344.6L882.5,344.6Z"},"la":{l:"Louisiana",d:"M892.0,485.2L878.0,481.9L874.7,487.5L879.5,489.7L887.8,485.9L886.5,489.7L890.3,491.8L894.5,488.3L895.8,493.3L889.0,498.3L903.5,506.7L896.7,512.2L895.1,507.5L880.5,500.8L882.9,505.1L880.1,510.5L876.5,506.5L869.4,510.6L858.6,507.6L861.3,506.8L859.1,501.4L846.1,495.9L839.2,502.5L821.1,498.2L808.4,499.7L813.4,469.9L803.0,448.8L802.5,426.2L856.9,424.1L861.8,440.3L854.1,452.0L849.6,469.6L886.6,467.4L885.5,476.3L892.0,485.2ZM897.9,487.2L897.9,487.2ZM906.1,492.8L904.9,487.3L906.1,492.8ZM905.1,495.0L905.1,495.0ZM848.4,503.3L844.1,501.1L848.4,503.3Z"},"ma":{l:"Massachusetts",d:"M1173.4,150.2L1178.0,154.8L1172.9,163.0L1178.4,163.8L1186.3,172.5L1192.7,169.0L1189.4,164.1L1194.4,172.0L1184.0,178.3L1182.2,174.7L1176.0,181.6L1169.4,171.2L1135.0,178.9L1135.3,163.4L1166.2,156.3L1173.4,150.2ZM1187.3,181.0L1182.3,182.8L1187.3,181.0ZM1196.6,180.8L1192.3,181.6L1194.7,178.3L1196.6,180.8Z"},"md":{l:"Maryland",d:"M1109.8,238.8L1117.4,266.0L1128.8,263.4L1120.7,276.7L1117.3,277.1L1115.2,268.6L1112.4,271.2L1108.0,268.6L1107.2,265.0L1111.3,263.5L1105.4,262.9L1105.6,249.0L1110.0,246.7L1107.6,242.5L1098.8,251.6L1106.1,270.5L1100.6,267.8L1108.3,276.4L1091.6,272.7L1094.5,261.1L1084.1,258.2L1075.1,248.7L1060.0,251.4L1049.7,262.7L1047.8,251.5L1109.8,238.8ZM1127.7,273.1L1128.5,267.0L1127.7,273.1Z"},"me":{l:"Maine",d:"M1172.1,47.5L1183.7,42.8L1191.7,46.4L1201.1,75.3L1207.5,76.2L1209.2,83.4L1215.1,83.9L1219.6,90.5L1206.4,105.2L1199.5,104.5L1199.9,110.2L1195.1,109.8L1194.4,104.6L1191.1,119.3L1177.7,128.3L1173.4,145.7L1167.3,138.5L1154.4,99.5L1157.9,99.1L1161.7,87.1L1161.8,64.4L1168.2,44.7L1172.1,47.5ZM1204.7,106.9L1201.6,108.8L1202.2,104.8L1204.7,106.9ZM1199.0,111.9L1199.0,111.9Z"},"mi":{l:"Michigan",d:"M872.3,89.9L879.0,83.9L872.3,89.9ZM884.8,105.0L881.8,109.8L881.8,105.7L878.8,106.3L881.8,101.2L891.7,99.4L884.8,105.0ZM945.6,114.4L953.8,125.5L942.7,125.1L941.3,129.5L929.5,125.4L917.6,130.6L912.9,138.2L913.2,132.3L907.7,137.0L906.6,132.2L898.5,151.2L888.3,133.3L857.1,126.7L852.2,121.5L878.2,105.1L882.1,114.5L885.4,110.9L892.2,111.7L899.5,119.2L910.7,119.7L918.0,113.7L934.9,109.5L935.3,115.8L945.6,114.4ZM949.5,117.2L947.7,113.5L949.5,117.2ZM950.1,119.7L950.1,119.7ZM960.3,123.6L954.6,124.9L960.3,123.6ZM944.5,130.1L947.5,130.9L944.5,130.1ZM941.4,131.1L963.9,139.3L968.1,159.5L960.3,175.0L965.0,177.0L968.6,169.6L977.9,166.5L987.1,187.4L986.3,196.4L978.2,205.1L974.0,218.0L917.7,224.3L926.0,203.5L918.7,182.2L920.7,158.1L930.4,145.6L931.8,155.2L933.2,143.7L939.9,139.8L936.9,135.8L941.4,131.1ZM929.6,136.8L929.4,132.9L929.6,136.8ZM924.2,148.7L924.2,148.7Z"},"mn":{l:"Minnesota",d:"M805.0,77.9L833.4,89.4L842.3,85.5L862.8,88.9L844.2,99.5L823.0,121.3L823.6,134.2L814.5,144.1L818.0,149.0L817.2,164.9L840.1,180.4L842.9,191.2L758.4,193.2L758.6,153.0L752.4,145.6L757.0,134.2L747.5,69.8L778.2,69.9L778.2,61.3L781.4,61.8L786.3,75.4L800.1,80.1L805.0,77.9ZM805.0,77.9L805.0,77.9Z"},"mo":{l:"Missouri",d:"M843.2,260.7L845.0,274.7L859.8,292.5L867.7,293.8L864.4,306.9L880.1,319.4L881.4,328.9L888.4,335.1L887.4,341.6L881.3,343.6L879.4,356.1L867.2,357.0L872.3,349.9L870.4,345.5L790.5,348.7L789.5,290.4L781.9,281.9L784.0,274.1L776.6,270.8L769.7,257.7L838.0,255.5L841.6,259.6Z"},"ms":{l:"Mississippi",d:"M908.9,376.1L908.9,445.7L913.4,479.5L903.5,479.3L891.9,485.2L885.5,476.2L886.5,467.4L849.5,469.5L854.1,452.0L861.6,441.1L855.0,409.4L866.1,385.3L870.2,378.9L908.9,376.1ZM910.6,483.2L907.3,482.4L910.6,483.2Z"},"mt":{l:"Montana",d:"M640.6,133.1L638.8,154.1L527.9,139.9L526.1,151.0L522.0,144.7L519.2,148.8L497.3,148.2L489.9,135.3L487.6,118.9L476.3,117.2L484.1,94.0L478.2,91.0L467.2,72.5L464.9,58.9L469.8,37.1L558.2,53.9L646.3,64.6L641.0,128.8Z"},"nc":{l:"North Carolina",d:"M1122.2,308.3L1126.9,317.3L1120.4,314.9L1114.4,322.2L1110.3,318.3L1111.7,324.1L1123.2,321.3L1124.3,327.5L1127.8,320.6L1130.0,327.2L1124.4,335.1L1108.1,334.7L1118.7,338.3L1115.3,345.4L1109.3,342.9L1111.6,345.4L1123.0,345.0L1117.4,351.4L1107.8,355.8L1105.1,353.5L1106.6,357.8L1099.3,372.6L1097.8,367.7L1097.8,373.6L1088.0,376.3L1064.4,359.9L1043.8,362.8L1037.1,356.5L979.1,368.8L985.8,356.1L1016.4,338.0L1021.7,326.2L1122.2,308.3ZM1123.5,308.0L1133.4,322.5L1123.5,308.0ZM1131.4,322.1L1131.4,322.1ZM1136.1,335.1L1133.6,336.1L1134.2,323.4L1136.1,335.1ZM1132.1,337.1L1128.8,339.4L1132.1,337.1ZM1121.8,351.9L1125.7,344.3L1121.8,351.9ZM1121.0,351.8L1118.5,351.3L1121.0,351.8Z"},"nd":{l:"North Dakota",d:"M757.0,138.6L640.6,133.1L646.3,64.6L747.5,69.8L756.8,136.8Z"},"ne":{l:"Nebraska",d:"M757.8,215.2L767.5,241.8L768.1,254.5L776.9,271.0L662.8,267.7L664.2,245.5L630.7,242.9L634.5,198.5L725.8,203.8L733.5,208.3L745.4,207.3L756.5,214.9Z"},"nh":{l:"New Hampshire",d:"M1173.4,145.7L1173.4,150.2L1166.2,156.3L1148.0,160.6L1144.7,141.7L1145.8,124.9L1151.0,118.5L1150.7,100.6L1154.4,99.5L1171.5,144.1Z"},"nj":{l:"New Jersey",d:"M1134.3,204.0L1131.0,215.5L1136.5,217.1L1138.0,230.7L1136.7,226.7L1127.6,252.4L1127.6,247.9L1115.3,242.9L1115.6,236.0L1125.1,225.4L1115.4,217.7L1114.4,208.7L1119.5,199.3L1134.3,204.0ZM1137.6,233.2L1136.5,237.0L1137.6,233.2Z"},"nm":{l:"New Mexico",d:"M640.2,344.0L631.2,443.9L562.9,437.3L566.5,442.9L533.0,438.5L531.6,448.4L515.8,446.3L533.9,321.1L641.0,333.0L640.4,341.3Z"},"nv":{l:"Nevada",d:"M446.2,305.9L442.5,323.8L439.4,326.6L434.2,322.7L429.4,324.9L427.1,347.7L354.4,238.7L371.8,174.3L468.1,196.9L446.9,302.5Z"},"ny":{l:"New York",d:"M1049.1,104.5L1049.1,104.5ZM1135.4,163.4L1140.1,197.4L1134.4,209.5L1132.9,199.2L1134.3,204.0L1115.1,197.6L1105.7,187.8L1033.9,202.5L1032.8,196.5L1045.0,182.4L1040.1,172.4L1077.2,163.5L1084.3,156.7L1081.6,150.5L1084.4,147.0L1079.4,145.6L1098.2,120.7L1121.4,115.0L1135.4,163.4ZM1082.3,141.1L1082.3,141.1ZM1081.4,147.8L1081.4,147.8ZM1043.3,177.7L1043.3,177.7ZM1157.2,198.3L1166.7,194.0L1155.6,203.2L1134.8,213.3L1140.2,204.2L1160.1,193.7L1157.2,198.3ZM1132.3,215.3L1133.6,212.1L1132.3,215.3Z"},"oh":{l:"Ohio",d:"M1026.7,234.4L1024.3,257.0L1012.4,267.8L1011.5,275.2L1006.4,275.7L1002.8,288.1L993.3,283.3L979.6,286.6L965.5,278.6L958.8,279.4L952.1,221.8L974.2,217.9L987.3,220.9L982.1,223.3L991.4,223.2L1021.6,205.0L1026.2,232.1Z"},"ok":{l:"Oklahoma",d:"M790.5,348.7L794.0,412.1L780.3,405.4L759.8,411.0L748.4,405.5L744.4,410.3L735.2,404.5L730.0,406.9L726.8,400.9L707.3,398.6L703.7,393.2L698.6,394.6L692.1,389.9L693.9,347.3L640.2,344.0L641.0,333.0L790.3,337.6L790.5,345.9Z"},"or":{l:"Oregon",d:"M347.8,70.8L351.7,72.9L352.9,84.7L359.4,87.5L388.1,92.6L409.9,92.0L442.1,99.9L446.7,109.2L429.4,132.9L432.7,139.1L419.8,186.4L304.4,154.4L305.1,135.6L317.2,118.9L336.8,65.8L346.2,70.5Z"},"pa":{l:"Pennsylvania",d:"M1119.5,199.3L1114.9,215.6L1125.2,225.4L1115.5,235.4L1030.1,254.7L1021.6,205.0L1032.8,196.6L1033.9,202.6L1105.7,187.9L1119.0,198.5Z"},"ri":{l:"Rhode Island",d:"M1173.7,177.2L1170.6,176.0L1171.8,183.6L1166.1,187.9L1162.8,173.2L1169.4,171.2L1173.7,177.2ZM1174.8,181.8L1174.0,178.3L1174.8,181.8ZM1172.9,182.6L1172.9,182.6Z"},"sc":{l:"South Carolina",d:"M1087.9,376.3L1067.5,407.6L1055.2,413.2L1058.5,414.7L1057.1,418.0L1052.3,415.2L1055.2,419.9L1052.5,424.6L1048.4,423.5L1035.6,403.9L1007.6,377.3L997.5,372.6L1000.8,365.6L1013.4,359.0L1037.1,356.5L1043.8,362.8L1064.4,359.9L1084.8,374.1Z"},"sd":{l:"South Dakota",d:"M757.0,138.6L752.3,145.6L758.5,153.0L757.8,215.2L745.4,207.3L733.5,208.3L725.8,203.8L634.5,198.5L640.6,133.1L753.4,138.5Z"},"tn":{l:"Tennessee",d:"M986.1,331.6L1021.7,326.2L1021.3,332.0L985.7,356.1L979.0,368.8L870.2,379.0L879.8,357.8L881.3,344.8L908.1,342.7L907.0,338.5L986.0,331.7Z"},"tx":{l:"Texas",d:"M794.0,412.1L802.2,414.1L803.0,448.8L813.3,469.9L810.4,490.9L807.1,500.5L790.2,507.7L794.7,504.0L789.8,504.1L790.4,499.5L784.9,500.6L787.6,508.1L768.7,524.7L761.1,528.1L765.5,524.8L753.0,523.1L757.3,528.8L750.3,529.5L748.9,534.6L742.6,535.7L745.0,536.9L742.2,541.7L737.0,542.6L739.8,546.4L736.7,554.1L730.1,551.0L735.7,556.1L736.4,573.1L742.3,583.6L737.8,587.1L702.3,573.1L695.7,559.1L695.1,547.9L659.2,495.9L636.1,495.4L624.0,511.5L606.2,501.3L599.1,494.0L593.0,473.0L562.9,437.9L631.2,444.5L639.4,344.6L693.9,347.9L692.1,390.5L698.7,395.2L703.8,393.9L707.3,399.2L726.9,401.5L730.0,407.5L735.3,405.1L744.4,410.9L748.4,406.1L759.9,411.6L780.3,406.0L794.0,412.1ZM784.7,513.1L790.0,508.7L784.7,513.1ZM750.4,535.5L757.6,530.4L750.4,535.5ZM745.4,541.2L748.5,536.0L745.4,541.2ZM738.3,554.7L744.4,542.9L738.3,554.7ZM741.7,580.6L737.6,557.0L741.7,580.6Z"},"ut":{l:"Utah",d:"M516.9,206.0L513.2,227.9L546.6,233.1L533.9,321.1L495.4,315.0L446.2,305.9L468.1,196.9L513.9,205.4Z"},"va":{l:"Virginia",d:"M1078.9,254.0L1092.8,261.5L1091.1,274.1L1110.6,280.3L1107.6,285.8L1094.7,277.6L1111.4,287.5L1110.2,294.5L1103.9,290.6L1113.5,299.7L1096.1,296.2L1106.9,297.5L1111.4,302.8L1119.9,300.6L1124.1,307.9L986.1,331.6L1013.1,306.7L1020.8,312.9L1041.2,303.5L1049.6,277.2L1056.8,278.1L1068.4,253.8L1077.9,258.8L1078.9,254.0ZM1127.2,273.3L1125.9,277.4L1127.2,273.3ZM1120.7,276.7L1125.2,274.0L1119.8,295.1L1120.7,276.7Z"},"vt":{l:"Vermont",d:"M1148.0,160.6L1134.6,162.2L1121.4,115.0L1149.5,107.5L1151.0,118.5L1145.8,124.9L1144.7,141.7L1147.5,159.9Z"},"wa":{l:"Washington",d:"M442.1,99.9L409.9,92.0L377.1,91.5L352.9,84.7L351.7,72.9L336.0,64.1L341.3,56.9L339.4,51.5L344.0,50.6L339.6,49.4L341.2,16.2L350.3,24.1L367.3,30.1L367.4,36.2L357.1,44.7L369.4,35.9L364.7,49.2L361.3,47.2L357.1,50.5L361.7,52.6L368.5,48.5L374.2,35.2L371.2,30.8L374.6,19.8L372.8,11.6L455.4,33.8L442.1,99.9ZM368.5,10.3L368.5,10.3ZM370.8,18.5L367.5,18.0L370.8,18.5ZM366.3,21.2L364.9,18.3L366.3,21.2ZM368.6,23.6L368.5,20.7L368.6,23.6ZM370.4,30.6L371.7,36.5L370.4,30.6ZM367.9,43.1L367.8,40.5L367.9,43.1ZM368.1,47.8L367.3,45.4L368.1,47.8ZM360.1,49.9L360.1,49.9Z"},"wi":{l:"Wisconsin",d:"M851.3,111.7L851.3,111.7ZM847.1,114.1L847.1,114.1ZM852.2,121.3L857.0,126.7L888.2,133.2L894.1,138.5L893.7,145.3L897.0,145.3L898.5,151.7L893.0,163.7L899.0,157.0L903.4,158.1L897.4,191.9L900.5,209.5L853.8,212.6L845.6,204.8L841.1,181.5L817.1,164.9L817.9,149.0L814.4,144.1L823.5,134.2L823.0,121.3L844.3,113.4L843.8,121.2L852.2,121.3ZM849.6,114.2L849.6,114.2ZM847.3,117.3L848.9,115.3L847.3,117.3ZM909.7,144.6L909.7,144.6ZM907.9,147.2L903.1,156.8L907.9,147.2Z"},"wv":{l:"West Virginia",d:"M1047.7,251.6L1049.6,262.8L1059.9,251.4L1065.1,252.6L1069.8,248.2L1077.4,251.1L1078.0,258.8L1068.4,253.8L1056.8,278.1L1049.2,277.9L1042.0,302.6L1020.8,312.9L1007.1,304.3L998.8,288.4L1003.8,286.9L1006.4,275.7L1011.5,275.2L1012.4,267.8L1024.3,257.0L1024.8,235.7L1030.1,254.7L1045.5,252.0Z"},"wy":{l:"Wyoming",d:"M634.5,198.5L630.7,242.9L513.2,227.9L527.9,139.9L638.3,154.0L635.0,193.0Z"}};
// simplified single-path topology from @svg-maps/usa (MIT), Douglas-Peucker simplified; viewBox matches US_MAP_VIEWBOX
const US_MAP_VIEWBOX = "192 9 1028 746";
const TOURNAMENT_COORDS = {
  "Nashville, TN": [955,345],
  "Poconos, PA": [1108,212],
  "Tampa, FL": [1033,522],
  "Fort Lauderdale, FL": [1090,556],
};
const LOCATION_STATE = { "Nashville, TN":"tn", "Poconos, PA":"pa", "Tampa, FL":"fl", "Fort Lauderdale, FL":"fl" };

// ---------- career table (with sparkline arcs) ----------
function buildSparkline(name){
  const yrs=Object.keys(recapData).sort();
  const pts=[];
  yrs.forEach(y=>{
    const f=(recapData[y]&&recapData[y].field||[]).find(x=>x.name===name);
    if(f) pts.push([y, f.ntp]);
  });
  if(pts.length===0) return "";
  const W=96,H=30,padX=6,padY=5,lo=Math.min(0,...pts.map(p=>p[1])),hi=Math.max(24,...pts.map(p=>p[1]));
  const sx=i=> pts.length===1 ? W/2 : padX+(i/(pts.length-1))*(W-padX*2);
  const sy=v=> padY+(1-(v-lo)/(hi-lo))*(H-padY*2);
  const coords=pts.map((p,i)=>[sx(i),sy(p[1])]);
  const path = coords.length>1 ? `<path class="line" d="M${coords.map(c=>c.join(",")).join(" L")}"/>` : "";
  const dots = coords.map((c,i)=>{
    const isLast = i===coords.length-1;
    return `<circle class="pt${isLast?" last":""}" cx="${c[0]}" cy="${c[1]}" r="${isLast?2.6:1.8}"/>`;
  }).join("");
  const title = pts.map(p=>`${p[0]}: +${p[1].toFixed(1)}`).join(" · ");
  return `<svg class="spark" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Net to par by tournament for ${name}: ${title}">${path}${dots}</svg>`;
}
const tb = document.querySelector("#careerTable tbody");
let careerSortKey = null, careerSortDir = "asc";
function careerSortValue(g, key){
  const gd = golferData[g.name];
  if(key==="name") return g.name;
  if(key==="yrs") return g.yrs;
  if(key==="ntp") return g.ntp;
  if(key==="avgGtp") return g.avgGtp;
  if(key==="bestN") return gd ? gd.bestN.val : Infinity;
  if(key==="bestG") return gd ? gd.bestG.val : Infinity;
  if(key==="t") return g.t||0;
  return 0;
}
function renderCareerTable(){
  let rows = [...career];
  if(careerSortKey){
    rows.sort((a,b)=>{
      const va = careerSortValue(a, careerSortKey), vb = careerSortValue(b, careerSortKey);
      let cmp = typeof va==="string" ? va.localeCompare(vb) : va-vb;
      return careerSortDir==="asc" ? cmp : -cmp;
    });
  }
  tb.innerHTML = "";
  rows.forEach(g=>{
    const tr = document.createElement("tr");
    if(g.t && g.t===Math.max(...career.map(c=>c.t))) tr.className="lead";
    const gd = golferData[g.name];
    const bestNetRound = gd ? fmtToPar(gd.bestN.val) : "—";
    const bestGrossRound = gd ? fmtToPar(gd.bestG.val) : "—";
    const barCell = (v, key) => `<td class="dbar" style="--w:${pctOf(v, Math.max(...career.map(c=>c[key])))}%"><span>${fmtToPar(v,1)}</span></td>`;
    tr.innerHTML = `<td style="text-align:left">${golferLinkHtml(g.name)}</td>
      <td>${g.yrs}</td>${barCell(g.ntp,"ntp")}
      ${barCell(g.avgGtp,"avgGtp")}<td>${bestNetRound}</td><td>${bestGrossRound}</td><td>${g.t||"—"}</td><td>${buildSparkline(g.name)}</td>`;
    tb.appendChild(tr);
  });
}
renderCareerTable();
document.querySelectorAll('#careerTable thead th[data-sort]').forEach(th=>{
  th.addEventListener("click", ()=>{
    const key = th.dataset.sort;
    if(careerSortKey===key){
      careerSortDir = careerSortDir==="asc" ? "desc" : "asc";
    } else {
      careerSortKey = key;
      careerSortDir = "asc";
    }
    document.querySelectorAll('#careerTable thead th[data-sort]').forEach(h=>{
      h.setAttribute("aria-sort", h===th ? (careerSortDir==="asc"?"ascending":"descending") : "none");
      h.querySelector(".sort-arrow").textContent = h===th ? (careerSortDir==="asc"?"↑":"↓") : "↕";
    });
    renderCareerTable();
  });
});

// ---------- trophy timeline ----------
const tlTrack = document.getElementById("tlTrack");
Object.keys(recapData).forEach(yr=>{
  const d = recapData[yr];
  const node = document.createElement("div");
  node.className = "tl-node";
  node.innerHTML = `
    <div class="tl-dot">${TROPHY}</div>
    <div class="tl-yr">${yearLinkHtml(yr)}</div>
    <div class="tl-champ">${golferLinkHtml(d.champion)}</div>
    <div class="tl-loc">${d.location}</div>`;
  tlTrack.appendChild(node);
});

// ---------- recap: year picker + render ----------
const yearPicker = document.getElementById("yearPicker");
const years = Object.keys(recapData);
years.forEach(yr=>{
  const b=document.createElement("button");
  b.type="button"; b.role="tab"; b.dataset.year=yr;
  b.setAttribute("aria-selected", yr===years[years.length-1] ? "true" : "false");
  b.innerHTML = `${yr}<span class="yp-champ">${recapData[yr].champion}</span>`;
  b.addEventListener("click", ()=>renderRecap(yr));
  yearPicker.appendChild(b);
});

function renderRecap(yr){
  const d = recapData[yr];
  if(!d) return;
  Array.from(yearPicker.children).forEach(b=>b.setAttribute("aria-selected", b.dataset.year===yr ? "true":"false"));
  document.getElementById("recapLocation").textContent = d.location;

  const rookieHtml = d.rookies.length ? `Rookies: ${d.rookies.map(golferLinkHtml).join(", ")}` : "No rookies this year";
  document.getElementById("recapChamp").innerHTML = `
    <div>
      <div class="rc-label">${yearLinkHtml(yr)} Champion</div>
      <div class="rc-name">${golferLinkHtml(d.champion)}</div>
    </div>
    <div class="rc-rookies">${rookieHtml}</div>`;

  const scrambleFig = document.getElementById("scrambleFig");
  const teams = scrambleTeams[yr];
  if(teams){
    scrambleFig.hidden = false;
    const ranked = [...teams].sort((a,b)=>a.score-b.score);
    document.getElementById("scrambleTable").innerHTML = ranked.map((t,i)=>`
      <tr${i===0?' class="champ-row"':''}>
        <td>${i+1}${i===0? ' <span class="medal" role="img" aria-label="champion">'+TROPHY+'</span>':''}</td>
        <td style="text-align:left">${linkifyGolferMention(t.team)}</td>
        <td>${t.score}</td>
        <td>${fmtToPar(t.toPar)}</td>
        <td>${t.b}</td>
      </tr>`).join("");
  } else {
    scrambleFig.hidden = true;
  }

  document.getElementById("recapRounds").innerHTML = d.rounds.map(([label,course,par,extra])=>{
    let lowHtml = "";
    if(extra && extra.type==="scramble"){
      lowHtml = `<div class="rr-low">Scramble low: ${linkifyGolferMention(extra.team)} · ${extra.score} (${fmtToPar(extra.toPar)})</div>`;
    } else if(extra && extra.type==="individual"){
      lowHtml = `<div class="rr-low"><div>Round Low: ${linkifyGolferMention(extra.gross)}</div><div style="margin-top:3px">Round Net Low: ${linkifyGolferMention(extra.net)}</div></div>`;
    } else if(label==="Scramble"){
      lowHtml = `<div class="rr-low rr-low-none">Scores not recorded</div>`;
    }
    return `<div class="rr">
      <div class="rr-name">${label==="R1"?"Round 1":label==="R2"?"Round 2":label==="R3"?"Round 3":label}</div>
      <div class="rr-course">${courseLinkHtml(course)}</div>
      <div class="rr-par">Par ${par}</div>
      ${lowHtml}
    </div>`;
  }).join("");

  const fb = document.getElementById("recapField");
  fb.innerHTML = "";
  const sortedField = [...d.field].sort((a,b)=>{
    if(a.standing==null && b.standing==null) return 0;
    if(a.standing==null) return 1;
    if(b.standing==null) return -1;
    return a.standing - b.standing;
  });
  sortedField.forEach(g=>{
    const tr=document.createElement("tr");
    if(g.name===d.champion) tr.className="champ-row";
    tr.innerHTML = `<td style="text-align:left">${golferLinkHtml(g.name)}${g.name===d.champion?'<span class="medal" role="img" aria-label="champion">'+TROPHY+'</span>':''}</td>
      <td>${g.standing!=null ? ordinal(g.standing) : "—"}</td>
      <td>${g.r}</td><td>${g.avgG.toFixed(1)}</td><td class="dbar" style="--w:${pctOf(g.ntp, Math.max(...d.field.map(x=>x.ntp)))}%"><span>${fmtToPar(g.ntp,1)}</span></td>`;
    fb.appendChild(tr);
  });
  document.getElementById("recapFieldTitle").textContent = `${yr} Field Summary`;
  document.getElementById("recapHonorsTitle").textContent = `${yr} Tournament Honors`;
  renderRecapInsights(yr);

  const matchplayFig = document.getElementById("matchplayFig");
  matchplayFig.hidden = !(d.matchplay && d.matchplay.length);
  const side = (m, n) => `<div class="mc-side${m.winner===n?" won":""}"><span>${golferLinkHtml(n)}</span>${m.winner===n ? `<strong>${m.margin || "Won"}${/sudden/i.test(m.how) && !/sudden/i.test(m.margin) ? " <small>sudden death</small>" : ""}</strong>` : ""}</div>`;
  document.getElementById("recapMatchplay").innerHTML = ["Match 1","Match 2"].map((round,i)=>{
    const list = (d.matchplay || []).filter(m=>m.round===round);
    return list.length ? `<div><h4>${i ? "Back nine" : "Front nine"}</h4>${list.map(m=>`<div class="mc">${side(m,m.winner)}${side(m, m.winner===m.p1 ? m.p2 : m.p1)}</div>`).join("")}</div>` : "";
  }).join("");

  // where each golfer's seeding points came from
  const kinds = [["s1","Scramble",d.scramble], ["s2","Four-ball",d.fourball], ["s3","Saturday",d.points]].filter(k=>k[2] && k[2].length);
  const sidegamesFig = document.getElementById("sidegamesFig");
  sidegamesFig.hidden = !kinds.length;
  if(kinds.length){
    const rows = [...new Set(kinds.flatMap(k=>k[2].map(p=>p.name)))].map(name=>{
      const parts = kinds.map(([key,label,list])=>{ const p = list.find(x=>x.name===name); return {key, name:label, value: p ? p.pts : 0, place: p && p.place}; });
      return {name, parts, total: parts.reduce((t,p)=>t+p.value,0)};
    }).sort((a,b)=>b.total-a.total);
    const max = Math.max(1, ...rows.map(r=>r.total));
    document.getElementById("recapSeeding").innerHTML = chartLegend(kinds.map(k=>[k[0],k[1]])) + `<ol class="bars">${rows.map(r=>`<li class="bar">
      <span class="bar-label">${golferLinkHtml(r.name)}</span><strong class="bar-val">${r.total}</strong>
      <span class="bar-split">${splitBar(r.parts, max)}</span>
      <span class="bar-sub">${r.parts.filter(p=>p.place).map(p=>`${p.name} ${ordinal(p.place)}`).join(" · ")}</span></li>`).join("")}</ol>`;
  }

  // "Melady · +13 gross (Round 3)" reads better as a name over its number
  const honors = d.honors;
  document.getElementById("recapHonors").innerHTML = [["Best Gross Round",honors.bestG],["Best Net Round",honors.bestN],["Worst Gross Round",honors.worstG,"bad"],["Worst Net Round",honors.worstN,"bad"],
      ["Most Pars-or-Better",honors.mostPoB],["Most Birdies",honors.mostB],["Eagles",honors.eagles]].map(([label,text,tone])=>{
    const bits = String(text).split(" · "), round = (bits[1] || "").match(/ \((.*)\)$/);
    if(round){ bits[1] = bits[1].slice(0, round.index); bits[0] += ` · ${round[1]}`; }
    return `<div class="honor${tone?" "+tone:""}"><span class="honor-label">${label}</span>${bits.length===2 ? `<strong>${linkifyGolferMention(bits[1])}</strong><span>${linkifyGolferMention(bits[0])}</span>` : `<span>${linkifyGolferMention(text)}</span>`}</div>`;
  }).join("");
}
renderRecap(years[years.length-1]);

// ---------- shared tooltip ----------
const tip = document.getElementById("tip");
function showTip(evt, html){
  tip.innerHTML = html; tip.style.display="block";
  const x = Math.min(evt.clientX+14, window.innerWidth-240);
  tip.style.left = x+"px"; tip.style.top = (evt.clientY+14)+"px";
}
function hideTip(){ tip.style.display="none"; }
const css = k => getComputedStyle(document.documentElement).getPropertyValue(k).trim();
const NS = "http://www.w3.org/2000/svg";
function el(tag, attrs, parent){
  const e=document.createElementNS(NS,tag);
  for(const k in attrs) e.setAttribute(k,attrs[k]);
  parent.appendChild(e); return e;
}

// ---------- course difficulty and field scoring ----------
document.getElementById("courseChart").innerHTML = barList([...courseData].sort((a,b)=>b.ntp-a.ntp).map(c=>({
  label: courseDetail[c.course] ? courseLinkHtml(c.course) : c.course, value: c.ntp, text: fmtToPar(c.ntp,1), sub: `${fmtToPar(c.gtp,1)} before handicap · ${c.n} rounds`})));
document.getElementById("lineChart").innerHTML = columnChart(fieldAvg.map(([year, gross])=>{
  const over = fieldAvgGtpForYear(year), best = Math.min(...Object.values(fieldAvgGtpByYear));
  return {label: yearLinkHtml(year), value: over, text: fmtToPar(over,1), sub: `${gross.toFixed(1)} avg`, lead: over===best};
}));
window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change",()=>{ if(currentProfile){ drawProfileArc(currentProfile); drawStandings(currentProfile); } });

// ---------- golfer profile page ----------
let currentProfile = null;
let currentProfileYear = "all";
let currentArcMetric = "net";
function fieldAvgNtpForYear(y){
  const f = recapData[y] && recapData[y].field;
  if(!f || !f.length) return null;
  return f.reduce((s,x)=>s+x.ntp,0)/f.length;
}
function fieldAvgGtpForYear(y){ return fieldAvgGtpByYear[y]!==undefined ? fieldAvgGtpByYear[y] : null; }
function ordinal(n){ const s=["th","st","nd","rd"], v=n%100; return n+(s[(v-20)%10]||s[v]||s[0]); }
function fmtToPar(v, dp){
  dp = dp || 0;
  const n = Number(v);
  if(n===0) return "E";
  return (n>0?"+":"−") + Math.abs(n).toFixed(dp);
}
// unify career-level and single-year golferData shapes into one view for rendering
function getProfileView(d, name, year){
  if(year==="all"){
    const gStat = career.find(c=>c.name===name);
    return {
      rounds:d.rounds, ntp:d.avgNtp, gtp:gStat?gStat.avgGtp:null,
      birdies:d.birdies, eagles:d.eagles, pob:d.pob,
      bestG:d.bestG, worstG:d.worstG, bestN:d.bestN, worstN:d.worstN,
      courses:d.courses
    };
  }
  const y = d.byYear && d.byYear[year];
  if(!y) return null;
  return { rounds:y.rounds, ntp:y.ntp, gtp:y.gtp, birdies:y.birdies, eagles:y.eagles, pob:y.pob,
           bestG:y.bestG, worstG:y.worstG, bestN:y.bestN, worstN:y.worstN, courses:y.courses };
}
function renderProfile(name){
  const d = golferData[name];
  if(!d) return;
  currentProfile = name;
  if(currentProfileYear!=="all" && d.years.indexOf(currentProfileYear)===-1) currentProfileYear = "all";
  const one = currentProfileYear==="all" ? null : currentProfileYear;      // a single year filters the whole page
  document.getElementById("pName").textContent = name;
  const nick = nicknames[name];
  document.getElementById("pNick").textContent = (nick && nick!==name) ? `“${nick}”` : "";

  const photo = photoData[name];
  const pCardEl = document.getElementById("pCard");
  pCardEl.classList.toggle("has-photo", !!photo);
  if(photo){
    pCardEl.innerHTML = `<img loading="lazy" decoding="async" src="${photo}" alt="${name} player photo">`;
    pCardEl.setAttribute("tabindex","0");
    pCardEl.setAttribute("role","button");
    pCardEl.setAttribute("aria-label", `Enlarge ${name}'s photo`);
  } else {
    pCardEl.innerHTML = `<div class="p-card-fallback">${name.trim().charAt(0)}</div>`;
    pCardEl.removeAttribute("tabindex");
    pCardEl.removeAttribute("role");
    pCardEl.removeAttribute("aria-label");
  }

  document.getElementById("pSeasons").innerHTML = `<button type="button" class="szn" data-year="all" aria-selected="${currentProfileYear==="all"}">All-Time</button>` +
    d.years.map(y=>`<button type="button" class="szn" data-year="${y}" aria-selected="${currentProfileYear===y}">${y}</button>`).join("");
  document.querySelectorAll("#pSeasons .szn").forEach(btn=>{
    btn.addEventListener("click", ()=>{ currentProfileYear = btn.dataset.year; renderProfile(name); });
  });

  const titles = one ? (recapData[one].champion===name ? 1 : 0) : d.titles;
  document.getElementById("pTrophies").innerHTML = titles>0
    ? `<span class="tro" role="img" aria-label="${titles} title${titles>1?"s":""}">${trophies(titles)}</span><span class="pt-label">${one ? one+" champion" : titles+" title"+(titles>1?"s":"")}</span>`
    : one ? "" : `<span class="pt-label">No titles — yet</span>`;

  // a year's field comes already sorted by net to par
  const ranked = one ? recapData[one].field : [...career].sort((a,b)=>a.ntp-b.ntp);
  const rank = ranked.findIndex(g=>g.name===name)+1;
  document.getElementById("pRank").innerHTML = `<strong>${ordinal(rank)}</strong> of ${ranked.length} ${one ? "by net-to-par in "+one : "on the all-time net-to-par leaderboard"}`;

  const view = getProfileView(d, name, currentProfileYear);
  document.getElementById("pScope").textContent = currentProfileYear==="all" ? "Career totals" : `${currentProfileYear} tournament`;

  const birdieLabel = currentProfileYear==="all" ? "Career Birdies" : "Birdies";
  const eagleLabel = currentProfileYear==="all" ? "Career Eagles" : "Eagles";
  const overall = careerResultsFor(name).top3;
  const finish = currentProfileYear==="all" ? null : ((recapData[currentProfileYear].field.find(x=>x.name===name) || {}).standing);
  const finishTiles = (currentProfileYear==="all" ? [["Top 3’s", overall.count], ["Avg Finish", overall.avg!=null ? overall.avg.toFixed(1) : "—"]] : [["Finish", finish!=null ? ordinal(finish) : "—"]])
    .map(([label, value])=>`<div class="stat-tile"><div class="st-val">${value}</div><div class="st-label">${label}</div></div>`).join("");
  const hcpNow = one && (d.handicaps.find(x=>x.year===one));
  const hcpTile = hcpNow ? `<div class="stat-tile"><div class="st-val">${hcpNow.index}${hcpNow.estimate?"*":""}</div><div class="st-label">Handicap</div></div>` : "";
  document.getElementById("pStats").innerHTML = `
    <div class="stat-tile"><div class="st-val">${view.rounds}</div><div class="st-label">Rounds Played</div></div>
    ${finishTiles}
    ${hcpTile}
    <div class="stat-tile"><div class="st-val">${fmtToPar(view.ntp,1)}</div><div class="st-label">Avg Net to Par</div></div>
    <div class="stat-tile"><div class="st-val">${view.gtp!==null&&view.gtp!==undefined ? fmtToPar(view.gtp,1) : "—"}</div><div class="st-label">Avg Gross to Par</div></div>
    <div class="stat-tile"><div class="st-val">${fmtToPar(view.bestN.val)}</div><div class="st-label">Best Net to Par</div></div>
    <div class="stat-tile"><div class="st-val">${fmtToPar(view.bestG.val)}</div><div class="st-label">Best Gross to Par</div></div>
    <div class="stat-tile"><div class="st-val">${view.birdies}</div><div class="st-label">${birdieLabel}</div></div>
    <div class="stat-tile"><div class="st-val">${view.eagles}</div><div class="st-label">${eagleLabel}</div></div>
    <div class="stat-tile"><div class="st-val">${view.pob}</div><div class="st-label">Pars-or-Better</div></div>`;

  // one column per format, in the order they are played
  const results = careerResultsFor(name);
  const byYear = list => Object.keys(recapData).sort().map(y=>({y, place: (list(y).find(x=>x.name===name) || {}).place})).filter(x=>x.place);
  const scrambleYears = byYear(y=>recapData[y].scramble || []);
  const column = (title, when, stats, years) => `
    <div class="res-col">
      <h4>${title}</h4>
      <div class="res-when">${when}</div>
      <dl class="res-stats">${stats.map(([label, value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join("")}</dl>
      ${years.length ? `<ul class="res-years">${years.map(x=>`<li>${yearLinkHtml(x.y)}<span>${ordinal(x.place)}</span></li>`).join("")}</ul>` : ""}
    </div>`;
  const placed = (title, when, r, years) => {
    if(!one) return column(title, when, [["Wins", r.count], ["Avg finish", r.avg!=null ? r.avg.toFixed(1) : "—"]], years);
    const x = years.find(v=>v.y===one);
    return column(title, when, [["Finish", x ? ordinal(x.place) : "—"]], []);
  };
  const matchups = matchupRecordsFor(name, one);
  const wins = matchups.reduce((t,m)=>t+m.wins,0), losses = matchups.reduce((t,m)=>t+m.losses,0), played = wins+losses;
  const sides = [["Scramble", "Friday, front 9", results.scramble, scrambleYears], ["Four-ball", "Friday, back 9", results.fourball, byYear(y=>recapData[y].fourball || [])],
    ["Stableford", "Saturday", results.points, byYear(y=>recapData[y].points || [])]];
  document.getElementById("pResultsFig").hidden = !!one && !played && !sides.some(x=>x[3].some(v=>v.y===one));
  document.getElementById("pResults").innerHTML = sides.map(x=>placed(...x)).join("") +
    column("Match Play", "Moving Day", [["Record", played ? `${wins}-${losses}` : "—"], ["Win rate", played ? Math.round(wins/played*100)+"%" : "—"]], []);

  const standingsFig = document.getElementById("pStandingsFig");
  const standingYears = Object.keys(recapData).sort().map(y=>{
    const f = recapData[y] && recapData[y].field && recapData[y].field.find(x=>x.name===name);
    return (f && f.standing!=null) ? {year:y, standing:f.standing} : null;
  }).filter(Boolean);
  if(!one && standingYears.length){
    standingsFig.hidden = false;
    drawStandings(name);
  } else {
    standingsFig.hidden = true;
  }

  document.getElementById("pMatchupsSub").textContent = `${one ? one : "Career"} match play record vs. each golfer actually played. Select a golfer to see each match.`;
  const pMatchupsEl = document.getElementById("pMatchups");
  pMatchupsEl.innerHTML = matchups.length ? matchups.map(m=>{
    const pct = Math.max(4, Math.min(100, m.pct));
    const fillColor = m.pct>=60 ? "var(--green)" : m.pct<=40 ? "var(--gold)" : "var(--bar)";
    const played = matchResultsData.filter(x=>(x.p1===name && x.p2===m.opp) || (x.p2===name && x.p1===m.opp))
      .filter(x=>!one || String(x.year)===one)
      .sort((a,b)=>b.year-a.year || a.round.localeCompare(b.round));
    return `<details class="mu">
      <summary class="cp-row">
        <span><span class="cp-name">${m.opp}</span><span class="cp-n">${m.wins}-${m.losses} · ${played.length} match${played.length===1?"":"es"}</span></span>
        <span class="cp-val">${Math.round(m.pct)}%</span>
        <span class="cp-bar-track"><span class="cp-bar-fill" style="width:${pct}%;background:${fillColor}"></span></span>
      </summary>
      <div class="mu-body">
        <ul class="mu-list">${played.map(x=>{
          const won = x.winner===name, sudden = /sudden/i.test(x.how) && !/sudden/i.test(x.margin);
          return `<li><span>${yearLinkHtml(x.year)} · ${x.round}</span><strong class="${won?"won":"lost"}">${won?"Won":"Lost"}${x.margin?" "+x.margin:""}${sudden?", sudden death":""}</strong></li>`;
        }).join("")}</ul>
        <div class="mu-profile">${golferLinkHtml(m.opp)}’s profile</div>
      </div>
    </details>`;
  }).join("") : `<div class="tbl-note">No head-to-head match play recorded ${one ? "in "+one : "yet"}.</div>`;

  const yearTag = o => currentProfileYear==="all" ? `, ${yearLinkHtml(o.year)}` : "";
  const sameBestRound = view.bestN.course===view.bestG.course && view.bestN.round===view.bestG.round && (currentProfileYear!=="all" || view.bestN.year===view.bestG.year);
  const sameWorstRound = view.worstN.course===view.worstG.course && view.worstN.round===view.worstG.round && (currentProfileYear!=="all" || view.worstN.year===view.worstG.year);
  document.getElementById("pNotable").innerHTML = `
    <div class="nt-card good">
      <div class="nt-label">Best Round</div>
      <div class="nt-val">${fmtToPar(view.bestN.val)} net${sameBestRound?' / '+fmtToPar(view.bestG.val)+' gross':''}</div>
      <div class="nt-detail">${courseLinkHtml(view.bestN.course)} · ${view.bestN.round}${yearTag(view.bestN)}</div>
      ${sameBestRound ? '' : `<div class="nt-pair"><div class="nt-val">${fmtToPar(view.bestG.val)} gross</div><div class="nt-detail">${courseLinkHtml(view.bestG.course)} · ${view.bestG.round}${yearTag(view.bestG)}</div></div>`}
    </div>
    <div class="nt-card bad">
      <div class="nt-label">Worst Round</div>
      <div class="nt-val">${fmtToPar(view.worstN.val)} net${sameWorstRound?' / '+fmtToPar(view.worstG.val)+' gross':''}</div>
      <div class="nt-detail">${courseLinkHtml(view.worstN.course)} · ${view.worstN.round}${yearTag(view.worstN)}</div>
      ${sameWorstRound ? '' : `<div class="nt-pair"><div class="nt-val">${fmtToPar(view.worstG.val)} gross</div><div class="nt-detail">${courseLinkHtml(view.worstG.course)} · ${view.worstG.round}${yearTag(view.worstG)}</div></div>`}
    </div>`;

  document.getElementById("pArcFig").hidden = !!one;
  if(!one) drawProfileArc(name);
  renderProfileInsights(name, currentProfileYear);
}
// finishing place by year, first at the top
function drawStandings(name){
  if(currentProfileYear!=="all") return;
  const box = document.getElementById("pStandingsByYear");
  const list = Object.keys(recapData).sort().map(y=>({year:y, place:((recapData[y].field || []).find(x=>x.name===name) || {}).standing})).filter(s=>s.place!=null);
  box.innerHTML = "";
  if(!list.length) return;
  const W = Math.max(260, Math.round(box.getBoundingClientRect().width) || 700), H = 190, L = 24, R = 24, T = 28, B = 30;
  const last = Math.max(4, ...list.map(s=>s.place));
  const x = i => list.length===1 ? W/2 : L + i/(list.length-1)*(W-L-R), y = v => T + (v-1)/(last-1)*(H-T-B);
  const svg = el("svg", {viewBox:`0 0 ${W} ${H}`, role:"img", "aria-label":`${name}’s finish by year: ` + list.map(s=>`${ordinal(s.place)} in ${s.year}`).join(", ")}, box);
  el("line", {x1:L, x2:W-R, y1:y(1), y2:y(1), stroke:css("--line"), "stroke-width":1}, svg);
  if(list.length>1) el("path", {d:"M"+list.map((s,i)=>`${x(i)},${y(s.place)}`).join(" L"), fill:"none", stroke:css("--bar-line"), "stroke-width":2.5, "stroke-linejoin":"round"}, svg);
  list.forEach((s,i)=>{
    el("circle", {cx:x(i), cy:y(s.place), r:s.place===1 ? 7 : 5, fill:s.place===1 ? css("--gold") : css("--bar-line"), stroke:css("--surface"), "stroke-width":2}, svg);
    el("text", {x:x(i), y:y(s.place)-12, "text-anchor":"middle", "font-size":13, "font-weight":800, fill:css("--ink")}, svg).textContent = ordinal(s.place);
    el("text", {x:x(i), y:H-6, "text-anchor":"middle", "font-size":12, fill:css("--ink2")}, svg).textContent = s.year;
  });
}
function drawProfileArc(name){
  const svg=document.getElementById("profileArc");
  if(!svg || !name || !golferData[name] || currentProfileYear!=="all") return;
  svg.innerHTML="";
  const d = golferData[name];
  const metric = currentArcMetric;
  const isNet = metric==="net";
  const W=Math.max(300, Math.round(svg.getBoundingClientRect().width) || 940), H=280, mL=44, mR=22, mT=18, mB=36;   // drawn at the size it shows, so text never shrinks
  svg.setAttribute("viewBox",`0 0 ${W} ${H}`);
  const iw=W-mL-mR, ih=H-mT-mB;
  const allYears=Object.keys(recapData).sort();
  const shown = d.seasons.map(s=>isNet?s.ntp:s.gtp);
  const lo = isNet ? Math.min(-8, Math.floor(Math.min(...shown))-2) : 0;
  const hi = isNet ? Math.max(26, Math.ceil(Math.max(...shown))+2) : Math.max(56, Math.ceil(Math.max(...shown))+4);
  const step = isNet ? 6 : 12;
  const x=i=>mL+18+(i/(allYears.length-1))*(iw-18);
  const y=v=>mT+ih-((v-lo)/(hi-lo))*ih;
  for(let v=lo+(isNet?2:0); v<=hi; v+=step){
    el("line",{x1:mL,x2:W-mR,y1:y(v),y2:y(v),stroke:css("--line"),"stroke-width":1},svg);
    el("text",{x:mL-9,y:y(v)+4,"text-anchor":"end","font-size":12,fill:css("--muted")},svg).textContent=(v>=0?"+":"")+v;
  }
  allYears.forEach((yr,i)=>el("text",{x:x(i),y:H-8,"text-anchor":"middle","font-size":13,fill:css("--ink2")},svg).textContent=yr);

  // field average (dashed, muted)
  const fieldFn = isNet ? fieldAvgNtpForYear : fieldAvgGtpForYear;
  const fieldPts=[]; allYears.forEach((yr,i)=>{ const v=fieldFn(yr); if(v!==null) fieldPts.push([i,v]); });
  if(fieldPts.length>1){
    el("path",{d:"M"+fieldPts.map(p=>[x(p[0]),y(p[1])].join(",")).join(" L"),fill:"none",stroke:css("--muted"),"stroke-width":1.6,"stroke-dasharray":"5,4"},svg);
  }
  // golfer line
  const gPts=[]; allYears.forEach((yr,i)=>{ const s=d.seasons.find(s=>s.year===yr); if(s) gPts.push([i, isNet?s.ntp:s.gtp]); });
  if(gPts.length>1){
    el("path",{d:"M"+gPts.map(p=>[x(p[0]),y(p[1])].join(",")).join(" L"),fill:"none",stroke:css("--bar-line"),"stroke-width":2.6,"stroke-linejoin":"round"},svg);
  }
  gPts.forEach(([i,v])=>{
    const c=el("circle",{cx:x(i),cy:y(v),r:5,fill:css("--bar-line"),stroke:css("--surface"),"stroke-width":2},svg);
    el("text",{x:x(i),y:y(v)-11,"text-anchor":"middle","font-size":12,"font-weight":700,fill:css("--ink")},svg).textContent="+"+v.toFixed(1);
    c.addEventListener("mousemove",e=>showTip(e,`<strong>${name} · ${allYears[i]}</strong> — avg ${metric} +${v.toFixed(1)} to par`));
    c.addEventListener("mouseleave",hideTip);
  });
  if(lo<0 && hi>0){
    el("line",{x1:mL,x2:W-mR,y1:y(0),y2:y(0),stroke:css("--ink2"),"stroke-width":1},svg);
  }
  // legend
  el("line",{x1:mL,x2:mL+22,y1:mT-4,y2:mT-4,stroke:css("--bar-line"),"stroke-width":2.6},svg);
  el("text",{x:mL+28,y:mT,"font-size":11.5,fill:css("--ink2")},svg).textContent=name;
  el("line",{x1:mL+90,x2:mL+112,y1:mT-4,y2:mT-4,stroke:css("--muted"),"stroke-width":1.6,"stroke-dasharray":"5,4"},svg);
  el("text",{x:mL+118,y:mT,"font-size":11.5,fill:css("--ink2")},svg).textContent="Field average";
}
window.addEventListener("resize", ()=>{ if(currentProfile && !document.getElementById("profile").hidden){ drawProfileArc(currentProfile); drawStandings(currentProfile); } });
document.querySelectorAll("#arcMetricToggle button").forEach(btn=>{
  btn.addEventListener("click", ()=>{
    if(currentArcMetric===btn.dataset.metric) return;
    currentArcMetric = btn.dataset.metric;
    document.querySelectorAll("#arcMetricToggle button").forEach(b=>b.setAttribute("aria-selected", b===btn ? "true":"false"));
    document.getElementById("pArcTitle").textContent = currentArcMetric==="net" ? "Net to Par by Tournament" : "Gross to Par by Tournament";
    if(currentProfile) drawProfileArc(currentProfile);
  });
});

const profileSection = document.getElementById("profile");
const navToc = document.querySelector("nav.toc");
function showProfile(name){
  if(!golferData[name]) return;
  navToc.hidden = true;
  panels.forEach(p=>{ p.hidden = true; });
  drillSection.hidden = true;
  courseProfileSection.hidden = true;
  hofFullSection.hidden = true;
  profileSection.hidden = false;
  renderProfile(name);
  window.scrollTo({top:0, behavior:"auto"});
}
function hideProfile(){
  profileSection.hidden = true;
  navToc.hidden = false;
  location.hash = lastTab;
}
document.getElementById("backLink").addEventListener("click", hideProfile);

// ---------- course profile ----------
const courseProfileSection = document.getElementById("courseProfile");
let courseSortKey = null, courseSortDir = "asc";
const COURSE_ROUND_COLS = [
  {key:"year", label:"Year"},
  {key:"round", label:"Round", align:"left"},
  {key:"golfer", label:"Golfer", align:"left"},
  {key:"gross", label:"Gross"},
  {key:"net", label:"Net"},
  {key:"gtp", label:"Gross ±Par"},
  {key:"ntp", label:"Net ±Par"},
];
function courseRoundRows(course){
  return roundsData.filter(r=>r[2]===course).map(r=>({year:r[0], round:r[1], golfer:r[3], gross:r[4], net:r[5], gtp:r[6], ntp:r[7]}));
}
function courseRoundCellValue(row, key){
  if(key==="year") return yearLinkHtml(row.year);
  if(key==="golfer") return golferLinkHtml(row.golfer);
  if(key==="gtp"||key==="ntp") return fmtToPar(row[key]);
  return row[key];
}
function renderCourseTable(course){
  const cols = COURSE_ROUND_COLS;
  let rows = courseRoundRows(course);
  const sortKey = courseSortKey || "year";
  const sortDir = courseSortKey ? courseSortDir : "asc";
  rows.sort((a,b)=>{
    let va=a[sortKey], vb=b[sortKey];
    const cmp = typeof va==="string" ? va.localeCompare(vb) : va-vb;
    return sortDir==="asc" ? cmp : -cmp;
  });
  const thead = document.getElementById("coThead");
  thead.innerHTML = "<tr>" + cols.map(c=>`<th data-key="${c.key}"${c.align==="left"?' style="text-align:left"':''}>${c.label}<span class="sort-arrow">${sortKey===c.key ? (sortDir==="asc"?"↑":"↓") : "↕"}</span></th>`).join("") + "</tr>";
  thead.querySelectorAll("th[data-key]").forEach(th=>{
    th.setAttribute("aria-sort", sortKey===th.dataset.key ? (sortDir==="asc"?"ascending":"descending") : "none");
    th.addEventListener("click", ()=>{
      const key = th.dataset.key;
      const activeKey = courseSortKey || "year";
      const activeDir = courseSortKey ? courseSortDir : "asc";
      if(activeKey===key){ courseSortDir = activeDir==="asc" ? "desc" : "asc"; } else { courseSortDir = "asc"; }
      courseSortKey = key;
      renderCourseTable(course);
    });
  });
  const tbody = document.getElementById("coBody");
  tbody.innerHTML = rows.map(row=>"<tr>" + cols.map(c=>`<td${c.align==="left"?' style="text-align:left"':''}>${courseRoundCellValue(row,c.key)}</td>`).join("") + "</tr>").join("");
}
function renderCourseProfile(course){
  const d = courseDetail[course];
  if(!d) return;
  const rows = courseRoundRows(course);
  let bestNet=null, bestGross=null, worstNet=null, worstGross=null;
  rows.forEach(r=>{
    if(!bestNet || r.ntp<bestNet.ntp) bestNet=r;
    if(!bestGross || r.gtp<bestGross.gtp) bestGross=r;
    if(!worstNet || r.ntp>worstNet.ntp) worstNet=r;
    if(!worstGross || r.gtp>worstGross.gtp) worstGross=r;
  });
  document.getElementById("coName").textContent = course;
  document.getElementById("coSub").textContent = `${d.location} · ${d.tee} tees`;
  document.getElementById("coStats").innerHTML = `
    <div class="stat-tile"><div class="st-val">${d.rounds}</div><div class="st-label">Times Played</div></div>
    <div class="stat-tile"><div class="st-val">${fmtToPar(d.avgNtp,1)}</div><div class="st-label">Avg Net to Par</div></div>
    <div class="stat-tile"><div class="st-val">${fmtToPar(d.avgGtp,1)}</div><div class="st-label">Avg Gross to Par</div></div>
    <div class="stat-tile"><div class="st-val">${d.rating.toFixed(1)}</div><div class="st-label">Rating</div></div>
    <div class="stat-tile"><div class="st-val">${d.slope}</div><div class="st-label">Slope</div></div>
    <div class="stat-tile"><div class="st-val">${d.yards.toLocaleString()}</div><div class="st-label">Yards</div></div>`;

  const roundLine = r => r ? `${golferLinkHtml(r.golfer)} · ${r.round}, ${yearLinkHtml(r.year)}` : "";
  const sameBest = bestNet && bestGross && bestNet.golfer===bestGross.golfer && bestNet.round===bestGross.round && bestNet.year===bestGross.year;
  const sameWorst = worstNet && worstGross && worstNet.golfer===worstGross.golfer && worstNet.round===worstGross.round && worstNet.year===worstGross.year;
  document.getElementById("coNotable").innerHTML = !bestNet ? "" : `
    <div class="nt-card good">
      <div class="nt-label">Best Round</div>
      <div class="nt-val">${fmtToPar(bestNet.ntp)} net${sameBest?' / '+fmtToPar(bestGross.gtp)+' gross':''}</div>
      <div class="nt-detail">${roundLine(bestNet)}</div>
      ${sameBest ? '' : `<div class="nt-pair"><div class="nt-val">${fmtToPar(bestGross.gtp)} gross</div><div class="nt-detail">${roundLine(bestGross)}</div></div>`}
    </div>
    <div class="nt-card bad">
      <div class="nt-label">Worst Round</div>
      <div class="nt-val">${fmtToPar(worstNet.ntp)} net${sameWorst?' / '+fmtToPar(worstGross.gtp)+' gross':''}</div>
      <div class="nt-detail">${roundLine(worstNet)}</div>
      ${sameWorst ? '' : `<div class="nt-pair"><div class="nt-val">${fmtToPar(worstGross.gtp)} gross</div><div class="nt-detail">${roundLine(worstGross)}</div></div>`}
    </div>`;

  const byGolfer = [...new Set(rows.map(r=>r.golfer))].map(name=>{ const own = rows.filter(r=>r.golfer===name);
    return {name, ntp: own.reduce((t,r)=>t+r.ntp,0)/own.length, n: own.length}; }).sort((a,b)=>a.ntp-b.ntp);
  const worst = Math.max(1, ...byGolfer.map(g=>g.ntp));
  document.getElementById("coGolfers").innerHTML = barList(byGolfer.map((g,i)=>({label: golferLinkHtml(g.name), value: g.ntp, text: fmtToPar(g.ntp,1), sub: `${g.n} round${g.n===1?"":"s"}`, lead: i===0})), worst);
  courseSortKey = null; courseSortDir = "asc";
  renderCourseTable(course);
}
function showCourseProfile(course){
  if(!courseDetail[course]) return;
  navToc.hidden = true;
  panels.forEach(p=>{ p.hidden = true; });
  profileSection.hidden = true;
  drillSection.hidden = true;
  hofFullSection.hidden = true;
  courseProfileSection.hidden = false;
  renderCourseProfile(course);
  window.scrollTo({top:0, behavior:"auto"});
}
function hideCourseProfile(){
  courseProfileSection.hidden = true;
  navToc.hidden = false;
  location.hash = lastTab;
}
document.getElementById("courseBack").addEventListener("click", hideCourseProfile);

// ---------- drill-through views (stat-strip tiles) ----------
const drillSection = document.getElementById("drill");
const DRILL_KINDS = ["tournaments","golfers","courses","rounds"];
let drillSortKey = null, drillSortDir = "asc";
let currentDrill = null;

function drillRows(kind){
  if(kind==="tournaments"){
    return Object.keys(recapData).sort().map(y=>{
      const d = recapData[y];
      return { year:+y, location:d.location, champion:d.champion,
        rookiesArr: d.rookies || [],
        rookies: (d.rookies && d.rookies.length) ? d.rookies.join(", ") : "—" };
    });
  }
  if(kind==="golfers"){
    return Object.keys(golferData).map(name=>{
      const d = golferData[name];
      return { name, nick:nicknames[name], tournaments:d.years.length, titles:d.titles, bestFinish:bestFinish[name]||null };
    });
  }
  if(kind==="courses"){
    return Object.keys(courseDetail).map(c=>{
      const d = courseDetail[c];
      return Object.assign({course:c}, d);
    });
  }
  if(kind==="rounds"){
    return roundsData.map(r=>({ year:r[0], round:r[1], course:r[2], golfer:r[3], gross:r[4], net:r[5], gtp:r[6], ntp:r[7] }));
  }
  return [];
}

const DRILL_COLS = {
  tournaments: [
    {key:"year", label:"Year"},
    {key:"location", label:"Location", align:"left"},
    {key:"champion", label:"Champion", align:"left"},
    {key:"rookies", label:"Rookies", align:"left"},
  ],
  golfers: [
    {key:"name", label:"Golfer", align:"left"},
    {key:"tournaments", label:"Tournaments"},
    {key:"titles", label:"Championships"},
    {key:"bestFinish", label:"Best Finish"},
  ],
  courses: [
    {key:"course", label:"Course", align:"left"},
    {key:"location", label:"Location", align:"left"},
    {key:"rounds", label:"Rounds"},
    {key:"avgNtp", label:"Avg Net to Par"},
    {key:"rating", label:"Rating"},
    {key:"slope", label:"Slope"},
    {key:"yards", label:"Yards"},
  ],
  rounds: [
    {key:"year", label:"Year"},
    {key:"round", label:"Round", align:"left"},
    {key:"course", label:"Course", align:"left"},
    {key:"golfer", label:"Golfer", align:"left"},
    {key:"gross", label:"Gross"},
    {key:"net", label:"Net"},
    {key:"gtp", label:"Gross ±Par"},
    {key:"ntp", label:"Net ±Par"},
  ],
};

const DRILL_META = {
  tournaments: { title:"Tournaments", sub:"every DUBB to date",
    note:"", defaultSort:{key:"year",dir:"asc"} },
  golfers: { title:"Golfers", sub:"",
    note:"Best Finish is the lowest (best) standing on record for that golfer.",
    defaultSort:{key:"tournaments",dir:"desc"} },
  courses: { title:"Courses Played", sub:"every course with individually-scored rounds on the books",
    note:"Rating, slope, yardage and tees come from the Courses tab of the tournament Sheet.",
    defaultSort:{key:"avgNtp",dir:"desc"} },
  rounds: { title:"Rounds", sub:`all ${roundsData.length} individually-scored rounds`,
    note:"Team-scramble rounds aren't individually scored and are excluded here, same as everywhere else on this dashboard.",
    defaultSort:{key:"year",dir:"asc"} },
};

function drillCellValue(kind, row, key){
  if((kind==="tournaments"||kind==="rounds") && key==="year"){
    return `<button type="button" class="year-link" data-year="${row.year}">${row.year}</button>`;
  }
  if(kind==="tournaments" && key==="champion"){
    return `<button type="button" class="golfer-link" data-name="${row.champion}">${row.champion}</button>`;
  }
  if(kind==="tournaments" && key==="rookies"){
    if(!row.rookiesArr.length) return "—";
    return row.rookiesArr.map(n=>`<button type="button" class="golfer-link" data-name="${n}">${n}</button>`).join(", ");
  }
  if(kind==="golfers"){
    if(key==="name") return `<button type="button" class="golfer-link" data-name="${row.name}">${row.name}</button>${row.nick && row.nick!==row.name ? ` <span class="drill-note">“${row.nick}”</span>` : ""}`;
    if(key==="titles") return row.titles>0 ? `<span class="tro" style="display:inline-flex;gap:2px;color:var(--gold-ink)">${trophies(row.titles)}</span> ${row.titles}` : "—";
    if(key==="bestFinish") return row.bestFinish ? `<span class="finish-pill">${ordinal(row.bestFinish)}</span>` : "—";
  }
  if(kind==="courses"){
    if(key==="course") return courseLinkHtml(row.course);
    if(key==="rating") return row.rating.toFixed(1);
    if(key==="avgNtp") return fmtToPar(row.avgNtp,1);
    if(key==="yards") return row.yards.toLocaleString();
  }
  if(kind==="rounds"){
    if(key==="course") return courseLinkHtml(row.course);
    if(key==="golfer") return `<button type="button" class="golfer-link" data-name="${row.golfer}">${row.golfer}</button>`;
    if(key==="gtp"||key==="ntp") return fmtToPar(row[key]);
  }
  return row[key];
}

function renderDrillTable(){
  const kind = currentDrill;
  const cols = DRILL_COLS[kind];
  let rows = drillRows(kind);
  const sortKey = drillSortKey || DRILL_META[kind].defaultSort.key;
  const sortDir = drillSortKey ? drillSortDir : DRILL_META[kind].defaultSort.dir;
  rows.sort((a,b)=>{
    let va=a[sortKey], vb=b[sortKey];
    if(va==null) va = typeof vb==="number" ? -Infinity : "";
    if(vb==null) vb = typeof va==="number" ? -Infinity : "";
    const cmp = typeof va==="string" ? va.localeCompare(vb) : va-vb;
    return sortDir==="asc" ? cmp : -cmp;
  });

  const thead = document.getElementById("drillThead");
  thead.innerHTML = "<tr>" + cols.map(c=>`<th data-key="${c.key}"${c.align==="left"?' style="text-align:left"':''}>${c.label}<span class="sort-arrow">${sortKey===c.key ? (sortDir==="asc"?"↑":"↓") : "↕"}</span></th>`).join("") + "</tr>";
  thead.querySelectorAll("th[data-key]").forEach(th=>{
    th.setAttribute("aria-sort", sortKey===th.dataset.key ? (sortDir==="asc"?"ascending":"descending") : "none");
    th.addEventListener("click", ()=>{
      const key = th.dataset.key;
      const activeKey = drillSortKey || DRILL_META[kind].defaultSort.key;
      const activeDir = drillSortKey ? drillSortDir : DRILL_META[kind].defaultSort.dir;
      if(activeKey===key){
        drillSortDir = activeDir==="asc" ? "desc" : "asc";
      } else {
        drillSortDir = "asc";
      }
      drillSortKey = key;
      renderDrillTable();
    });
  });

  const tbody = document.getElementById("drillBody");
  tbody.innerHTML = rows.map(row=>{
    return "<tr>" + cols.map(c=>`<td${c.align==="left"?' style="text-align:left"':''}>${drillCellValue(kind,row,c.key)}</td>`).join("") + "</tr>";
  }).join("");
}

function tournamentsByLocation(){
  const groups = {};
  Object.keys(recapData).sort().forEach(y=>{
    const d = recapData[y];
    (groups[d.location] = groups[d.location]||[]).push({year:y, champion:d.champion, rookies:d.rookies||[]});
  });
  return groups;
}
function renderTournamentMap(){
  const svg = document.getElementById("tournamentMap");
  if(!svg) return;
  svg.innerHTML = "";
  const groups = tournamentsByLocation();
  const hostedStates = new Set(Object.keys(groups).map(loc=>LOCATION_STATE[loc]).filter(Boolean));
  Object.keys(US_MAP).forEach(pid=>{
    el("path", {d:US_MAP[pid].d, class:"map-state"+(hostedStates.has(pid)?" hosted":""), "aria-label":US_MAP[pid].l}, svg);
  });
  Object.keys(groups).forEach(loc=>{
    const coord = TOURNAMENT_COORDS[loc];
    if(!coord) return;
    const entries = groups[loc].slice().sort((a,b)=>a.year.localeCompare(b.year));
    const count = entries.length;
    const latest = entries[entries.length-1].year;
    const r = count>1 ? 12 : 9;
    const g = el("g", {class:"map-pin", tabindex:"0", role:"button",
      "aria-label": `${loc}: ${count} tournament${count>1?"s":""}, click to open the ${latest} recap`}, svg);
    el("circle",{cx:coord[0],cy:coord[1],r:r+5,class:"map-pin-halo"}, g);
    el("circle",{cx:coord[0],cy:coord[1],r:r,class:"map-pin-dot"}, g);
    if(count>1){
      el("text",{x:coord[0],y:coord[1]+4,"text-anchor":"middle",class:"map-pin-count"}, g).textContent = count;
    }
    const tipHtml = `<div style="font-weight:700;margin-bottom:4px">${loc}</div>` +
      entries.slice().reverse().map(e=>{
        const rk = e.rookies.length ? ` · rookie${e.rookies.length>1?"s":""}: ${e.rookies.join(", ")}` : "";
        return `<div>${e.year} — ${e.champion} champion${rk}</div>`;
      }).join("");
    const go = ()=>{ selectTab("recap"); renderRecap(latest); };
    g.addEventListener("mousemove", evt=>showTip(evt, tipHtml));
    g.addEventListener("mouseleave", hideTip);
    g.addEventListener("click", go);
    g.addEventListener("keydown", evt=>{ if(evt.key==="Enter"||evt.key===" "){ evt.preventDefault(); go(); } });
  });
}
function renderDrillExtra(kind){
  const host = document.getElementById("drillExtra");
  if(kind!=="tournaments"){ host.innerHTML=""; return; }
  host.innerHTML = `<figure class="fig map-fig">
    <svg id="tournamentMap" viewBox="${US_MAP_VIEWBOX}" role="img" aria-label="Map of the United States with a pin at each DUBB host city"></svg>
  </figure>`;
  renderTournamentMap();
}
function showDrill(kind){
  if(DRILL_KINDS.indexOf(kind)===-1) return;
  currentDrill = kind;
  drillSortKey = null; drillSortDir = "asc";
  navToc.hidden = true;
  panels.forEach(p=>{ p.hidden = true; });
  profileSection.hidden = true;
  courseProfileSection.hidden = true;
  hofFullSection.hidden = true;
  drillSection.hidden = false;
  document.getElementById("drillTitle").textContent = DRILL_META[kind].title;
  document.getElementById("drillSub").textContent = DRILL_META[kind].sub;
  document.getElementById("drillNote").textContent = DRILL_META[kind].note;
  renderDrillExtra(kind);
  renderDrillTable();
  window.scrollTo({top:0, behavior:"auto"});
}
function hideDrill(){
  drillSection.hidden = true;
  navToc.hidden = false;
  location.hash = lastTab;
}
document.getElementById("drillBack").addEventListener("click", hideDrill);
document.querySelectorAll('.stat-tile[data-drill]').forEach(btn=>{
  btn.addEventListener("click", ()=>{ location.hash = "drill-"+btn.dataset.drill; });
});

// ---------- hall of fame: full-list drill-through ----------
const hofFullSection = document.getElementById("hofFull");
const hofFullData = {};
(function(){
  const part = p => typeof p==="string" ? p : p.year ? yearLinkHtml(p.year) : courseLinkHtml(p.course);
  const detail = e => e.detail.map(part).join("");
  const photo = n => `<div class="hof-photo" data-photo-name="${n}"></div>`;
  const who = e => e.course ? courseLinkHtml(e.course) : e.golfers.map(golferLinkHtml).join(" &amp; ");
  const BARS = /match-play|wins|pars|birdies|eagles|average-/;      // counts, shares and career averages compare by length
  const size = v => Math.abs(parseFloat(v.replace("−","-"))) || 0;
  document.querySelectorAll(".hof-row").forEach(row=>{
    const title = row.querySelector("[data-hof-id]"), id = title.dataset.hofId, ranks = hof[id] || [], sub = row.querySelector(".hof-row-sub");
    if(id==="by-round-best-scramble-scores") sub.textContent = "front-9 two-man scramble · hole scores recorded " + Object.keys(scrambleTeams).join(", ");
    const shown = ranks.slice(0,3), max = BARS.test(id) ? Math.max(0, ...shown.map(r=>size(r.val))) : 0;
    const count = ranks.reduce((s,r)=>s+r.entries.length,0);
    row.querySelector(".hof-squares").outerHTML = `<ol class="rank-list">${shown.map((r,i)=>{
      const tied = r.entries.length > 3;          // a long tie is a list of names, not a stack of cards
      const body = tied ? `<span class="rk-name">${r.entries.length} tied</span><span class="rk-detail">${r.entries.map(e=>who(e) + (e.detail.length ? ` <small>${detail(e)}</small>` : "")).join(", ")}</span>`
        : r.entries.map(e=>`<span class="rk-who">${e.golfers ? `<span class="rk-faces">${e.golfers.map(photo).join("")}</span>` : ""}<span class="rk-body"><span class="rk-name">${who(e)}</span>${e.detail.length ? `<span class="rk-detail">${detail(e)}</span>` : ""}</span></span>`).join("");
      return `<li class="rk-row" data-rank="${i+1}"><span class="rk-no">${i+1}</span><span class="rk-body">${body}</span><strong class="rk-val">${r.val.replace(/ (net|gross|team)$/," <small>$1</small>")}</strong>${max ? `<span class="rk-bar" aria-hidden="true"><i style="width:${pctOf(size(r.val), max)}%"></i></span>` : ""}</li>`;
    }).join("")}</ol>` + (ranks.length > 3 ? `<button type="button" class="rk-all" data-hof-open="${id}">All ${count} entries</button>` : "");
    hofFullData[id] = {title: title.textContent, sub: sub.textContent, count,
      rows: ranks.map((r,i)=>`<tr><td class="hof-full-rank">${i+1}</td><td class="hof-full-names">` + r.entries.map(e=>`<div class="hof-full-entry"><span class="hof-full-name">${who(e)}</span>${e.detail.length ? `<span class="hof-full-detail">${detail(e)}</span>` : ""}</div>`).join("") + `</td><td class="hof-full-val">${r.val}</td></tr>`).join("")};
  });
  document.querySelectorAll("[data-hof-open]").forEach(btn=>btn.addEventListener("click", ()=>{ location.hash = "hof-full-"+btn.dataset.hofOpen; }));

  // one group on screen at a time, so the page stays short
  const groups = [...document.querySelectorAll(".hof-group")], picker = document.getElementById("hofPicker");
  const show = n => {
    groups.forEach((g,i)=>{ g.hidden = i!==n; });
    [...picker.children].forEach((b,i)=>b.setAttribute("aria-pressed", i===n ? "true" : "false"));
  };
  groups.forEach((g,i)=>{
    const b = document.createElement("button"); b.type = "button"; b.textContent = g.querySelector(".hof-group-title").textContent;
    b.addEventListener("click", ()=>show(i)); picker.appendChild(b);
  });
  show(0);
})();
function showHofFull(id){
  const d = hofFullData[id];
  if(!d) return;
  navToc.hidden = true;
  panels.forEach(p=>{ p.hidden = true; });
  profileSection.hidden = true;
  drillSection.hidden = true;
  courseProfileSection.hidden = true;
  hofFullSection.hidden = false;
  document.getElementById("hofFullTitle").textContent = d.title;
  document.getElementById("hofFullSub").textContent = d.sub + " · full list, " + d.count + (d.count===1 ? " entry" : " entries");
  document.getElementById("hofFullBody").innerHTML = d.rows;
  window.scrollTo({top:0, behavior:"auto"});
}
function hideHofFull(){
  hofFullSection.hidden = true;
  navToc.hidden = false;
  location.hash = lastTab;
}
document.getElementById("hofFullBack").addEventListener("click", hideHofFull);
document.querySelectorAll('.hof-row-title[data-hof-id]').forEach(btn=>{
  btn.addEventListener("click", ()=>{ location.hash = "hof-full-"+btn.dataset.hofId; });
});

// ---------- tabs ----------
const tabs = Array.from(document.querySelectorAll('nav.toc [role="tab"]'));
const panels = Array.from(document.querySelectorAll('section[role="tabpanel"]'));
let lastTab = panels[0].id;
function selectTab(id, opts){
  opts = opts || {};
  const target = panels.some(p=>p.id===id) ? id : panels[0].id;
  lastTab = target;
  profileSection.hidden = true;
  drillSection.hidden = true;
  courseProfileSection.hidden = true;
  hofFullSection.hidden = true;
  navToc.hidden = false;
  tabs.forEach(t=>{
    const active = t.dataset.target===target;
    t.setAttribute("aria-selected", active ? "true" : "false");
    t.tabIndex = active ? 0 : -1;
    if(active) t.scrollIntoView({inline:"nearest", block:"nearest"});
  });
  panels.forEach(p=>{ p.hidden = p.id!==target; });
  if(opts.focus){
    const t = tabs.find(t=>t.dataset.target===target);
    if(t) t.focus();
  }
  if(opts.scroll!==false) window.scrollTo({top:0, behavior:"auto"});
  if(opts.pushHash!==false) history.replaceState(null,"","#"+target);
}
tabs.forEach((t,i)=>{
  t.addEventListener("click", ()=>selectTab(t.dataset.target));
  t.addEventListener("keydown", e=>{
    let n=null;
    if(e.key==="ArrowRight") n=tabs[(i+1)%tabs.length];
    else if(e.key==="ArrowLeft") n=tabs[(i-1+tabs.length)%tabs.length];
    else if(e.key==="Home") n=tabs[0];
    else if(e.key==="End") n=tabs[tabs.length-1];
    if(n){ e.preventDefault(); selectTab(n.dataset.target, {focus:true}); }
  });
});
function routeHash(opts){
  const raw = location.hash.replace("#","");
  if(raw.indexOf("profile-")===0){
    const name = decodeURIComponent(raw.slice("profile-".length));
    if(golferData[name]){ showProfile(name); return; }
  }
  if(raw.indexOf("drill-")===0){
    const kind = raw.slice("drill-".length);
    if(DRILL_KINDS.indexOf(kind)!==-1){ showDrill(kind); return; }
  }
  if(raw.indexOf("course-")===0){
    const course = decodeURIComponent(raw.slice("course-".length));
    if(courseDetail[course]){ showCourseProfile(course); return; }
  }
  if(raw.indexOf("hof-full-")===0){
    const id = raw.slice("hof-full-".length);
    if(hofFullData[id]){ showHofFull(id); return; }
  }
  selectTab(raw || panels[0].id, opts);
}
(function(){
  // everything "current" is derived from the data: latest recap year, its champion, and the record counts
  const yrs = Object.keys(recapData).sort();
  const latest = yrs[yrs.length-1], d = recapData[latest];
  const champName = d.champion;
  const set = (id, v) => { const el = document.getElementById(id); if(el) el.textContent = v; };
  set("heroEst", `Record book ${yrs[0]}–${latest}`);
  set("footText", `The DUBB Classic · Record book ${yrs[0]}–${latest}`);
  const cbYear = document.getElementById("cbYear"); cbYear.textContent = latest; cbYear.dataset.year = latest;
  const cbName = document.getElementById("cbName"); cbName.textContent = champName; cbName.dataset.name = champName;
  set("cbMeta", d.location);
  const counts = {tournaments: yrs.length, golfers: Object.keys(golferData).length, courses: Object.keys(courseDetail).length, rounds: roundsData.length};
  document.querySelectorAll("[data-stat]").forEach(el=>{ el.textContent = counts[el.dataset.stat]; });
  const slot = document.getElementById("champPhoto");
  const photo = photoData[champName];
  if(photo){
    slot.innerHTML = `<img loading="lazy" decoding="async" src="${photo}" alt="${champName} player photo">`;
  } else {
    slot.innerHTML = `<div class="cp-fallback">${champName.trim().charAt(0)}</div>`;
  }
  const titles = (golferData[champName] && golferData[champName].titles) || 0;
  const trophiesSlot = document.getElementById("cbTrophies");
  if(titles > 0){
    trophiesSlot.innerHTML = trophies(titles);
    trophiesSlot.setAttribute("role","img");
    trophiesSlot.setAttribute("aria-label", titles+" title"+(titles>1?"s":""));
  }
})();
(function(){
  document.querySelectorAll(".hof-photo[data-photo-name]").forEach(slot=>{
    const name = slot.dataset.photoName;
    const photo = photoData[name];
    if(photo){
      slot.innerHTML = `<img loading="lazy" decoding="async" src="${photo}" alt="${name}">`;
    } else {
      slot.classList.add("hof-photo-fallback");
      slot.textContent = name.trim().charAt(0);
    }
  });
})();
routeHash({scroll:false, pushHash:false});
window.addEventListener("hashchange", ()=>routeHash({scroll:false, pushHash:false}));

/* ---- live leaderboard: reads straight from the DUBB Classic Google Sheet ---- */
(function(){
  const SHEET_ID = "1TkmJ3fWUI5G_2M5MVg6dG-jldJ6HTPD6iTMNNRxtiGc";
  const REFRESH_MS = 60000;
  const SEED_STROKES = {1:"−6",2:"−4",3:"−4",4:"−3",5:"−2",6:"−2",7:"−1",8:"E"};

  function esc(s){ return String(s==null?"":s).replace(/[&<>]/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c])); }
  function fmtNum(n){ return (n===null||n===undefined||n==="") ? "–" : n; }

  // the sheet may use a nickname ("Gurk"); map it to the golfer's name used everywhere else on the site
  const nickToName = {};
  Object.keys(nicknames).forEach(n=>{ nickToName[String(nicknames[n]).toLowerCase()] = n; });
  nickToName["gurk"] = "Gurgee";   // older sheet tabs still say Gurk; show him as Gurgee everywhere
  function canon(raw){
    if(raw==null || raw==="") return raw;
    const s = String(raw).trim();
    return golferData[s] ? s : (nickToName[s.toLowerCase()] || s);
  }

  // flash a cell when its value changes between refreshes (not on first load)
  let firstRender = true;
  const prevText = {};
  function setText(id, val){
    const el = document.getElementById(id);
    if(!el) return;
    const next = String(val);
    if(el.textContent !== next){
      el.textContent = next;
      if(!firstRender && prevText[id]!==undefined){
        el.classList.remove("changed"); void el.offsetWidth; el.classList.add("changed");
      }
    }
    prevText[id] = next;
    if(el.classList.contains("bracket-name")){ el.classList.toggle("set", next!=="–"); el.title = next!=="–" ? next : ""; }
  }

  function gvizUrl(sheetName){
    return "https://docs.google.com/spreadsheets/d/"+SHEET_ID+"/gviz/tq?tqx=out:json&sheet="+encodeURIComponent(sheetName)+"&headers=1&_ts="+Date.now();
  }

  // Google's gviz endpoint wraps its JSON in a JS call and sometimes guesses
  // the header row wrong (treats row 1 as data) — handle both cases.
  function parseGvizTable(text){
    const m = text.match(/setResponse\(([\s\S]*)\)\s*;?\s*$/);
    if(!m) throw new Error("unexpected response from sheet");
    const data = JSON.parse(m[1]);
    const table = data.table || {cols:[], rows:[]};
    let headers, dataRows;
    if(table.parsedNumHeaders && table.parsedNumHeaders > 0){
      headers = table.cols.map(c => (c.label || c.id || "").trim());
      dataRows = table.rows || [];
    } else {
      headers = ((table.rows && table.rows[0] && table.rows[0].c) || []).map(cell => cell ? String(cell.v).trim() : "");
      dataRows = (table.rows || []).slice(1);
    }
    return dataRows.map(r=>{
      const obj = {};
      (r.c || []).forEach((cell, i)=>{ obj[headers[i]] = cell ? cell.v : null; });
      return obj;
    });
  }

  async function fetchSheetRows(sheetName){
    const res = await fetch(gvizUrl(sheetName), {cache:"no-store"});
    if(!res.ok) throw new Error("HTTP "+res.status);
    return parseGvizTable(await res.text());
  }

  // The leaderboard reads the new database tabs (Round Points, Matches) for the
  // most recent tournament that has any data: the finished year, or the one in progress.
  const num = v => (v===null||v===undefined||v==="") ? null : (isFinite(Number(v)) ? Number(v) : null);
  function ordinal(n){ n = Number(n); const t = n%100; if(t>=11&&t<=13) return n+"th"; return n+({1:"st",2:"nd",3:"rd"}[n%10]||"th"); }

  function latestYear(rows){
    return rows.map(r=>num(r["Tournament"])).filter(y=>y!==null).reduce((a,b)=>Math.max(a,b), 0) || null;
  }

  function buildStandings(pointRows, year){
    const by = {};
    pointRows.filter(r=>num(r["Tournament"])===year && r["Golfer"]).forEach(r=>{
      const name = canon(r["Golfer"]);
      const g = by[name] || (by[name] = {name, r1:[], r2:[], pts:[], order:Object.keys(by).length});
      const round = String(r["Round"]||"").trim().toUpperCase();
      const place = num(r["Place"]);
      (round.startsWith("R2") ? g.r2 : g.r1).push(place);
      g.pts.push(num(r["Points"]));
    });
    const list = Object.values(by).map(g=>{
      const known = g.pts.length>0 && g.pts.every(x=>x!==null);
      const sum = a => a.every(x=>x!==null) && a.length ? a.reduce((x,y)=>x+y,0) : null;
      return {name:g.name, r1:g.r1.length?g.r1.join("/"):null, r2:g.r2.length?g.r2.join("/"):null,
        r1n:sum(g.r1), r2n:sum(g.r2), total: known ? g.pts.reduce((x,y)=>x+y,0) : null, _i:g.order};
    });
    // ranked by points when the sheet has them, otherwise by combined finishing places (lower is better)
    const havePoints = list.length>0 && list.every(g=>g.total!==null);
    return list.sort((a,b)=> havePoints
      ? (b.total-a.total) || (a._i-b._i)
      : ((a.r1n??99)+(a.r2n??99))-((b.r1n??99)+(b.r2n??99)) || (a._i-b._i));
  }

  // Moving Day rows -> "Match 1".."Match 8": front 9 rows in order, then back 9 rows in order
  // Final Results tab -> the same shape the live Sunday board uses (only when the year has Sunday finishes and totals)
  function buildFinalBoard(rows, year){
    const list = (rows||[]).filter(r=>num(r["Tournament"])===year && r["Golfer"] && num(r["Sunday finish"])!==null && num(r["Sunday total (net to par)"])!==null)
      .map(r=>({name:canon(r["Golfer"]), pos:num(r["Sunday finish"]), start:num(r["Starting strokes"])||0, total:num(r["Sunday total (net to par)"]), thru:18, tie:false,
        champ:String(r["Champion"]||"").trim().toUpperCase()==="Y"}))
      .sort((a,b)=>a.pos-b.pos);
    if(list.length<2) return null;
    const champ = list.find(p=>p.champ);
    return {sunday:list, champion: champ ? champ.name : null};
  }

  function buildMatches(matchRows, year){
    const md = matchRows.filter(r=>num(r["Tournament"])===year && /moving day/i.test(String(r["Stage"]||"")));
    const front = md.filter(r=>/front/i.test(r["Stage"])), back = md.filter(r=>/back/i.test(r["Stage"]));
    return front.slice(0,4).concat(back.slice(0,4)).map((r,i)=>({
      "Match":"Match "+(i+1), "Player 1":r["Player 1"], "Player 2":r["Player 2"], "Winner":r["Winner"]
    }));
  }

  function matchRow(matchRows, label){
    const row = matchRows.find(r => String(r["Match"]||"").trim()===label) || {};
    return {
      "Player 1": canon(row["Player 1"]), "Player 2": canon(row["Player 2"]), "Winner": canon(row["Winner"])
    };
  }

  // winner/loser for a match given its two player names and whichever name
  // the sheet's Winner column holds (if any).
  function pairResult(p1, p2, winnerRaw){
    const w = winnerRaw ? String(winnerRaw).trim() : "";
    if(!w || !p1 || !p2) return {winner: w || null, loser: null};
    if(w===p1) return {winner:p1, loser:p2};
    if(w===p2) return {winner:p2, loser:p1};
    return {winner:w, loser:null};
  }

  function renderStandings(ranked){
    const tbody = document.getElementById("standingsBody");
    if(!tbody) return;
    const hasTotals = ranked.some(g=>g.total!==null && g.total!==undefined);
    const tbl = tbody.closest("table");
    if(tbl) tbl.classList.toggle("no-total", !hasTotals);
    const live = ranked.some(g=>g.f!==undefined);
    if(tbl) tbl.classList.toggle("live-cols", live);
    if(tbl){ const tr = tbl.querySelector("thead tr");
      if(tr) tr.innerHTML = `<th class="pos" id="standRankHead">${hasTotals ? "Seed" : "Rank"}</th><th class="who">Golfer</th>`
        + (live ? `<th class="col-r">R1 F9</th><th class="col-r">R1 B9</th><th class="col-r">R2</th><th>Total</th>` : `<th class="col-r">R1</th><th class="col-r">R2</th><th>Total pts</th>`); }
    if(live){
      tbody.innerHTML = ranked.map((g,idx)=>{
        const seed = idx+1, key = esc(g.name);
        return `<tr data-who="${key}"><td class="pos">${seed}</td>`
          + `<td class="who">${KNOWN_GOLFERS.has(g.name) ? golferLinkHtml(g.name) : esc(g.name)}</td>`
          + `<td class="col-r">${g.f}</td><td class="col-r">${g.b}</td><td class="col-r">${g.r2}</td>`
          + `<td class="total" data-total="${esc(fmtNum(g.total))}">${fmtNum(g.total)}</td></tr>`;
      }).join("");
      tbody.querySelectorAll("tr").forEach(tr=>{ prevText["tot:"+tr.dataset.who] = tr.querySelector(".total").dataset.total; });
      return;
    }
    tbody.innerHTML = ranked.map((g,idx)=>{
      const seed = idx+1;
      const plc = v => (v===null||v===undefined) ? "–" : /^\d+(\/\d+)*$/.test(String(v)) ? String(v).split("/").map(x=>ordinal(x)).join(" / ") : String(v);
      const detail = `R1 ${plc(g.r1)} · R2 ${plc(g.r2)}`;
      const key = esc(g.name);
      return `<tr data-who="${key}"><td class="pos">${seed}</td>`
        + `<td class="who">${KNOWN_GOLFERS.has(g.name) ? golferLinkHtml(g.name) : esc(g.name)}<div class="st-detail">${esc(detail)}</div></td>`
        + `<td class="col-r">${plc(g.r1)}</td><td class="col-r">${plc(g.r2)}</td>`
        + `<td class="total" data-total="${esc(fmtNum(g.total))}">${fmtNum(g.total)}</td></tr>`;
    }).join("");
    if(!firstRender){
      tbody.querySelectorAll("tr").forEach(tr=>{
        const t = tr.querySelector(".total");
        const was = prevText["tot:"+tr.dataset.who];
        if(was!==undefined && was!==t.dataset.total) t.classList.add("changed");
      });
    }
    tbody.querySelectorAll("tr").forEach(tr=>{ prevText["tot:"+tr.dataset.who] = tr.querySelector(".total").dataset.total; });
  }

  // The strip follows the tournament: R1+2 points standings -> R3 match play (front 9, then back 9) -> championship round (stroke play, seeded starting strokes)
  function renderChip(ranked, mm, seedAssign){
    const main = document.getElementById("lcMain");
    const go = document.getElementById("lcGo");
    if(!main) return;
    const front = mm.slice(0,4), back = mm.slice(4,8);
    const hasPairs = front.some(x=>x.p1 || x.p2);
    const frontDone = front.every(x=>x.r.winner);
    const allDone = mm.every(x=>x.r.winner);
    const item = x => {
      const a = x.p1 ? esc(x.p1) : "TBD", b = x.p2 ? esc(x.p2) : "TBD";
      if(x.r.winner){
        const loser = x.r.loser ? esc(x.r.loser) : (x.r.winner===x.p1 ? b : a);
        return `<b>${esc(x.r.winner)}</b> def. ${loser}`;
      }
      return `${a} vs ${b}`;
    };
    const join = list => list.map(item).join(" · ");
    let html, goText;
    if(allDone){
      const top = [1,2,3,4,5,6,7,8].filter(s=>seedAssign[s]).slice(0,4)
        .map(s=> s===1 ? `<b>1 ${esc(seedAssign[s])} ${SEED_STROKES[s]}</b>` : `${s} ${esc(seedAssign[s])} ${SEED_STROKES[s]}`);
      html = `<b>Sunday · Championship round (stroke play)</b> · Starting strokes: ${top.join(" · ")}`;
      goText = "Open seeding →";
    } else if(hasPairs && frontDone){
      html = `<b>Saturday · Round 3 Moving Day · Back 9</b> · ${join(back)}`;
      goText = "Open bracket →";
    } else if(hasPairs){
      html = `<b>Saturday · Round 3 Moving Day · Front 9</b> · ${join(front)}`;
      goText = "Open bracket →";
    } else {
      const top = ranked.slice(0,3);
      html = top.length
        ? `<b>Rounds 1 &amp; 2 standings</b> · ` + top.map(g=>`${esc(g.name)} ${fmtNum(g.total)}`).join(" · ")
        : "No standings posted yet";
      goText = "Open standings →";
    }
    main.innerHTML = html;
    if(go) go.textContent = goText;
    applyStage(allDone ? "seeding" : (hasPairs ? "bracket" : "standings"));
  }

  // Stages stay in tournament order. The current one is open and marked; the others are collapsed for reference.
  let lastStage = null;
  let forcedStage = null, forcedAlso = [], tournamentOver = false;
  function applyStage(stage){
    if(forcedStage) stage = forcedStage;
    const ids = ["standings","bracket","seeding"];          // tournament order; only the current stage is open
    const order = ids;
    const changed = stage !== lastStage;
    ids.forEach(id=>{
      const el = document.getElementById("stage-"+id);
      if(!el) return;
      el.style.order = order.indexOf(id);
      el.classList.toggle("is-now", !tournamentOver && id===stage);
      if(changed) el.open = (id===stage) || forcedAlso.includes(id);                    // don't fight a golfer who opened or closed one by hand
    });
    lastStage = stage;
  }

  function renderAll(ranked, matchRows){
    renderStandings(ranked);
    const m = {};
    for(let i=1;i<=8;i++) m[i] = matchRow(matchRows, "Match "+i);

    // Front 9 (Match 1-4): mirror whatever the sheet says, verbatim.
    const r1 = pairResult(m[1]["Player 1"], m[1]["Player 2"], m[1]["Winner"]);
    const r2 = pairResult(m[2]["Player 1"], m[2]["Player 2"], m[2]["Winner"]);
    const r3 = pairResult(m[3]["Player 1"], m[3]["Player 2"], m[3]["Winner"]);
    const r4 = pairResult(m[4]["Player 1"], m[4]["Player 2"], m[4]["Winner"]);

    for(let i=1;i<=4;i++){
      const row = m[i];
      setText("m"+i+"seed1", "Seed "+(2*i-1));
      setText("m"+i+"name1", row["Player 1"] ? String(row["Player 1"]).trim() : "–");
      setText("m"+i+"seed2", "Seed "+(2*i));
      setText("m"+i+"name2", row["Player 2"] ? String(row["Player 2"]).trim() : "–");
    }

    // Back 9 (Match 5-8): matchups are computed from who won/lost Front 9;
    // the Winner for each comes straight from the sheet once Michael fills it in.
    const m5p1 = r1.winner, m5p2 = r2.winner;
    const r5 = pairResult(m5p1, m5p2, m[5]["Winner"]);
    const m6p1 = r1.loser, m6p2 = r3.winner;
    const r6 = pairResult(m6p1, m6p2, m[6]["Winner"]);
    const m7p1 = r2.loser, m7p2 = r4.winner;
    const r7 = pairResult(m7p1, m7p2, m[7]["Winner"]);
    const m8p1 = r3.loser, m8p2 = r4.loser;
    const r8 = pairResult(m8p1, m8p2, m[8]["Winner"]);

    setText("m5name1", m5p1 || "–");
    setText("m5name2", m5p2 || "–");
    setText("m6name1", m6p1 || "–");
    setText("m6name2", m6p2 || "–");
    setText("m7name1", m7p1 || "–");
    setText("m7name2", m7p2 || "–");
    setText("m8name1", m8p1 || "–");
    setText("m8name2", m8p2 || "–");

    const seedAssign = {
      1: r5.winner, 3: r5.loser,
      2: r6.winner, 5: r6.loser,
      4: r7.winner, 6: r7.loser,
      7: r8.winner, 8: r8.loser
    };
    for(let s=1; s<=8; s++) setText("seedName"+s, seedAssign[s] || "–");
    renderChip(ranked, [
      {p1:m[1]["Player 1"], p2:m[1]["Player 2"], r:r1}, {p1:m[2]["Player 1"], p2:m[2]["Player 2"], r:r2},
      {p1:m[3]["Player 1"], p2:m[3]["Player 2"], r:r3}, {p1:m[4]["Player 1"], p2:m[4]["Player 2"], r:r4},
      {p1:m5p1, p2:m5p2, r:r5}, {p1:m6p1, p2:m6p2, r:r6}, {p1:m7p1, p2:m7p2, r:r7}, {p1:m8p1, p2:m8p2, r:r8}
    ], seedAssign);

    const champBody = document.getElementById("champBody");
    if(champBody){
      champBody.innerHTML = [1,2,3,4,5,6,7,8].map(s=>
        `<tr><td>${s}</td><td style="text-align:left">${esc(seedAssign[s] || "–")}</td><td>${SEED_STROKES[s]}</td></tr>`
      ).join("");
    }
    firstRender = false;
  }

  let wasOnline = null, inFlight = false;
  function announce(msg){ const a = document.getElementById("liveAnnounce"); if(a) a.textContent = msg; }

  // ---- live scores: the Live Board the scorers' phones keep up to date in the Sheet ----
  const signed = n => n===0 ? "E" : n>0 ? "+"+n : "−"+Math.abs(n);
  const TEST_NAME = (new URLSearchParams(location.search).get("tournament")||"").trim();
  // A tournament's year: "DUBB-2026" and a plain "2026" both mean 2026; anything else (TEST-...) is a test name.
  const liveYear = name => { const m = /^(?:DUBB-)?(\d{4})$/.exec(String(name||"").trim()); return m ? +m[1] : null; };
  async function fetchLiveBoard(historyYear){
    try{
      const rows = (await fetchSheetRows("Live Board")).filter(r => r && r["JSON"]);
      let r;
      if(TEST_NAME) r = rows.find(x => String(x["Tournament"]) === TEST_NAME);                 // ?tournament=TEST-... shows that test's own board
      else{                                                                                      // otherwise the newest real tournament (never a test)
        const real = rows.filter(x => liveYear(x["Tournament"]) !== null && liveYear(x["Tournament"]) >= (historyYear||0));
        real.sort((a,b) => liveYear(b["Tournament"]) - liveYear(a["Tournament"]));
        r = real[0];
      }
      if(!r) return null;
      const board = JSON.parse(r["JSON"]);
      board._updated = num(r["Updated"]);
      return board;
    }catch(e){ return null; }
  }
  // Show the live board when it is for this year's tournament (or newer than the history), or for the test name given in the address.
  function liveWanted(board, historyYear){
    if(!board || !board.tournament) return false;
    const y = liveYear(board.tournament);
    if(y===null) return !!TEST_NAME && TEST_NAME===String(board.tournament);
    return y >= (historyYear||0);
  }
  function liveStandings(board){
    return board.standings.map((g,i)=>({name:canon(g.name), f:g.f!==undefined?g.f:g.fri, b:g.b!==undefined?g.b:0,
      r2:g.r2, total:g.pts, _i:i}));
  }
  function liveMatchRows(board){
    return board.matches.slice(0,8).map(m=>({"Match":"Match "+m.no,"Player 1":canon(m.a),"Player 2":canon(m.b),"Winner":canon(m.winner)}));
  }
  // The list of one-line matchups is retired: the bracket itself carries each match's score or winner.
  function renderMatchLines(){ const ul = document.getElementById("matchLines"); if(ul){ ul.hidden = true; ul.innerHTML = ""; } }
  function renderBracketStatus(board){
    const rows = {};
    // After Moving Day the scoring panel moves on to Sunday, so finished matches keep their result from the board's match list.
    if(board && board.matches) board.matches.forEach(m => { if(m.winner && m.tag) rows[m.no] = {no:m.no, winner:m.winner, tag:m.tag, kind:"done"}; });
    if(board && board.scoring) board.scoring.sections.forEach(sec => { if(sec.mpRow) rows[sec.mpRow.no] = sec.mpRow; });
    document.querySelectorAll(".bracket-card").forEach(card => {
      const lab = card.querySelector(".bm-label"); if(!lab) return;
      const no = +(/\d+/.exec(lab.textContent)||[])[0], r = rows[no];
      let st = card.querySelector(".bm-stat");
      if(!r || r.kind==="wait" || !r.tag){ if(st) st.remove(); return; }
      if(!st){ st = document.createElement("span"); st.className = "bm-stat"; card.appendChild(st); }
      st.classList.toggle("live", r.kind==="live");
      st.textContent = r.winner ? canon(r.winner)+" "+r.tag : r.leader ? canon(r.leader)+" "+r.tag : r.tag;
    });
  }
  // Championship Sunday leaderboard, Masters style: standing, golfer, thru, start, today, total. Under par is red.
  function renderSundayBoard(board){
    const el = document.getElementById("sundayBoard"); if(!el) return;
    if(!board || !board.sunday){ el.hidden = true; el.innerHTML = ""; return; }
    const rows = board.sunday, sc = n => n===0 ? "E" : n>0 ? "+"+n : "\u2212"+Math.abs(n), cls = n => n<0 ? " under" : "";
    let banner = "";
    if(board.champion) banner = `<p class="mb-banner champ"><b>${esc(canon(board.champion))}</b> is the champion${board.playoff&&board.playoff.bySeed?" (higher seed)":""}</p>`;
    else if(board.playoff && board.playoff.leaders && board.playoff.leaders.length) banner = `<p class="mb-banner">Tied for the lead after 18: ${board.playoff.leaders.map(n=>esc(canon(n))).join(", ")}. Playoff hole.</p>`;
    else if(rows.every(p=>p.thru===0)) banner = `<p class="mb-banner">Seeds are set. Starting strokes are in.</p>`;
    el.hidden = false;
    el.innerHTML = `<div class="mb-top"><h3>Championship Sunday</h3><span>Net stroke play</span></div>${banner}`
      + `<div class="tbl-scroll"><table class="mb-table"><thead><tr><th class="pos">Standing</th><th class="who">Golfer</th><th>Thru</th><th>Start</th><th>Today</th><th>Total</th></tr></thead><tbody>`
      + rows.map(p=>{ const today = p.thru ? p.total - p.start : null;
          return `<tr><td class="pos">${(p.tie?"T":"")+p.pos}</td><td class="who">${esc(canon(p.name))}</td><td>${p.thru===18?"F":(p.thru||"\u2013")}</td><td class="${cls(p.start).trim()}">${sc(p.start)}</td><td class="${today===null?"":cls(today).trim()}">${today===null?"\u2013":sc(today)}</td><td class="tot${cls(p.total)}">${sc(p.total)}</td></tr>`; }).join("")
      + `</tbody></table></div>`;
  }
  function renderSundayLive(board){
    const box = document.getElementById("sundayLive"), wrap = document.getElementById("champWrap"), title = document.getElementById("sundayTitle");
    if(!box) return;
    const stage = document.getElementById("stage-seeding");
    if(!board.sunday){ box.hidden = true; if(stage) stage.hidden = false; if(wrap) wrap.hidden = false; if(title) title.textContent = "Championship Round Seeding"; return; }
    if(wrap) wrap.hidden = true;
    box.hidden = true; if(stage) stage.hidden = true; return;   // Sunday is shown by the leaderboard at the top (renderSundayBoard)
    if(title) title.textContent = "Championship Sunday";
    const rows = board.sunday;
    let banner = "";
    if(board.champion) banner = `<div class="sun-banner champ"><b>${esc(canon(board.champion))}</b> is the champion${board.playoff&&board.playoff.bySeed?" (higher seed)":""}</div>`;
    else if(board.playoff && board.playoff.leaders && board.playoff.leaders.length) banner = `<div class="sun-banner">Tied for the lead after 18: ${board.playoff.leaders.map(n=>esc(canon(n))).join(", ")}. Playoff hole.</div>`;
    else if(rows.every(p=>p.thru===0)) banner = `<div class="sun-banner">Seeds are set. Starting strokes are in.</div>`;
    box.hidden = false;
    box.innerHTML = banner + `<div class="tbl-scroll"><table class="sun-table"><thead><tr><th class="pos">Pos</th><th class="who">Golfer</th><th class="col-r">Thru</th><th class="col-r">Start</th><th class="col-r">Total</th></tr></thead><tbody>`
      + rows.map(p=>`<tr${p.pos===1?' class="lead"':''}><td class="pos">${p.tie?"T":""}${p.pos}</td><td class="who">${KNOWN_GOLFERS.has(canon(p.name)) ? golferLinkHtml(canon(p.name)) : esc(p.name)}</td><td class="col-r">${p.thru===18?"F":(p.thru||"–")}</td><td class="col-r">${signed(p.start)}</td><td class="total">${p.thru?signed(p.total):"–"}</td></tr>`).join("")
      + `</tbody></table></div>`;
  }
  const dots = n => n ? `<span class="dots" title="${n===1?"Stroke":"Strokes"} received on this hole" aria-hidden="true">${"<i></i>".repeat(n)}</span>` : "";
  // Scorecard-style grid: Hole / Par / Handicap header, then a Gross and a Net row per golfer or team.
  function markClass(d){ return d<=-2?"eagle":d===-1?"birdie":d===1?"bogey":d>=2?"dbl":""; }
  function markWords(d){ return d<=-2?", eagle or better":d===-1?", birdie":d===1?", bogey":d>=2?", double bogey or worse":""; }
  function gridTable(sec){
    const H = sec.holes, cols = `<colgroup><col class="c-who"><col class="c-lab">${H.map(()=>'<col class="c-hole">').join("")}<col class="c-tot"></colgroup>`;
    const sum = (arr)=>arr.reduce((t,v)=>t+v,0);
    const head = `<thead><tr class="h-hole"><th colspan="2" class="stk">Hole</th>${H.map(h=>`<th class="hole">${h.n}</th>`).join("")}<th class="tot">${esc(sec.totalLabel||"Total")}</th></tr>`
      + `<tr class="h-par"><th colspan="2" class="stk">Par</th>${H.map(h=>`<td>${h.par}</td>`).join("")}<td class="tot">${sum(H.map(h=>h.par))}</td></tr>`
      + `<tr class="h-si"><th colspan="2" class="stk">Handicap</th>${H.map(h=>`<td>${h.si}</td>`).join("")}<td class="tot"></td></tr></thead>`;
    const body = sec.players.map(p=>{
      const played = p.cells.filter(c=>c.v!=null);
      const gross = played.length ? sum(played.map(c=>c.v)) : "–", net = played.length ? sum(played.map(c=>c.v-(c.s||0))) : "–";
      const who = `<td class="who" rowspan="2"><span class="pos">${esc(p.pos)}</span><span class="tn"><b>${esc(p.name).split(" &amp; ").join("<br>")}</b><span class="mt">${esc(p.metric||"")}</span>${[].concat(p.meta||[]).map(m=>`<span class="mt">${esc(m)}</span>`).join("")}</span></td>`;
      const g = p.cells.map((c,i)=>{ if(c.v==null) return `<td class="hole${c.s?" has-s":""}">${dots(c.s)}</td>`; const d=c.v-H[i].par;
        return `<td class="hole${c.s?" has-s":""}">${dots(c.s)}<span class="mk ${markClass(d)}">${c.v}<span class="sr-only">${markWords(d)}${c.s?", gets a stroke":""}</span></span></td>`; }).join("");
      const byPts = sec.second==="pts" && p.pts;
      const n = byPts ? p.pts.map(v=>`<td class="hole${v==null?"":" ptsc"}">${v==null?"":v}</td>`).join("") : p.cells.map(c=>{ if(c.v==null) return `<td class="hole"></td>`; return `<td class="hole">${c.v-(c.s||0)}</td>`; }).join("");
      const net2 = byPts ? (p.pts.some(v=>v!=null) ? p.pts.reduce((t,v)=>t+(v||0),0) : "–") : net;
      const tg = p.tot ? p.tot[0] : gross, tn = p.tot ? p.tot[1] : net2;
      const n3 = p.cells.some(c=>c.w) || sec.mp ? p.cells.map(c=>{ if(c.v==null) return `<td class="hole"></td>`; const nv=c.v-(c.s||0); return `<td class="hole">${c.w?`<span class="wn">${nv}<span class="sr-only"> won the hole</span></span>`:nv}</td>`; }).join("") : n;
      return `<tr class="g-gross">${who}<th class="lab" scope="row"><span>Gross</span></th>${g}<td class="tot">${tg}</td></tr>`
           + `<tr class="g-net"><th class="lab" scope="row"><span>${byPts?"Pts":"Net"}</span></th>${n3}<td class="tot">${tn}</td></tr>`;
    }).join("");
    return `<div class="tbl-scroll" tabindex="0" role="region" aria-label="${esc(sec.head)}. Scroll sideways for all the holes."><table class="today-table grid2">${cols}${head}<tbody>${body}</tbody></table></div>`;
  }
  const todayUser = {};          // sections the viewer opened or closed by hand: their choice wins over the automatic one
  function renderToday(board){
    const el = document.getElementById("todayScoring"); if(!el) return;
    const sc = board && board.scoring;
    if(!sc){ el.hidden = true; el.innerHTML = ""; return; }
    const scrolls = {}; el.querySelectorAll("details.today-sec").forEach(d => { const w = d.querySelector(".tbl-scroll"); if(w) scrolls[d.dataset.k] = w.scrollLeft; });
    el.hidden = false;
    const shown = sc.sections.filter(sec => !(sec.mpRow && sec.mpRow.a==="TBD" && sec.mpRow.b==="TBD"));   // a match nobody is in yet stays out of sight
    el.innerHTML = `<h3>${esc(sc.title)}</h3>` + shown.map(sec => {
      const isOpen = todayUser[sec.head]!==undefined ? todayUser[sec.head] : sec.mpRow ? false : sec.open!==false;   // match play starts folded: tap a match for its holes
      const table = sec.empty ? "" : sec.grid ? gridTable(sec) : `<div class="tbl-scroll"${sec.grid?` tabindex="0" role="region" aria-label="${esc(sec.head)}. Scroll sideways for all nine holes."`:""}><table class="today-table${sec.grid?" grid":""}"><thead><tr>${sec.cols.map((c,i)=>`<th${i?' class="col-r"':' style="text-align:left"'}>${esc(c)}</th>`).join("")}</tr></thead><tbody>${sec.rows.map(r=>`<tr${r[0]==="Par"?' class="par-row"':''}>${r.map((v,i)=>{ if(v&&v.pos!==undefined) return `<td class="teamcell${v.lead?" lead":""}"><span class="pos">${esc(v.pos)}</span><span class="tn">${esc(v.text).split(" &amp; ").join("<br>")}</span></td>`; if(v&&typeof v==="object"&&v.v==null) return `<td class="col-r hole${v.s?" has-s":""}">${dots(v.s)}</td>`; if(v&&typeof v==="object") return `<td class="col-r hole ${v.d<0?"under":v.d>0?"over":"even"}${v.hp!=null?" has-hp":""}${v.s?" has-s":""}">${dots(v.s)}<span class="mk ${v.d<=-2?"eagle":v.d===-1?"birdie":v.d===1?"bogey":v.d>=2?"dbl":""}">${esc(String(v.v))}<span class="sr-only">${v.d<=-2?", eagle or better":v.d===-1?", birdie":v.d===1?", bogey":v.d>=2?", double bogey or worse":""}${v.s?", gets a stroke":""}</span></span>${v.hp!=null?`<span class="hp" title="Points won on this hole">${v.hp}</span>`:""}</td>`; return `<td${i?' class="col-r"':''}>${esc(String(v))}</td>`; }).join("")}</tr>`).join("")}</tbody></table></div>`;
      const note = "";
      const key = "";
      const r = sec.mpRow, nm = n => esc(canon(n)), summ = r
        ? `<span class="mp-no">Match ${r.no}</span><span class="mp-vs">${r.winner ? `<b>${nm(r.winner)}</b> def. ${nm(r.winner===r.a?r.b:r.a)}` : r.a==="TBD"&&r.b==="TBD" ? "To be decided" : `${r.leader===r.a?`<b>${nm(r.a)}</b>`:nm(r.a)} v ${r.leader===r.b?`<b>${nm(r.b)}</b>`:r.b==="TBD"?"TBD":nm(r.b)}`}</span><span class="mp-tag ${r.kind}">${esc(r.tag)}</span>`
        : `<h4>${esc(sec.head)}</h4>${sec.sum?`<span class="sum">${esc(sec.sum)}</span>`:""}`;
      return `<details class="today-sec${r?" mp":""}" data-k="${esc(sec.head)}"${isOpen?" open":""}><summary>${summ}</summary>${table}${note}${key}</details>`;
    }).join("") + (shown.some(s=>s.grid) ? `<p class="legend" aria-hidden="true"><span class="lg"><span class="mk eagle">2</span> eagle</span><span class="lg"><span class="mk birdie">3</span> birdie</span><span class="lg"><span class="mk bogey">5</span> bogey</span><span class="lg"><span class="mk dbl">6</span> double bogey or worse</span><span class="lg"><span class="dots key"><i></i></span> stroke received</span>${sc.sections.some(s=>s.mp)?`<span class="lg"><span class="wn">4</span> won the hole</span>`:""}</p>` : "");
    el.querySelectorAll("details.today-sec").forEach(d => {
      d.addEventListener("toggle", () => { todayUser[d.dataset.k] = d.open; });
      const w = d.querySelector(".tbl-scroll"); if(w && scrolls[d.dataset.k]) w.scrollLeft = scrolls[d.dataset.k];
    });
  }
  let lastFetch = 0, gapMs = 60000;

  async function refreshLive(force){
    if(inFlight) return;
    if(force!==true && Date.now()-lastFetch < gapMs - 500) return;
    lastFetch = Date.now();
    inFlight = true;
    inFlight = true;
    const noteEl = document.getElementById("liveSyncNote");
    const textEl = document.getElementById("liveSyncText");
    const chip = document.getElementById("liveChip");
    const sub = document.getElementById("lcSub");
    try{
      const [pointRows, allMatches, board, finalRows] = await Promise.all([
        fetchSheetRows("Round Points"),
        fetchSheetRows("Matches"),
        fetchLiveBoard(),
        fetchSheetRows("Final Results").catch(()=>[])
      ]);
      const year = latestYear(pointRows) || latestYear(allMatches);
      const yEl = document.getElementById("liveYear");
      const live = liveWanted(board, year);
      let t = new Date().toLocaleTimeString([], {hour:"numeric", minute:"2-digit"});
      tournamentOver = live ? !!board.champion : !!(year && buildFinalBoard(finalRows, year));
      if(live){
        forcedStage = board.stage==="R4" ? "seeding" : board.stage==="R3" ? "bracket" : "standings";
        forcedAlso = board.stage==="R2" ? ["bracket"] : [];      // Saturday morning is under way: show the projected bracket below the standings
        const bh = document.querySelector("#stage-bracket summary h3");
        if(bh) bh.textContent = board.stage==="R2" ? "Projected Round 3 \u2014 Match Play Bracket" : "Round 3 \u2014 Match Play Bracket";
        if(yEl) yEl.textContent = (liveYear(board.tournament)||board.tournament)+" tournament";
        renderAll(liveStandings(board), liveMatchRows(board));
        renderMatchLines(); renderBracketStatus(board); renderSundayLive(board); renderSundayBoard(board); renderToday(board);
        if(board.stage==="R1"||board.stage==="R2"){
          const main0 = document.getElementById("lcMain");
          if(main0) main0.innerHTML = board.stage==="R1" ? "<b>Friday · Round 1</b> · scores coming in" : "<b>Saturday morning · Round 2</b> · scores coming in";
        }
        if(board.sunday && board.sunday.some(p=>p.thru>0)){
          const top = board.sunday[0], main = document.getElementById("lcMain");
          if(main) main.innerHTML = board.champion ? `<b>Final · ${esc(canon(board.champion))} wins the DUBB Classic</b>`
            : `<b>Championship Sunday</b> · ${esc(canon(top.name))} leads ${signed(top.total)} thru ${top.thru===18?"18":top.thru}`;
        }
        if(chip) chip.hidden = !!board.champion;     // once it's won, the champion at the top says it
        if(board._updated) t = new Date(board._updated).toLocaleTimeString([], {hour:"numeric", minute:"2-digit"});
        gapMs = board.finished || (board._updated && Date.now()-board._updated > 3*3600*1000) ? 60000 : 15000;
      } else {
        forcedStage = null; forcedAlso = []; gapMs = 60000;
        if(yEl) yEl.textContent = year ? year+" tournament" : "";
        renderAll(year ? buildStandings(pointRows, year) : [], year ? buildMatches(allMatches, year) : []);
        // a finished year: show the final from the Sheet's Final Results tab (Sunday finish, starting strokes, total)
        const done = year ? buildFinalBoard(finalRows, year) : null;
        renderMatchLines(); renderBracketStatus(null); renderSundayLive({sunday:null}); renderSundayBoard(done); renderToday(null);
        const lcm = document.getElementById("lcMain");
        if(chip) chip.hidden = true;                 // the banner is only for a tournament being played
      }
      if(noteEl) noteEl.classList.remove("offline");
      if(chip) chip.classList.remove("offline");
      if(textEl) textEl.textContent = "Live — synced "+t;
      if(sub) sub.textContent = "Synced "+t;
      if(wasOnline===false) announce("Live leaderboard is back online.");
      wasOnline = true;
    }catch(e){
      if(noteEl) noteEl.classList.add("offline");
      if(chip) chip.classList.add("offline");
      if(textEl) textEl.textContent = "Can't reach the live sheet. Showing the last data loaded.";
      if(sub) sub.textContent = "Offline. Showing last data";
      if(wasOnline!==false) announce("Live leaderboard is offline. Showing the last data loaded.");
      if(wasOnline===null){
        const main = document.getElementById("lcMain");
        if(main) main.textContent = "Live leaderboard unavailable";
        const tb = document.getElementById("standingsBody");
        if(tb && tb.querySelector("td[colspan]")) tb.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--muted)">Standings unavailable right now.</td></tr>';
      }
      wasOnline = false;
    }finally{
      inFlight = false;
    }
  }

  const retry = document.getElementById("liveRetry");
  if(retry) retry.addEventListener("click", ()=>refreshLive(true));
  const chipBtn = document.getElementById("liveChip");
  if(chipBtn) chipBtn.addEventListener("click", ()=>{ location.hash = "#live"; });

  refreshLive();
  setInterval(refreshLive, 5000);
  document.addEventListener("visibilitychange", ()=>{
    if(document.visibilityState==="visible") refreshLive(true);
  });
})();

// ---------- mobile: edge-fade hint on any strip that's actually scrollable sideways ----------
(function(){
  function flagScrollable(){
    document.querySelectorAll(".tbl-scroll, .bracket-outer, nav.toc .wrap").forEach(el=>{
      const scrollable = el.scrollWidth > el.clientWidth + 2;
      el.classList.toggle("is-scrollable", scrollable);
    });
  }
  window.addEventListener("load", flagScrollable);
  window.addEventListener("resize", flagScrollable);
  document.addEventListener("click", ()=>{
    requestAnimationFrame(()=>requestAnimationFrame(flagScrollable));
  });
  flagScrollable();
})();
