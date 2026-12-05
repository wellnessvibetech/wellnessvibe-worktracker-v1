# Deployment & Operations Guide

## Active Environment (`tech@wellnessvibe.com`)

- **Clasp Config:** `.clasp.json` (`"rootDir": "src"`)
- **Google Sheet (prefilled):** `https://drive.google.com/open?id=13wano_KETUXXgx94Zm4t09St4VG4IYccRSV83ywjoRU`
- **Apps Script Project:** `https://script.google.com/d/1yI07mwnn8I1vgrhDhFWe1Lqe-vZWsMMvhWYuqMK3DjeI9Lvj4DWZO1Rl/edit`
- **Active Deployment ID (v4):** `AKfycbxam6jP5vAh3mMH2q2asBABoT54amxwIAdyX2uJ3EOtAQgvs13BophA2m3Q9vD6nB8Qtg`
- **Web App `/exec` URL:** `https://script.google.com/macros/s/AKfycbxam6jP5vAh3mMH2q2asBABoT54amxwIAdyX2uJ3EOtAQgvs13BophA2m3Q9vD6nB8Qtg/exec`

## Publishing on Google Sites

`src/Code.gs` sets `HtmlService.XFrameOptionsMode.ALLOWALL` so the web app can be embedded inside New Google Sites:

1. Open `https://sites.google.com` as `tech@wellnessvibe.com` and create or open a site.
2. Choose **Insert → Embed → By URL** (or **Pages → + → Full page embed**) and paste the `/exec` URL above.
3. Click **Publish** and share the site with your team. Visitors sign in using their WorkTracker ID and password.

## One-Time Owner Setup (Required After First Deploy)

1. Open the Google Sheet above while signed in as `tech@wellnessvibe.com`.
2. Reload the Sheet so the **WorkTracker** custom menu appears.
3. Click **WorkTracker → Set up / repair tabs** and approve the Google permissions prompt (`spreadsheets`, `userinfo.email`, `script.container.ui`).
   - This grants the `USER_DEPLOYING` web app permission to read and write the Sheet, adds the `Password` column and seeds the 7 configured accounts (`Kalpesh`, `Ninad`, `Neha`, `Pooja`, `Manali`, `Tanvi`, `Tejal`), applies dropdown validations (`Admin`, `HR`, `PC`, `EA`, `Staff`), and preserves all prefilled rows.
4. Change default passwords or add additional team members in the **Users** tab (`Password` column).

## Standard Update Workflow

Whenever you modify files in `src/`:

```powershell
# 1. Regenerate the 100%-matching preview mockup
node scripts/sync-mockup.mjs

# 2. Run syntax & unit tests for src/ and docs/mockup/index.html
node tests/run-tests.mjs

# 3. Push src/ to Google Apps Script
clasp push --force

# 4. Update the active web app deployment (or create a new versioned deployment)
clasp update-deployment AKfycbxam6jP5vAh3mMH2q2asBABoT54amxwIAdyX2uJ3EOtAQgvs13BophA2m3Q9vD6nB8Qtg -d "Description of changes"

# 5. Commit and push to GitHub main
git add -A
git commit -m "chore: describe change"
git push origin main
```

## Notes on Proxy / Windows Git TLS

If `git push` fails on Windows with `schannel: SEC_E_UNTRUSTED_ROOT` inside a proxied environment that provides `GIT_SSL_CAINFO`, pass `-c http.sslBackend=openssl`:

```powershell
git -c http.sslBackend=openssl push origin main
```
