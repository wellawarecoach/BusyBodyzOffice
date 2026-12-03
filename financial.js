'use strict';

const netPaid = invoice => invoice.payments.reduce((sum, payment) => sum + payment.amount, 0);
const live = invoices => invoices.filter(invoice => invoice.status !== 'Voided');
const clientName = client => [client.firstName, client.lastName].filter(Boolean).join(' ');
const sessionKey = (appointmentId, clientId) => JSON.stringify([appointmentId, clientId]);

function sessionLinks(invoices) {
    return new Set(live(invoices).flatMap(invoice => invoice.items
        .filter(item => item.appointmentId)
        .map(item => sessionKey(item.appointmentId, invoice.clientId))));
}

function unbilled(appointments, clients, invoices) {
    const linked = sessionLinks(invoices);
    return appointments.flatMap(appointment => (appointment.attendance || []).flatMap(entry => {
        const key = sessionKey(appointment.id, entry.clientId);
        if (!entry.chargeable || linked.has(key)) return [];
        const client = clients.find(row => row.id === entry.clientId);
        const assignment = client?.serviceAssignments?.find(row => row.id === entry.assignmentId);
        const unit = entry.billingUnit ?? assignment?.unit;
        const price = entry.agreedPrice ?? assignment?.price;
        const minutes = appointment.duration;
        if (!client || !assignment || !['Session', 'Hourly'].includes(unit) ||
            !Number.isFinite(price) || price < 0 || !Number.isInteger(minutes) || minutes <= 0) return [];
        const qty = unit === 'Hourly' ? minutes / 60 : 1;
        const rate = Math.round(price * 100);
        return [{
            key, clientId: client.id, clientName: clientName(client), date: appointment.date,
            item: {
                description: `${entry.serviceName || assignment.name} — ${appointment.date} (${appointment.title})` +
                    (unit === 'Hourly' ? ` · ${minutes} minutes` : ''),
                appointmentId: appointment.id, assignmentId: assignment.id, serviceId: assignment.serviceId,
                qty, rate, amount: Math.round(qty * rate)
            }
        }];
    }));
}

function coveredMonths(client, period) {
    return (client.serviceAssignments || []).filter(assignment =>
        assignment.unit === 'Monthly' &&
        assignment.startDate <= period + '-31' &&
        (assignment.status === 'Active' || (assignment.endDate && assignment.endDate >= period + '-01')));
}

function packageUsage(appointments, clientId, assignmentId, cycleId) {
    return appointments.flatMap(row => row.attendance || []).filter(entry =>
        entry.clientId === clientId && entry.assignmentId === assignmentId &&
        (entry.packageCycleId || null) === cycleId).reduce((sum, entry) => sum + (entry.used || 0), 0);
}

function packageCycles(invoices, appointments, client, assignment) {
    const cycles = assignment.packageLedgerRequired ? [] : [{
        id: null, date: assignment.startDate, capacity: assignment.sessions, eligible: true,
        label: 'Existing package'
    }];
    for (const invoice of invoices) {
        if (invoice.clientId !== client.id || invoice.packagePurchase?.assignmentId !== assignment.id) continue;
        cycles.push({
            id: invoice.id, date: invoice.packagePurchase.startDate,
            capacity: invoice.packagePurchase.capacity, label: invoice.number, status: invoice.status,
            eligible: invoice.status === 'Issued' && netPaid(invoice) === invoice.total
        });
    }
    return cycles.map(cycle => ({
        ...cycle, used: packageUsage(appointments, client.id, assignment.id, cycle.id)
    }));
}

function audit(invoice, action, details = {}) {
    (invoice.audit ||= []).push({ timestamp: new Date().toISOString(), action, ...details });
}

module.exports = { netPaid, live, clientName, sessionKey, sessionLinks, unbilled,
    coveredMonths, packageUsage, packageCycles, audit };
