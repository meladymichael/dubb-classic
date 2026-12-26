# DUBB Classic: analytics review and recommendations

Written 2026-12-26. Nothing in the Google Sheet or the site was changed to produce this. Every number marked **Finding** was calculated from the Sheet (2022-2026, test rows left out). **Hypothesis** means the data hints at it but is too thin to rely on.

## The short version

1. The site says **what** people shot. It rarely says **who is actually playing best**, because courses and years differ and totals are compared raw.
2. **Finding:** everyone plays well above their handicap. Only 9 of 90 rounds were net par or better.
3. **Finding:** Melady has 4 titles but is third when every round is compared golfer against golfer. Brown is first.
4. **Hypothesis:** Saturday points, the biggest points on offer, have shown almost no link to who finishes well on Sunday.
5. The Record Books page is too long (about 16,000 pixels on a phone) and several of its lists say very little.

## 1. The data

The workbook has 13 tabs and no charts, colour rules or dashboard tab. **The dashboard is the website.** The result tabs I checked hold typed values, not formulas.

| Tab | One row is | Used for |
|---|---|---|
| Tournaments, Rounds | a year; a round | location, date, course |
| Entries | a golfer in a year | handicap index, rookie |
| Courses, Holes | a tee; a hole | par, rating, slope, yards, stroke index |
| Groups | who played together | scramble partners, groupings |
| Scores | a golfer on a hole | the richest data: about 1,870 rows before test rows |
| Round Results | a golfer's round | gross, net, course handicap, birdies, pars |
| Matches | a Moving Day match | winner, margin |
| Round Points, Final Results | Friday/Saturday places; a golfer's year | points, seeds, starting strokes, finish |
| Live State, Live Board | the live scoring app | not history |

**Dimensions:** golfer, year, round, course, tee, hole, par, stroke index, partner, opponent, group, seed.
**Measures:** gross, net, strokes received, points, place, holes won, margin, handicap.

### Checks that passed
- All 114 Round Results gross totals equal the sum of their hole scores.
- Every seeding-points total equals the Round Points it comes from.
- Sunday totals replay from hole scores for 2024-2026.

### Quality problems and limits
| Problem | Effect | Suggested fix |
|---|---|---|
| TEST-2027 rows are still in most tabs (516 in Scores) | the site hides them, but anything built directly on the Sheet would count them | delete them when testing is done |
| Result tabs are typed, not calculated | they can drift from the hole scores without anyone noticing | keep running the tie-out checks, or calculate them |
| Only 5 tournaments, 9 golfers, 3 years of the current format | most "trends" are hints, not proof | show the number of rounds beside every average |
| 2022-23 handicaps and 12 of 24 Friday back-nine handicaps are estimates | net figures there are approximate | mark them on screen |
| 2024-25 scramble holes not recorded | scramble analysis covers 2026 only | none |
| Four-ball places are ranked within each group | several golfers can be "1st" | decide whether there is one winner |
| Playoff holes not recorded (2024) | the replay stops at hole 18 | enter them if anyone remembers |
| Saddlebrook has nine holes only | no full course view | none needed |
| No putts, fairways, greens or weather | no shot-level analysis | cannot be added from this data |

## 2. The current dashboard, critically

**Worth keeping:** champions strip, Sunday Replay, scorecards, golfer profiles, the live leaderboard.

| Element | Problem |
|---|---|
| Career Leaderboard | sorted by average net to par across different courses and years, so it rewards who played the easy ones. A golfer with 1 tournament sits beside golfers with 5 |
| Course Difficulty | **bug:** course names are cut off on desktop. It uses net score, so it also measures who was playing that day |
| Field Scoring Average by Year | courses and the field change every year, so the line is not improvement or decline |
| Record Books | very long; "Most Eagles" has one name; "Most Birdies, single tournament" has seven people tied on 1; several "worst" lists repeat each other |
| Match Play Winning % | **wrong label:** says "top-4-seed bracket", but all eight have played matches |
| Most 4-Ball Wins | **wrong label:** says "two-man best-ball", while the Sheet ranks golfers one by one |
| Yearly Recap bracket | no margins, although the profile shows them |
| Live Leaderboard | a finished year still shows a "Now" badge |
| Filters | one year filter on profiles only; nothing lets you compare two golfers |

**Questions it cannot answer today:** Who is the best golfer, allowing for course and day? Who beats whom? Who fades on Sunday? Where does each golfer lose strokes? Does the format reward the best play? How much do the starting strokes matter? Is anyone's handicap generous?

## 3. Recommendations, ranked by impact

Difficulty: Easy (a few hours of build), Medium, Hard. All of these use data already in the Sheet.

### 1. Power Ratings (strength against the field)
- **Purpose:** one fair ranking of who is playing best.
- **Data:** Round Results, Entries.
- **Calculation:** for each round, golfer's net to par minus the average net to par of everyone in that round; average across rounds. Negative is better. Require 6 rounds.
- **Visual:** ranked dot plot, one dot per round and a marker for the average; year filter.
- **Finding:** Brown −3.6 (12 rounds), Ange −2.1, Melady −1.9, Wicker +0.5, Gurgee +1.1, Homza +1.7, Greg +2.0.
- **Difficulty:** Easy. **Value:** Very high.

### 2. Rivalry Grid (everyone against everyone)
- **Purpose:** replaces the thin match-play record with far more evidence.
- **Data:** Round Results; Matches for the official record.
- **Calculation:** in every shared round, lower net wins that pairing. "All-play %" is wins over all comparisons.
- **Visual:** 9×9 heatmap; click a square to list the rounds.
- **Finding:** all-play: Brown 71%, Ange 66%, Melady 62%, Wicker 47%. Brown is 9-0 against Homza.
- **Insight:** the gap between all-play and titles shows who wins when it matters.
- **Difficulty:** Medium. **Value:** Very high.

### 3. Does the format reward good golf?
- **Purpose:** helps you decide next year's rules, not just admire last year's.
- **Data:** Round Points, Final Results.
- **Calculation:** for each segment, correlate points or seed with Sunday finish; also rerun Sunday without starting strokes.
- **Visual:** small scatter plots, one per segment, plus a "without starting strokes" table.
- **Finding:** the champion would have been the same without starting strokes in all three years.
- **Hypothesis (23 golfer-years):** Friday points track the final finish loosely (scramble −0.44, four-ball −0.41; negative is good), Saturday points barely at all (−0.06), Moving Day seed little (0.16).
- **Difficulty:** Medium. **Value:** High.

### 4. Blow-up Holes (where rounds go wrong)
- **Purpose:** the most actionable number for a golfer.
- **Data:** Scores, Holes, Round Results (course handicap).
- **Calculation:** count holes at net triple bogey or worse per 18; of all strokes lost on holes played over net par, the share lost on these.
- **Visual:** stacked bar per golfer (ordinary holes against blow-ups).
- **Finding:** per round: Homza 0.4, Brown 0.6, Melady 1.1, Greg and Gurgee 1.6, Metzger 1.8. Blow-ups are 12% of Homza's lost strokes and 38% of Metzger's.
- **Difficulty:** Easy. **Value:** High.

### 5. Handicap Honesty
- **Purpose:** shows who beats their handicap and whether any band is favoured.
- **Data:** Entries, Round Results.
- **Calculation:** net to par per round against zero; averages by handicap band.
- **Visual:** box or strip plot per golfer with a "played to handicap" line.
- **Finding:** average is about +10 in every band. Net par or better: index under 15, 0 of 15 rounds; 15-22, 8%; over 22, 16%.
- **Hypothesis:** higher handicaps have better upside, which favours them in one-off points days.
- **Difficulty:** Easy. **Value:** High.

### 6. Round Personality (which day suits you)
- **Data:** Round Results.
- **Calculation:** power rating (number 1) split by round: Friday, Saturday, Moving Day, Sunday.
- **Visual:** heatmap, golfer by day.
- **Finding:** Brown is −9.4 on Moving Day and +1.4 on Saturday. Melady's best day is Sunday (−4.1).
- **Caution:** three or four rounds per square. Friday counts only 2022-23, when it was 18 holes.
- **Difficulty:** Easy. **Value:** Medium-high.

### 7. Sunday Story Cards
- **Purpose:** turns the replay into a sentence people remember.
- **Data:** Scores, Final Results.
- **Calculation:** largest deficit the champion faced, number of lead changes, holes led.
- **Visual:** three large figures above the replay chart.
- **Finding:** 2024 champion was 5 back at worst, 5 lead changes; 2025 was 6 back, 6 changes; 2026 led all 18 holes.
- **Difficulty:** Easy. **Value:** Medium-high.

### 8. Hole Heatmap (course page)
- **Data:** Scores, Holes.
- **Calculation:** average score to par per hole; compare with its stroke index.
- **Visual:** 18-cell strip per course, coloured by difficulty.
- **Finding:** Seven Springs hole 5 (par 3) has averaged 6. Holes rated hardest (stroke index 1-6) play only 0.37 strokes harder than those rated easiest.
- **Difficulty:** Easy-medium. **Value:** Medium.

### 9. Compare Two Golfers
- **Data:** everything above.
- **Calculation:** side by side: titles, power rating, shared-round record, matches, par 3/4/5, blow-ups.
- **Visual:** mirrored bars with two pickers.
- **Insight:** the page most likely to be passed round the group chat.
- **Difficulty:** Medium. **Value:** High for enjoyment, medium for analysis.

### 10. Win Chances during play
- **Data:** Scores (each golfer's past holes), live scores, starting strokes.
- **Calculation:** simulate the remaining holes thousands of times from each golfer's own history on holes of the same par and stroke index.
- **Visual:** probability line per golfer on the live page.
- **Hypothesis:** would be entertaining; with about 250 holes a golfer it is a rough guide, and it needs testing against past Sundays first.
- **Difficulty:** Hard. **Value:** Medium.

### Smaller ideas
- **Finishing holes** (16-18 against your own average). Hint only: most golfers score worse there on Sunday; Brown and Homza better. Nine holes each is too few to rank.
- **Bounce-back rate** after a double bogey. Easy, modest value.
- **Milestones coming up** ("2 birdies short of Melady's record"). Easy, fun, low analytical value.

## 4. Layout and navigation

1. **Overview:** champion, a Power Ratings top 5, and one "story of last year" line. Move Course Difficulty and Field Average off it.
2. **Golfers** (new): rivalry grid, compare two golfers, profiles.
3. **Records:** show champions and six headline records; fold the rest behind "show all"; drop lists with one name or large ties.
4. **Years:** recap with story cards, replay, scorecards.
5. **Lab** (new, optional): format analysis, handicap honesty, hole heatmaps.
6. **Live** and **Guide** stay. Show "Final" instead of "Now" for a finished year.

Across all pages: show the number of rounds next to averages, mark estimates, and offer one "2024 onwards" switch so different formats are not mixed.

## 5. Suggested order

1. Fix the three wrong labels, the cut-off course names and the "Now" badge.
2. Power Ratings (1) and Rivalry Grid (2).
3. Blow-up Holes (4), Handicap Honesty (5), Story Cards (7).
4. Format analysis (3), then decide on any rule changes.
5. Layout changes.

## Not reviewed
`DUBB.xlsx` in the folder above is a separate one-tab file from November 2025; this review covers the Google Sheet the site reads. `CLAUDE.md` still names two tabs (`APP_R1and2`, `APP_Matchplay`) that no longer exist.
