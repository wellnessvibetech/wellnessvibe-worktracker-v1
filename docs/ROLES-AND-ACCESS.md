# Roles & Access Control

## Web App Deployment Access

`src/appsscript.json` configures the web app with:

- `executeAs`: `"USER_DEPLOYING"` (runs under `tech@wellnessvibe.com`, so staff never need direct access to the Google Sheet)
- `access`: `"ANYONE_ANONYMOUS"` (anyone with the `/exec` URL or macro/link can load the sign-in screen without requiring a Google Workspace login)

## ID & Password Authentication (`src/Auth.gs`)

Visitors sign in using their **ID** (their email in the `Users` tab, case-insensitive) and **Password** (`Password` column in `Users`):

1. `login(id, password)` validates the credentials with constant-time comparison (`constantTimeEqual_`) against active rows in `Users`.
2. On success, the server issues a 7-day **HMAC-SHA256 signed session token** (`Utilities.computeHmacSha256Signature`) containing the user's email, expiration timestamp, and a password fingerprint tag (`passwordTag_`).
3. The client stores only the signed token in browser `localStorage` (`wv_worktracker_token`) — never the password — and sends it on `getBootstrap`, `saveTask`, `deleteTask`, `getLogs`, and `getDashboard`.
4. Changing a user's password or setting `Active = No` in the Google Sheet invalidates all existing session tokens for that user immediately.
5. Passwords are never returned to the browser by any RPC endpoint.

## Configured Team Accounts (`SEED_USERS`)

When `setup()` runs (or automatically on the first read when `Users` still has the initial placeholder state), the `Users` tab is seeded with:

| ID (`Email`) | `Name` | `Role` | Default `Password` |
|---|---|---|---|
| `tech@wellnessvibe.com` | Kalpesh | `Admin` | `kalpesh` |
| `wellnessvibeit@gmail.com` | Ninad | `Admin` | `ninad` |
| `neha@wellnessvibe.com` | Neha | `HR` | `neha` |
| `pc@wellnessvibe.com` | Pooja | `PC` (Process Coordinator) | `pooja` |
| `ea@wellnessvibe.com` | Manali | `EA` (Executive Assistant) | `manali` |
| `tanvi@wellnessvibe.com` | Tanvi | `Staff` (`user`) | `tanvi` |
| `tejal@wellnessvibe.com` | Tejal | `Staff` | `tejal` |

## Role Capability Matrix

| Capability | `Admin` | `HR` | `PC` | `EA` | `Staff` | Inactive (`Active: No`) |
|---|---|---|---|---|---|---|
| Sign in via ID & password | Yes | Yes | Yes | Yes | Yes | Blocked |
| Add/edit own tasks (Office, Home, Field, Online) | Yes | Yes | Yes | Yes | Yes | No |
| Add/edit/delete tasks for **any employee** (`Employee` field in form) | Yes | Yes | Yes | Yes | No | No |
| View all employees in **Logs** & **Dashboard** | Yes | Yes | Yes | Yes | Own only | No |
| Filter **Logs** & **Dashboard** by employee | Yes | Yes | Yes | Yes | No | No |
| Run Sheet setup (`setup()`) & legacy import (`importLegacyData()`) via Sheet menu | Yes | No | No | No | No | No |

## Role Aliases in the `Users` Tab

`normalizeRole_()` accepts case-insensitive values and common aliases in the `Role` column:
- `Admin` -> `Admin`
- `HR` -> `HR`
- `PC`, `Process Coordinator`, `Program Coordinator`, `Project Coordinator` -> `PC`
- `EA`, `Executive Assistant` -> `EA`
- `Staff`, `User` -> `Staff`
