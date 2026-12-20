# Imports the real DUBB history (read from the Sheet's public CSV export) into the new database structure,
# then compares what the new structure computes with what the dashboard shows today.
import csv, re, sys, json
from collections import defaultdict
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
hist, out, datajs = sys.argv[1], sys.argv[2], sys.argv[3]
rd = [r for r in csv.DictReader(open(f"{hist}/Raw Data.csv")) if r["Year"]]
sp = [r for r in csv.DictReader(open(f"{hist}/Supplementary by Year.csv")) if r["Year"]]
mr = [r for r in csv.DictReader(open(f"{hist}/Match Results.csv")) if r["Year"]]
num = lambda x: (float(x) if "." in x else int(x)) if x not in ("", None) else ""
RC = {"R1": "R1", "R2": "R2", "R3": "R3", "C": "R4"}
rn = {"R1": "Round 1", "R2": "Round 2", "R3": "Round 3", "C": "Championship"}
years = sorted({r["Year"] for r in rd} | {r["Year"] for r in sp})
golfers = sorted(g for g in ({r["Golfer"] for r in sp} | {g.strip() for r in rd for g in r["Golfer"].split(",")}) if g)
T = {}
def add(n, h, rows, k): T[n] = (h, rows, k)
add("Golfers", ["Golfer", "Nickname", "Photo file", "Active"], [[g, "", "", "Y"] for g in golfers], "setup")
add("Tournaments", ["Tournament", "Year", "Location", "Start date", "End date", "Notes"], [[y, int(y), "", "", "", "imported"] for y in years], "setup")
add("Entries", ["Tournament", "Golfer", "Handicap", "Rookie", "Eligible", "Rounds missed"],
    [[r["Year"], r["Golfer"], "", r["Rookie"], r["Eligible?"], r["Missed Rounds?"]] for r in sp], "setup")
courses = sorted({r["Course"] for r in rd if r["Course"]}); par_of = {}
for r in rd:
    if r["Course"] and r["Round"] != "Scramble": par_of[r["Course"]] = int(r["Par"])
add("Courses", ["Course", "City", "State"], [[c, "", ""] for c in courses], "setup")
add("Course Tees", ["Course", "Tee", "Par", "Rating", "Slope", "Yards"], [[c, "", par_of.get(c, ""), "", "", ""] for c in courses], "setup")
rows = []; seen = set()
for r in rd:
    k = (r["Year"], RC.get(r["Round"], r["Round"]) if r["Round"] != "Scramble" else "R1", r["Course"])
    if r["Round"] == "Scramble": k = (r["Year"], "R1", r["Course"])
    if k not in seen and r["Round"] != "R1" or (r["Round"] == "R1" and k not in seen): seen.add(k); rows.append([r["Year"], k[1], "", "", r["Course"], "", ""])
add("Rounds", ["Tournament", "Round", "Day", "Date", "Course", "Tee", "Format"], rows, "setup")
RR = []; TR = []
for r in rd:
    if r["Round"] == "Scramble":
        TR.append([r["Year"], "R1", "", r["Golfer"], num(r["Score"]), num(r["Net Score"]), num(r["Net to Par"]), num(r["Birdies"]), "", ""])
        continue
    RR.append([r["Year"], RC[r["Round"]], r["Golfer"], r["Course"], 18, num(r["Par"]), num(r["Score"]), num(r["Net Score"]), num(r["Gross to Par"]), num(r["Net to Par"]),
               num(r["Hole in 1"]), num(r["Eagle"]), num(r["Birdies"]), num(r["Pars"]), num(r["Pars or Better"]), "imported"])
add("Round Results", ["Tournament", "Round", "Golfer", "Course", "Holes played", "Par", "Gross", "Net", "Gross to par", "Net to par", "Aces", "Eagles", "Birdies", "Pars", "Pars or better", "Source"], RR, "derived")
add("Team Results", ["Tournament", "Round", "Team", "Members", "Gross", "Score (after team stroke)", "To par", "Birdies", "Place", "Points each"], TR, "derived")
M = []; RP = []
for r in mr:
    if r["Stage"] in ("4 Ball", "Points"):
        RP.append([r["Year"], "R1 4-ball" if r["Stage"] == "4 Ball" else "R2 points", r["Player 1"], num(r["Result"]), ""])
    else:
        M.append([r["Year"], "R3", "Moving Day " + ("front 9" if r["Stage"] == "Match 1" else "back 9"), r["Stage"], r["Player 1"], r["Player 2"], r["Result"], "", "", "Net match play"])
add("Matches", ["Tournament", "Round", "Stage", "Match", "Player 1", "Player 2", "Winner", "Holes won P1", "Holes won P2", "How decided"], M, "derived")
add("Round Points", ["Tournament", "Round", "Golfer", "Place", "Points"], RP, "derived")
FR = [[r["Year"], r["Golfer"], "", "", "", "", num(r["Standings"]), num(r["Final Net"]), "Y" if r["Champion"] == "Y" else ""] for r in sp]
add("Final Results", ["Tournament", "Golfer", "Moving Day seed", "Seeding points", "Sunday seed", "Starting strokes", "Sunday finish", "Sunday total (net to par)", "Champion"], FR, "derived")

# ---- compare with what the dashboard shows today
src = open(datajs).read()
dash = {m.group(1): dict(yrs=int(m.group(2)), ntp=float(m.group(3)), g=float(m.group(4)), t=int(m.group(5)))
        for m in re.finditer(r'\{name:"([^"]+)",\s*yrs:(\d+),\s*ntp:([\d.\-]+),\s*avgGtp:([\d.\-]+),\s*t:(\d+)\}', src)}
by = defaultdict(list)
for r in RR: by[r[2]].append(r)
cmp = []
for g in golfers:
    rows_ = by[g]; yrs = len({r[0] for r in rows_}); titles = sum(1 for r in FR if r[1] == g and r[8] == "Y")
    n = round(sum(r[9] for r in rows_) / len(rows_), 1) if rows_ else ""; gg = round(sum(r[8] for r in rows_) / len(rows_), 1) if rows_ else ""
    d = dash.get(g)
    if d: cmp.append([g, d["yrs"], yrs, d["ntp"], n, d["g"], gg, d["t"], titles, "match" if (d["yrs"], d["t"]) == (yrs, titles) and abs(d["ntp"] - (n or 0)) < .15 and abs(d["g"] - (gg or 0)) < .15 else "DIFFERENT"])
    else: cmp.append([g, "not on dashboard", yrs, "", n, "", gg, "", titles, "n/a"])
add("Compare to Dashboard", ["Golfer", "Dashboard years", "New: years", "Dashboard avg net to par", "New: avg net to par", "Dashboard avg gross to par", "New: avg gross to par", "Dashboard titles", "New: titles", "Result"], cmp, "checks")
integ = [["Raw Data rows read (blank rows skipped)", len(rd)], ["Round Results rows", len(RR)], ["Scramble team rows", len(TR)], ["Matches", len(M)], ["Placement rows (4-ball + points)", len(RP)],
         ["Entries", len(T["Entries"][1])], ["Years", len(years)], ["Total rows with a Net to par figure", sum(1 for r in RR if r[9] != "")]]
add("Import Summary", ["Item", "Count"], integ, "checks")
add("Yearly Checklist", ["When", "Who", "What you do", "Where", "Why"], [
 ["Before the tournament (about 10 min)", "You (admin, PIN)", "Add the 8 golfers with this year's decimal handicap", "Setup page, Entries", "Handicap stays the same for the whole tournament"],
 ["Before the tournament", "You", "Tick who is a rookie this year", "Entries (Rookie column)", "Rookie of the year and rookie stats"],
 ["Before the tournament", "You", "Enter the year: location and dates", "Tournaments", "Recap page header"],
 ["Before the tournament", "You", "For each of the 4 rounds: pick the course and tee (and tee time if you like)", "Rounds", "Which course every score belongs to"],
 ["Before the tournament", "You (only for a NEW course)", "Type the course once: par, stroke index for 18 holes, rating, slope, yards. Reused every later year", "Courses, Course Tees, Holes", "Net scores, course records, course difficulty"],
 ["Before the tournament", "You", "Enter the payout amounts (1st, 2nd, greenies)", "Payouts", "Tournament guide"],
 ["Before the tournament", "Site draws it for you", "Friday scramble teams, Friday groups, Saturday groups (press Draw)", "Groups, Teams", "Random draws, saved so everyone sees the same ones"],
 ["During the tournament", "Whoever is scoring (no PIN)", "Enter gross hole scores on the phone, round by round. Chip-off picks and Sunday playoff holes too", "Scoring page, saved to Scores", "The only thing typed during play"],
 ["During the tournament", "Site does it", "Net, points, standings, seeding, Moving Day matches, Sunday seeds, leaderboard", "Hole Results, Matches, Round Points, Final Results", "Nobody types these"],
 ["After the tournament (one click)", "Site does it", "Press Finish tournament: writes Round Results, Matches, Points and Final Results to the Sheet and locks the year", "Result tabs", "Records, recaps and career stats update automatically"],
 ["After the tournament", "You", "Look it over. Fix any wrong hole score in Scores and press Finish again; everything recalculates", "Scores", "One place to correct"],
 ["Never typed by hand", "-", "Totals, birdie counts, points, seeds, champion, standings, records", "-", "Computed from hole scores"]], "checks")
color = {"setup": "2F6B4F", "scores": "B8860B", "derived": "6B6B6B", "checks": "0E3A2A"}
wb = Workbook(); wb.remove(wb.active)
rdm = wb.create_sheet("README")
for l in ["DUBB Classic: DATABASE with real history imported (2022-2026)", "",
 "Read-only copy: built from your real Sheet's Raw Data, Supplementary by Year and Match Results. The real Sheet was not changed.",
 "Same tabs as the database design test. Old years only have round totals, so Round Results rows are Source = imported and hole-by-hole tabs (Scores, Hole Results) are empty for them.",
 "Handicap is blank for old years: the old Sheet stored net scores, not handicaps. (Strokes received that round = Gross minus Net.)",
 "Compare to Dashboard: recomputes each golfer's years, averages and titles from this structure and checks them against the dashboard's numbers.",
 "4 Ball and Points rows from Match Results are placements, so they sit in Round Points (Place), not Matches."]: rdm.append([l])
rdm["A1"].font = Font(bold=True, size=13); rdm.column_dimensions["A"].width = 150
extra = {"Scores": (["Tournament", "Round", "Golfer", "Team", "Hole", "Gross score", "Playoff hole"], "scores"), "Hole Results": (["Tournament", "Round", "Golfer", "Hole", "Par", "Gross", "Strokes received", "Net", "Gross to par", "Net to par", "Score name", "R2 points"], "derived"),
         "Groups": (["Tournament", "Round", "Group", "Golfer"], "setup"), "Teams": (["Tournament", "Round", "Team", "Golfer"], "setup"), "Payouts": (["Tournament", "Item", "Place", "Golfer", "Amount"], "setup"), "Holes": (["Course", "Hole", "Par", "Stroke index"], "setup")}
for n, (h, k) in extra.items(): T.setdefault(n, (h, [], k))
order = ["Golfers", "Tournaments", "Entries", "Courses", "Course Tees", "Holes", "Rounds", "Groups", "Teams", "Payouts", "Scores", "Hole Results", "Round Results", "Team Results", "Matches", "Round Points", "Final Results", "Compare to Dashboard", "Import Summary", "Yearly Checklist"]
for name in order:
    h, rws, kind = T[name]; ws = wb.create_sheet(name); ws.append(h)
    for r in rws: ws.append(r)
    for c in ws[1]: c.font = Font(bold=True, color="FFFFFF"); c.fill = PatternFill("solid", fgColor=color[kind]); c.alignment = Alignment(wrap_text=True, vertical="center")
    ws.freeze_panes = "A2"
    for i, x in enumerate(h): ws.column_dimensions[chr(65 + i)].width = max(12, min(40, len(str(x)) + 5))
wb.save(out)
print("saved"); [print(c) for c in cmp]; [print(i) for i in integ]
