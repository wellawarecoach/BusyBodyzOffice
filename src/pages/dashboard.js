import { cad, escapeText } from './financial.js';

export function dashboardPage() {
    return `<section id="business-dashboard" class="page-card">
        <h3>Business Dashboard</h3>
        <p role="status" data-status>Loading dashboard…</p>
        <div class="cards" data-metrics></div>
        <button type="button" class="primary-btn" data-open-reports>Open Reports</button>
    </section>`;
}

export async function initializeBusinessDashboard(openReports) {
    const root = document.getElementById('business-dashboard');
    const status = root.querySelector('[data-status]');
    root.querySelector('[data-open-reports]').onclick = openReports;
    try {
        const result = await window.busyBodyz.getBusinessReport();
        if (!root.isConnected) return;
        if (!result.success) throw Error(result.error || 'Dashboard unavailable.');
        const { summary, clientCount, todayAppointments } = result.report;
        const cards = [
            ['Invoiced this month', cad(summary.invoiced)],
            ['Net payments this month', cad(summary.payments)],
            ['Current outstanding', cad(summary.outstanding)],
            ['Unbilled sessions this month', summary.unbilledCount],
            ['Attended visits this month', summary.attended],
            ['Visits awaiting attendance this month', summary.awaitingAttendance],
            ['Appointments today', todayAppointments],
            ['Client profiles', clientCount]
        ];
        root.querySelector('[data-metrics]').innerHTML = cards.map(([label, value]) =>
            `<div class="card"><h3>${label}</h3><p><strong>${escapeText(value)}</strong></p></div>`).join('');
        status.textContent = '';
    } catch (error) {
        if (root.isConnected) status.textContent = error.message;
    }
}
