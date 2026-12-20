/**
 * DUBB Classic: "Finish tournament" receiver.
 * Paste this into the Google Sheet: Extensions > Apps Script. Then follow docs/apps-script/README.md.
 *
 * What it does: receives the finished tournament from the scoring page and, for each tab, REPLACES that tournament's rows
 * (rows where column A = the tournament) and adds the new ones. It never touches other years or tabs it was not sent.
 * Tabs it is allowed to write are listed in ALLOWED below; anything else in a request is ignored.
 *
 * Security: it only accepts a request that carries the PIN stored in Script properties as DUBB_KEY (set it to 1997).
 * It locks for an hour after 5 wrong PINs. It is a stop for accidents, not bank-grade security; the 18Birdies card stays the official record.
 */
var ALLOWED = ["Tournaments","Entries","Courses","Holes","Rounds","Groups","Teams","Scores","Hole Results","Round Results","Team Results","Matches","Round Points","Final Results"];
var BY_TOURNAMENT = ["Tournaments","Entries","Rounds","Groups","Teams","Scores","Hole Results","Round Results","Team Results","Matches","Round Points","Final Results"];

function doPost(e) {
  var out = function (o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); };
  try {
    var body = JSON.parse(e.postData.contents);
    var key = PropertiesService.getScriptProperties().getProperty("DUBB_KEY");
    var cache = CacheService.getScriptCache(), fails = Number(cache.get("fails") || 0);
    if (fails >= 5) return out({ ok: false, error: "Too many wrong PINs. Try again in an hour." });
    if (!key || body.key !== key) { cache.put("fails", String(fails + 1), 3600); return out({ ok: false, error: "Wrong PIN" }); }
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    if (body.action === "ping") return out({ ok: true, sheet: ss.getName() });
    if (body.action !== "finish" || !body.tournament || !body.tables) return out({ ok: false, error: "Bad request" });
    // never overwrite imported history: refuse a year that already has imported Round Results
    var rrSheet = ss.getSheetByName("Round Results");
    if (rrSheet && rrSheet.getLastRow() > 1) {
      var rrv = rrSheet.getRange(2, 1, rrSheet.getLastRow() - 1, 16).getValues();
      for (var q = 0; q < rrv.length; q++) if (String(rrv[q][0]) === String(body.tournament) && rrv[q][15] === "imported") return out({ ok: false, error: "That year is imported history and is protected." });
    }
    var lock = LockService.getScriptLock(); lock.waitLock(30000);
    var written = {};
    Object.keys(body.tables).forEach(function (name) {
      if (ALLOWED.indexOf(name) < 0) return;
      var rows = body.tables[name], headers = body.headers[name];
      var sh = ss.getSheetByName(name) || ss.insertSheet(name);
      if (sh.getLastRow() === 0) { sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold"); sh.setFrozenRows(1); }
      if (BY_TOURNAMENT.indexOf(name) >= 0) {
        // delete this tournament's old rows, bottom to top
        var last = sh.getLastRow();
        if (last > 1) {
          var col = sh.getRange(2, 1, last - 1, 1).getValues();
          for (var i = col.length - 1; i >= 0; i--) if (String(col[i][0]) === String(body.tournament)) sh.deleteRow(i + 2);
        }
      } else {
        // shared tabs (Courses, Holes): replace rows for the courses being sent
        var courses = {}; rows.forEach(function (r) { courses[r[0]] = true; });
        var last2 = sh.getLastRow();
        if (last2 > 1) {
          var col2 = sh.getRange(2, 1, last2 - 1, 1).getValues();
          for (var j = col2.length - 1; j >= 0; j--) if (courses[String(col2[j][0])] && name === "Holes") sh.deleteRow(j + 2);
          if (name === "Courses") { var have = {}; col2.forEach(function (c) { have[String(c[0])] = true; }); rows = rows.filter(function (r) { return !have[String(r[0])]; }); }
        }
      }
      if (rows.length) sh.getRange(sh.getLastRow() + 1, 1, rows.length, headers.length).setValues(rows);
      written[name] = rows.length;
    });
    lock.releaseLock();
    return out({ ok: true, sheet: ss.getName(), written: written });
  } catch (err) { return out({ ok: false, error: String(err) }); }
}
function doGet() { return ContentService.createTextOutput("DUBB receiver is running."); }
