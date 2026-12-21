# Live scoring plan (Option 1: our own score-entry page)

18Birdies has no public API, embed or browser leaderboard (checked Dec 2026), and its leaderboard share links are app-only deep links. So scores reach the dashboard through our own entry page.

## Decisions (from the owner)
- Sunday (R4) is **net**.
- **Two groups of four**, 8 golfers.
- **18Birdies stays the official record**; our page is the live display. Scorers enter in both. 18Birdies wins disagreements.
- Build in **tournament order** (R1 first).

## How data flows
phone entry page -> small Google Apps Script web app (PIN required) -> new tabs in the DUBB Classic Google Sheet -> dashboard reads the Sheet (same gviz method as today) and does all the maths in the browser.

Sheet tabs to add (all prefixed LIVE_): `LIVE_Setup` (rounds, groups, teams, courses), `LIVE_Holes` (par and stroke index per hole per course), `LIVE_Players` (course handicap per golfer per round), `LIVE_Scores` (append-only log: time, round, group, hole, golfer or team, strokes; latest entry for a hole wins, so corrections are just re-entering).

## Rules the engine must implement (from the Tournament Guide tab)
- **Placement points** break ties by splitting the points (verified: reproduces the Sheet's 52.5 / 42.5).
- **R1 front 9:** two-man scramble, 4 teams, placement points 15/10/5/3; scored GROSS, no handicap strokes (owner rule, 2026-12-21).
- **R1 back 9:** four-ball inside each group of four. It is a 4-person version of 3-ball: every golfer plays a match against each of the other three on every hole. Beat a golfer on net = 1 point, tie = 0 (so 0-3 points a hole). Rank the 9-hole totals 1-4 inside the group, 15/10/5/3, ties split.
- **R2:** net points (bogey 1, par 2, birdie 3, eagle 5, hole-in-one 10), random groups, placement points 40/35/30/25/20/15/10/5 across all 8.
- **R3:** match play, tiers 1-4 and 5-8 by standings; front-9 matches by seed, back-9 matches from front results, halved holes don't carry, then reseed 1-8.
- **R4:** net stroke play + starting strokes by seed (-6/-4/-4/-3/-2/-2/-1/E); ties: chip-off then playoff.

## Build order
1. Sheet layout, Apps Script endpoint, PIN, score-entry page (phone-first, big tap targets, works with bad signal by queueing).
2. R1: scramble, then four-ball. Live team and group boards.
3. R2: net points and standings; feeds R3 seeding.
4. R3: hole-winner taps, "2 UP thru 6" status, bracket.
5. R4: running net total with starting strokes, thru N holes.
6. Full dry run with fake data and a real practice round before the event.

## Needs from the owner
Next tournament date; course names; par and stroke index per hole for each course; each golfer's course handicap per round; how scramble teams and R1 groups are decided; who scores each group.

## Updates (owner answers)
- No typed PIN. (Plan: a private scorer link instead; confirm.)
- Scramble teams: best handicap going into the week paired with worst, 2nd best with 2nd worst, etc. Groups are then random.
- Next tournament is in April; courses/handicaps unknown. Demo uses fake data: real golfer names (no Sean D), courses Walnut Lane, Ravens Claw, Turtle Creek, Riverwinds.
- 18Birdies docs do not state course-handicap rounding or stroke allocation. We use each golfer's Tournament Handicap as shown in the app for that round and spread strokes hardest-hole-first; verify against 18Birdies scorecard screenshots.
- Simplest entry: ONE number per hole (gross per golfer; one team number for scramble), starting at par. Everything else is derived.
- Demo: `score.html` (fake data, saves in the browser only). Engine: `js/live/engine.js`, tests: `node --test tests/`.
- R2 scoring is ALL NET (owner): net 1 = 10 pts (hole in one), net eagle or better 5, birdie 3, par 2, bogey 1, double bogey or worse 0. Placement 40/35/30/25/20/15/10/5, ties split.
- R2 addendum (owner): net 2 on a par 5 (3 under par) = 7 points.
- R3 seeding (owner): standings = Friday points + Saturday morning placement points. Tiebreakers in order: lowest R2 net strokes, lowest R1 back-9 net strokes, chip-off. Front 9 matches by seed: 1v2, 3v4, 5v6, 7v8. R2 groups are random.
- R3 match play (owner): NET, full handicap difference (higher handicap gets the difference in strokes). Back 9 bracket: W1 v W2, L1 v W3, L2 v W4, L3 v L4. Sunday seeds: M5 W/L = seeds 1/3, M6 = 2/5, M7 = 4/6, M8 = 7/8.
- OPEN: which holes the match strokes go on (standard stroke-index order over 18 is the placeholder; one function, `matchStrokesOnHole` in js/live/engine.js). To be tested against 18Birdies. We store gross scores per hole, so changing the rule recomputes every match.
- OPEN (assumed): a match halved after 9 holes needs a winner picked by hand (playoff or chip-off). A match ends when one golfer is up by more holes than remain (5&4).
- Seeding table hides the tiebreaker numbers; hovering or tapping a tied row shows why one golfer is ahead.
- R3 tie rule (owner): a FRONT 9 match level after 9 goes to the next hole (10, then 11...); first hole won decides it, and that hole's scores also count in the golfers' back 9 matches (one entry, shared). A BACK 9 match level after 9 has no rule yet: currently a winner is picked by hand. OPEN: what happens then.
- R3 back 9 tie rule (owner): a back 9 match level after 9 goes to the lower total NET over the nine; still level, the higher seed going into the day wins. Replaces the hand-picked winner.
- R4 Sunday (built): net stroke play, lowest total wins. Total = net strokes to par on holes played + starting strokes by Moving Day seed (-6/-4/-4/-3/-2/-2/-1/E). Groups and seeds only appear once all 8 Moving Day matches are decided.
- OPEN (assumed): Sunday groups are seeds 1-4 (Group B, last out) and seeds 5-8 (Group A) - `r4GroupSeeds` in data/live-demo.js. OPEN: tiebreaker for a tie at the top on Sunday.
- R4 naming (owner): Sunday groups are called Final pairings (seeds 1-4) and Others (seeds 5-8).
- R4 tiebreak (owner): tied for first after 18 = playoff hole. Scorer taps who won it. Sunday dropdown shows just 'Final pairings' / 'Others'.
- R4 playoff (owner): enter a score. Built as a 'Playoff hole' choice in the Sunday dropdown (shows only when tied for first after 18). Assumed: replay hole 18, net, lowest net wins, still level = go again with the level golfers (`r4PlayoffHole` in data/live-demo.js).
- Setup page (setup.html): golfers + handicaps entered once; scramble teams come from the handicaps; Friday and Saturday groups are drawn at random (Draw again). The scoring page reads all of it automatically. Adding/removing/changing golfers or redrawing groups is behind an Admin button with a PIN (owner supplied). The PIN is checked in the browser (stored only as a hash), so it stops accidents, not a determined person. Real protection needs the future Apps Script endpoint to check it server-side.
- NOTE: scores are saved under golfer names. Renaming a golfer after scores exist orphans their scores. Fix names before Friday.

## Decision: the database structure (owner: "Let's use this structure")
Adopted the structure in "DUBB Classic - DATABASE with history imported (2022-2026)" (Drive file 1CSXiEsTsRcaOckcO-OgD4othQFK7vKetOfbhYl7iUtU), built by `tools/import-history.py` (history) and `tools/build-database.py` (simulated year).
- **Typed once (setup):** Golfers, Tournaments, Entries (handicap + rookie, per year), Courses, Holes, Rounds, Groups, Teams, Payouts.
- **Typed during play:** Scores only (one row per golfer per hole; scramble per team; playoff holes flagged, numbered 19+). Gross only.
- **Worked out by the site code, never typed:** Round Results (the one tab every stat reads; old years stored as Source = imported), Team Results, Matches (incl. 4-ball pairings with holes won), Round Points, Final Results.
- Handicap and rookie change every year, so they live in Entries. Buy-in paid is not tracked. Rookie checkbox is NOT added to the setup page (owner said no).
- History check: all 9 golfers' years, averages and titles match the dashboard (Brown avg net to par 5.1 vs 5.0, rounding, not yet traced).
- Not built yet: "Finish tournament" button and the Sheet connection (Apps Script). Nothing has been written to the real Sheet other than the earlier Gurk to Gurgee rename and the TEST_Simulated_Year tab.

## Decision: same Sheet link, new structure inside it
End goal (owner): keep using the ORIGINAL DUBB Classic Sheet link (friends already have it), with the new database structure inside it. Nothing is added to the original Sheet until the owner says OK; the "Finish tournament" button is built and tested against a COPY first. Existing tabs (Dashboard, 2024-2026, APP_*, Raw Data, Supplementary by Year, Match Results) and the website keep working until the switch.
Built: `js/live/export.js` (tables from the scores), `docs/apps-script/Code.gs` + `README.md` (receiver; secret key in Script Properties, never in the site), the "Finish tournament" panel on score.html (URL + key saved in that browser only; also "Download a copy").

## Done: new database tabs added to the ORIGINAL Sheet (owner OK: "lets add them to the main sheet")
Copied from the history-imported database file: DB README, Golfers, Tournaments, Entries, Courses, Holes, Rounds, Groups, Teams, Payouts, Scores, Round Results, Team Results, Matches, Round Points, Final Results, Compare to Dashboard, Import Summary, Yearly Checklist. Clean 2022-2026 imported history, no test rows. Existing tabs (Dashboard, 2024-2027, APP_*, Raw Data, Supplementary by Year, Match Results) NOT touched; the dashboard still reads them.
Next: paste docs/apps-script/Code.gs into the ORIGINAL Sheet's Apps Script (owner does the Google sign-in), set DUBB_KEY=1997, deploy, put the Web app URL in js/live/config.js. Then switch the dashboard to the new tabs one section at a time.

## Done: old tabs archived (owner: "archive any no longer needed sheets besides 2027")
Deleted the TEST_Simulated_Year tab. Archived (exact copies, year tabs un-hidden) into the Drive file "DUBB Classic - ARCHIVE of old tabs (2026-12-20)" (1V1uVZ373UZ6aRtnjaeyAO3PT_oGS8lCBRS6Y-Y1Y9xo), then removed from the main Sheet: 2024, 2025, 2026, Raw Data, Supplementary by Year, Match Results.
Kept in the main Sheet: Dashboard (URL note), 2027 (live entry tab), APP_R1and2 and APP_Matchplay (the website's live leaderboard reads these, fed by 2027), plus all new database tabs.
Found in the archive: the 2024-2026 year tabs hold each golfer's real DECIMAL handicap for that year (e.g. 2026 Melady 11.9). Entries.Handicap is blank for history; these can fill it.

## Done: historical handicaps and leaderboard tabs
Entries.Handicap filled for 2024, 2025, 2026 from the archived year tabs (decimals; Wick = Wicker, Gurk = Gurgee). 2022 and 2023 have no handicap record, left blank.
Owner: "delete leaderboard tabs, we will rebuild them". Archived copies of APP_R1and2 and APP_Matchplay into the ARCHIVE file, then deleted both from the main Sheet. The website's "Live Leaderboard" tab (js/app.js fetchSheetRows APP_R1and2 / APP_Matchplay) now has no data source until rebuilt from the new tabs (Round Points, Final Results, Matches). 2027 tab kept.

## Done: Live Leaderboard rebuilt on the new tabs
js/app.js now reads Round Points and Matches (not the deleted APP_ tabs), picks the newest tournament that has data, and shows its year. Standings show each golfer's R1 and R2 finishing place (imported years have places but no points, so the Total column shows a dash and order is by combined places; a year sent by the scoring page will carry points). Bracket uses Moving Day rows in order (front 9 then back 9) and derives the Sunday seeds from the winners/losers as before.
Next (owner asked): pull course city/state/rating/slope and other history from the website's own data (js/data.js, data/hof-full.js) into Courses, Course Tees, Tournaments. Show findings before writing to the Sheet.

## Done: course and tournament details written from the site's own data
Courses (city, state), Course Tees (tee, rating, slope, yards; par kept) for 11 courses from courseDetail in js/app.js; Tournaments.Location for 2022-2026 from recapData. City is the trip's host area, not the course's own town. Ratings are from public course-info sites (approximate). Plantation Reserve and Saddlebrook National (9-hole scrambles) have no rating data; their state (FL) and Saddlebrook's city (Tampa) were inferred from the trip. Tournament dates still blank.

## Fix: real course cities (web search, owner: "the courses cities seem off")
Courses.City/State replaced with each course's own town: Eagle Trace Coral Springs FL; Heritage Isles Tampa FL; Hideaway Hills Kresgeville PA; Jacaranda Plantation FL; Lake Jovita Dade City FL; McCabe Nashville TN; Pembroke Lakes Pembroke Pines FL; Plantation Reserve Plantation FL (listed as "Plantation Preserve" online); Saddlebrook National Wesley Chapel FL; Seven Springs New Port Richey FL (some listings say Trinity); Southmoore Bath PA; Ted Rhodes Nashville TN; Whitetail Bath PA. Tournaments.Location still holds the trip's host area.

## Done: tournament and round dates (from the owner's 18Birdies rounds)
Tournaments.Start/End date and Rounds.Day/Date written from My Golf/Data and Analysis/18Birdies/18Birdies Rounds (Official).xlsx. 2022 Apr 1-2 (2 rounds); 2023 Mar 30-Apr 1 (Thu-Sat); 2024 May 10-12 (the Mar 28-30 Poconos rounds were a separate earlier trip); 2025 Mar 14-16 (R2 Lake Jovita on Friday, owner confirmed); 2026 Apr 24-26. Dates are the owner's own round dates, so they're accurate for him only if the group played the same day.

## Live sync (2026-12-20)
- Scorer phones share raw scores through the Apps Script receiver (`sync` action, tabs `Live State` + `Live Board`, created automatically). Phones push changes and pull others' every ~6s; scores merge hole by hole (a score beats a blank; real conflicts go to the latest edit). Works offline and catches up.
- A scorer phone also publishes the display-ready Live Board (stage, standings, matches, Sunday leaderboard). `js/app.js` reads `Live Board` every ~15s and shows it when the tournament is this year (or `?tournament=TEST-...`); otherwise it falls back to history (`Round Points`, `Matches`).
- Sample-score buttons only appear on a test name (`score.html?tournament=TEST-...`).
- Requires re-pasting `docs/apps-script/Code.gs` into the Sheet's Apps Script and deploying a new version.


2026-12-21: Hole Results tab dropped. Scores is the one record of each hole; par, strokes received, net and points are worked out from Scores + Holes + the handicap. Course Tees was merged into Courses (course, city, state, tee, par, rating, slope, yards).
