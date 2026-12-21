# Google Sheet review, 2026-12-21 (two passes). DONE the same day: see "What was changed" at the bottom

Checked every tab (19) against every other: names, keys, courses, dates, hole scores vs round results, points vs seeds, matches vs Sunday seeds, Sunday totals, champions, types.

## Does the data line up? Yes
- Golfer names identical in every tab. No duplicate keys anywhere. Every round's course matches between Rounds and Round Results. Every course has its holes; Par on 12 of 13 courses = sum of hole pars (Saddlebrook only has the 9 we played).
- Tournament dates = first and last round date, all 5 years. Day of week matches the date on all 17 rounds.
- Scores -> Round Results: every golfer-round has a matching row, gross totals all agree (114 rows).
- Round Points -> Final Results: seeding points = sum of the three rounds for every golfer 2024-26; Moving Day seeds run in points order; Sunday starting strokes match the 8-golfer and 7-golfer tables.
- Matches -> Final Results: winners match holes won; Sunday seeds match the match results (2025, 2026). Sunday total = Round 4 net to par + starting strokes for every golfer 2024-26; finish order = total order; one champion per year.
- Team Results = Round Points scramble rows for all 12 teams.

## Real problems found
1. Tournament year is a number on some tabs (Groups, Scores, Team Results, Round Points) and text on others (Tournaments, Entries, Rounds, Round Results, Matches, Final Results). Any formula joining two tabs would silently miss. Pick one (numbers).
2. Team Results has two stray empty columns (I, J).
3. Compare to Dashboard is a frozen import-time check and is now wrong: 8 of 9 golfers' career averages differ from today's Round Results by 0.1-0.4 (Sean D is 1 stroke out in both gross and net). The site's career stats come from the legacy data file, so they carry the same drift.
4. Import Summary is stale (says 90 Round Results rows, 20 matches; now 114 and 23).
5. Yearly Checklist and DB README describe tabs that no longer exist (Course Tees, Hole Results, Teams).
6. Payouts and Live State are empty. Payout amounts live hard-coded in index.html, not in the Sheet. Live Board does not exist yet (the script creates it on first live scoring; the site tolerates that).
7. Round Results "Source" is "imported" on all 114 rows, including ones built from hole scores. It means nothing, but the Apps Script uses it as the "locked" marker.
8. 2024 Sunday ties (-8/-8, 5/5, 7/7) have no playoff rows in Scores; the finish order is the only record.
9. Round Results leaves Aces/Eagles/Birdies/Pars blank instead of 0 (Pars or better is never blank).

## Data living in more than one place (one home each)
| Data point | Lives in | Keep in |
|---|---|---|
| Tournament year | Tournaments (Tournament and Year columns) | one column |
| Tournament start/end dates | Tournaments and Rounds | Rounds |
| Tee | Courses and Rounds | Courses (Rounds only if a course is ever played from another tee) |
| Course par | Courses and sum of Holes | Holes |
| Round day of week | Rounds Day and Date | Date |
| Round format | Rounds Format, same text every year | rules doc |
| Scramble place and points | Team Results and Round Points | Round Points |
| Scramble gross, to par, birdies | Team Results and Scores | Scores |
| Scramble partners | Team Results (and Scores Team column) | Groups (add a Team column) |
| Gross, par, to par, birdies etc. | Round Results and Scores | formulas or drop |
| Seeding points | Final Results and sum of Round Points | Round Points |
| Moving Day seed, Sunday seed, start, total, finish, champion | Final Results; also implied by Matches, Scores | Final Results is the one place to read, but all derivable |
| Rookie, Rounds missed | Entries; derivable from first year / Round Results | derive |
| Match number | Matches "Match" column = same as Stage | drop |
| Round | Matches always R3 | Stage only |
| Golfers tab | names only (nickname, photo, active all empty) | Entries |

## Proposed layout (13 data tabs -> 9)
Keep: Entries (year, golfer, handicap), Tournaments (year, location), Courses (+tee, rating, slope, yards), Holes (par, SI), Rounds (year, round, date, course), Groups (+Team for the Friday scramble), Scores (hole by hole, individual and team), Round Results (see below), Matches, Round Points, Final Results.
Drop: Golfers, Team Results, Payouts (or fill it), Compare to Dashboard, Import Summary, Yearly Checklist, DB README (fold into the rules doc).
Round Results: keep Gross, Net, Course handicap (the three facts 18Birdies gives us); the rest can be worked out from Scores, Holes and the cap rule.

## Order of work
A. Housekeeping: years as numbers, delete stale tabs and stray columns, rename "Source".
B. Fold Team Results into Groups and Round Points, drop duplicate columns.
C. Trim Round Results and Final Results to what can't be derived.
D. Move the legacy data file's career stats to read from the Sheet.

## What was changed (2026-12-21)
Sheet: years are numbers everywhere; deleted Golfers, Team Results, Payouts, Compare to Dashboard, Import Summary, Yearly Checklist, DB README; Groups gained a Team column (Friday partners); Tournaments is now Tournament, Location, Locked; Rounds is Tournament, Round, Date, Course ID in date order; Entries is Tournament, Golfer, Handicap, Eligible; Matches lost the Match column; Round Results lost Course ID, Gross to par, Net to par, Pars or better and Source. Kept on purpose (not exactly rebuildable): course handicap, 18Birdies net, Courses.Par (Saddlebrook's full-course par feeds the handicap), Final Results (seeds and finishes carry tie-break outcomes: chip-off, 2024 three-ball, Sunday ties; the site reads it), Round Points (recorded places).
Code: export.js, Code.gs (lock now reads Tournaments.Locked), tests, and the scorer's Round Points labels (R1 scramble / R1 4-ball / R2 points) all follow the new layout. Re-paste Code.gs into Apps Script and redeploy.

## Second review of the restructured Sheet (same day)
Alignment: all checks still clean (Scores to Round Results, Sunday totals, seeding points, scramble teams, R1 four-ball places 1-4 in each group, R2 places 1-8, par on all 18-hole rows, every Scores team is a Groups team).
Fixed: 6 empty Final Results rows for 2022 and 2023 removed (they only repeated Entries; Melady's champion rows stay). Export now writes Group as 1/2 like the Sheet (R4 group 1 = final pairing), no longer writes Friday four-ball pair rows to Matches (place and points are in Round Points, the holes are in Scores), and leaves Rounds.Date blank (the scorer has no date; type it from 18Birdies after Finish).
Known and left: Groups R3 is implied by Matches (front-nine pairs) but 2024's three-ball group means it is not exact; Groups R4 is NOT always seeds 1-4 (2025 had Gurgee, seed 5, in the first group over Metzger, seed 4; taken from the 18Birdies cards), so it stays. 20 of 90 stored course handicaps differ from the formula by 1-4 strokes (2023 R1 Southmoore is the biggest; see history-import-log). Net (max score applied) equals Net on 108 of 114 rows. Eligible is Y except Metzger 2024. Final Results Seeding points, Starting strokes and Champion are lookups of other tabs, kept because the site reads them. Live code still lacks the 7-golfer start table.
