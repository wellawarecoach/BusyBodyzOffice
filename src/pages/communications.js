import { escapeText } from './financial.js';

export function communicationsPage() {
    return `<section id="communications" class="page-card bb20">
        <p>Copy a reminder to send in your usual app, then record it here after sending.</p>
        <div class="bb20-fields">
            <label>Reminder window <select data-days>
                <option value="1">Today</option><option value="7" selected>Next 7 days</option>
                <option value="14">Next 14 days</option><option value="30">Next 30 days</option>
            </select></label>
            <label>Type <select data-type><option value="">All types</option>
                <option>Appointment</option><option>Invoice</option></select></label>
            <label>Status <select data-filter><option value="">All reminders</option>
                <option value="pending" selected>Pending</option><option value="sent">Recorded as sent</option></select></label>
            <label>Search client or reminder <input data-search type="search"></label>
        </div>
        <button data-refresh type="button">Refresh reminders</button>
        <p role="status" data-status></p>
        <div data-compose></div>
        <section><h3>Reminder queue</h3><div data-queue></div></section>
        <details><summary>Sent history</summary><div data-history></div></details>
    </section>`;
}

export function initializeCommunications() {
    const e = escapeText;
    const root = document.getElementById('communications');
    const get = name => root.querySelector('[data-' + name + ']');
    const status = get('status');
    const compose = get('compose');
    const queue = get('queue');
    const history = get('history');
    const days = () => Number(get('days').value);
    let reminders = [];
    let request = 0;

    const requestApi = async (method, data) => {
        const result = await window.busyBodyz[method](data);
        if (!result.success) throw Error(result.error || 'Unable to complete the request.');
        return result;
    };

    function renderQueue() {
        const search = get('search').value.trim().toLowerCase();
        const type = get('type').value;
        const filter = get('filter').value;
        queue.innerHTML = reminders.map((row, index) => ({ row, index })).filter(({ row }) =>
            (!type || row.type === type) &&
            (!filter || Boolean(row.sentAt) === (filter === 'sent')) &&
            (row.clientName + ' ' + row.label).toLowerCase().includes(search)
        ).map(({ row, index }) => `
            <article class="bb20-item">
                <strong>${e(row.clientName)} · ${e(row.label)}</strong>
                <p>${e(row.type)} · ${e(row.date)} · ${row.sentAt ? 'Recorded as sent' : 'Pending'}</p>
                ${row.sentAt ? '' : `<button type="button" data-draft="${index}">Review reminder</button>`}
            </article>`).join('') || '<p>No reminders match these filters.</p>';
    }

    async function load(message = '') {
        const id = ++request;
        reminders = [];
        queue.replaceChildren();
        history.replaceChildren();
        compose.replaceChildren();
        status.textContent = 'Loading reminders…';
        try {
            const response = await requestApi('getCommunications', { days: days() });
            if (id !== request || !root.isConnected) return;
            reminders = response.reminders;
            renderQueue();
            history.innerHTML = response.history.map(entry => `
                <details class="bb20-item">
                    <summary>${e(entry.clientName)} · ${e(entry.label)} ·
                        ${e(new Date(entry.sentAt).toLocaleString())} · ${e(entry.channel)}</summary>
                    <p><strong>${e(entry.subject)}</strong></p>
                    <p class="communications-message">${e(entry.message)}</p>
                </details>`).join('') || '<p>No reminders recorded as sent.</p>';
            status.textContent = message;
        } catch (error) {
            if (id === request && root.isConnected) status.textContent = error.message;
        }
    }

    function openDraft(row) {
        const windowDays = days();
        const generation = request;
        compose.innerHTML = `<form class="bb20-item">
            <h3>Reminder for ${e(row.clientName)}</h3>
            <p>Email: ${e(row.recipient || 'None on file')} · Phone: ${e(row.phone || 'None on file')}</p>
            <label>Subject <input name="subject" maxlength="200" required value="${e(row.subject)}"></label>
            <label class="communications-draft">Message <textarea name="message" rows="7" maxlength="4000"
                required>${e(row.message)}</textarea></label>
            <button type="button" data-copy>Copy message</button>
            <label>Contact method <select name="channel" required><option>Email</option><option>Text</option>
                <option>Phone</option><option>Other</option></select></label>
            <label><input type="checkbox" name="confirmed" required> I already contacted this client</label>
            <button type="submit" class="primary-btn">Record as sent</button>
            <button type="button" data-close>Close</button>
            <p role="status" data-draft-status></p>
        </form>`;
        const form = compose.querySelector('form');
        const notice = form.querySelector('[data-draft-status]');
        form.querySelector('[data-close]').onclick = () => compose.replaceChildren();
        form.querySelector('[data-copy]').onclick = async () => {
            try {
                const text = form.elements.subject.value + '\n\n' + form.elements.message.value;
                await requestApi('copyReminder', { text });
                notice.textContent = 'Copied. Paste into the app you use to contact this client.';
            } catch (error) {
                notice.textContent = error.message;
            }
        };
        form.onsubmit = async event => {
            event.preventDefault();
            const submit = form.querySelector('[type=submit]');
            submit.disabled = true;
            const { subject, message, channel } = Object.fromEntries(new FormData(form));
            try {
                await requestApi('logReminder', { key: row.key, revision: row.revision, days: windowDays, subject, message, channel });
                if (root.isConnected && generation === request) await load('Reminder recorded as sent.');
            } catch (error) {
                notice.textContent = error.message;
                submit.disabled = false;
            }
        };
        compose.scrollIntoView({ block: 'nearest' });
        form.elements.subject.focus();
    }

    queue.onclick = event => {
        const target = event.target.closest('[data-draft]');
        if (target) openDraft(reminders[Number(target.dataset.draft)]);
    };
    get('days').onchange = () => load();
    get('refresh').onclick = () => load();
    get('filter').onchange = get('type').onchange = get('search').oninput = renderQueue;
    load();
}
