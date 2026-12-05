# Design System & Preview Mockup

The UI in `src/index.html`, `src/styles.html`, `src/app.js.html`, and `src/denied.html` adapts the **Wellness Vibe Admin Console** design language with full **Day (Light)** and **Night (Dark)** mode support.

## Theme Tokens & Day/Night Mode

- **Fonts:** `Bricolage Grotesque` (headings, brand title, hero figure), `Figtree` (body & controls), and `IBM Plex Mono` (code/time helpers).
- **Light (Day) Palette (`:root`):**
  - Ground: `#F6F4F7` (`--page`), Surfaces: `#FFFFFF`, `#FAF8FB`, `#F1EDF3`
  - Plum Brand Accent: `#6A4472` (`--accent`), Hover `#57365F`, Soft wash `#F2EAF4`, Line `#D9C6DE`
  - Ink: `#1F1A23`, Secondary `#463F4C`, Muted `#6B6372`
  - Semantic: Good `#1D7350` (`#E2F2EA`), Warning `#8F5B00` (`#FAEFD9`), Critical `#AE3328` (`#FBE6E3`)
- **Dark (Night) Palette (`:root[data-theme="dark"]` and `@media (prefers-color-scheme: dark)` when not overridden to `light`):**
  - Ground: `#121015` (`--page`), Surfaces: `#1B1820`, `#201C26`, `#26212D`
  - Lavender-Plum Accent: `#CFA6D8` (`--accent`), Hover `#DDBDE4`, Ink `#1E1423`, Soft wash `#2E2336`, Line `#4E3C58`
  - Ink: `#EFEAF3`, Secondary `#CDC5D3`, Muted `#A39BAB`
  - Semantic: Good `#5EC497` (`#16302A`), Warning `#E5B256` (`#33291A`), Critical `#F08C80` (`#3B201E`)
- **Theme Persistence & Live Chart Updates:**
  - Head boot snippet sets `data-theme` from `localStorage.getItem('wv-theme')` before first paint to avoid flashing.
  - Clicking `#theme-btn` in the top bar toggles `data-theme`, updates the sun/moon icon and `aria-pressed`, saves `'wv-theme'`, and re-renders active Chart.js charts so axes, grids, and bars immediately match the new theme.

## Work Mode & Dashboard Visuals

- **Quick Work Mode Pills (`#workmode-pills`):** Synced buttons for `Office`, `Home`, `Field`, and `Online` above `#f-workmode` for one-tap logging.
- **Logs Badges:** `.badge.mode-office`, `.badge.mode-home`, `.badge.additional`, `.status-good`, and `.status-warning` differentiate location, additional time, and Smart Office status at a glance.
- **Stacked Trend Chart:** Displays **Office**, **Home**, and **Other / Legacy** hours per day/week/month with interactive tooltip breakdown and accessible table fallback (`<details>`).

## Synced Preview Mockup (`docs/mockup/index.html`)

The preview mockup is generated directly from `src/` via `node scripts/sync-mockup.mjs` and embeds the real HTML, CSS, client JS, and Apps Script `.gs` validation/dashboard/auth logic against an in-browser mock `google.script.run` layer.

Open `docs/mockup/index.html` in any browser to inspect all 11 cases:
1. Sign In Screen (ID & Password + demo credentials reference)
2. Staff (`Tanvi`) — Add Task & My Logs
3. Staff (`Tejal`) — Historical Prefilled Logs
4. HR (`Neha`) — Add Task for Any Employee & Team Logs
5. PC (`Pooja` · Process Coordinator) — Team Dashboard
6. EA (`Manali` · Executive Assistant) — Team Logs
7. Admin (`Kalpesh`) — Full Office vs Home Dashboard
8. Admin (`Ninad`) — Full Team Overview
9. Edit Imported Row (`TimeNote` & Edit Banner)
10. Empty Logs & Empty Dashboard States
11. Inactive Account Sign-In Error (`former@wellnessvibe.com`)

Plus **Mobile 390px** viewport toggle, **Day/Night** toggle, **Reset demo data**, and **Hide bar**.
