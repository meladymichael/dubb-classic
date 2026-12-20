# Finish tournament: connecting the scoring page to a Sheet

Do this on a COPY of the database first (a "test" Sheet). Move to the official Sheet only when you are happy.

1. Open the Sheet (the test copy). Menu: **Extensions > Apps Script**.
2. Delete what is there, paste all of `Code.gs`, click **Save**.
3. Left side: **Project Settings** (gear) > **Script properties** > **Add script property**. Name `DUBB_KEY`, value `1997` (the same PIN as the setup page). Save.
4. **Deploy > New deployment > Web app**. Execute as: **Me**. Who has access: **Anyone**. Click Deploy, approve the Google permission screen (it is your own script), copy the **Web app URL**.
5. Open the scoring page, tap **Finish tournament**, paste the URL once (or put it in `js/live/config.js` so every phone has it), enter the PIN, tap **Send to Sheet**.

If you see "Could not reach the Sheet": in Deploy > Manage deployments, 'Who has access' must be **Anyone** and the address must end in `/exec`.

Pressing Finish again replaces that tournament's rows, so fixing a wrong hole score and re-sending is safe. Other years are never touched.
If the key is wrong or missing, the script refuses the request.
