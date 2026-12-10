'use strict';

const finance = require('./financial');

const totals = () => ({ invoiced: 0, payments: 0, outstanding: 0, unbilled: 0, unbilledCount: 0,
    invoiceCount: 0, attended: 0, noShows: 0, lateCancellations: 0, otherOutcomes: 0, awaitingAttendance: 0,
    completedAppointments: 0 });
const sum = (rows, field) => rows.reduce((total, row) => total + row[field], 0);

function buildBusinessReport({ clients, invoices, appointments, from, to, clientId, today }) {
    const inPeriod = date => typeof date === 'string' && date >= from && date <= to;
    const matchesClient = id => clientId == null || id === clientId;
    const names = new Map(clients.map(client => [client.id, finance.clientName(client)]));
    const byClient = new Map();
    const months = new Map();
    const activity = new Map();
    const summary = totals();
    for (let date = from.slice(0, 7); date <= to.slice(0, 7);) {
        months.set(date, { month: date, invoiced: 0, payments: 0, attended: 0 });
        const [year, month] = date.split('-').map(Number);
        date = month === 12 ? String(year + 1).padStart(4, '0') + '-01' :
            date.slice(0, 5) + String(month + 1).padStart(2, '0');
        if (date.length !== 7) break;
    }

    function clientRow(id, fallback) {
        if (!byClient.has(id)) byClient.set(id, { id, name: names.get(id) || fallback || 'Unknown client', ...totals() });
        return byClient.get(id);
    }
    for (const invoice of invoices) {
        if (!matchesClient(invoice.clientId) || invoice.status === 'Draft') continue;
        const row = clientRow(invoice.clientId, invoice.clientName);
        if (invoice.status === 'Issued') {
            const date = invoice.issuedDate || invoice.date;
            if (inPeriod(date)) {
                row.invoiced += invoice.total;
                row.invoiceCount++;
                months.get(date.slice(0, 7)).invoiced += invoice.total;
            }
            row.outstanding += invoice.total - finance.netPaid(invoice);
        }
        for (const payment of invoice.payments) {
            if (!inPeriod(payment.date)) continue;
            row.payments += payment.amount;
            months.get(payment.date.slice(0, 7)).payments += payment.amount;
        }
    }
    for (const session of finance.unbilled(appointments, clients, invoices)) {
        if (!matchesClient(session.clientId) || !inPeriod(session.date)) continue;
        const row = clientRow(session.clientId, session.clientName);
        row.unbilled += session.item.amount;
        row.unbilledCount++;
    }

    for (const appointment of appointments) {
        if (!inPeriod(appointment.date)) continue;
        const participants = appointment.participants.filter(participant => matchesClient(participant.clientId));
        if (appointment.status === 'Completed' && (participants.length || clientId == null)) summary.completedAppointments++;
        const attendance = new Map((appointment.attendance || []).map(entry => [entry.clientId, entry]));
        for (const participant of participants) {
            const entry = attendance.get(participant.clientId);
            if (!entry && appointment.status !== 'Completed') continue;
            const row = clientRow(participant.clientId, participant.name);
            const service = entry || participant;
            const key = service.serviceId || service.serviceName || '';
            if (!activity.has(key)) activity.set(key, {
                service: service.serviceName || 'Unassigned service', attended: 0, noShows: 0,
                lateCancellations: 0, otherOutcomes: 0, awaitingAttendance: 0
            });
            const field = !entry ? 'awaitingAttendance' : ({
                Attended: 'attended', 'No-show': 'noShows', 'Late cancellation': 'lateCancellations'
            }[entry.outcome] || 'otherOutcomes');
            row[field]++;
            activity.get(key)[field]++;
            if (field === 'attended') months.get(appointment.date.slice(0, 7)).attended++;
        }
    }
    const clientRows = [...byClient.values()].filter(row => Object.keys(summary).some(field => row[field]))
        .sort((first, second) => first.name.localeCompare(second.name));
    for (const field of Object.keys(summary)) {
        if (field !== 'completedAppointments') summary[field] = sum(clientRows, field);
    }
    const todayAppointments = appointments.filter(row => row.date === today &&
        !['Cancelled', 'Rescheduled'].includes(row.status)).length;
    return {
        summary, clientRows, months: [...months.values()], services: [...activity.values()]
            .sort((first, second) => first.service.localeCompare(second.service)),
        clientOptions: clients.map(client => ({ id: client.id, name: finance.clientName(client) }))
            .sort((first, second) => first.name.localeCompare(second.name)),
        clientCount: clients.length, todayAppointments
    };
}

function businessReportCsv(report) {
    const amount = value => (value / 100).toFixed(2);
    const headers = ['Report range', report.from, report.to, 'Currency', 'CAD'];
    const summary = report.summary;
    const financeColumns = ['Invoiced incl. tax', 'Net payments', 'Current outstanding', 'Unbilled estimate before tax',
        'Unbilled sessions', 'Attended', 'No-shows', 'Late cancellations', 'Other recorded outcomes', 'Awaiting attendance'];
    const values = row => [amount(row.invoiced), amount(row.payments), amount(row.outstanding), amount(row.unbilled),
        row.unbilledCount, row.attended, row.noShows, row.lateCancellations, row.otherOutcomes, row.awaitingAttendance];
    const rows = [
        headers, ['Client filter', report.clientId != null ? report.clientOptions.find(client => client.id === report.clientId)?.name : 'All clients'], [],
        ['Totals', ...financeColumns], ['Selected period / current outstanding', ...values(summary)],
        ['Completed appointments', summary.completedAppointments], [],
        ['Month', 'Invoiced incl. tax', 'Net payments', 'Attended'],
        ...report.months.map(month => [month.month, amount(month.invoiced), amount(month.payments), month.attended]), [],
        ['Client', ...financeColumns],
        ...report.clientRows.map(row => [row.name, ...values(row)]), [],
        ['Service', 'Attended', 'No-shows', 'Late cancellations', 'Other recorded outcomes', 'Awaiting attendance'],
        ...report.services.map(row => [row.service, row.attended, row.noShows, row.lateCancellations, row.otherOutcomes, row.awaitingAttendance])
    ];
    function cell(value) {
        const text = String(value ?? '');
        const escaped = typeof value === 'string' && /^[\s]*[=+@-]/.test(text) &&
            !/^-\d+\.\d{2}$/.test(text) ? "'" + text : text;
        return '"' + escaped.replace(/"/g, '""') + '"';
    }
    return '\uFEFF' + rows.map(row => row.map(cell).join(',')).join('\r\n') + '\r\n';
}

module.exports = { buildBusinessReport, businessReportCsv };
