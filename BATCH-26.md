# Batch 26 — Business dashboard and reports

The Dashboard shows current-month invoices, net payments, attended visits and unbilled sessions. It also shows current outstanding balances, appointments today, client profiles and visits awaiting attendance. Reports adds date and client filters, monthly totals, billing by client, attendance breakdowns, and CSV export.

## Windows test installation

Close BusyBodyzOffice. Paste the following into a fresh PowerShell terminal. It copies the live profile to an isolated test folder and opens a separate Batch 26 checkout. If your active live profile is stored elsewhere, set `$LiveData` to its verified location.

```powershell
$ErrorActionPreference = 'Stop'
$Project = 'C:\Users\lorry\OneDrive\Desktop\BusyBodyzOffice'
$LiveData = Join-Path $env:APPDATA 'busybodyzoffice'
$Stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$Batch = Join-Path (Split-Path -Parent $Project) "BusyBodyzOffice-Batch26-$Stamp"
$TestData = Join-Path $env:LOCALAPPDATA "BusyBodyzOffice-Batch26-Test-$Stamp"

if (!(Test-Path -LiteralPath (Join-Path $LiveData 'busybodyz-clients.json') -PathType Leaf)) {
    throw "Verify the live profile path: $LiveData"
}
New-Item -ItemType Directory -Path $TestData | Out-Null
robocopy $LiveData $TestData /E /R:1 /W:1
if ($LASTEXITCODE -ge 8) { throw 'Unable to copy the live profile.' }

git clone --branch batch-26-business-reporting --single-branch https://github.com/wellawarecoach/BusyBodyzOffice.git $Batch
if ($LASTEXITCODE -ne 0) { throw 'Unable to retrieve Batch 26.' }
Set-Location -LiteralPath $Batch
npm.cmd ci
if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed.' }
node --test test/batch-25.test.cjs
if ($LASTEXITCODE -ne 0) { throw 'Automated tests failed.' }

$env:BUSYBODYZ_TEST_PROFILE = $TestData
try { npm.cmd start } finally {
    Remove-Item Env:BUSYBODYZ_TEST_PROFILE -ErrorAction SilentlyContinue
}
```

## Manual checks

- [ ] Open Dashboard and compare current outstanding and unbilled counts with Financial Management using the same test data. The dashboard's unbilled count is current-month only.
- [ ] Use Open Reports. Run a date range spanning two months and confirm there is a row for each month, including a month with zero activity.
- [ ] Check inclusive first and last dates. Try an end date before the start date and verify the app explains the error.
- [ ] Select one client and confirm the client billing and attendance rows reflect that selection.
- [ ] Check a partially paid invoice. Verify billed totals use the issued invoice amount and payments use the amount received.
- [ ] Check a reversal recorded in a later month. Verify it reduces net payments in the month of the reversal.
- [ ] Confirm draft invoices are excluded from issued totals and balances. Verify a voided invoice has no collectible balance.
- [ ] Check an older open invoice against a recent report range. The balance should still appear under Current outstanding.
- [ ] Check a completed group appointment with two attendees and a no-show. Verify one appointment, two attended visits and one no-show. Check a completed appointment awaiting attendance.
- [ ] Confirm prepaid attendance affects attendance figures without entering the session invoice queue.
- [ ] Export the filtered report and open the CSV. Verify the range, selected client, CAD amounts, and attendance match. Also test canceling the save dialog.
- [ ] Open Calendar, Invoices, Client Services, and a saved assessment report. Confirm the existing workflows still open.
- [ ] Close the test app and launch your original project from a fresh terminal when you need your live profile.

## How the totals are calculated

Invoiced totals include taxes and exclude drafts and currently voided invoices. The period uses issue dates, with invoice dates as a fallback for legacy records. Net payments sum ledger transactions by payment date, including recorded reversals. Current outstanding uses today's issued invoice balances for the selected clients, even when the invoice dates are outside the report range. Unbilled totals are current estimates before tax for eligible sessions inside the date range. Attendance is counted per participant. A completed group appointment counts once in the appointment total.
