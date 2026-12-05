import { cad, escapeText, localDate } from './financial.js';

export function reportsPage() {
    const today = localDate();
    return `
        <section id="business-report" class="page-card bb20">
            <form class="bb20-fields">
                <label>From <input type="date" name="from" required value="${today.slice(0, 7)}-01"></label>
                <label>Through <input type="date" name="to" required value="${today}"></label>
                <label>Client <select name="clientId"><option value="">All clients</option></select></label>
                <div><button type="submit" class="primary-btn">Run report</button>
                    <button type="button" data-export disabled>Export CSV</button></div>
            </form>
            <p role="status" data-status></p>
            <div data-results></div>
        </section>`;
}

function table(title, columns, rows) {
    return `<section class="business-report-section">
        <h3>${title}</h3>
        ${rows.length ? `<div class="business-report-scroll" tabindex="0" role="region" aria-label="${title}">
        <table class="business-report-table">
            <thead><tr>${columns.map(label => `<th scope="col">${label}</th>`).join('')}</tr></thead>
            <tbody>${rows.map(row => `<tr><th scope="row">${escapeText(row[0])}</th>${
                row.slice(1).map(value => `<td>${escapeText(value)}</td>`).join('')}</tr>`).join('')}</tbody>
        </table></div>` : '<p>No activity matches these filters.</p>'}
    </section>`;
}

function renderReport(report) {
    const summary = report.summary;
    const attendance = row => [row.attended, row.noShows, row.lateCancellations, row.otherOutcomes, row.awaitingAttendance];
    return `
        <p><strong>${escapeText(report.from)} through ${escapeText(report.to)}</strong></p>
        <p>Issued invoice totals include tax. Net payments reflect payment dates and reversals.
            Outstanding shows today’s balance for the selected clients. Unbilled estimates exclude tax.</p>
        <p>${summary.completedAppointments} completed appointments · ${summary.attended} attended visits ·
            ${summary.awaitingAttendance} participant visits awaiting attendance</p>
        ${table('Monthly totals', ['Month', 'Invoiced', 'Net payments', 'Attended visits'],
            report.months.map(row => [row.month, cad(row.invoiced), cad(row.payments), row.attended]))}
        ${table('Billing by client', ['Client', 'Invoiced', 'Net payments', 'Current outstanding', 'Unbilled sessions', 'Unbilled estimate'],
            report.clientRows.map(row => [row.name, cad(row.invoiced), cad(row.payments), cad(row.outstanding),
                row.unbilledCount, cad(row.unbilled)])
                .concat([['Total', cad(summary.invoiced), cad(summary.payments), cad(summary.outstanding),
                    summary.unbilledCount, cad(summary.unbilled)]]))}
        ${table('Attendance by service', ['Service', 'Attended', 'No-shows', 'Late cancellations', 'Other outcomes', 'Awaiting attendance'],
            report.services.map(row => [row.service, ...attendance(row)]))}
        ${table('Attendance by client', ['Client', 'Attended', 'No-shows', 'Late cancellations', 'Other outcomes', 'Awaiting attendance'],
            report.clientRows.filter(row => attendance(row).some(Boolean)).map(row => [row.name, ...attendance(row)]))}`;
}

export function initializeBusinessReports() {
    const root = document.getElementById('business-report');
    const form = root.querySelector('form');
    const results = root.querySelector('[data-results]');
    const status = root.querySelector('[data-status]');
    const run = form.querySelector('[type=submit]');
    const exportButton = root.querySelector('[data-export]');
    let displayedFilters;
    let request = 0;

    async function load() {
        const id = ++request;
        const filters = Object.fromEntries(new FormData(form));
        status.textContent = 'Loading report…';
        exportButton.disabled = true;
        results.replaceChildren();
        try {
            const response = await window.busyBodyz.getBusinessReport(filters);
            if (id !== request || !root.isConnected) return;
            if (!response.success) throw Error(response.error || 'Report unavailable.');
            const report = response.report;
            const selection = form.elements.clientId;
            selection.innerHTML = '<option value="">All clients</option>' + report.clientOptions.map(client =>
                `<option value="${escapeText(client.id)}">${escapeText(client.name)}</option>`).join('');
            selection.value = filters.clientId;
            results.innerHTML = renderReport(report);
            displayedFilters = filters;
            exportButton.disabled = false;
            status.textContent = '';
        } catch (error) {
            if (root.isConnected && id === request) status.textContent = error.message;
        }
    }

    form.onsubmit = event => { event.preventDefault(); load(); };
    form.onchange = () => {
        request++;
        displayedFilters = null;
        exportButton.disabled = true;
        results.replaceChildren();
        status.textContent = 'Run the report to apply the selected filters.';
    };
    exportButton.onclick = async () => {
        const filters = displayedFilters;
        const id = request;
        exportButton.disabled = run.disabled = true;
        try {
            const result = await window.busyBodyz.exportBusinessReport(filters);
            if (!result.success) throw Error(result.error || 'Export failed.');
            if (id === request) status.textContent = result.canceled ? '' : 'Report saved to ' + result.filePath;
        } catch (error) {
            if (id === request) status.textContent = error.message;
        } finally {
            run.disabled = false;
            if (id === request) exportButton.disabled = false;
        }
    };
    load();
}
