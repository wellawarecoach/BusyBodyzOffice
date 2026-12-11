'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');

const files = [
    'busybodyz-clients.json',
    'busybodyz-settings.json',
    'busybodyz-assessment-templates.json',
    'busybodyz-services.json',
    'busybodyz-invoices.json',
    'busybodyz-appointments.json',
    'busybodyz-communications.json'
];
const format = 'BusyBodyzOffice profile backup';
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

function atomicWrite(file, text) {
    const temporary = file + '.' + randomUUID() + '.tmp';
    try {
        fs.writeFileSync(temporary, text, { encoding: 'utf8', flag: 'wx', mode: 0o600 });
        fs.renameSync(temporary, file);
    } finally {
        fs.rmSync(temporary, { force: true });
    }
}

function readProfileFile(file) {
    let stat;
    try { stat = fs.lstatSync(file); }
    catch (error) {
        if (error.code === 'ENOENT') return null;
        throw error;
    }
    if (!stat.isFile()) throw Error('Expected a regular app data file: ' + path.basename(file));
    return fs.readFileSync(file, 'utf8');
}

function capture(profile) {
    const contents = Object.fromEntries(files.map(name => [name, readProfileFile(path.join(profile, name))]));
    return createSnapshot(contents);
}

function createSnapshot(contents) {
    return { format, version: 1, createdAt: new Date().toISOString(), contents, checksum: hash(contents) };
}

function validateBackup(snapshot) {
    const contents = snapshot?.contents;
    if (snapshot?.format !== format || snapshot.version !== 1 ||
        typeof snapshot.createdAt !== 'string' || !Number.isFinite(Date.parse(snapshot.createdAt)) ||
        !contents || typeof contents !== 'object' || Object.keys(contents).length !== files.length ||
        files.some(name => !Object.hasOwn(contents, name)) || hash(contents) !== snapshot.checksum) {
        throw Error('This file is not an intact BusyBodyzOffice backup.');
    }
    for (const name of files) {
        if (contents[name] === null) continue;
        if (typeof contents[name] !== 'string') throw Error('Invalid backup data for ' + name);
        let data;
        try { data = JSON.parse(contents[name]); }
        catch { throw Error('Invalid JSON in backup: ' + name); }
        const valid = name === 'busybodyz-settings.json'
            ? data && typeof data === 'object' && !Array.isArray(data)
            : Array.isArray(data);
        if (!valid) throw Error('Unexpected data in backup: ' + name);
    }
    return snapshot;
}

function createBackup(profile, directory, kind = 'manual') {
    const snapshot = validateBackup(capture(profile));
    fs.mkdirSync(directory, { recursive: true });
    const file = path.join(directory, `BusyBodyzOffice-${kind}-${snapshot.createdAt.replace(/[:.]/g, '-')}-${randomUUID()}.bbbackup`);
    atomicWrite(file, JSON.stringify(snapshot));
    return { file, createdAt: snapshot.createdAt };
}

const journalPath = profile => path.join(profile, 'busybodyz-restore-pending.json');
const defaultBackupFolder = profile => path.join(profile, 'Backups');

function pendingRestore(profile) {
    const text = readProfileFile(journalPath(profile));
    return text === null ? null : JSON.parse(text);
}

function queueRestore(profile, snapshot) {
    validateBackup(snapshot);
    if (pendingRestore(profile)) throw Error('A restore is already queued for the next launch.');
    atomicWrite(journalPath(profile), JSON.stringify({ id: randomUUID(), snapshot }));
}

function queueTestReset(profile) {
    if (pendingRestore(profile)) throw Error('A restore or reset is already queued for the next launch.');
    const snapshot = createSnapshot(Object.fromEntries(files.map(name => [name, null])));
    atomicWrite(journalPath(profile), JSON.stringify({ id: randomUUID(), snapshot, testResetProfile: profile }));
}

function applyPendingRestore(profile, { isTest = false } = {}) {
    const pending = pendingRestore(profile);
    if (!pending) return null;
    const { id, snapshot, testResetProfile } = pending;
    if (testResetProfile !== undefined && (!isTest || testResetProfile !== profile)) {
        throw Error('The queued reset belongs to a different test profile.');
    }
    if (typeof id !== 'string' || !/^[a-f0-9-]{36}$/.test(id)) throw Error('Invalid restore journal.');
    validateBackup(snapshot);
    const directory = defaultBackupFolder(profile);
    fs.mkdirSync(directory, { recursive: true });
    const before = path.join(directory, 'BusyBodyzOffice-before-restore-' + id + '.bbbackup');
    // Preserve the original file text even when recovery is needed because current JSON is damaged.
    // The journal remains until all files are applied, so a retry uses this same checkpoint.
    if (readProfileFile(before) === null) atomicWrite(before, JSON.stringify(capture(profile)));
    for (const name of files) {
        const target = path.join(profile, name);
        if (snapshot.contents[name] === null) fs.rmSync(target, { force: true });
        else atomicWrite(target, snapshot.contents[name]);
    }
    fs.unlinkSync(journalPath(profile));
    return { before, wasTestReset: testResetProfile !== undefined };
}

function readBackup(file) {
    const text = readProfileFile(file);
    if (text === null) throw Error('Backup file not found.');
    return validateBackup(JSON.parse(text));
}

function autoBackupDue(frequency, lastAutomaticAt, now = Date.now()) {
    const days = { Daily: 1, Weekly: 7 }[frequency];
    if (!days) return false;
    const last = Date.parse(lastAutomaticAt);
    return !Number.isFinite(last) || now - last >= days * 86400000;
}

function backupPreferences(profile, changes) {
    const file = path.join(profile, 'busybodyz-backup-preferences.json');
    const text = readProfileFile(file);
    const saved = text === null ? null : JSON.parse(text);
    const defaults = { profile, directory: defaultBackupFolder(profile), frequency: 'Off', lastAutomaticAt: null,
        lastBackup: null };
    const preferences = saved?.profile === profile ? { ...defaults, ...saved } : defaults;
    if (!changes) return preferences;
    const next = { ...preferences, ...changes, profile };
    if (!path.isAbsolute(next.directory) || !['Off', 'Daily', 'Weekly'].includes(next.frequency)) {
        throw Error('Invalid backup preferences.');
    }
    atomicWrite(file, JSON.stringify(next));
    return next;
}

module.exports = { createBackup, defaultBackupFolder, pendingRestore, queueRestore, queueTestReset, applyPendingRestore, readBackup,
    autoBackupDue, backupPreferences };
