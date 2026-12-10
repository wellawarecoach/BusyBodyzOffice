# Batch 27 — Client communications and reminders

Open **Communications** for upcoming appointments, invoice reminders, and sent history. The window includes today and the chosen number of calendar days. Overdue invoices with an outstanding balance stay in the queue. Group appointments produce a separate reminder for each participant.

**Review reminder** opens a subject and message you can edit. **Copy message** copies both. Send the message in your usual email or messaging app, or use the draft while calling. Then choose the contact method, confirm that you already contacted the client, and click **Record as sent**. BusyBodyzOffice prepares messages and records your confirmation locally. It does not send messages or run a background reminder service.

Sent history stays in the current BusyBodyzOffice profile. If the appointment time or invoice balance changes, the updated reminder can appear as pending again. Previously recorded messages stay in history.

## Windows test installation

Close BusyBodyzOffice. Paste this into VS Code PowerShell. It uses a separate checkout and test profile.

```powershell
$ErrorActionPreference = 'Stop'
$Batch = 'C:\Users\lorry\OneDrive\Desktop\BusyBodyzOffice-Batch27'
$LiveData = Join-Path $env:APPDATA 'busybodyzoffice'
$TestData = Join-Path $env:LOCALAPPDATA 'BusyBodyzOffice-Batch27-Test'

if (!(Test-Path -LiteralPath $Batch)) {
    git clone --branch batch-27-client-communications --single-branch https://github.com/wellawarecoach/BusyBodyzOffice.git $Batch
    if ($LASTEXITCODE -ne 0) { throw 'Batch 27 download failed.' }
}

Set-Location -LiteralPath $Batch
if (!(Test-Path -LiteralPath '.\BATCH-27.md' -PathType Leaf)) {
    throw 'This folder does not contain Batch 27.'
}
if (!(Test-Path -LiteralPath $TestData)) {
    if (!(Test-Path -LiteralPath (Join-Path $LiveData 'busybodyz-clients.json') -PathType Leaf)) {
        throw "Live client data could not be found at $LiveData"
    }
    robocopy $LiveData $TestData /E /R:1 /W:1
    if ($LASTEXITCODE -ge 8) { throw 'Test data copy failed.' }
}
if (!(Test-Path -LiteralPath (Join-Path $TestData 'busybodyz-clients.json') -PathType Leaf)) {
    throw "Test client data could not be found at $TestData"
}

npm.cmd ci
if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed.' }
node --test test/batch-25.test.cjs
if ($LASTEXITCODE -ne 0) { throw 'Automated tests failed.' }

$env:BUSYBODYZ_TEST_PROFILE = $TestData
try { npm.cmd start } finally {
    Remove-Item Env:BUSYBODYZ_TEST_PROFILE -ErrorAction SilentlyContinue
}
```

## Windows checks

- [ ] Open Communications. Compare upcoming appointments and overdue invoices against Calendar and Invoices.
- [ ] Try the date windows, type filter, status filter, and client search.
- [ ] Check a group appointment. Confirm one reminder per participant, with only that client's contact details.
- [ ] Open a reminder, edit its message, and click Copy message. Paste into Notepad and compare the subject and body. Use a test message only.
- [ ] Simulate contact in the test copy and record it as sent. Confirm the reminder leaves Pending, appears under Recorded as sent, and is present in Sent history. Restart to verify persistence.
- [ ] Change an appointment time or partly pay an invoice. Refresh and verify the revised draft and retained history. Fully pay the invoice or cancel the appointment and confirm it leaves the queue.
- [ ] Open Dashboard, Reports, Calendar, Invoices, and an existing client profile to check the Batch 26 workflows.
