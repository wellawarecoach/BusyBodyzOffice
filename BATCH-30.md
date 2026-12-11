# Batch 30 — Production readiness and test-data cleanup

From the project folder, `npm.cmd run start:live` opens the live profile, even if the terminal held a test-profile setting. `npm.cmd run start:test` opens the reusable **BusyBodyzOffice-Production-Test** profile under Local AppData. This test profile starts empty and keeps its own records between launches. Existing batch test profiles can still be opened using their original PowerShell launch blocks.

Use **Settings → Reset test records** to prepare a fresh start in the open test profile. Confirm the path in the dialog and restart the same profile. BusyBodyzOffice makes a recovery backup before clearing the test profile’s JSON records. You can restore that backup using **Restore from backup**. The reset preserves backup preferences, backups, exported files, and other files outside the app’s record set. Reset is available only in test mode. Other batch test folders are separate.

## Open the Windows test copy

Close BusyBodyzOffice with the **X on the app window**, then paste this into VS Code PowerShell:

```powershell
$ErrorActionPreference = 'Stop'
$Batch = 'C:\Users\lorry\OneDrive\Desktop\BusyBodyzOffice-Batch30'
if (!(Test-Path -LiteralPath $Batch)) {
    git clone --branch batch-30-production-readiness --single-branch https://github.com/wellawarecoach/BusyBodyzOffice.git $Batch
    if ($LASTEXITCODE -ne 0) { throw 'Batch 30 download failed.' }
}

Set-Location -LiteralPath $Batch
if (!(Test-Path -LiteralPath '.\BATCH-30.md' -PathType Leaf)) {
    throw 'This folder does not contain Batch 30.'
}
npm.cmd ci
if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed.' }
node --test test/batch-25.test.cjs test/profile-backup.test.cjs
if ($LASTEXITCODE -ne 0) { throw 'Automated tests failed.' }
npm.cmd run start:test
```

To reopen the same test copy, close the window and run:

```powershell
Set-Location -LiteralPath 'C:\Users\lorry\OneDrive\Desktop\BusyBodyzOffice-Batch30' -ErrorAction Stop
npm.cmd run start:test
```

## Windows checks

1. Confirm the window title says **Test profile**. In Settings, confirm the path ends in **BusyBodyzOffice-Production-Test**. A first launch has no clients.
2. Add a disposable client, close the app, and reopen with the same test command. Confirm the client is still present.
3. In Settings, click **Reset test records**. Confirm the path, then choose **Queue test reset**. Verify the client remains until you close and reopen the test app.
4. Reopen with the test command. Confirm **Test reset complete**, the disposable client is gone, and Settings shows the path to the recovery backup.
5. Restore the recovery backup in the test profile and restart. Confirm the disposable client reappears.
6. Open your existing stable app in its original project folder and verify your expected clients and invoices are still there.

After Batch 30 is approved and merged, update your original project from `main`. Use **Settings → Back up now** on the live profile before making production changes. For future live launches from the updated original project, run `npm.cmd run start:live`.
