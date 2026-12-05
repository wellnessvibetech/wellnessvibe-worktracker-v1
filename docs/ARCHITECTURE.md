# Architecture

WellnessVibe WorkTracker is a Google Apps Script web application backed by a bound Google Sheet (`Logs`, `Users`, `Lists`, and `Settings` tabs). It tracks **overall daily work time** across **Office**, **Home**, **Field**, and **Online** work modes, as well as **Additional working time** (extra hours outside normal shifts) and Smart Office entry status.

## Repository Layout

```text
wellnessvibe-worktracker-v1/
├── .clasp.json                  # Clasp config (rootDir: "src", scriptId, parentId)
├── .gitignore                   # Excludes private spreadsheets (*.xlsx, *.xls, *.csv)
├── jsconfig.json                # VS Code Apps Script type configuration
├── README.md                    # Project overview and quick start
├── src/                         # Deployed to Google Apps Script via clasp
│   ├── appsscript.json          # Manifest (Asia/Kolkata, scopes, ANYONE_ANONYMOUS web app)
│   ├── Code.gs                  # Web app doGet() entry point and HTML template include_()
│   ├── Config.gs                # Tab names, headers, roles, default dropdowns & settings
│   ├── Auth.gs                  # Session + profile-picker auth and role capability checks
│   ├── Api.gs                   # Client RPC handlers (getBootstrap, saveTask, deleteTask, getLogs, getDashboard)
│   ├── Repo.gs                  # Google Sheet read/write helpers and formula-injection guard
│   ├── Validate.gs              # Server-side input validation and filter normalization
│   ├── Dashboard.gs             # Overall, Office/Home, Additional, and per-employee aggregations
│   ├── TimeParse.gs             # Clock time, duration, and range text parser
│   ├── Util.gs                  # Pure UTC ISO calendar date helpers
│   ├── Setup.gs                 # WorkTracker Google Sheet menu and idempotent tab setup
│   ├── Import.gs                # One-time legacy Excel importer with deduplication
│   ├── index.html               # Web app shell (profile picker, add/edit form, logs, dashboard)
│   ├── styles.html              # Wellness Vibe plum-tinted theme (day & night mode CSS tokens)
│   ├── app.js.html              # Client application, Chart.js rendering, theme toggle
│   └── denied.html              # Access denied page for deactivated accounts
├── docs/                        # Technical documentation & synced interactive mockup
│   ├── ARCHITECTURE.md
│   ├── DATA-MODEL.md
│   ├── ROLES-AND-ACCESS.md
│   ├── DESIGN-SYSTEM.md
│   ├── DEPLOYMENT.md
│   └── mockup/
│       └── index.html           # Standalone 100%-matching preview mockup (all 9 cases)
├── scripts/
│   └── sync-mockup.mjs          # Rebuilds docs/mockup/index.html directly from src/
└── tests/
    └── run-tests.mjs            # Node unit & syntax test suite for src/ and mockup
```

## Runtime Architecture

1. **Delivery (`src/Code.gs`)**: `doGet()` serves `index.html` with `HtmlService.XFrameOptionsMode.ALLOWALL` (allowing Google Sites embedding), and all authentication is enforced via ID + Password (`login`) and signed session tokens (`requireUser_`).
2. **Authentication & Bootstrap (`src/Api.gs`, `src/Auth.gs`)**: On load, `app.js.html` sends its stored HMAC session token (`wv_worktracker_token`) to `getBootstrap(token)`.
   - If the token is missing, expired, or revoked (password changed or `Active = No`), the app displays `#view-login` where visitors sign in with their ID (`Email`) and `Password` (`login(id, password)`).
   - Valid tokens return the user's profile, dropdown lists, and (for `Admin`, `HR`, `PC`, `EA`) the employee list without passwords.
3. **Concurrency & Storage (`src/Api.gs`, `src/Repo.gs`)**: Writes (`saveTask`, `deleteTask`) acquire `LockService.getScriptLock()` (`20000` ms timeout), validate every field on the server in `Validate.gs`, guard against spreadsheet formula injection (`safeCell_`), and append/update rows in the `Logs` tab.
4. **Overall + Office/Home Analytics (`src/Dashboard.gs`)**: `buildDashboard_()` aggregates all tasks in the selected period and filter across `Office`, `Home`, other modes, and `Additional` time, building stacked Office vs Home trend buckets, category/department rankings, segmented mode/value shares, and per-employee totals.

## Preview Mockup Sync

`scripts/sync-mockup.mjs` embeds `src/styles.html`, `src/index.html`, `src/app.js.html`, and the pure/server `.gs` modules directly into `docs/mockup/index.html` alongside an in-browser `google.script.run` mock and a 9-case switcher. Re-run `node scripts/sync-mockup.mjs` after any edit in `src/`.
