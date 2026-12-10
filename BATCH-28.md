# Batch 28 — Settings, backups, and recovery

**Settings** shows whether you’re using a test or live profile and where it stores its data. It also shows the existing invoice and report folder setting.

- **Back up now** creates a dated snapshot of app records and settings in the selected backup folder.
- **Daily** and **Weekly** enable automatic snapshots at launch or while the app is open. The schedule starts Off. Copies remain until you remove them yourself.
- **Restore from backup** validates a `.bbbackup` file and asks you to confirm the destination profile. A queued restore is applied the next time you launch that profile, before it opens the app window. Recovery saves a pre-restore copy in the profile’s **Backups** folder.
- Snapshots include clients, assessments and templates, services, invoices, calendar, communications history, and the app’s JSON settings. Exported PDFs, files stored outside the app, backup preferences, and browser-based display preferences are separate. Backup files contain client information, so use a folder you control.

## Open the Windows test copy

Close BusyBodyzOffice with the **X on the app window**. Paste the following into VS Code PowerShell:

```powershell
$ErrorActionPreference = 'Stop'
$Batch = 'C:\Users\lorry\OneDrive\Desktop\BusyBodyzOffice-Batch28'
$LiveData = Join-Path $env:APPDATA 'busybodyzoffice'
$TestData = Join-Path $env:LOCALAPPDATA 'BusyBodyzOffice-Batch28-Test'

if (!(Test-Path -LiteralPath $Batch)) {
    git clone --branch batch-28-backup-and-recovery --single-branch https://github.com/wellawarecoach/BusyBodyzOffice.git $Batch
    if ($LASTEXITCODE -ne 0) { throw 'Batch 28 download failed.' }
}

Set-Location -LiteralPath $Batch
if (!(Test-Path -LiteralPath '.\BATCH-28.md' -PathType Leaf)) {
    throw 'This folder does not contain Batch 28.'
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
node --test test/batch-25.test.cjs test/profile-backup.test.cjs
if ($LASTEXITCODE -ne 0) { throw 'Automated tests failed.' }

$env:BUSYBODYZ_TEST_PROFILE = $TestData
try { npm.cmd start } finally {
    Remove-Item Env:BUSYBODYZ_TEST_PROFILE -ErrorAction SilentlyContinue
}
```

## Windows checks

1. Open **Settings** and verify it shows **Test profile**. Click **Back up now**, then **Open backup folder**. Confirm that the file ends in `.bbbackup`.
2. Set automatic backups to **Daily**, save, and verify the first automatic backup appears. Close and reopen the same profile. Confirm **Daily** persisted and a second immediate automatic backup wasn’t created.
3. In the test copy, add a disposable client after your manual backup. In **Settings → Restore from backup**, select the manual backup. Check the displayed profile path. Cancel once and verify the disposable client is still present.
4. Select the manual backup again and choose **Queue restore**. Close the test app and relaunch it using the same test profile. Confirm **Settings** reports recovery complete, the disposable client is gone, and the pre-restore backup exists.
5. Verify an existing invoice, calendar appointment and Communications history still open. Restore the pre-restore copy in the test profile if you want to bring back the disposable client.
