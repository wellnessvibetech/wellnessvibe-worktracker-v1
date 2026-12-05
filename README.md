# WellnessVibe WorkTracker

A Google Apps Script web app where staff log their daily tasks and mark **additional working time**: early mornings, late evenings, weekends, holidays and leave days. Every task is saved as a row in a Google Sheet. A dashboard shows the additional hours per week, month, category, department, work mode and employee.

- **Staff** sign in with their company Google account (or pick their name from the profile selector when opened without a Workspace session). They can add tasks and see and edit only their own logs and dashboard.
- **Admins** see everyone's logs and the per-employee table, and can filter by employee.
- The Google Sheet is the database. Staff never need access to it; the web app reads and writes it on their behalf.

## How additional time is counted

When adding a task, the employee turns on **Additional working time**. The task's whole duration then counts as additional. For additional tasks, the form also asks whether the time has been **entered in Smart Office**. The dashboard counts entries that are still pending.

Time is entered as a start and end time (overnight tasks are allowed, and the app asks the user to confirm them), or as minutes only for short items.

## Files

| File | Purpose |
|---|---|
| `appsscript.json` | Manifest: timezone Asia/Kolkata, permissions, web app settings |
| `Code.gs` | `doGet()`: serves the page, or the "no access" page |
| `Api.gs` | Functions the page calls: `getBootstrap`, `saveTask`, `deleteTask`, `getLogs`, `getDashboard` |
| `Auth.gs` | Who is signed in; admin and staff checks |
| `Repo.gs` | Reads and writes the Logs, Users, Lists and Settings tabs |
| `Validate.gs` | Server-side checks of every field, plus filter and access rules |
| `Dashboard.gs` | Dashboard totals |
| `TimeParse.gs` | Time parsing ("6.00 am", "4.30", "15 mins", "8 pm to 11 pm" …) |
| `Util.gs` | Date helpers |
| `Import.gs` | One-time import of the old Excel log |
| `Setup.gs` | Creates the tabs and the WorkTracker menu in the Sheet |
| `Config.gs` | Tab names, columns and starting dropdown values |
| `index.html`, `styles.html`, `app.js.html`, `denied.html` | The web page |

## Setup

Use the **WellnessVibe Google Workspace account that should own the tracker**. The web app runs as this account, so it must belong to the same Workspace domain as your staff.

1. **Create the Sheet and script.** Create a new Google Sheet called "WellnessVibe WorkTracker", then open **Extensions → Apps Script**.

2. **Add the files.** Copy every `.gs` and `.html` file from this folder into the editor, or sync this folder with your VS Code Apps Script extension.
   - Keep the file names exactly: `index`, `styles`, `app.js`, `denied`, `Code`, and so on. The page loads its parts by these names.
   - Delete the editor's default `Code.gs` content first.
   - In **Project Settings**, tick *Show "appsscript.json" manifest file in editor*, then paste in this folder's `appsscript.json`.

3. **Create the tabs.** Reload the Sheet. A **WorkTracker** menu appears. Choose **WorkTracker → Set up / repair tabs** and approve the permission prompt. This creates these tabs:
   - **Logs**: one row per task. Don't rename its column headers.
   - **Users**: you are added as the first Admin.
   - **Lists**: the dropdown values (departments, categories, statuses, work modes). Edit them here at any time.
   - **Settings**: used by the legacy import.

4. **Add your staff** in the **Users** tab, one row per person:

   | Email | Name | Role | Active |
   |---|---|---|---|
   | tejal@yourdomain.com | Tejal | Staff | Yes |

   - Role is `Admin` or `Staff`.
   - Set Active to `No` to block someone without deleting their history. A blank Active counts as Yes.

5. **Deploy the web app.** In the Apps Script editor, choose **Deploy → New deployment → Web app**, with *Execute as: **Me*** and *Who has access: **Anyone***. Share the `/exec` link with your staff. In the Sheet, **WorkTracker → Open web app link** shows it again later.

**After changing code:** use **Deploy → Manage deployments → Edit → Version: New version**. Until you do, the `/exec` link keeps serving the old version.

## Importing the old Excel log

1. Add the employee (for example Tejal) to the **Users** tab.
2. Upload `Tejal - Daily Task.xlsx` to Google Drive and open it with Google Sheets (**File → Save as Google Sheets**).
3. In the tracker's **Settings** tab:
   - set `LegacySheetId` to the converted file's URL or ID
   - set `LegacyOwnerEmail` to the employee's email
4. Choose **WorkTracker → Import legacy Excel data**. A summary appears when it finishes.

What the import does:

- **Sheet1 (the daily time log):**
  - Every task row is imported.
  - Leave, holiday and "unwell" rows are skipped.
  - Hand-typed times such as "6.00 am", "4.30" and "15 mins" are converted to minutes. If a row has no usable time, it is still imported with 0 minutes, and its *TimeNote* says why ("no time recorded" or "check times").
  - The original text is kept in *Notes*.
  - Nobody marked these old rows as additional, so the import marks a row as additional when it is on a **Sunday**, starts **before 09:00**, ends **after 19:00**, or the day is noted as leave. You can change these thresholds at the top of `Import.gs`. Staff can untick any row in *My logs*.
- **"Jan 2026- Tasks" (the extra-work log):** every row counts as additional. Its "Smart office Entry status" column is carried over.
- **Categories** are guessed from keywords, matched to the 22 core tasks from the MIS tab. A row that doesn't match goes to *Other*.
- **Running it again is safe.** Rows already imported are skipped.

With the current file, expect about:
- 1,040 rows imported (968 from Sheet1 and 72 from the January tab)
- about 213 marked as additional
- about 560 with no time recorded, because the original rows had no start or end time

## Notes

- **Open access & employee selection.** The app checks `Session.getActiveUser()` first when signed in within the Google Workspace domain; when opened externally or anonymously, visitors pick their active profile from the **Users** tab (stored in browser `localStorage`, with a *Switch user* option in the header).
- **Protecting the data.** Keep the Sheet shared only with admins. Anyone who can edit the Sheet can edit any row directly.
- **Charts** use Chart.js, which the page loads from the jsDelivr CDN. If it can't load, every chart's data is still available in its "View as table" section.
