# WellnessVibe WorkTracker

A Google Apps Script web app backed by a Google Sheet for tracking **overall daily work time** across **Office**, **Home**, **Field**, and **Online** work modes, alongside **additional working time** and Smart Office status.

- **Open Web App + Role-Based Workflows (`Admin`, `HR`, `PC`, `Staff`)**
  - **Staff** log their own tasks (Office, Home, or other modes) and view/edit their own logs and dashboard.
  - **HR**, **PC (Program Coordinator)**, and **Admin** can add tasks, durations, and details **on behalf of any active employee**, filter logs/dashboards by employee and work mode, and view the per-employee breakdown table.
  - Deployed with `ANYONE_ANONYMOUS` access so staff or external links/macros can open the app; Workspace accounts auto-sign in when matched, while external/anonymous visitors choose their active profile from the **Users** tab.
- **Day & Night Mode**: Plum-tinted theme inspired by the Wellness Vibe Admin Console with a persistent header toggle (`wv-theme`) and live Chart.js re-theming.
- **Prefilled History**: Seeded from `Tejal - Daily Task.xlsx` (1,040 historical entries).

## Folder Structure

- `src/` — All Google Apps Script `.gs`, `.html`, and `appsscript.json` source files (`clasp` `rootDir`)
- `docs/` — Architecture, data model, roles/access, design system, deployment guide, and `docs/mockup/index.html` (100%-matching interactive preview mockup with all 9 cases)
- `scripts/` — `sync-mockup.mjs` to rebuild `docs/mockup/index.html` directly from `src/`
- `tests/` — `run-tests.mjs` automated Node unit & mockup verification suite

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Roles & Access Control](docs/ROLES-AND-ACCESS.md)
- [Data Model & Excel Import](docs/DATA-MODEL.md)
- [Design System & Preview Mockup](docs/DESIGN-SYSTEM.md)
- [Deployment & Operations](docs/DEPLOYMENT.md)
- Interactive Mockup: open [docs/mockup/index.html](docs/mockup/index.html) in any browser

## Quick Commands

```powershell
node scripts/sync-mockup.mjs   # Sync docs/mockup/index.html from src/
node tests/run-tests.mjs       # Run syntax, unit, and mockup tests
clasp push --force             # Push src/ to Google Apps Script
```
