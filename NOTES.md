# DUBB Classic dashboard: project log

Plain-English log of the dashboard work, so the golf channel can follow it without reading code.
Kept up to date by Claude Code. Last updated: Dec 31, 2026.

## Where it stands
- **Live site:** https://dubb-classic.netlify.app
- **The live site is up to date.** The newer version was published on Dec 31, when Michael asked.
- **Netlify credits are still low** (reset Jan 15). Keep saving work on the Mac and publish only when Michael asks.
- **Live scoring is broken on the published site (found Dec 31).** The page at `/score` never sends scores, so nobody else sees them. Workaround: open https://dubb-classic.netlify.app/score.html (with `.html`). The fix is saved on the Mac, not yet published.

## What the dashboard is
A website for the DUBB Classic golf trip. It has:
- **Overview:** champions, headline counts and all-time standings.
- **Record Books:** records by round, by tournament, match play, plus a page for each golfer and course.
- **Yearly Recap:** one page per year: final standings, round by round, awards, Friday and Saturday results, match play bracket, Sunday replay.
- **Tournament Guide:** format and rules.
- **Live Leaderboard:** standings and matches during the trip.
- **Scoring page** (for phones on the course) and **Setup page** (courses, groups, teams before the trip).

## How it is built and published
- Plain web pages. No server and no database of its own; the Google Sheet is the database.
- Code is on the Mac in `03 Golf/DUBB/Dashboard` and on GitHub (`meladymichael/dubb-classic`).
- **Publishing:** sending the code to GitHub makes Netlify rebuild the site automatically. Each rebuild uses credits.
- A small Google script attached to the main Sheet receives scores from phones, saves setup choices and looks up golf courses. When its code changes, Michael pastes it into Google and redeploys it (steps in `docs/apps-script/README.md`).
- Course lookup uses golfcourseapi.com (35 lookups a day). The key is stored privately, not in the website or in these notes.

## Where the data comes from
The Google Sheet **"DUBB Classic"**:
https://docs.google.com/spreadsheets/d/1TkmJ3fWUI5G_2M5MVg6dG-jldJ6HTPD6iTMNNRxtiGc

Anyone with the link can view it, which is how the site reads it. Stats and record books are worked out from these tabs; nothing is typed into the website.

| Tab | One row is | Columns |
|---|---|---|
| Tournaments | a year | Tournament, Location, Locked (Y = history, will not be overwritten) |
| Entries | a golfer in a year | Tournament, Golfer, Handicap, Eligible |
| Courses | a course | Course ID, Course, City, State, Tee, Par, Rating, Slope, Yards |
| Holes | a hole on a course | Course ID, Hole, Par, Stroke index |
| Rounds | a round | Tournament, Round, Date, Course ID |
| Groups | a golfer in a group | Tournament, Round, Group, Golfer, Team (Friday scramble rows are team only) |
| Scores | one golfer, one hole | Tournament, Round, Golfer, Team, Hole, Gross score, Playoff hole |
| Round Results | a golfer's round | Tournament, Round, Golfer, Holes played, Par, Gross, Net, Aces, Eagles, Birdies, Pars, Course handicap, Net (max score applied) |
| Matches | a match play match | Tournament, Round, Stage, Player 1, Player 2, Winner, Holes won P1, Holes won P2, How decided, Margin |
| Round Points | a golfer's finish in a round | Tournament, Round, Golfer, Place, Points |
| Final Results | a golfer's year | Tournament, Golfer, Moving Day seed, Seeding points, Sunday seed, Starting strokes, Sunday finish, Sunday total (net to par), Champion |
| Live State | scores shared between phones | Key, Value, Updated |
| Live Board | what the live leaderboard shows | Tournament, Updated, JSON |

**Test data in the Sheet:** `TEST-2027` is a full practice tournament. The normal site ignores it; add `?tournament=TEST-2027` to the address to see it. Four blank course rows (walnut-lane, ravens-claw, turtle-creek, riverwinds) are kept because the test still points at them.

Tournament rules, rules that changed by year and which numbers to trust: `docs/tournament-rules-and-data-notes.md`. Read it before analysing anything.

## Google Sheets Claude Code created
All six were made Dec 20 and sit loose in My Drive (not in 03 Golf/Projects/DUBB). The website uses none of them. Nothing has been deleted.

| Sheet | What it is for | Safe to delete? |
|---|---|---|
| [ARCHIVE of old tabs (2026-12-20)](https://docs.google.com/spreadsheets/d/1V1uVZ373UZ6aRtnjaeyAO3PT_oGS8lCBRS6Y-Y1Y9xo) | The old tabs (2024, 2025, 2026, Raw Data, Supplementary by Year, Match Results, old leaderboard tabs), removed from the main Sheet | **No, keep it.** It is the saved copy of the original records. |
| [DATABASE with history imported (2022-2026)](https://docs.google.com/spreadsheets/d/1CSXiEsTsRcaOckcO-OgD4othQFK7vKetOfbhYl7iUtU) | The first version of the new layout with history loaded in, later copied into the main Sheet | Yes. The main Sheet has since been corrected, so this copy is out of date. |
| [CONNECTION TEST COPY](https://docs.google.com/spreadsheets/d/1GSXO1QHy18KR0UD7CiZhwAMN0fUrA14sEwLeTzLrmlM) | Practising sending scores into a Sheet | Yes |
| [DATABASE design test (simulated)](https://docs.google.com/spreadsheets/d/1jiK8_FSsHC1JCe_uD9RF_Hd9TSp3PlxFaEGT-AGaSIw) | Made-up data to try a layout | Yes |
| [NEW STRUCTURE test (simulated)](https://docs.google.com/spreadsheets/d/1Ku0wyYbjGVCXQ9Pb4WouGH_nvbn4VJpK5HS3bEqebjw) | Made-up data to try a layout | Yes |
| [TEST data layout (simulated)](https://docs.google.com/spreadsheets/d/1ny5NphDyeE_602zrxzCbXy_2DYt6Gm0iNM76WD57woc) | The first layout experiment | Yes |

## Decisions and why
| Decision | Why |
|---|---|
| Keep the same "DUBB Classic" Sheet link, with a new layout inside | Friends already have the link |
| One home for each fact (scores by hole are the base record) | Copies of the same number had drifted apart |
| The Sheet's layout wins; the code is changed to fit it | So Michael can fix numbers in one place |
| 18Birdies is the official record; the site's scoring page is for the live display | 18Birdies has no way for the site to read it |
| One exception: Brown's 2024 last-round net stays 68 | It matches the recorded Sunday total |
| Friday scramble is scored gross | The group's rule |
| Max score of double par, from 2026 only; the site shows the capped scores | The group's rule; older years only add up without it |
| Saved finishing places are kept even where hole scores suggest otherwise | Michael confirmed the recorded places |
| No special handling for a 7-golfer year | It is not expected to happen again |
| Setup picks the tees closest to 6,000 yards; admin can change tees and strokes on the day | Matches how the group plays |
| Save work on the Mac; publish only when Michael asks | Low Netlify credits |

## Done
**Data**
- Rebuilt the main Sheet into the tabs above and loaded 2022-2026 history, including hole-by-hole scores from 18Birdies cards (with some gaps, such as the 2024 and 2025 Friday scramble holes).
- Updated course names, cities, ratings, slopes and stroke indexes from 18Birdies.
- Checked that hole scores, round totals, points and Sunday totals agree; details in `docs/`.

**Live scoring**
- Scoring page: hole-by-hole entry that syncs between phones, live leaderboard, match play with margins and sudden death, Sunday standings.
- Setup page: courses per round with course search, hand-picked groups, "Save to the Sheet", course handicaps from slope and rating.
- Admin menu in the header.

**Website**
- Record books are now worked out from the Sheet, with a Match Play group and new records.
- Golfer pages reworked; choosing a year filters the whole page.
- New Overview, rebuilt Yearly Recap, faster loading, phone layouts checked.

## Still open
**Needs Michael**
- 2027 courses and tees, once the trip is chosen.
- Whether to move the six Sheets above into the DUBB Drive folder, and delete the test ones.

**To do before the trip**
- Practice run of setup and scoring on phones.
- The scoring page still has an out-of-date "Scores save only in this browser" banner.

**Parked for later**
- Lock "Save to the Sheet" once a tournament is finished.
- A few one-stroke handicap differences in past years (list in `docs/todo.md`).
- Whether 2026 Friday back-nine should show one winning pair.
- Extra match records; bigger ideas such as power ratings and a rivalry grid (`docs/analytics-recommendations.md`).
- "Avg finish" on golfer pages counts different years in different places.
- Photos by year, and badges for every golfer.

## Changelog
- **Dec 20:** Project set up from the single-page version. New Sheet layout designed and history loaded (the six Sheets above). Old tabs archived. Live scoring page, live leaderboard and Sunday standings built.
- **Dec 21:** Sheet tidied so each fact lives in one place. Hole-by-hole history imported from 18Birdies. Course names matched to 18Birdies. Double-par rule added. Last version published to the live site.
- **Dec 26:** Setup page with course search and course handicaps. Record books built from the Sheet. Golfer pages, Overview and Yearly Recap redesigned. Recap extras: four-ball and Saturday points results, points scored next to seeding points, seeds on the front-nine bracket. Old test 2027 removed and the newer 2027 renamed to TEST-2027. Not published.
- **Dec 28:** Started this log and added a dashboard section to the golf context file.
- **Dec 31:** Published the newer version to the live site and checked that it loads.
- **Dec 31:** Found and fixed why scores did not reach other phones: Netlify drops `.html` from the address and the code was looking for it. Fix not yet published.
