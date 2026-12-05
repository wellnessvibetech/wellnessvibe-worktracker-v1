# Roles & Access Control

## Web App Deployment Access

`src/appsscript.json` configures the web app with:

- `executeAs`: `"USER_DEPLOYING"` (runs under the owner account `tech@wellnessvibe.com`, so staff never need direct access to the Google Sheet)
- `access`: `"ANYONE_ANONYMOUS"` (anyone with the `/exec` URL or macro/link can load the app without being restricted to the Google Workspace domain)

## How Visitors Are Identified (`src/Auth.gs`)

Because Apps Script hides `Session.getActiveUser().getEmail()` for external or anonymous visitors when executing as the owner, `getCurrentUser_(requestedEmail, forcePicker)` resolves identity in two stages:

1. **Google Workspace session present (`Session.getActiveUser().getEmail()` non-empty):**
   - If the email exists in `Users` with `Active = No`, access is denied (`inactive: true`, `denied.html`).
   - If the user is `HR`, `PC`, or `Staff`, they are signed in as their own profile (`selectionAllowed: false`).
   - If the user is `Admin`, they sign in directly and may also use **Switch user** (`selectionAllowed: true`) to preview or act as another active profile.
2. **External / anonymous visitor (`Session.getActiveUser().getEmail()` empty, or email not in `Users`):**
   - The app opens `#view-pick` (`Select your profile`) listing all **active** entries from the `Users` tab.
   - Selecting a profile stores the email in `localStorage` (`wv_worktracker_user_email`) and sends it as `actorEmail` on `getBootstrap`, `saveTask`, `deleteTask`, `getLogs`, and `getDashboard`.
   - Clicking **Switch user** in the header clears the saved selection and reopens the profile picker.

## Role Matrix

| Capability | `Admin` | `HR` | `PC` | `Staff` | Inactive (`Active: No`) |
|---|---|---|---|---|---|
| Open web app | Yes | Yes | Yes | Yes | Blocked |
| Add/edit own tasks (Office, Home, Field, Online) | Yes | Yes | Yes | Yes | No |
| Add/edit/delete tasks for **any employee** (`Employee` field in form) | Yes | Yes | Yes | No | No |
| View all employees in **Logs** & **Dashboard** | Yes | Yes | Yes | Own only | No |
| Filter **Logs** & **Dashboard** by employee | Yes | Yes | Yes | No | No |
| Run Sheet setup (`setup()`) & legacy import (`importLegacyData()`) | Yes | No | No | No | No |

## Adding or Updating Users

In the Google Sheet's **Users** tab:

| Column | Values | Notes |
|---|---|---|
| `Email` | Company or external email (lowercased automatically) | Unique identifier for logs and profile selection |
| `Name` | Display name | Shown in header, Logs, and Dashboard |
| `Role` | `Admin`, `HR`, `PC`, or `Staff` | Case-insensitive (`Program Coordinator` / `Project Coordinator` also map to `PC`) |
| `Active` | `Yes` or `No` | Blank counts as `Yes`; `No` hides from picker and blocks Workspace sign-in |
