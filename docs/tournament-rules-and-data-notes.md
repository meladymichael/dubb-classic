# DUBB Classic: rules and data notes (read before any analysis or dashboard work)

Written 2026-12-21 from the owner's own statements. If a number looks wrong, check here first. Where the Sheet and this file disagree, ask the owner.

## The Sheet is the source of truth
Google Sheet `1TkmJ3fWUI5G_2M5MVg6dG-jldJ6HTPD6iTMNNRxtiGc`. The dashboard and the live-scoring export are written around the Sheet's layout, not the other way round (owner decision).

| Tab | One row is | Notes |
|---|---|---|
| Scores | one golfer, one hole | The hole-by-hole record. Everything else can be worked out from it. Scramble rows have Golfer blank and Team "A & B". |
| Round Results | one golfer, one round | Holes played, par, gross, net (18Birdies card net), aces/eagles/birdies/pars, **Course handicap**, **Net (max score applied)**. To-par figures are not stored: gross or net minus par. Course comes from Rounds. 9-hole rows are the Friday back nine. |
| *(Team Results is gone)* | | Scramble partners are the names in the **Team** column in Groups (Friday rows, one per team, Golfer blank). Scramble place and points are in Round Points. Scramble gross, to par and birdies are worked out from the Team rows in Scores (2026 only; 2024 and 2025 have places only). |
| Matches | one Moving Day match | Winner, holes won, margin (4&3, 2 up, sudden death), how decided. |
| Round Points | one golfer, one scoring round | Places and placement points for R1 scramble, R1 4-ball, R2. |
| Final Results | one golfer, one year | Moving Day seed, seeding points, Sunday seed, starting strokes, Sunday finish and total, champion. |
| Courses / Holes | course / hole | Keyed by a short **Course ID** (e.g. `southmoore`). Holes: par and stroke index. Saddlebrook has only the nine that was played (stored as holes 10-18): the resort has more than two nines, and 18Birdies' course page for "Saddlebrook Resort (Oak to Cypress)" shows a different 18 (its holes 10-12 are par 4/SI 6, par 4/SI 8, par 3/SI 16, not our 4/11, 4/7, 3/17). Do not fill a front nine from that page. |
| Entries, Rounds, Groups, Tournaments | | Entries: handicap index per year and Eligible (rookie = first year listed; rounds missed = rounds with no Round Results row). Rounds: date and Course ID, in date order (day of week and format are not stored; the format is the same every year from 2024). Groups: who played with whom, Friday scramble rows are one per team (Team filled, Golfer blank; the two names are in the team name). Tournaments: Location, and **Locked = Y** marks history the Apps Script will refuse to overwrite. The year is a number in every tab. |

## Format of the four rounds
- **R1 Friday:** front 9 = two-person scramble, **scored GROSS, no handicap strokes**. Back 9 = four-ball in two groups of four. Placement points 15 / 10 / 5 / 3, ties split. Each scramble member gets the team's points.
- **R2 Saturday morning:** net points by hole (net 1 = 10, 3 under = 7, eagle 5, birdie 3, par 2, bogey 1, double or worse 0). Placement points 40/35/30/25/20/15/10/5, ties split.
- **Seeding into Moving Day:** Friday points + R2 placement points. Tiebreaks: lowest net strokes in R2, then lowest net on the R1 back 9, then chip-off.
- **R3 Moving Day:** net match play. Front-9 matches 1v2, 3v4, 5v6, 7v8, then back-9 matches (5 = winners of 1v2 and 3v4; 6 = loser of 1v2 vs winner of 5v6; 7 = loser of 3v4 vs winner of 7v8; 8 = losers of 5v6 and 7v8). Higher handicap gets the difference of the two rounded course handicaps as strokes, on stroke-index order. Front 9 level after 9: sudden death from hole 10. Back 9 level: lower net, then higher seed. A match ends at the hole it is won (5&4); later scores are kept but do not count.
- **R4 Sunday:** net stroke play with starting strokes by Sunday seed: 8 golfers = -6, -4, -4, -3, -2, -2, -1, 0. Sunday seed comes from Moving Day results. Tied for first after 18: one-hole playoff.
- **Handicap:** course handicap = round(index x slope / 113 + rating - par). Net = gross minus strokes (stroke index <= handicap, second pass at 18). The handicap actually used in a round is in Round Results col Q. For past years it is the number 18Birdies showed (gross minus net).

## Rules that changed by year (do not apply today's rule to an old year)
- **Max score = double par per hole, from 2026 only.** A hole counts at most 2 x par (8 on a par 4), then strokes come off. The real gross is kept. Round Results col R holds the counted net (equals Net before 2026). The website shows **capped** gross and net (owner, 2026-12-26): capped gross = Gross - (Net - Net with max applied). 2026 Sunday totals only tie out with the cap; 2025 only without it.
- **2022:** two rounds only (R1 Ted Rhodes, R4 McCabe), 3 golfers, older formats. **2023:** three rounds (R1, R2, R4), no R3, no Friday scramble.
- **2024 title:** Melady and Brown tied at -8 on Sunday; Melady won the playoff (owner, 2026-12-26). The playoff hole scores are not recorded.
- **2024:** only **7 golfers on Sunday** (Metzger left after R2). Sunday starts were 5, 3, 2, 2, 1, 1, E under par. Moving Day: seeds 1-4 played match play; **seeds 5-7 played a three-ball** (winner started Sunday 4th, 2nd place 6th, last 7th). Sunday seeds: Brown 1, Ange 2, Gurgee 3, Melady 4, Wicker 5, Homza 6, Greg 7. The three-ball is not in the Matches tab and its scoring/tiebreak is unrecorded.
- **2024 and 2025 Friday scramble:** places are known (Round Points, partners in Groups) but hole-by-hole and to-par are not recorded. 2026 scramble has full hole scores.
- **Friday back nine** (all years) is a 9-hole round: nets use the card handicap on holes 10-18 only.

## Data trust rules
- **18Birdies is the official record.** On any disagreement with the old Sheet, trust 18Birdies. The one deliberate exception: Brown's 2024 R4 net stays 68 (it ties out with his Sunday total).
- 12 of the 24 Friday back-nine handicaps (2024 Ange, Greg, Gurgee, Homza; 2025 Ange, Brown, Greg, Homza; 2026 Ange, Greg, Gurgee, Homza) are formula estimates, not read from a card, so those nets are estimates.
- Some past-year handicaps differ by a stroke from the formula (2025 Lake Jovita/Seven Springs, 2026 Pembroke Lakes/Jacaranda/Eagle Trace). Cause unknown (old course ratings or index moves). See docs/todo.md. Do not "fix" them from the formula.
- Places recorded in Round Points follow the owner's records, not a recomputation (a recomputation from hole scores disagreed in 2025 R2, 2026 R1 and R2; the owner confirmed the recorded places).
- Name mapping from 18Birdies: Ryan H = Homza; Michael A = Gurgee; Mike A = Ange; Steve B = Brown; Tyler W = Wicker; Michael M = Melady; Greg M = Greg; Shane M = Metzger; Sean D = Sean D (2026 only).
- Courses are named as 18Birdies names them (Whitetail Golf Club, Southmoore Golf Course, etc.).

## What must always tie out (check before trusting an analysis)
1. Round Results gross = sum of that golfer's Scores for the round; par/to-par/birdie counts follow from Scores + Holes. (Checked clean on all 90 18-hole rows.)
2. Final Results Sunday total = Sunday net to par (counted net from 2026) + starting strokes, for every golfer in every year. (Checked clean for 2024, 2025, 2026.)
3. Moving Day winners and margins replay from the hole scores. (Checked clean for 2024-2026.)
4. Seeding points = Friday points + R2 points; seeds reproduce the Moving Day pairings.

## Open items
See `docs/todo.md` and `docs/history-import-log.md`. Main ones: round dates and 2022-23 formats in Rounds, the 7-golfer table and three-ball in the live code, one-stroke handicap differences, re-paste `docs/apps-script/Code.gs`.

## 2024 three-ball and Friday scramble: where they live (added 2026-12-21)
- The 2024 Moving Day three-ball (seeds 5-7: Melady, Homza, Greg) is in the Matches tab, stage "Three-ball (seeds 5-7)", one row per golfer with the finish in Margin. Tiebreak: lowest net score, then the higher seed starts Sunday ahead. Melady 73 won (Sunday seed 4); Homza and Greg both 83, Homza has the higher seed (6 v 7), so Homza 2nd (Sunday seed 6), Greg 3rd (7). The dashboard's bracket ignores this stage (it only reads "Moving Day" front/back).
- Friday scramble 2024 and 2025: team places and points are in Round Points and the partners are the Team column in Groups (gross and to par not recorded). That is enough to tell the story; hole scores are not needed.

## Live scoring strokes (from 2026-12-26)
Each round uses the golfer's course handicap: index x slope / 113 + rating - par, rounded. Scramble teams are paired on the plain index.
**New courses:** the owner names them, and the rating, slope, tee, par and stroke index of all 18 holes are researched, checked against a scorecard, and added to the Courses and Holes tabs. They then show up in the Setup dropdown.
