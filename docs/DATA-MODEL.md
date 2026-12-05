# Data Model & Excel Import

The bound Google Sheet serves as the single database with four tabs managed by `src/Config.gs`, `src/Repo.gs`, and `src/Setup.gs`.

## 1. `Logs` Tab

Each non-deleted row represents one task. Columns are looked up by header name so admins can reorder columns or append extra columns without breaking the app.

| Header | Type / Format | Description |
|---|---|---|
| `ID` | UUID string (`@`) | Unique row identifier (`Utilities.getUuid()`) |
| `CreatedAt` | Datetime (`yyyy-mm-dd hh:mm`) | Creation timestamp |
| `UpdatedAt` | Datetime (`yyyy-mm-dd hh:mm`) | Last update timestamp |
| `Email` | String | Task owner's email (lowercased) |
| `Name` | String | Task owner's display name |
| `Date` | Date (`yyyy-mm-dd`) | Calendar date of work (cannot be in future) |
| `Day` | String | Weekday name derived from `Date` |
| `Activity` | String (max 1000) | Required task description |
| `WithWhom` | String (max 300) | Collaborators or `"Independently"` |
| `Department` | String (max 120) | Department from `Lists` |
| `Category` | String (max 120) | Category from `Lists` |
| `Status` | String (max 120) | `Done`, `WIP`, `Follow up` |
| `StartTime` | `HH:mm` (`@`) | Start clock time (24h plain text) |
| `EndTime` | `HH:mm` (`@`) | End clock time (24h plain text; crosses midnight allowed) |
| `DurationMin` | Integer (`0`) | Task duration in minutes (`1..960` for web entries; `0` allowed for legacy rows without time) |
| `IsAdditional` | Boolean | `TRUE` when marked as additional working time beyond normal hours |
| `WorkMode` | String (max 120) | `Office`, `Home`, `Field`, `Online` (from `Lists`) |
| `Value` | `HV` \| `LV` \| `NV` \| `""` | High / Low / No value tag |
| `SmartOfficeEntry` | `Pending` \| `Done` \| `""` | Populated only when `IsAdditional` is `TRUE` |
| `Notes` | String (max 2000) | Additional notes / preserved legacy metadata |
| `TimeNote` | String | Diagnostic note for imported rows lacking duration (`no time recorded`, `check times`, `duration only`, `start time missing`, `end time missing`) |
| `Source` | `WebApp` \| `Import` | Row origin |
| `Deleted` | Boolean | Soft-delete flag |
| `ImportKey` | String | Stable deduplication key for `Import.gs` |

## 2. `Users` Tab

Columns: `Email` (login ID), `Name`, `Role` (`Admin`, `HR`, `PC`, `EA`, `Staff`), `Active` (`Yes`, `No`), `Password` (plain text column in the Sheet, never sent to the browser).

## 3. `Lists` Tab

Dropdown values editable directly in the Sheet:
- `Departments` (16 defaults: `CST`, `Voice Scan`, `Webinar`, `BM`, `BM - ML`, `Nurturing`, `CLC`, `F-24`, `Social Media`, `Sales`, `Accounts`, `Automation`, `HR`, `Refund`, `Delivery`, `Other`)
- `Categories` (23 defaults matching the MIS task taxonomy)
- `Statuses` (`Done`, `WIP`, `Follow up`)
- `WorkModes` (`Office`, `Home`, `Field`, `Online`)

## 4. `Settings` Tab

Key/value settings for legacy Excel import:
- `LegacySheetId`: ID or URL of the legacy Google Sheet
- `LegacyOwnerEmail`: Email of the legacy sheet owner (prefilled with `tejal@wellnessvibe.com`)
- `LegacyYear`: Default year (`2026`) when a legacy label omits the year

## Legacy Prefill Summary (`Tejal - Daily Task.xlsx`)

`Tejal - Daily Task.xlsx` (excluded from git via `.gitignore`) was parsed with `Import.gs` rules for `tejal@wellnessvibe.com` and prefilled into the Google Sheet:
- **1,040** rows imported (`968` from `Sheet1`, `72` from `Jan 2026- Tasks`)
- **213** rows marked as additional time
- **574** rows flagged with `TimeNote` (`no time recorded`, missing start/end, or `duration only` / `check times`)
- **16** leave/holiday rows skipped; `MIS` and `Observations ` tabs ignored
