export const escapeText = value => String(value ?? '').replace(/[&<>"']/g,
    char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
export const cad = cents => new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' }).format(cents / 100);
export const localDate = () => {
    const date = new Date();
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
        .map(value => String(value).padStart(2, '0')).join('-');
};

export function mountFinancialWorkspace(root, request, onGenerated) {
    const e = escapeText;
    root.innerHTML = `
        <h3>Financial Management</h3>
        <p data-totals></p>
        <p role="status" data-message></p>
        <form class="bb20-item">
            <div class="bb20-fields">
                <label>Billing action <select name="kind">
                    <option value="Session">Bill selected sessions</option>
                    <option value="Monthly">Bill monthly agreements</option>
                    <option value="Package">Purchase or renew a package</option>
                </select></label>
                <label>Client <select name="clientId"></select></label>
                <label>Invoice date <input type="date" name="date" value="${localDate()}" required></label>
                <label>Tax % (set as applicable) <input type="number" name="taxRate" value="0" step=".01" min="0" max="100" required></label>
            </div>
            <div data-options></div>
            <button class="primary-btn" disabled>Generate drafts for review</button>
        </form>
        <details><summary>Package balances and history</summary><div data-packages></div></details>
        <details><summary>Financial audit history</summary>
            <div class="bb20-fields">
                <label>Search audit <input type="search" data-search></label>
                <label>Audit month <input type="month" data-month></label>
            </div>
            <div data-audit></div>
        </details>`;
    const find = selector => root.querySelector(selector);
    const form = find('form');
    const fields = form.elements;
    const message = find('[data-message]');
    let data;
    let period = localDate().slice(0, 7);
    let busy = false;
    let startDate = localDate();

    function options() {
        const selected = fields.clientId.value;
        fields.clientId.innerHTML = '<option value="">' + (fields.kind.value === 'Session' ? 'All clients' : 'Choose a client') +
            '</option>' + data.clients.map(client => `<option value="${e(client.id)}">${e(client.name)}</option>`).join('');
        fields.clientId.value = selected;
        const client = data.clients.find(row => String(row.id) === selected);
        const panel = find('[data-options]');
        const submit = form.querySelector('button');
        submit.disabled = busy || fields.kind.value !== 'Session' && !client;
        if (fields.kind.value === 'Session') {
            const sessions = data.sessions.filter(session => !selected || String(session.clientId) === selected);
            panel.innerHTML = `<fieldset style="max-height:300px;overflow:auto"><legend>Unbilled chargeable sessions (${sessions.length})</legend>${
                sessions.map(session => `<label style="display:block"><input type="checkbox" name="keys" value="${e(session.key)}">
                    ${e(session.clientName)} · ${e(session.item.description)} · ${cad(session.item.amount)}</label>`).join('') ||
                '<p>No unbilled sessions match.</p>'}</fieldset>`;
            submit.disabled = busy || !sessions.length;
        } else if (fields.kind.value === 'Monthly') {
            panel.innerHTML = `<label>Billing month <input type="month" name="period" value="${e(period)}" required></label>`;
            fields.period.onchange = () => { period = fields.period.value; };
        } else {
            const packages = client?.packages.filter(assignment => assignment.status === 'Active') || [];
            panel.innerHTML = `<div class="bb20-fields">
                <label>Package agreement <select name="assignmentId" required><option value="">Choose a package</option>${
                    packages.map(assignment => `<option value="${e(assignment.id)}">${e(assignment.name)} · ${assignment.sessions} sessions ·
                        ${cad(Math.round(assignment.price * 100))}</option>`).join('')}</select></label>
                <label>Package start <input type="date" name="startDate" value="${e(startDate)}" required></label>
                </div><p>New sessions become available when the invoice is issued and fully paid.</p>`;
            fields.startDate.onchange = () => { startDate = fields.startDate.value; };
            submit.disabled = busy || !packages.length;
        }
    }

    function audit() {
        const month = find('[data-month]').value;
        const search = find('[data-search]').value.trim().toLowerCase();
        const rows = data.invoices.flatMap(invoice => (invoice.audit || []).map(entry => ({
            ...entry, number: invoice.number, clientName: invoice.clientName
        }))).concat(data.attendanceAudit);
        find('[data-audit]').innerHTML = rows
            .filter(entry => (!month || entry.timestamp.slice(0, 7) === month) &&
                [entry.clientName, entry.number, entry.action, entry.reason].join(' ').toLowerCase().includes(search))
            .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
            .map(entry => `<p>${e(new Date(entry.timestamp).toLocaleString())} · ${e(entry.clientName)} ·
                ${e(entry.number || entry.appointmentDate)} · ${e(entry.action)}${
                entry.amount == null ? '' : ' · ' + cad(entry.amount)}${
                entry.total == null ? '' : ' · ' + cad(entry.total)}${
                entry.before || entry.after ? ' · ' + (entry.before?.used || 0) + ' → ' + (entry.after?.used || 0) + ' used' : ''}${
                entry.reason ? ' · ' + e(entry.reason) : ''}</p>`).join('') || '<p>No audit entries match.</p>';
    }

    async function refresh() {
        try {
            data = await request('listFinances');
            const month = localDate().slice(0, 7);
            const issued = data.invoices.filter(invoice => invoice.status === 'Issued');
            const invoiced = issued.filter(invoice => (invoice.issuedDate || invoice.date).startsWith(month))
                .reduce((sum, invoice) => sum + invoice.total, 0);
            const payments = data.invoices.flatMap(invoice => invoice.payments);
            const received = payments.filter(payment => payment.date.startsWith(month))
                .reduce((sum, payment) => sum + payment.amount, 0);
            const outstanding = issued.reduce((sum, invoice) =>
                sum + invoice.total - invoice.payments.reduce((paid, payment) => paid + payment.amount, 0), 0);
            find('[data-totals]').textContent = `Invoiced this month ${cad(invoiced)} · Payments received this month (net) ${cad(received)} ·
                Outstanding ${cad(outstanding)} · Unbilled sessions ${data.sessions.length}`;
            find('[data-packages]').innerHTML = data.clients.flatMap(client => client.packages.map(assignment =>
                `<article class="bb20-item"><strong>${e(client.name)} · ${e(assignment.name)}</strong>
                    ${assignment.cycles.map(cycle => `<p>${e(cycle.label)} · ${e(cycle.date)} · ${cycle.used} used ·
                        ${cycle.eligible ? (cycle.capacity - cycle.used) + ' remaining' : e(cycle.status) + ' · unavailable'}</p>`).join('') ||
                    '<p>No package purchases recorded.</p>'}</article>`)).join('') || '<p>No package agreements.</p>';
            options();
            audit();
        } catch (error) {
            form.querySelector('button').disabled = true;
            message.textContent = error.message;
        }
    }

    fields.kind.onchange = fields.clientId.onchange = () => { if (data) options(); };
    find('[data-search]').oninput = find('[data-month]').oninput = () => { if (data) audit(); };
    form.onsubmit = async event => {
        event.preventDefault();
        if (busy) return;
        busy = true;
        const values = new FormData(form);
        const submit = form.querySelector('button');
        submit.disabled = true;
        try {
            const selected = data.clients.find(client => String(client.id) === fields.clientId.value);
            const result = await request('generateBillingDrafts', {
                ...Object.fromEntries(values), keys: values.getAll('keys'), clientId: selected?.id
            });
            busy = false;
            await onGenerated(result.invoices);
            message.textContent = `${result.invoices.length} draft(s) saved. Review each draft in Invoices & Payments before issuing.`;
        } catch (error) {
            message.textContent = error.message;
            busy = false;
            submit.disabled = false;
        }
    };
    return refresh;
}
