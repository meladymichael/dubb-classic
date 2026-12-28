# The DUBB Classic dashboard

A static web app (HTML/CSS/JS, no build step) for the DUBB Classic golf tournament: record books, yearly recaps, tournament guide, and the live leaderboard.

## Design work: required skills

All design work in this folder must use these skills. Do not hand-roll design decisions without them.

- `/impeccable` — design direction, critique, polish, audit
- `/taste-skill:design-taste-frontend` — frontend design taste and anti-generic checks
- the `/emil` skills for motion — e.g. `/emil:review-animations`, `/emil:break-ui`, `/emil:animate`, `/emil:interrupt-ui`
- `/playwright-skill` — to test (phone and desktop viewport checks, screenshots, interaction tests)

## Data

- Data comes **live from the DUBB Classic Google Sheet** (ID `1TkmJ3fWUI5G_2M5MVg6dG-jldJ6HTPD6iTMNNRxtiGc`), read via the public gviz endpoint (tabs `APP_R1and2` and `APP_Matchplay`) in `js/app.js`, refreshed every 60s and on tab focus.
- Never hardcode scores or stats for the live leaderboard / bracket. Standings, matchups and winners must always be rendered from the sheet.
- The record book is worked out from the Sheet's history tabs (`js/records-build.js`). Nothing is typed in: fix numbers in the Sheet. `data/records-snapshot.js` is the copy the site draws from first; refresh it with `node tools/snapshot.js` before shipping. `?tournament=TEST-YYYY` previews a test tournament in the record book.

## Deploy

- The site deploys on **Netlify** (static publish of this folder, see `netlify.toml`). Deploy with the Netlify CLI; the user signs in to Netlify themselves.

## Layout

- `index.html` — markup
- `css/styles.css` — styles
- `js/app.js` — behavior + live sheet loading; `js/records-build.js`, `js/records-load.js` — record book from the Sheet; `js/data.js` — nicknames and photos
- `assets/` — seal and player photos (extracted from the original's base64)
- `dubb-classic.html` — the original single-file version, kept as reference
- Local dev: `python3 -m http.server 5173` (see `.claude/launch.json`)
- Build: `sh build.sh` copies the shipping files to `dist/` (what Netlify publishes)
- Netlify site: `dubb-classic` (https://dubb-classic.netlify.app). Redeploy: `netlify deploy --prod --build --site 6516ac5d-6a5c-444f-881b-7a5b0fd58db8` (Node is at `~/.local/node/bin`, not on PATH)

## Live scoring
- Plan and decisions live in `docs/live-scoring-plan.md`. 18Birdies has no public data access; scores come from our own entry page (Option 1). 18Birdies stays the official record.

## Rules and data notes: READ FIRST for any analysis or dashboard work
- `docs/tournament-rules-and-data-notes.md` holds the tournament rules, the rules that changed by year (max score from 2026, the 7-golfer 2024 Sunday, no handicap strokes in the Friday scramble), what to trust, and the checks every number must pass. Do not analyze or build stats without reading it.
- The Sheet's layout is the source of truth; change the code to fit the Sheet, not the other way round.

## Project log (keep current)
- At the end of every session, and after any meaningful change, update both `NOTES.md` here and the "DUBB Classic dashboard" section of `~/Documents/Claude HQ/03 Golf/_Context.txt`. The owner's golf channel reads these instead of the code, so write in plain English and add a dated changelog line.
- In `_Context.txt`, change only the DUBB dashboard parts; other sessions own the rest.
- Never put PINs, keys or passwords in either file.
