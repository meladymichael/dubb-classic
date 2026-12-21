# DUBB dashboard: to-do list for next time

Owner's notes (2026-12-20):

1. Review how to input groups/teams for R1 & R2.
2. Record books: the grey area is too big.
3. Leaderboard view.
4. Upload just the course name, and have the slope, rating, holes, etc. added automatically.
5. Test that with previous years and scores, to make sure the handicapping strategy matches 18Birdies.
6. Upload old 18Birdies rounds to get hole-by-hole data for everyone (all golfers, all years).

Also still open from this session:
- Rating, slope, yards for Plantation Preserve and Saddlebrook National; the tee on each historical round.
- Verify match-play stroke placement against a finished 18Birdies card; trace Brown's 5.1 vs 5.0 avg net rounding.
- Setup page writing to the Sheet (Entries, Courses, etc.) is not built yet.
- Dates are stored as plain text in Tournaments/Rounds.
- DONE 2026-12-21: "Course Tees" merged into "Courses" (Course, City, State, Tee, Par, Rating, Slope, Yards); Course Tees tab deleted.
- Decide how the groups are determined for Friday and Saturday morning (ask how they pick them: set in advance or drawn on the day), then build it. Goes with item 1.
- Walk through how tournament names work in plain steps (DUBB-2026 is automatic; TEST-anything is only for testing).
- (2026-12-21) Handicap check, to work out later: standard rounding (index x slope / 113 + rating - par, round to nearest) is the best fit (48 of 70 golfer-rounds exact; 2024 is 22 of 22). Heritage Isles 2025 only fits with rating 67.0 (not 68.0), so Courses now says 67.0 for Heritage Isles. The remaining one-stroke misses (2025 Lake Jovita and Seven Springs, 2026 Pembroke Lakes, Jacaranda, Eagle Trace) look like old course ratings or a golfer's index moving; Sheet nets are right because they come from the cards. Idea: let the scorekeeper type each golfer's course handicap from 18Birdies on the day, with the formula as a suggestion.
- (2026-12-21) Friday front-nine scramble holes are not tracked anywhere (18Birdies shows team totals only; Scores has a Team column).
- (2026-12-21) 2023 had THREE rounds (owner confirmed): R1 Southmoore, R2 Whitetail, and the last round labelled R4 (Hideaway Hills). No R3 is missing. Labels left as they are.
- (2026-12-21) DONE: Friday front-9 scramble is GROSS (owner rule); scramble stroke removed from engine.js, score-page.js, simulate-year.js, the plan doc and its test. Not yet committed or deployed. Team Results 2026: Sean D & Wicker 36 (15 pts), Melady & Brown 37 (10), Ange & Gurgee 39 (5), Greg & Homza 44 (3).
- (2026-12-21) LATER: show match play results with the margin (4&3, 3&2, 1 up, etc.) on the dashboard for past years too. The hole-by-hole scores are now all in Scores, and the engine's matchPlay() already works out the margin (my replay of the 20 Moving Day matches in 2024-2026 gave e.g. 5&4, 3&1, 2 up, and one 2024 front-9 match level after 9 that went to sudden death on hole 10). The Matches tab has Holes won P1 / P2 and How decided columns that are still blank for those years; fill them from the replay, then show them on the dashboard.
