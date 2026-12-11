import { escapeText } from './financial.js';

export function settingsPage() {
    return `<section id="office-settings" class="page-card bb20">
        <p role="status" data-message></p>
        <div data-settings></div>
    </section>`;
}

export function initializeSettings() {
    const root = document.getElementById('office-settings');
    const panel = root.querySelector('[data-settings]');
    const message = root.querySelector('[data-message]');
    const e = escapeText;

    async function request(method, value) {
        const result = await window.busyBodyz[method](value);
        if (!result.success) throw Error(result.error || 'Unable to update settings.');
        return result;
    }

    function render(state) {
        panel.innerHTML = `
            <h3>Data profile</h3>
            <p><strong>${state.isTest ? 'Test profile' : 'Live profile'}</strong> · ${e(state.profile)}</p>
            <p>Invoice and report folder: ${e(state.business.invoiceFolder || 'Choose a folder in Invoices.')}</p>
            <h3>Backups</h3>
            <p>Backup folder: ${e(state.directory)}</p>
            <button type="button" data-action="folder">Choose backup folder</button>
            <button type="button" data-action="open">Open backup folder</button>
            <button type="button" data-action="backup" class="primary-btn">Back up now</button>
            <form class="bb20-item">
                <label>Automatic backups <select name="frequency">
                    ${['Off', 'Daily', 'Weekly'].map(value => `<option${state.frequency === value ? ' selected' : ''}>${value}</option>`).join('')}
                </select></label>
                <button type="submit">Save backup schedule</button>
                <p>Automatic backups run on launch and while the app is open.</p>
            </form>
            <p>Last backup: ${state.lastBackup ? e(new Date(state.lastBackup.createdAt).toLocaleString()) : 'None yet'}</p>
            ${state.lastBackup ? `<p>${e(state.lastBackup.file)}</p>` : ''}
            ${state.backupError ? `<p role="alert">Automatic backup failed. ${e(state.backupError)}</p>` : ''}
            <h3>Recovery</h3>
            <p>Backups include app records and settings. Save copies of exported PDFs and other external files separately.</p>
            ${state.recoveryResult ? `<p>${state.recoveryResult.wasTestReset ? 'Test reset complete.' : 'Recovery complete.'} Previous records saved to ${e(state.recoveryResult.before)}.</p>` : ''}
            ${state.restoreQueued ? '<p><strong>Recovery change queued.</strong> Close and reopen BusyBodyzOffice to apply it to this profile.</p>' :
                '<button type="button" data-action="restore">Restore from backup</button>'}
            ${state.isTest && !state.restoreQueued ? '<button type="button" data-action="reset">Reset test records</button>' : ''}`;
    }

    async function run(method, value, success) {
        const controls = [...panel.querySelectorAll('button, select')];
        controls.forEach(control => { control.disabled = true; });
        message.textContent = '';
        try {
            const state = await request(method, value);
            if (!root.isConnected || state.canceled) return;
            if (state.profile) render(state);
            message.textContent = success || '';
        } catch (error) {
            message.textContent = error.message;
        } finally {
            controls.forEach(control => { control.disabled = false; });
        }
    }

    const actions = {
        folder: ['chooseBackupFolder', 'Backup folder updated.'],
        open: ['openBackupFolder', ''],
        backup: ['createProfileBackup', 'Backup saved.'],
        restore: ['queueProfileRestore', 'Restore queued for the next launch.'],
        reset: ['queueTestProfileReset', 'Test reset queued for the next launch.']
    };
    panel.onclick = event => {
        const target = event.target.closest('[data-action]');
        if (!target) return;
        const [method, result] = actions[target.dataset.action];
        run(method, undefined, result);
    };
    panel.onsubmit = event => {
        event.preventDefault();
        run('setBackupFrequency', event.target.elements.frequency.value, 'Backup schedule saved.');
    };
    run('getBackupSettings');
}
