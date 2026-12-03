# Batch 25 — Windows installation and acceptance testing

Open **Invoices → Financial Management** for session, monthly and package billing. Review generated drafts in **Invoices & Payments** before issuing. Use **View → Correct or reverse** to adjust a payment and **Void** to retain an invoice while releasing its eligible billing links.

## Back up and install in a separate folder

Close BusyBodyzOffice. Open Windows PowerShell and run the following. The app's default Electron data directory comes from the package name `busybodyzoffice`. If your live records use a different Electron profile, substitute its confirmed directory for `$LiveData` before continuing.

```powershell
$ErrorActionPreference = 'Stop'
$Project = 'C:\Users\lorry\OneDrive\Desktop\BusyBodyzOffice'
$LiveData = Join-Path $env:APPDATA 'busybodyzoffice'
$Stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$Backup = Join-Path $env:USERPROFILE "BusyBodyzOffice-Backups\Batch25-$Stamp"
$Batch = Join-Path (Split-Path -Parent $Project) "BusyBodyzOffice-Batch25-$Stamp"
$TestData = Join-Path $env:LOCALAPPDATA "BusyBodyzOffice-Batch25-Test-$Stamp"

if (!(Test-Path -LiteralPath $Project -PathType Container)) { throw "Project folder missing at $Project" }
if (!(Test-Path -LiteralPath (Join-Path $LiveData 'busybodyz-clients.json') -PathType Leaf)) {
    throw "Client data file missing at $LiveData. Verify the active Electron profile before proceeding."
}

New-Item -ItemType Directory -Path $Backup, $TestData | Out-Null
robocopy $Project (Join-Path $Backup 'source') /E /XD node_modules /R:1 /W:1
if ($LASTEXITCODE -ge 8) { throw 'Source backup failed.' }
robocopy $LiveData (Join-Path $Backup 'app-data') /E /R:1 /W:1
if ($LASTEXITCODE -ge 8) { throw 'App data backup failed. Close Electron and retry.' }
robocopy (Join-Path $Backup 'app-data') $TestData /E /R:1 /W:1
if ($LASTEXITCODE -ge 8) { throw 'Test profile copy failed.' }

git clone --branch batch-25-financial-management --single-branch https://github.com/wellawarecoach/BusyBodyzOffice.git $Batch
if ($LASTEXITCODE -ne 0) { throw 'Batch 25 checkout failed.' }
Set-Location -LiteralPath $Batch
git log -1 --oneline
npm.cmd ci
if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed.' }
node --test test/batch-25.test.cjs
if ($LASTEXITCODE -ne 0) { throw 'Automated tests failed.' }

$env:BUSYBODYZ_TEST_PROFILE = $TestData
try { npm.cmd start } finally { Remove-Item Env:BUSYBODYZ_TEST_PROFILE -ErrorAction SilentlyContinue }
```

On the first test launch, use **Choose Invoice Folder** to select a scratch folder under the backup or temporary directory. Use test destinations in PDF save dialogs, especially for assessments and reports. The copied settings may point at your real external folders. Back up any external invoice, assessment, or report files separately if you intend to write to those locations during testing.

To relaunch the copied profile from the same PowerShell window:

```powershell
Set-Location -LiteralPath $Batch
$env:BUSYBODYZ_TEST_PROFILE = $TestData
try { npm.cmd start } finally { Remove-Item Env:BUSYBODYZ_TEST_PROFILE -ErrorAction SilentlyContinue }
```

To return to Batch 24, close the test app, open your original project, and start it normally in a fresh PowerShell window. Keep the Batch 25 profile separate. If Windows blocks a step or a checklist item fails, capture the failing step and its message before proceeding to live records.

## Preliminary manual checklist

Run on the copied profile with test clients and records.

- [ ] Launch the app and open Invoices. Confirm copied clients, existing invoices, and Financial Management load.
- [ ] Complete an appointment, record chargeable attendance for a Session assignment, and confirm its agreed rate appears in the queue.
- [ ] Generate a draft. Confirm the queue count drops and the invoice is clearly marked Draft.
- [ ] Edit the draft notes and tax as applicable, save, reopen, and confirm the billing line remains linked.
- [ ] Issue the reviewed draft. Record a partial payment and confirm the outstanding balance drops.
- [ ] Reverse the payment and void the invoice. Confirm the invoice remains visible and the session reappears.
- [ ] Create a monthly draft, retry the same period, and confirm the duplicate is blocked.
- [ ] Buy and pay for a package, then use one session and confirm the balance decreases.
- [ ] Export a test invoice PDF and reopen it. Restart Electron and confirm the financial records persist.

## Comprehensive manual checklist

### Attendance and session billing

- [ ] Create separate Session and Hourly assignments. Set agreed client prices different from catalogue prices.
- [ ] Bill a private 45-minute appointment at CAD 120.01/hour. Expect CAD 90.01 before tax and discount.
- [ ] Test an hour, a session shorter than an hour, and an appointment with minutes that yield a recurring decimal. Verify line rounding and the billable minutes.
- [ ] Record one chargeable and one nonchargeable participant in a semi-private appointment. Only the chargeable participant should appear in the queue.
- [ ] Record several chargeable participants in a group, select them together, and confirm each client receives a separate draft.
- [ ] Select several sessions for the same client and confirm one invoice with individual appointment lines.
- [ ] Exercise attended, chargeable no-show or late cancellation, and nonchargeable absence or cancellation. The queue should follow the chargeable flag and reject invalid combinations.
- [ ] Edit a catalogue price and an agreed assignment price after attendance is recorded. Verify the recorded rate remains stable for new Batch 25 attendance.
- [ ] Attempt to edit linked attendance, change linked appointment duration, or delete the appointment. Verify protections and check an unlinked participant can still be corrected.
- [ ] Void one participant's invoice and verify only their eligible session returns to the queue.

### Monthly agreements

- [ ] Create two monthly agreements for one test client and generate a draft with both agreed amounts.
- [ ] Try a duplicate while Draft and after issuance. Verify both attempts are blocked. Try a different month and another client.
- [ ] Record monthly attendance, including a month with no session billing. Check the monthly attendance counters on the client profile.
- [ ] Select a month before agreement start and a month after a Batch 25 end date. Confirm ineligible agreements are skipped.
- [ ] Void an unpaid monthly invoice and regenerate the same period. Confirm the original stays visible.

### Packages

- [ ] Create a new Package assignment. Confirm it has no available prepaid sessions before a purchase.
- [ ] Generate a package draft, check its agreed price and capacity, and try a second purchase with the same start date.
- [ ] Issue the draft and record a partial payment. Confirm package attendance cannot consume that purchase yet.
- [ ] Fully pay it, record chargeable package attendance on or after the start date, and verify the session stays out of the billing queue.
- [ ] Save the same attendance twice. Check that package usage increments once.
- [ ] Exhaust the package, confirm additional chargeable attendance is blocked, then pay for a renewal with a distinct start date.
- [ ] Check prior and renewed cycles separately in Financial Management and the client Services & Packages view.
- [ ] Try to reverse payment on a package with used sessions. Confirm the balance remains paid and no adjustment is written.
- [ ] Correct package attendance on a test record and verify the usage change and the audit entry.
- [ ] Open an existing Batch 24 package with partial usage. Verify the legacy cycle retains capacity, used quantity, and remaining quantity.

### Invoices, payments and reporting

- [ ] Create a manual invoice, use item suggestions and assignment import, then save and duplicate the manual draft.
- [ ] Add an extra descriptive line to a generated draft, apply a discount, and check the tax calculation. Confirm locked lines remain present.
- [ ] Explicitly cancel one issue confirmation and approve another. Check draft and issued statuses and verify issued invoices cannot be edited.
- [ ] Record several partial payments and try to overpay. Verify the rejected attempt leaves balances and history intact.
- [ ] Correct a payment to a different amount. Confirm original, reversal, and replacement remain visible.
- [ ] Reverse the replacement and try repeating the same adjustment. Verify only one reversal posts.
- [ ] Void an unpaid issued invoice and a draft. Verify a paid invoice requires reversal first. Compare PDF labels, CAD amounts, and zero collectible balance on a voided PDF.
- [ ] Compare the current month's invoiced amount, net payments, and outstanding balance against known fixture totals. Check a prior-period adjustment through search and audit date filters.
- [ ] Restart and open history, package balances, the unbilled queue, and the audit records. Try launching a second instance against the same profile.
- [ ] Exercise the saved invoice folder controls, PDF save cancellation, and filename handling with a Windows save dialog.

### Batch 24 regression

- [ ] Open and edit a test client. Check contacts, history, service catalogue, agreed pricing, and assignment deletion safeguards.
- [ ] Schedule, edit, recur, and cancel test appointments. Check conflicts, completed appointment deletion safeguards, and attendance history.
- [ ] Open a legacy client assessment, start a test reassessment, select a template, and compare numerical results and progress charts.
- [ ] Preview and export an assessment PDF, then open a saved report. Check existing report search, sorting, and settings.
- [ ] Confirm the original Batch 24 source and live data can still be opened independently after closing the test instance.

## Billing boundaries

- Session and monthly duplicate checks use Batch 25 billing links. Older manual invoices have no link to attendance or billing periods. Reconcile previously billed pre-Batch-25 attendance before generating drafts from it. Older attendance without a rate snapshot uses its agreed assignment as it exists today.
- Monthly billing charges each covered agreement once at the agreed full-month rate. It uses calendar months without automatic proration. Agreements already ended before Batch 25 lack a recorded end date and require manual review for historical monthly billing.
- Existing package assignments retain their legacy allowance. New and renewed purchases activate when the related invoice is issued and fully paid. Usage is allocated to the oldest eligible cycle with capacity. A purchase or renewal uses a distinct start date per agreement.
- Automated tests use temporary local data. The PDF integration test checks the HTML and export flow with an Electron stub. Windows rendering, printing and save dialogs are covered by the manual checklist.
