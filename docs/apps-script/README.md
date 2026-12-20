# Finish tournament: connecting the scoring page to a Sheet

Do this on a COPY of the database first (a "test" Sheet). Move to the official Sheet only when you are happy.

1. Open the Sheet (the test copy). Menu: **Extensions > Apps Script**.
2. Delete what is there, paste all of `Code.gs`, click **Save**.
3. Left side: **Project Settings** (gear) > **Script properties** > **Add script property**. Name `DUBB_KEY`, value = a long password you make up (only you and your scorers know it). Save.
4. **Deploy > New deployment > Web app**. Execute as: **Me**. Who has access: **Anyone**. Click Deploy, approve the Google permission screen (it is your own script), copy the **Web app URL**.
5. On your phone or computer open the scoring page, tap **Finish tournament**, paste the URL and the key. They are saved in that browser only, never in the website's code.
6. Tap **Test the connection** (should say the Sheet's name), then **Send to Sheet**.

Pressing Finish again replaces that tournament's rows, so fixing a wrong hole score and re-sending is safe. Other years are never touched.
If the key is wrong or missing, the script refuses the request.
