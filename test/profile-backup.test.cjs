'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const backup = require('../profile-backup');

function profiles(t) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bb28-'));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    const live = path.join(root, 'live');
    const testProfile = path.join(root, 'test');
    fs.mkdirSync(live);
    fs.mkdirSync(testProfile);
    return { live, testProfile };
}

const write = (profile, file, value) => fs.writeFileSync(path.join(profile, file), JSON.stringify(value));
const load = (profile, file) => JSON.parse(fs.readFileSync(path.join(profile, file), 'utf8'));

test('backup captures the application data and rejects modified snapshots', t => {
    const { live } = profiles(t);
    write(live, 'busybodyz-clients.json', [{ id: 'a', name: 'Test client' }]);
    write(live, 'busybodyz-settings.json', { invoiceFolder: 'PDF location' });
    write(live, 'busybodyz-communications.json', [{ key: 'one' }]);
    fs.writeFileSync(path.join(live, 'external-report.pdf'), 'unmanaged PDF');
    const { file } = backup.createBackup(live, backup.defaultBackupFolder(live));
    const snapshot = backup.readBackup(file);
    assert.equal(JSON.parse(snapshot.contents['busybodyz-clients.json'])[0].id, 'a');
    assert.equal(JSON.parse(snapshot.contents['busybodyz-communications.json'])[0].key, 'one');
    assert.equal(snapshot.contents['busybodyz-invoices.json'], null);
    assert(!Object.hasOwn(snapshot.contents, 'external-report.pdf'));
    snapshot.contents['busybodyz-clients.json'] = '[]';
    fs.writeFileSync(file, JSON.stringify(snapshot));
    assert.throws(() => backup.readBackup(file), /intact/);
    assert.equal(load(live, 'busybodyz-clients.json').length, 1);
});

test('queued recovery restores only app data and preserves the previous profile copy', t => {
    const { live, testProfile } = profiles(t);
    write(live, 'busybodyz-clients.json', [{ id: 'a' }]);
    const { file } = backup.createBackup(live, backup.defaultBackupFolder(live));
    write(testProfile, 'busybodyz-clients.json', [{ id: 'b' }]);
    write(testProfile, 'busybodyz-invoices.json', [{ id: 'new-invoice' }]);
    write(testProfile, 'other.json', { keep: true });
    backup.queueRestore(testProfile, backup.readBackup(file));
    assert.equal(load(testProfile, 'busybodyz-clients.json')[0].id, 'b');
    assert.throws(() => backup.queueRestore(testProfile, backup.readBackup(file)), /already queued/);
    const result = backup.applyPendingRestore(testProfile);
    assert.equal(load(testProfile, 'busybodyz-clients.json')[0].id, 'a');
    assert.equal(fs.existsSync(path.join(testProfile, 'busybodyz-invoices.json')), false);
    assert.equal(load(testProfile, 'other.json').keep, true);
    assert.equal(backup.pendingRestore(testProfile), null);
    assert.equal(JSON.parse(backup.readBackup(result.before).contents['busybodyz-invoices.json'])[0].id, 'new-invoice');
});

test('interrupted recovery retries with the same original checkpoint', t => {
    const { live, testProfile } = profiles(t);
    write(live, 'busybodyz-clients.json', [{ id: 'new-client' }]);
    write(live, 'busybodyz-invoices.json', [{ id: 'new-invoice' }]);
    write(testProfile, 'busybodyz-clients.json', [{ id: 'original-client' }]);
    write(testProfile, 'busybodyz-invoices.json', [{ id: 'original-invoice' }]);
    const { file } = backup.createBackup(live, backup.defaultBackupFolder(live));
    backup.queueRestore(testProfile, backup.readBackup(file));
    const rename = fs.renameSync;
    fs.renameSync = (from, to) => {
        if (to === path.join(testProfile, 'busybodyz-invoices.json')) throw Error('simulated lock');
        return rename(from, to);
    };
    try { assert.throws(() => backup.applyPendingRestore(testProfile), /simulated lock/); }
    finally { fs.renameSync = rename; }
    assert(backup.pendingRestore(testProfile));
    const result = backup.applyPendingRestore(testProfile);
    const before = backup.readBackup(result.before);
    assert.equal(JSON.parse(before.contents['busybodyz-clients.json'])[0].id, 'original-client');
    assert.equal(load(testProfile, 'busybodyz-invoices.json')[0].id, 'new-invoice');
    assert.equal(backup.pendingRestore(testProfile), null);
});

test('a copied profile never inherits the live backup location or schedule', t => {
    const { live, testProfile } = profiles(t);
    backup.backupPreferences(live, { directory: path.join(live, 'custom'), frequency: 'Daily',
        lastAutomaticAt: '2026-12-10T09:00:00.000Z' });
    const file = 'busybodyz-backup-preferences.json';
    fs.copyFileSync(path.join(live, file), path.join(testProfile, file));
    const preferences = backup.backupPreferences(testProfile);
    assert.equal(preferences.frequency, 'Off');
    assert.equal(preferences.directory, backup.defaultBackupFolder(testProfile));
    assert.equal(backup.autoBackupDue('Daily', '2026-12-10T09:00:00.000Z', Date.parse('2026-12-11T09:00Z')), true);
    assert.equal(backup.autoBackupDue('Weekly', '2026-12-10T09:00:00.000Z', Date.parse('2026-12-11T09:00Z')), false);
    assert.equal(backup.autoBackupDue('Off', null), false);
});

test('test reset cannot apply to live or other test profiles and keeps recovery records', t => {
    const { live, testProfile } = profiles(t);
    write(live, 'busybodyz-clients.json', [{ id: 'live' }]);
    write(testProfile, 'busybodyz-clients.json', [{ id: 'test' }]);
    write(testProfile, 'busybodyz-communications.json', [{ key: 'sent' }]);
    backup.backupPreferences(testProfile, { frequency: 'Daily' });
    backup.queueTestReset(testProfile);
    assert.throws(() => backup.applyPendingRestore(testProfile), /different test profile/);
    assert.equal(load(testProfile, 'busybodyz-clients.json')[0].id, 'test');
    const journal = 'busybodyz-restore-pending.json';
    fs.copyFileSync(path.join(testProfile, journal), path.join(live, journal));
    assert.throws(() => backup.applyPendingRestore(live, { isTest: true }), /different test profile/);
    assert.equal(load(live, 'busybodyz-clients.json')[0].id, 'live');
    const result = backup.applyPendingRestore(testProfile, { isTest: true });
    assert.equal(result.wasTestReset, true);
    assert.equal(fs.existsSync(path.join(testProfile, 'busybodyz-clients.json')), false);
    assert.equal(backup.backupPreferences(testProfile).frequency, 'Daily');
    const snapshot = backup.readBackup(result.before);
    assert.equal(JSON.parse(snapshot.contents['busybodyz-communications.json'])[0].key, 'sent');
    backup.queueRestore(testProfile, snapshot);
    assert.equal(backup.applyPendingRestore(testProfile, { isTest: true }).wasTestReset, false);
    assert.equal(load(testProfile, 'busybodyz-clients.json')[0].id, 'test');
});

test('test profile validation rejects live paths, nested folders, and directory aliases', t => {
    const { separateTestProfile } = require('../profile-path');
    const { live, testProfile } = profiles(t);
    assert.equal(separateTestProfile(testProfile, live), fs.realpathSync.native(testProfile));
    assert.throws(() => separateTestProfile('relative', live), /absolute path/);
    assert.throws(() => separateTestProfile(live, live), /separate/);
    assert.throws(() => separateTestProfile(path.dirname(live), live), /separate/);
    assert.throws(() => separateTestProfile(path.join(live, 'child'), live), /separate/);
    const alias = path.join(testProfile, 'live-link');
    fs.symlinkSync(live, alias, process.platform === 'win32' ? 'junction' : 'dir');
    assert.throws(() => separateTestProfile(alias, live), /separate/);
    assert.throws(() => separateTestProfile(path.join(alias, 'new-child'), live), /separate/);
});
