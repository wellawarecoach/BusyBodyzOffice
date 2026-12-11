# Batch 29 — Interface consistency and usability

Use **Go to page** in the header, or press **Ctrl+K**, to find a page by name. Enter opens the first match. Tab moves through the result buttons. Escape closes the list. The sidebar identifies the active page, and the window title and footer identify the live or test profile.

The Calendar layout adapts to narrower windows, and recording attendance on a No-show appointment starts with No-show selected. Review the chargeable setting before saving attendance.

## Open the Windows test copy

Close BusyBodyzOffice using the **X on the app window**. Paste this into VS Code PowerShell:

```powershell
$ErrorActionPreference = 'Stop'
$Batch = 'C:\Users\lorry\OneDrive\Desktop\BusyBodyzOffice-Batch29'
$LiveData = Join-Path $env:APPDATA 'busybodyzoffice'
$TestData = Join-Path $env:LOCALAPPDATA 'BusyBodyzOffice-Batch29-Test'

if (!(Test-Path -LiteralPath $Batch)) {
    git clone --branch batch-29-usability --single-branch https://github.com/wellawarecoach/BusyBodyzOffice.git $Batch
    if ($LASTEXITCODE -ne 0) { throw 'Batch 29 download failed.' }
}

Set-Location -LiteralPath $Batch
if (!(Test-Path -LiteralPath '.\BATCH-29.md' -PathType Leaf)) {
    throw 'This folder does not contain Batch 29.'
}
if (!(Test-Path -LiteralPath $TestData)) {
    if (!(Test-Path -LiteralPath (Join-Path $LiveData 'busybodyz-clients.json') -PathType Leaf)) {
        throw "Live client data could not be found at $LiveData"
    }
    robocopy $LiveData $TestData /E /R:1 /W:1
    if ($LASTEXITCODE -ge 8) { throw 'Test data copy failed.' }
}
if (!(Test-Path -LiteralPath (Join-Path $TestData 'busybodyz-clients.json') -PathType Leaf)) {
    throw "Batch 29 test data not found at $TestData"
}

npm.cmd ci
if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed.' }
node --test test/batch-25.test.cjs test/profile-backup.test.cjs
if ($LASTEXITCODE -ne 0) { throw 'Automated tests failed.' }

$env:BUSYBODYZ_TEST_PROFILE = $TestData
try { npm.cmd start } finally {
    Remove-Item Env:BUSYBODYZ_TEST_PROFILE -ErrorAction SilentlyContinue
}
```

## Windows checks

1. Confirm the window title and footer show **Test profile**. Settings should show the same profile and its path.
2. Press **Ctrl+K**, type `calendar`, and press **Enter**. Verify Calendar opens, its sidebar item is active, and the page heading receives keyboard focus. Repeat with **Reports**, using Tab to select the result, and check that Escape dismisses the list.
3. Resize the window and review Month and Week Calendar views. Verify appointment cards and booking actions still fit and that the sidebar stays usable.
4. In the test copy, set a disposable appointment to **No-show**. Open **Record attendance** and confirm **No-show** is preselected and **Chargeable session** is unchecked. Save and reopen the attendance record.
5. Open Invoices, Client Services, Communications, Reports, and Settings. Verify existing controls and records still work. Open one existing client assessment from the client profile.
