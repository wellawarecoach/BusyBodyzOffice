'use strict';

const { clientName, netPaid } = require('./financial');
const { createHash } = require('node:crypto');

function reminderKey(type, sourceId, clientId) {
    return JSON.stringify([type, sourceId, clientId]);
}

function buildReminders({ appointments, invoices, clients, history, today, through, nowTime }) {
    const reminders = [];
    const byClient = new Map(clients.map(client => [client.id, client]));
    const latestByKey = new Map(history.map(entry => [entry.key, entry]));
    const cad = cents => new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' }).format(cents / 100);

    function add(type, sourceId, clientId, date, label, subject, message) {
        const client = byClient.get(clientId);
        if (!client) return;
        const key = reminderKey(type, sourceId, clientId);
        const recipient = String(client.email || '').trim();
        const phone = String(client.phone || '').trim();
        const revision = createHash('sha256').update(JSON.stringify([recipient, phone, subject, message])).digest('hex');
        const previous = latestByKey.get(key);
        reminders.push({ key, revision, type, clientId, clientName: clientName(client), date, label, recipient, phone,
            subject, message, sentAt: previous?.revision === revision ? previous.sentAt : null });
    }

    for (const appointment of appointments) {
        const { date, start, title, location, participants } = appointment;
        if (appointment.status !== 'Scheduled' || date < today || date > through ||
            (date === today && start < nowTime)) continue;
        for (const { clientId } of participants) {
            const client = byClient.get(clientId);
            if (!client) continue;
            const place = location ? ' at ' + location : '';
            add('Appointment', appointment.id, clientId, date, title, 'Reminder: ' + title,
                `Hi ${client.firstName || 'there'},\n\nThis is a reminder about your ${title} appointment on ${date} at ${start}${place}. Please let me know if you need to make a change.\n\nBusyBodyz`);
        }
    }
    for (const invoice of invoices) {
        if (invoice.status !== 'Issued' || !invoice.due || invoice.due > through) continue;
        const balance = invoice.total - netPaid(invoice);
        if (balance <= 0) continue;
        const client = byClient.get(invoice.clientId);
        if (!client) continue;
        const due = invoice.due < today ? 'was due' : 'is due';
        add('Invoice', invoice.id, invoice.clientId, invoice.due, 'Invoice #' + invoice.number,
            'Payment reminder for invoice #' + invoice.number,
            `Hi ${client.firstName || 'there'},\n\nA quick reminder that invoice #${invoice.number} ${due} on ${invoice.due}. The outstanding balance is ${cad(balance)} CAD. If you’ve already sent payment, thank you.\n\nBusyBodyz`);
    }
    return reminders.sort((a, b) => a.date.localeCompare(b.date) || a.clientName.localeCompare(b.clientName));
}

module.exports = { buildReminders };
