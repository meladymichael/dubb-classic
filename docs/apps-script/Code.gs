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
var ALLOWED = ["Tournaments","Entries","Courses","Holes","Rounds","Groups","Scores","Round Results","Matches","Round Points","Final Results"];
var BY_TOURNAMENT = ["Tournaments","Entries","Rounds","Groups","Scores","Round Results","Matches","Round Points","Final Results"];

function doPost(e) {
  var out = function (o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); };
  try {
    var body = JSON.parse(e.postData.contents);
    // Live scoring needs no PIN: it can only touch the two Live tabs. Everything else below still needs the PIN.
    if (body.action === "sync") return out(liveSync(SpreadsheetApp.getActiveSpreadsheet(), body));
    var key = PropertiesService.getScriptProperties().getProperty("DUBB_KEY");
    var cache = CacheService.getScriptCache(), fails = Number(cache.get("fails") || 0);
    if (fails >= 5) return out({ ok: false, error: "Too many wrong PINs. Try again in an hour." });
    if (!key || body.key !== key) { cache.put("fails", String(fails + 1), 3600); return out({ ok: false, error: "Wrong PIN" }); }
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    if (body.action === "ping") return out({ ok: true, sheet: ss.getName() });
    if (body.action === "course") return out(courseLookup(body));
    if (body.action !== "finish" || !body.tournament || !body.tables) return out({ ok: false, error: "Bad request" });
    // never overwrite history: refuse a year marked Locked = Y on the Tournaments tab
    var tSheet = ss.getSheetByName("Tournaments");
    if (tSheet && tSheet.getLastRow() > 1) {
      var tv = tSheet.getRange(2, 1, tSheet.getLastRow() - 1, 3).getValues();
      for (var q = 0; q < tv.length; q++) if (String(tv[q][0]) === String(body.tournament) && String(tv[q][2]).toUpperCase() === "Y") return out({ ok: false, error: "That year is locked history and is protected." });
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
/**
 * LIVE SYNC. Phones scoring a round call this every few seconds: it saves what they changed, hands back what the other
 * phones changed, and (from a scorer's phone) refreshes the "Live Board" the website reads.
 * It only touches two tabs it creates itself: "Live State" and "Live Board". Never any history tab.
 *   Live State: one row per thing being scored. Key = tournament|kind|round|golfer, Value = JSON, Updated = milliseconds.
 *   Live Board: one row per tournament, which the website reads: Tournament | Updated | JSON.
 */
function liveSync(ss, body) {
  var t = String(body.tournament || "");
  if (!t) return { ok: false, error: "No tournament" };
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var st = ss.getSheetByName("Live State");
    if (!st) { st = ss.insertSheet("Live State"); st.getRange(1, 1, 1, 3).setValues([["Key", "Value", "Updated"]]).setFontWeight("bold"); st.setFrozenRows(1); }
    var last = st.getLastRow(), keys = [], vals = [], rowOf = {};
    if (last > 1) {
      var data = st.getRange(2, 1, last - 1, 3).getValues();
      for (var i = 0; i < data.length; i++) { keys.push(String(data[i][0])); vals.push(data[i]); rowOf[String(data[i][0])] = i; }
    }
    var items = body.items || [], appended = [];
    items.forEach(function (it) {
      var k = t + "|" + it.k, ts = Number(it.ts) || 0;
      var v = String(it.v);
      if (v.length > 45000) return;
      if (rowOf.hasOwnProperty(k)) {
        var idx = rowOf[k];
        if (idx >= vals.length) { appended[idx - vals.length] = [k, v, ts]; return; }
        if (ts >= Number(vals[idx][2])) { st.getRange(idx + 2, 1, 1, 3).setValues([[k, v, ts]]); vals[idx] = [k, v, ts]; }
      } else { appended.push([k, v, ts]); rowOf[k] = vals.length + appended.length - 1; }
    });
    if (appended.length) {
      st.getRange(st.getLastRow() + 1, 1, appended.length, 3).setValues(appended);
      appended.forEach(function (r) { vals.push(r); });
    }
    var since = Number(body.since) || 0, prefix = t + "|", rows = [];
    vals.forEach(function (r) { if (String(r[0]).indexOf(prefix) === 0 && Number(r[2]) > since) rows.push({ k: String(r[0]).substring(prefix.length), v: String(r[1]), ts: Number(r[2]) }); });
    if (body.board) {
      var lb = ss.getSheetByName("Live Board");
      if (!lb) { lb = ss.insertSheet("Live Board"); lb.getRange(1, 1, 1, 3).setValues([["Tournament", "Updated", "JSON"]]).setFontWeight("bold"); lb.setFrozenRows(1); }
      // one row per tournament, so a test never replaces the real board
      var lastLb = lb.getLastRow(), rowNo = 0;
      if (lastLb > 1) { var names = lb.getRange(2, 1, lastLb - 1, 1).getValues(); for (var n = 0; n < names.length; n++) if (String(names[n][0]) === t) { rowNo = n + 2; break; } }
      if (!rowNo) rowNo = lastLb + 1;
      lb.getRange(rowNo, 1, 1, 3).setValues([[t, Date.now(), String(body.board).substring(0, 45000)]]);
    }
    return { ok: true, now: Date.now(), rows: rows };
  } finally { lock.releaseLock(); }
}
/**
 * COURSE LOOKUP. The Setup page asks here so the golfcourseapi.com key never reaches the website.
 * Put the key in Project Settings > Script properties as GOLF_KEY. The plan allows 35 requests a day, so answers are kept for 6 hours.
 */
function courseLookup(body) {
  var key = PropertiesService.getScriptProperties().getProperty("GOLF_KEY");
  if (!key) return { ok: false, error: "The course key is not set up in the Google script yet (GOLF_KEY)." };
  var path = body.id ? "courses/" + encodeURIComponent(String(body.id)) : "search?search_query=" + encodeURIComponent(String(body.q || "").slice(0, 80));
  var cache = CacheService.getScriptCache(), hit = cache.get("course:" + path);
  if (hit) return { ok: true, data: JSON.parse(hit) };
  var res = UrlFetchApp.fetch("https://api.golfcourseapi.com/v1/" + path, { headers: { Authorization: "Key " + key }, muteHttpExceptions: true });
  var code = res.getResponseCode(), text = res.getContentText();
  if (code !== 200) return { ok: false, error: code === 429 ? "Out of course lookups for today." : "The course service answered " + code + "." };
  if (text.length < 90000) cache.put("course:" + path, text, 21600);
  return { ok: true, data: JSON.parse(text) };
}
// Run this once from the editor (pick it in the toolbar, then Run) so Google asks you to allow the outside request.
function allowCourseLookup() { UrlFetchApp.fetch("https://api.golfcourseapi.com/", { muteHttpExceptions: true }); }
function doGet() { return ContentService.createTextOutput("DUBB receiver is running."); }
