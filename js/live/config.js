/* One-time setting: paste the Apps Script "Web app URL" between the quotes (it is not a secret on its own; the PIN protects it).
   Leave empty to be asked for it on the Finish tournament panel. */
window.DUBB_SHEET_URL = "https://script.google.com/macros/s/AKfycbzgp83Z0tSkvRLbu3c8ozt1qfhq1VMhV4d9oSslReJ7U57YwTrdMLB7yqersY-87wft/exec";

/* Which tournament this page is working on. ?tournament=... wins (TEST-... for practice). Otherwise it is the next one:
   the trip is in spring, so from July on that means next year. Setup, scoring and sync all use this one name. */
window.DubbTournament = (function(){
  const asked = (new URLSearchParams(location.search).get("tournament") || "").trim(), now = new Date();
  const next = "DUBB-" + (now.getFullYear() + (now.getMonth() >= 6 ? 1 : 0));
  return Object.assign(function(){ return asked || next; }, {next});
})();
