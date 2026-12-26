# Record book: typed-in numbers v the Google Sheet (compared 2026-12-26)

Read only: nothing was changed. TEST tournaments left out. Each pair below is (site, Sheet).

**Matches exactly:** champions, locations, finishing places, all Moving Day match winners, and 78 of 90 rounds.

**Likely causes**
- Jacaranda is par 71 in the Sheet; the site counted 72 (2026 Round 3). Some golfer totals also disagree with the site's own round list (e.g. Brown 2024).
- Max score (2026): the site mixes scores from before and after the limit.
- Course ratings, slopes, yards and tees differ on the course pages. Jacaranda differs most; worth confirming which tees were played.

**Not compared yet:** Hall of Fame pages, charts, and the course pages' detailed tables.

**Not on the site's course list:** Plantation Preserve, Saddlebrook.

## Full output
```
== ROUNDS
site 90 sheet 90 only site [] only sheet []
(2025, 'Round 2', 'Ange') {'g': (90, 89.0), 'n': (75, 73.0), 'gtp': (18, 17.0), 'ntp': (3, 1.0)} card net 73.0
(2026, 'Championship', 'Greg') {'g': (117, 121.0), 'gtp': (45, 49.0)} card net 95.0
(2026, 'Championship', 'Gurgee') {'g': (111, 112.0), 'gtp': (39, 40.0)} card net 85.0
(2026, 'Round 2', 'Greg') {'n': (85, 83.0), 'ntp': (13, 11.0)} card net 85.0
(2026, 'Round 3', 'Ange') {'gtp': (17, 18.0), 'ntp': (6, 7.0)} card net 78.0
(2026, 'Round 3', 'Brown') {'gtp': (28, 29.0), 'ntp': (1, 2.0)} card net 73.0
(2026, 'Round 3', 'Greg') {'n': (79, 78.0), 'gtp': (27, 28.0)} card net 79.0
(2026, 'Round 3', 'Gurgee') {'n': (87, 86.0), 'gtp': (36, 37.0)} card net 87.0
(2026, 'Round 3', 'Homza') {'gtp': (22, 23.0), 'ntp': (3, 4.0)} card net 75.0
(2026, 'Round 3', 'Melady') {'gtp': (12, 13.0), 'ntp': (3, 4.0)} card net 75.0
(2026, 'Round 3', 'Sean D') {'gtp': (31, 32.0), 'ntp': (20, 21.0)} card net 92.0
(2026, 'Round 3', 'Wicker') {'gtp': (34, 35.0), 'ntp': (14, 15.0)} card net 86.0
== GOLFERS (site, sheet)
Ange {'avgN': (80.2, 80.1), 'avgNtp': (8.6, 8.5), 'birdies': (3, 4), 'season 2025': {'avgG': (91.3, 91.0), 'gtp': (19.3, 19.0), 'ntp': (6.7, 6.0)}, 'season 2026': {'gtp': (18.3, 18.7), 'ntp': (5.3, 5.7)}}
Brown {'avgNtp': (5.0, 5.2), 'bestN': (-4.0, -3.0), 'season 2024': {'ntp': (0.7, 1.0)}, 'season 2026': {'gtp': (34.3, 34.7), 'ntp': (3.7, 4.0)}}
Greg {'avgG': (107.6, 107.9), 'avgN': (84.4, 84.1), 'avgNtp': (12.7, 12.6), 'season 2026': {'avgG': (108.0, 109.3), 'gtp': (36.0, 37.7), 'ntp': (13.0, 12.3)}}
Gurgee {'avgN': (82.1, 82.0), 'season 2026': {'avgG': (109.0, 109.3), 'gtp': (37.0, 37.7)}}
Homza {'avgNtp': (10.7, 10.8), 'bestG': (22.0, 23.0), 'bestN': (3.0, 4.0), 'season 2026': {'gtp': (28.7, 29.0), 'ntp': (6.7, 7.0)}}
Melady {'avgNtp': (8.6, 8.7), 'season 2026': {'gtp': (15.3, 15.7), 'ntp': (4.3, 4.7)}}
Sean D {'avgNtp': (16.0, 16.3), 'worstN': (20.0, 21.0), 'season 2026': {'gtp': (29.3, 29.7), 'ntp': (16.0, 16.3)}}
Wicker {'avgNtp': (9.4, 9.6), 'season 2026': {'gtp': (31.3, 31.7), 'ntp': (8.0, 8.3)}}
golfers on sheet not on site: []
== COURSES
only site [] | only sheet ['Plantation Preserve Golf Course & Club', "Raven's Claw Golf Club", 'Riverwinds Golf Club', 'Saddlebrook Resort', 'Turtle Creek Golf Course', 'Walnut Lane Golf Club']
Lake Jovita Golf & Country Club (South) {'rating': (69.6, '69.8'), 'slope': (128, '133'), 'yards': (6206, '6213'), 'avgNtp': (4.4, 4.1), 'avgGtp': (27.0, 26.9)}
Southmoore Golf Course {'rating': (68.6, '68'), 'slope': (125, '120'), 'yards': (5829, '5746')}
Pembroke Lakes Golf & Country Club {'rating': (69.2, '69.6'), 'slope': (127, '130'), 'yards': (6076, '5991'), 'tee': ('Middle/White', 'Middle'), 'avgNtp': (7.0, 6.8)}
Whitetail Golf Club {'rating': (69.0, '69.3'), 'slope': (122, '125'), 'yards': (6100, '6072')}
Jacaranda Golf Club {'rating': (69.4, '67.2'), 'slope': (123, '118'), 'yards': (6009, '6268'), 'tee': ('Tee 3 (closest to 6,000 yds)', 'White'), 'avgNtp': (8.6, 9.4), 'avgGtp': (25.9, 26.9)}
Eagle Trace Country Club {'yards': (6185, '6259'), 'avgGtp': (33.1, 33.8)}
Hideaway Hills Golf Club {'yards': (6209, '6402'), 'tee': ('Back White', 'White')}
Seven Springs Golf & Country Club {'yards': (5895, '5914')}
Heritage Isles Golf & Country Club {'rating': (67.2, '67'), 'slope': (117, '118'), 'yards': (5615, '5573')}
McCabe Golf Course {'rating': (65.8, '67.6'), 'slope': (111, '116'), 'yards': (5512, '5682')}
Ted Rhodes Golf Course {'slope': (117, '124')}
== MATCHES
stages Counter({('2025', 'Moving Day front 9'): 4, ('2025', 'Moving Day back 9'): 4, ('2026', 'Moving Day front 9'): 4, ('2026', 'Moving Day back 9'): 4, ('2024', 'Three-ball (seeds 5-7)'): 3, ('2024', 'Moving Day front 9'): 2, ('2024', 'Moving Day back 9'): 2})
only site [] 
only sheet []
== RECAPS
2024 [('Brown', 'ntp', 0.7, 1.0)]
2025 [('Ange', 'avgG', 91.3, 91.0), ('Ange', 'ntp', 6.7, 6.0), ('Ange', 'b', 1, 2)]
2026 [('Brown', 'ntp', 3.7, 4.0), ('Melady', 'ntp', 4.3, 4.7), ('Ange', 'ntp', 5.3, 5.7), ('Homza', 'ntp', 6.7, 7.0), ('Wicker', 'ntp', 8, 8.3), ('Greg', 'avgG', 108, 109.3), ('Greg', 'ntp', 13, 12.3), ('Gurgee', 'avgG', 109, 109.3), ('Sean D', 'ntp', 16, 16.3), ('fourball', {'Melady': (2, 1), 'Wicker': (2, 1), 'Brown': (2, 1)})]
round names in points ['R1 4-ball', 'R1 scramble', 'R2 points']
```
