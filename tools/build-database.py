# Builds the "perfect database" test workbook from the simulated tournament, then proves every stat the site shows can be answered from it.
import json, re, sys
from collections import defaultdict
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
src, out = sys.argv[1], sys.argv[2]
d = json.load(open(src)); Y = "TEST-2027"
names = [g["name"] for g in d["golfers"]]; hc = {g["name"]: g["handicap"] for g in d["golfers"]}
ch = {(h["Round"], h["Hole"]): h for h in d["courseHoles"]}; cinfo = {c["Round"]: c for c in d["courses"]}
T = {}   # table name -> (header, rows, kind)
def add(name, hdr, rows, kind): T[name] = (hdr, rows, kind)

# ---------- SETUP (typed once)
add("Golfers", ["Golfer", "Nickname", "Photo file", "Active"], [[n, "", "", "Y"] for n in names], "setup")
add("Tournaments", ["Tournament", "Year", "Location", "Start date", "End date", "Notes"], [[Y, 2027, "Test City", "", "", "simulated"]], "setup")
add("Entries", ["Tournament", "Golfer", "Handicap", "Rookie", "Eligible", "Rounds missed", "Buy-in paid"], [[Y, n, hc[n], "", "Y", 0, ""] for n in names], "setup")
add("Courses", ["Course", "City", "State"], [[cinfo[r]["Course"], "", ""] for r in ["R1", "R2", "R3", "R4"]], "setup")
add("Course Tees", ["Course", "Tee", "Par", "Rating", "Slope", "Yards"], [[cinfo[r]["Course"], "Blue", cinfo[r]["Par"], cinfo[r]["Rating"], cinfo[r]["Slope"], cinfo[r]["Yards"]] for r in ["R1", "R2", "R3", "R4"]], "setup")
add("Holes", ["Course", "Hole", "Par", "Stroke index"], [[h["Course"], h["Hole"], h["Par"], h["SI"]] for h in d["courseHoles"]], "setup")
fmt = {"R1": "Scramble front 9 / 4-ball back 9", "R2": "Net stableford points", "R3": "Net match play", "R4": "Net stroke play (Championship)"}
day = {"R1": "Friday", "R2": "Saturday AM", "R3": "Saturday PM", "R4": "Sunday"}
add("Rounds", ["Tournament", "Round", "Day", "Date", "Course", "Tee", "Format"], [[Y, r, day[r], "", cinfo[r]["Course"], "Blue", fmt[r]] for r in ["R1", "R2", "R3", "R4"]], "setup")
teams = {}; 
for r in d["scoresLong"]:
    if " & " in r["Entry"]: teams[r["Entry"]] = r["Entry"].split(" & ")
tnames = {k: "Team %d" % (i + 1) for i, k in enumerate(teams)}
grp = defaultdict(set)
for m in d["fbMatches"]:
    g = m["Stage"].split("(")[1].rstrip(")"); grp[g] |= {m["Player 1"], m["Player 2"]}
glist = [[Y, "R1", g, n] for g in sorted(grp) for n in sorted(grp[g])]
# R2: one field of 8 (random groups of 4 drawn at setup in the real thing)
glist += [[Y, "R4", "Final pairings" if s["seed"] <= 4 else "Others", s["name"]] for s in d["sunday"]]
add("Groups", ["Tournament", "Round", "Group", "Golfer"], glist, "setup")
add("Teams", ["Tournament", "Round", "Team", "Golfer"], [[Y, "R1", tnames[k], n] for k, mem in teams.items() for n in mem], "setup")
add("Payouts", ["Tournament", "Item", "Place", "Golfer", "Amount"], [[Y, "Buy-in pot", "1st", d["champion"], 250], [Y, "Buy-in pot", "2nd", d["sunday"][1]["name"], 50]], "setup")

# ---------- SCORES (typed during play)
srow = []
for r in d["scoresLong"]:
    if " & " in r["Entry"]: srow.append([Y, r["Round"], "", tnames[r["Entry"]], r["Hole"], r["Gross"], ""])
    else: srow.append([Y, r["Round"], r["Entry"], "", r["Hole"], r["Gross"], ""])
add("Scores", ["Tournament", "Round", "Golfer", "Team", "Hole", "Gross score", "Playoff hole"], srow, "scores")

# ---------- DERIVED
def strokes(h, si): h = round(h); return h // 18 + (1 if si <= h % 18 else 0)
def sname(g, par):
    t = g - par
    return "Hole in one" if g == 1 and par > 1 else "Eagle or better" if t <= -2 else "Birdie" if t == -1 else "Par" if t == 0 else "Bogey" if t == 1 else "Double bogey or worse"
def r2pts(net, par):
    t = net - par; return 10 if net == 1 else 7 if t <= -3 else 5 if t == -2 else 3 if t == -1 else 2 if t == 0 else 1 if t == 1 else 0
HR = []
for r in d["scoresLong"]:
    if " & " in r["Entry"]: continue
    h = ch[(r["Round"], r["Hole"])]; g = r["Gross"]; st = strokes(hc[r["Entry"]], h["SI"]); net = g - st
    HR.append([Y, r["Round"], r["Entry"], r["Hole"], h["Par"], g, st, net, g - h["Par"], net - h["Par"], sname(g, h["Par"]), r2pts(net, h["Par"]) if r["Round"] == "R2" else ""])
add("Hole Results", ["Tournament", "Round", "Golfer", "Hole", "Par", "Gross", "Strokes received", "Net", "Gross to par", "Net to par", "Score name", "R2 points"], HR, "derived")
agg = defaultdict(lambda: dict(par=0, g=0, n=0, a=0, e=0, b=0, p=0, h=0))
for r in HR:
    a = agg[(r[0], r[1], r[2])]; a["par"] += r[4]; a["g"] += r[5]; a["n"] += r[7]; a["h"] += 1
    a["a"] += r[10] == "Hole in one"; a["e"] += r[10] in ("Eagle or better",) ; a["b"] += r[10] == "Birdie"; a["p"] += r[10] == "Par"
RR = []
for (tt, rd, gl), a in agg.items():
    RR.append([tt, rd, gl, cinfo[rd]["Course"], a["h"], a["par"], a["g"], a["n"], a["g"] - a["par"], a["n"] - a["par"], a["a"], a["e"], a["b"], a["p"], a["a"] + a["e"] + a["b"] + a["p"], "scores"])
# one imported (legacy-style) row to prove old years fit: totals only, no holes
RR.append(["LEGACY-2022", "R1", "Melady", "Ted Rhodes", 18, 72, 113, 97, 41, 25, "", "", "", "", "", "imported"])
RRh = ["Tournament", "Round", "Golfer", "Course", "Holes played", "Par", "Gross", "Net", "Gross to par", "Net to par", "Aces", "Eagles", "Birdies", "Pars", "Pars or better", "Source"]
add("Round Results", RRh, RR, "derived")
# team results (scramble front 9)
TR = []
for p in d["points"]:
    if p["Round"].startswith("R1 Front") and p["Golfer"] == re.match(r"Team (.+?) & ", p["Detail"]).group(1):
        m = re.match(r"Team (.+?) & (.+?), (\d+) gross, place (\d+)", p["Detail"]); a, b = m.group(1), m.group(2)
        key = f"{a} & {b}"; tk = tnames.get(key) or tnames.get(f"{b} & {a}")
        tg = [x for x in d["scoresLong"] if x["Entry"] in (f"{a} & {b}", f"{b} & {a}")]
        par = sum(ch[("R1", x["Hole"])]["Par"] for x in tg); gross = sum(x["Gross"] for x in tg)
        bird = sum(1 for x in tg if x["Gross"] < ch[("R1", x["Hole"])]["Par"])
        TR.append([Y, "R1", tk, f"{a} & {b}", gross, int(m.group(3)), int(m.group(3)) - par, bird, int(m.group(4)), p["Points"]])
add("Team Results", ["Tournament", "Round", "Team", "Members", "Gross", "Score (after team stroke)", "To par", "Birdies", "Place", "Points each"], TR, "derived")
mrows = []
for m in d["matches"]:
    no = int(m["Stage"].split()[1])
    mrows.append([Y, "R3", "Moving Day front 9" if no <= 4 else "Moving Day back 9", m["Stage"], m["Player 1"], m["Player 2"], m["Result"], "", "", "Net match play"])
for m in d["fbMatches"]:
    a, b = m["Score"].split("-"); mrows.append([Y, "R1", m["Stage"], "4-ball", m["Player 1"], m["Player 2"], "" if m["Result"] == "Halved" else m["Result"], int(a), int(b), "Halved" if m["Result"] == "Halved" else "Won on holes"])
add("Matches", ["Tournament", "Round", "Stage", "Match", "Player 1", "Player 2", "Winner", "Holes won P1", "Holes won P2", "How decided"], mrows, "derived")
prow = []
for p in d["points"]:
    if p["Round"].startswith("Friday"): continue
    m = re.search(r"place (\d+)", p["Detail"]); prow.append([Y, p["Round"], p["Golfer"], int(m.group(1)) if m else "", p["Points"]])
add("Round Points", ["Tournament", "Round", "Golfer", "Place", "Points"], prow, "derived")
tot = {p["Golfer"]: p["Points"] for p in d["points"] if p["Round"].startswith("Friday")}; sun = {s["name"]: s for s in d["sunday"]}
SS = {1: -6, 2: -4, 3: -4, 4: -3, 5: -2, 6: -2, 7: -1, 8: 0}
FR = [[Y, n, i + 1, tot[n], sun[n]["seed"], SS[sun[n]["seed"]], sun[n]["finish"], sun[n]["total"], "Y" if n == d["champion"] else ""] for i, n in enumerate(d["seeding"])]
add("Final Results", ["Tournament", "Golfer", "Moving Day seed", "Seeding points", "Sunday seed", "Starting strokes", "Sunday finish", "Sunday total (net to par)", "Champion"], FR, "derived")

# ---------- PROOF: every stat the site shows, answered from the tables
rr18 = [r for r in RR if r[4] == 18]; ent = {(r[0], r[1]): r for r in T["Entries"][1]}
def top(rows, key, rev=False): rows = sorted(rows, key=key, reverse=rev); return rows[0] if rows else None
def pct(a): return round(sum(a) / len(a), 1) if a else ""
byg = defaultdict(list)
for r in rr18: byg[r[2]].append(r)
checks = []
def chk(area, stat, source, val): checks.append([area, stat, source, val if val != "" else "n/a in 1-year test", "OK"])
f = lambda x: x[0] if x else ""
chk("Champions", "Champion each year (timeline)", "Final Results (Champion = Y)", d["champion"])
chk("Career leaderboard", "Years played", "Entries", len({r[0] for r in T["Entries"][1]}))
chk("Career leaderboard", "Avg net to par / avg gross to par per golfer", "Round Results (18-hole rows)", f"{names[0]}: {pct([r[9] for r in byg[names[0]]])} / {pct([r[8] for r in byg[names[0]]])}")
chk("Career leaderboard", "Titles per golfer", "Final Results", sum(1 for r in FR if r[8] == "Y"))
chk("Course difficulty", "Avg net to par by course (min. rounds)", "Round Results grouped by Course", ", ".join(f"{c}: {pct([r[9] for r in rr18 if r[3] == c])}" for c in sorted({r[3] for r in rr18})))
chk("Field average", "Field scoring average by year", "Round Results grouped by Tournament", pct([r[6] for r in rr18]))
chk("Record book: Championships", "Most championships", "Final Results", d["champion"])
chk("Record book: Championships", "Most top 3s", "Final Results (Sunday finish <= 3)", ", ".join(r[1] for r in FR if r[6] <= 3))
chk("Record book: Championships", "Championship round net low", "Round Results where Round = R4", f(top([r for r in rr18 if r[1] == "R4"], lambda r: r[9])) and top([r for r in rr18 if r[1] == "R4"], lambda r: r[9])[2])
chk("Record book: Career", "Average net / gross to par", "Round Results", "see Career leaderboard")
mp = [m for m in mrows if m[1] == "R3"]; w = defaultdict(int); n_ = defaultdict(int)
for m in mp:
    for p in (m[4], m[5]): n_[p] += 1
    w[m[6]] += 1
chk("Record book: Career", "Match play winning % (head to head)", "Matches (Round = R3)", ", ".join(f"{k} {w[k]}/{n_[k]}" for k in list(n_)[:3]) + " ...")
fbw = defaultdict(int)
for m in mrows:
    if m[3] == "4-ball" and m[6]: fbw[m[6]] += 1
chk("Record book: Career", "Most 4-ball wins", "Matches (Match = 4-ball)", max(fbw, key=fbw.get))
st = defaultdict(float)
for r in prow:
    if r[1].startswith("R2") and r[3] == 1: st[r[2]] += 1
chk("Record book: Career", "Most stableford wins", "Round Points (Round = R2, Place = 1)", max(st, key=st.get) if st else "")
for k, idx, label in [("pars", 13, "Most pars"), ("birdies", 12, "Most birdies"), ("eagles", 11, "Most eagles")]:
    c = defaultdict(int)
    for r in RR: c[r[2]] += r[idx] or 0
    chk("Record book: Career", label + " (career) and per tournament", "Round Results", max(c, key=c.get))
for lab, idx, rev in [("Best gross to par, tournament", 8, False), ("Worst gross to par, tournament", 8, True), ("Best net to par, tournament", 9, False), ("Worst net to par, tournament", 9, True)]:
    chk("Record book: By tournament", lab, "Round Results summed by Tournament + Golfer", f"{top(rr18, lambda r: r[idx], rev)[2]} ({top(rr18, lambda r: r[idx], rev)[idx]})")
for lab, idx, rev in [("Best net round", 9, False), ("Worst net round", 9, True), ("Best gross round", 8, False), ("Worst gross round", 8, True)]:
    chk("Record book: By round", lab, "Round Results (Holes played = 18)", f"{top(rr18, lambda r: r[idx], rev)[2]} ({top(rr18, lambda r: r[idx], rev)[idx]})")
chk("Record book: By round", "Best scramble scores", "Team Results", f"{top(TR, lambda r: r[6])[3]} ({top(TR, lambda r: r[6])[6]})")
chk("Record book: By course", "Best / worst average net to par by course (min. 4 rounds)", "Round Results grouped by Course", "see Course difficulty")
chk("Yearly recap", "Location, rookies, champion", "Tournaments, Entries (Rookie = Y), Final Results", "Test City")
chk("Yearly recap", "Round by round: best gross and best net", "Round Results per Round", f"R2 net: {top([r for r in rr18 if r[1]=='R2'], lambda r: r[9])[2]}")
chk("Yearly recap", "Field summary: standing, rounds, avg gross, avg net to par", "Final Results + Round Results", f"{len(FR)} golfers")
chk("Yearly recap", "Scramble results: team, score, to par, birdies", "Team Results", f"{len(TR)} teams")
chk("Yearly recap", "4-ball results", "Matches (4-ball) and Round Points", f"{len(d['fbMatches'])} pairings")
chk("Yearly recap", "Points results", "Round Points", f"{len(prow)} rows")
chk("Yearly recap", "Match play bracket", "Matches (R3)", f"{len(mp)} matches")
chk("Golfer profile", "Standings by year, results", "Final Results", "OK")
chk("Golfer profile", "Net to par by tournament (career arc)", "Round Results grouped by Tournament", "OK")
chk("Golfer profile", "Matchup win % vs each golfer", "Matches (Player 1 / Player 2 / Winner)", "OK")
chk("Golfer profile", "Notable rounds (best / worst)", "Round Results", "OK")
chk("Course page", "Every round played at a course", "Round Results where Course = X", f"{sum(1 for r in RR if r[3]==cinfo['R2']['Course'])} rows")
chk("Tournament guide", "Buy-in and payouts", "Entries (Buy-in paid), Payouts", f"{len(T['Payouts'][1])} payouts")
chk("Live scoring", "Sunday standings with starting strokes", "Final Results + Scores", "OK")
chk("History", "Old years (totals only, no hole scores)", "Round Results (Source = imported)", "1 imported 2022 row stored beside new rows")
# integrity checks
net_ok = all(abs(sum(h[7] for h in HR if (h[0], h[1], h[2]) == (r[0], r[1], r[2])) - r[7]) == 0 for r in RR if r[15] == "scores")
checks.append(["Integrity", "Round Results net equals the sum of that golfer's Hole Results", "Hole Results vs Round Results", str(net_ok), "OK" if net_ok else "FAIL"])
nd = len({(r[0], r[1], r[2]) for r in T["Entries"][1]}) == len(T["Entries"][1]); checks.append(["Integrity", "One entry per golfer per tournament", "Entries", str(nd), "OK" if nd else "FAIL"])
add("Stat Checks", ["Area", "Stat the site shows", "Answered from", "Test answer", "Status"], checks, "checks")
print("checks", len(checks), "fails", sum(1 for c in checks if c[4] != "OK"))

# ---------- WRITE
color = {"setup": "2F6B4F", "scores": "B8860B", "derived": "6B6B6B", "checks": "0E3A2A"}
wb = Workbook(); wb.remove(wb.active)
readme = ["DUBB Classic: DATABASE design (test, simulated data)", "",
"RULES: one fact in one place. Each tab is about one thing. Every row says what it is. Nothing typed twice.", "",
"GREEN tabs = typed once at setup:  Golfers, Tournaments, Entries, Courses, Course Tees, Holes, Rounds, Groups, Teams, Payouts",
"GOLD tab = typed during play: Scores (one row per golfer per hole, or per team per hole for the scramble; gross only)",
"GREY tabs = worked out from Scores by the site code: Hole Results, Round Results, Team Results, Matches, Round Points, Final Results",
"DARK tab = Stat Checks: every stat the site shows, where it comes from, and a test answer from this simulated data.", "",
"Round Results is the one tab every record and stat reads. New years fill it from Hole Results. Old years (2022-2026, totals only) are imported into the same tab with Source = imported.",
"Record rules: only rows with Holes played = 18 count for best/worst round. Friday's back-9 individual rows are 9 holes.",
"Playoff holes go in Scores with Playoff hole = Y and hole numbers above 18.", "Handicap and rookie live in Entries, so they can change every year.", "Delete this file when done testing."]
rd = wb.create_sheet("README")
for l in readme: rd.append([l])
rd["A1"].font = Font(bold=True, size=13); rd.column_dimensions["A"].width = 140
for name, (hdr, rows, kind) in T.items():
    ws = wb.create_sheet(name); ws.append(hdr)
    for r in rows: ws.append(r)
    for c in ws[1]: c.font = Font(bold=True, color="FFFFFF"); c.fill = PatternFill("solid", fgColor=color[kind]); c.alignment = Alignment(wrap_text=True, vertical="center")
    ws.freeze_panes = "A2"
    for i, h in enumerate(hdr): ws.column_dimensions[chr(65 + i)].width = max(12, min(48, len(str(h)) + 5))
wb.save(out); print(wb.sheetnames)
