# Record-book coverage check

Checked against the live DUBB Classic Sheet (read-only) on the `Raw Data`, `Supplementary by Year`, `Match Results`, `2026`, `APP_R1and2` and `APP_Matchplay` tabs.
`js/live/records.js` builds the same columns from the scoring page's per-hole scores; `tests/records.test.js` checks the arithmetic.

## Covered (derived from per-hole gross, par and the handicap used)
| Sheet column | How |
|---|---|
| Score, Gross to Par | sum of gross, minus par |
| Net Score, Net to Par | gross minus the golfer's strokes for that round |
| Birdies, Eagle, Hole in 1, Pars, Pars or Better | counted hole by hole on gross vs par |
| Scramble row (par 36, net = score) | Friday front 9 team score |
| Match Results (Year, Stage, Player 1, Player 2, Result) | Moving Day matches |
| Standings, Final Net (Supplementary) | Sunday finish and Sunday total with starting strokes |
| Champion | Sunday winner (or playoff winner) |
| APP_R1and2 places and points, seeds, APP_Matchplay | already computed on the scoring page |

## Gaps found (each needs a decision or a field)
1. **Handicap changes every round.** The sheet's net scores use a different handicap per course (Melady: 11 / 9 / 13 on R2 / R3 / Sunday, roster says 11.9). That is the 18Birdies tournament handicap. One handicap per golfer for the week is not enough: the setup needs a handicap per golfer per round (default to the roster number, editable).
2. **R3 needs all 18 holes per golfer.** The record books store a full 18-hole R3 score per golfer. The scoring page lets a closed-out match stop (the rest greyed). Either keep entering the remaining holes, or take R3 gross from 18Birdies.
3. **Course rating, slope, yards and tee** (course table in the record books) are not collected anywhere yet.
4. **Rookie, Eligible, Missed Rounds, Buy in** are not scoring data. Rookie = first year on the roster; the rest are entered once in setup.
5. **Names differ between tabs.** The year tab says "Gurk", Raw Data says "Gurgee". Pick one spelling for setup.
6. **Sean D.** He is on the 2026 roster (8 golfers including him). The demo left him out.
7. **Sunday tie rule.** Sheet: "Playoff holes if possible, if not higher seed wins". The page replays hole 18 net; no "higher seed wins" fallback yet.
8. **Handicaps are decimals** (11.9). The page rounds to whole strokes. Check that 18Birdies rounds the same way.

## What would be written to the Sheet (not done; nothing has been written)
Update (append only, by the scoring endpoint, never by hand-editing formulas):
- `Raw Data` — new rows for the year (R2, R3, C, Scramble).
- `Supplementary by Year` — new rows for the year.
- `Match Results` — new rows for the year's matches.
- `2026`/`2027` year tab — fill the entry blocks (R1/R2 places, Round 3 match entry, Championship seeding) for the current year only.
- `APP_R1and2`, `APP_Matchplay` — only if the live dashboard keeps reading them (the scoring page could replace them).
- NEW tabs `LIVE_Setup` and `LIVE_Scores` (golfers, handicaps per round, per-hole scores).

Do not touch:
- `Dashboard` (the site link only), `2024`, `2025` (past years), earlier years' rows in `Raw Data`, `Supplementary by Year` and `Match Results`, any formulas, and the `2027` template other than its roster.

## Owner decisions (after the check)
1. Handicap stays the same for the whole tournament (one number per golfer). The record-book net will use it for every round.
2. Round 3 record score = the golfer's front 9 (front match) and back 9 (back match) scores joined into one 18-hole score. They are already stored on one 18-hole line per golfer. A golfer whose match closed out early has the later holes empty unless they are entered anyway, so the scoring page now says so on those holes.
3. Course rating, slope, yards and tee: later.
4. Spelling is Gurgee everywhere. The dashboard code already uses Gurgee and treats "Gurk" as his nickname. Only the 2026 year tab on the Sheet still says "Gurk" (not changed, needs OK before any Sheet edit).
