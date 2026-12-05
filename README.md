# WellnessVibe WorkTracker

A Google Apps Script web app backed by a Google Sheet for tracking **overall daily work time** across **Office**, **Home**, **Field**, and **Online** work modes, alongside **additional working time** and Smart Office status.

- **ID & Password Auth + Role-Based Workflows (`Admin`, `HR`, `PC`, `EA`, `Staff`)**
  - Visitors sign in with their WorkTracker **ID** (email in the `Users` tab) and **Password** (default lowercase first name, editable in the `Users` tab).
  - **Staff** (`Tanvi`, `Tejal`) log their own tasks (Office, Home, or other modes) and view/edit their own logs and dashboard.
  - **HR** (`Neha`), **PC** (`Pooja` — Process Coordinator), **EA** (`Manali` — Executive Assistant), and **Admin** (`Kalpesh`, `Ninad`) can add tasks, durations, and details **on behalf of any active employee**, filter logs/dashboards by employee and work mode, and view the per-employee breakdown table.
  - Deployed with `ANYONE_ANONYMOUS` web app access (`executeAs: USER_DEPLOYING`) and server-signed 7-day HMAC session tokens.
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
