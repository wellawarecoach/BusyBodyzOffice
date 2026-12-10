const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createRequire } = require('node:module');
const { runInNewContext } = require('node:vm');
const { test } = require('node:test');

const main = path.resolve(__dirname, '../main.js');
const readMain = fs.readFileSync(main, 'utf8');
const requireMain = createRequire(main);
const date = '2026-12-15';
const assignment = (id, unit, price, sessions) => ({
    id, unit, price, sessions, name: id, serviceId: 'catalogue-' + id, status: 'Active', startDate: '2026-10-01'
});
const alice = { id: 'alice', firstName: 'Alice', serviceAssignments: [
    assignment('hour', 'Hourly', 120.01), assignment('month', 'Monthly', 525.50),
    { ...assignment('package', 'Package', 250, 1), packageLedgerRequired: true },
    assignment('legacy', 'Package', 300, 2)
] };
const bob = { id: 'bob', firstName: 'Bob', serviceAssignments: [assignment('session', 'Session', 60)] };

function context(t) {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'bb25-fixture-'));
    t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
    const handlers = new Map();
    let pdfHtml;
    const pdfFile = path.join(folder, 'test.pdf');
    const app = { getPath: () => folder, requestSingleInstanceLock: () => true, whenReady: () => ({ then() {} }), on() {} };
    const electron = {
        app,
        ipcMain: { handle(channel, handler) { assert(!handlers.has(channel)); handlers.set(channel, handler); } },
        dialog: { async showSaveDialog() { return { filePath: pdfFile }; } },
        BrowserWindow: class {
            async loadURL(url) { pdfHtml = decodeURIComponent(url.split(',')[1]); }
            webContents = { async printToPDF() { return Buffer.from('stub-pdf'); } };
            isDestroyed() { return false; }
            destroy() {}
        }
    };
    const load = () => {
        handlers.clear();
        runInNewContext(readMain, {
            require: specifier => specifier === 'electron' ? electron : requireMain(specifier),
            process: { env: {}, platform: process.platform }, console, __dirname: path.dirname(main)
        });
    };
    const file = name => path.join(folder, 'busybodyz-' + name + '.json');
    const write = (name, data) => fs.writeFileSync(file(name), JSON.stringify(data));
    const read = name => JSON.parse(fs.readFileSync(file(name), 'utf8'));
    const call = (channel, data) => {
        assert(handlers.has(channel), channel);
        return handlers.get(channel)({}, data);
    };
    const ok = (channel, data) => {
        const result = call(channel, data);
        assert(result.success, result.error);
        return result;
    };
    const reject = (channel, data, pattern) => {
        const result = call(channel, data);
        assert.equal(result.success, false);
        assert.match(result.error, pattern);
    };
    write('clients', [alice, bob]);
    write('services', [{ ...assignment('hour', 'Hourly', 999), id: 'catalogue-hour' }]);
    load();

    const appointment = (participants, options = {}) => ok('bb23-save', {
        title: 'Training', date, start: '09:00', duration: 45, status: 'Completed',
        type: participants.length === 1 ? 'Private' : 'Semi-private',
        clientIds: participants.map(([id]) => id), assignments: Object.fromEntries(participants), ...options
    }).appointments.at(-1);
    const attend = (appointment, options = {}) => ({
        id: appointment.id, entries: appointment.participants.map(participant => ({
            clientId: participant.clientId, assignmentId: participant.assignmentId, outcome: 'Attended',
            chargeable: true, ...options[participant.clientId]
        }))
    });
    const save = (invoice, updates = {}) => ({
        ...invoice, items: Array.from(invoice.items, item => ({ ...item, rate: item.rate / 100 })),
        discount: invoice.discount / 100, ...updates
    });
    const generate = (kind, options) => ok('bb25-generate', { kind, date, taxRate: 0, ...options }).invoices;
    return { read, write, load, call, ok, reject, appointment, attend, save, generate, pdfHtml: () => pdfHtml };
}

test('group attendance bills per participant at agreed rates and exact minutes', t => {
    const c = context(t);
    const app = c.appointment([['alice', 'hour'], ['bob', 'session']], { type: 'Group' });
    c.ok('bb24-attendance', c.attend(app));
    const clients = c.read('clients');
    clients[0].serviceAssignments[0].price = 200;
    c.write('clients', clients);
    const sessions = c.ok('bb25-list').sessions;
    assert.equal(sessions.length, 2);
    const keys = Array.from(sessions, session => session.key);
    const drafts = c.generate('Session', { keys, taxRate: 13 });
    assert.equal(drafts[0].status, 'Draft');
    assert.equal(drafts[0].items[0].rate, 12001);
    assert.equal(drafts[0].items[0].qty, .75);
    assert.equal(drafts[0].subtotal, 9001);
    assert.equal(drafts[0].total, 10171);
    assert.equal(drafts[1].subtotal, 6000);
    assert.equal(c.ok('bb25-list').sessions.length, 0);
    c.reject('bb25-generate', { kind: 'Session', date, taxRate: 0, keys }, /no longer available/);
    assert.equal(c.read('invoices').length, 2);
});

test('draft edits preserve billing lines and void releases only the eligible participant', async t => {
    const c = context(t);
    const app = c.appointment([['alice', 'hour'], ['bob', 'session']]);
    c.ok('bb24-attendance', c.attend(app));
    const [aliceDraft, bobDraft] = c.generate('Session', {
        keys: Array.from(c.ok('bb25-list').sessions, session => session.key)
    });
    const edited = c.save(aliceDraft, { notes: 'Reviewed', discount: 2 });
    edited.items[0].rate = 1;
    edited.items[0].appointmentId = 'other';
    const updated = c.ok('bb21-save', edited).invoice;
    assert.equal(updated.items[0].rate, 12001);
    assert.equal(updated.items[0].appointmentId, app.id);
    assert.equal(updated.notes, 'Reviewed');
    c.reject('bb21-save', c.save(updated, { items: [{ description: 'Unlinked', rate: 10, qty: 1 }] }), /Keep every linked/);
    c.reject('bb24-attendance', c.attend(app, { alice: { chargeable: false } }), /linked to an invoice/);
    c.reject('bb23-save', {
        ...app, duration: 60, clientIds: ['alice', 'bob'], assignments: { alice: 'hour', bob: 'session' }
    }, /Duration is protected/);
    c.ok('bb25-void', { id: aliceDraft.id, reason: 'Review error' });
    c.load();
    assert.equal(c.ok('bb25-list').sessions.length, 1);
    assert.equal(c.ok('bb25-list').sessions[0].clientId, 'alice');
    assert.equal(c.read('invoices').find(invoice => invoice.id === bobDraft.id).status, 'Draft');
    assert((await c.call('bb21-pdf', aliceDraft.id)).success);
    assert.match(c.pdfHtml(), /VOIDED Invoice/);
    assert.match(c.pdfHtml(), /Balance: \$0\.00/);
    c.ok('bb24-attendance', c.attend(app, { alice: { chargeable: false } }));
    assert.equal(c.ok('bb25-list').sessions.length, 0);
});

test('monthly agreements generate one invoice per client and period and exclude attendance', t => {
    const c = context(t);
    const app = c.appointment([['alice', 'month']]);
    c.ok('bb24-attendance', c.attend(app));
    assert.equal(c.ok('bb25-list').sessions.length, 0);
    const inputs = { clientId: 'alice', period: '2026-12' };
    const [invoice] = c.generate('Monthly', inputs);
    assert.equal(invoice.total, 52550);
    c.reject('bb25-generate', { ...inputs, kind: 'Monthly', date, taxRate: 0 }, /already exists/);
    c.reject('bb24-attendance', c.attend(app, { alice: { chargeable: false } }), /monthly invoice/);
    assert.equal(c.generate('Monthly', { ...inputs, period: '2026-11' }).length, 1);
    c.reject('bb25-generate', { ...inputs, kind: 'Monthly', period: '2026-09', date, taxRate: 0 }, /No monthly agreements/);
    c.ok('bb25-void', { id: invoice.id, reason: 'Reissue period' });
    assert.equal(c.generate('Monthly', inputs).length, 1);
});

test('package purchases activate when fully paid, renew independently, and block invalid reversals', t => {
    const c = context(t);
    const app = c.appointment([['alice', 'package']]);
    c.reject('bb24-attendance', c.attend(app), /no paid package/);
    const inputs = { clientId: 'alice', assignmentId: 'package', startDate: '2026-12-01' };
    const [purchase] = c.generate('Package', inputs);
    c.reject('bb25-generate', { ...inputs, kind: 'Package', date, taxRate: 0 }, /already has a purchase/);
    c.ok('bb21-save', c.save(purchase, { issue: true }));
    c.reject('bb24-attendance', c.attend(app), /no paid package/);
    const payment = c.ok('bb21-payment', { id: purchase.id, date, amount: 250 }).invoice.payments[0];
    c.ok('bb24-attendance', c.attend(app));
    c.ok('bb24-attendance', c.attend(app));
    assert.equal(c.ok('bb25-list').sessions.length, 0);
    const next = c.appointment([['alice', 'package']], { date: '2026-12-16' });
    c.reject('bb24-attendance', c.attend(next), /Package exhausted/);
    c.reject('bb25-adjust-payment', { id: purchase.id, paymentId: payment.id, date, reason: 'Refund', mode: 'Reversal' },
        /used prepaid package/);
    const [renewal] = c.generate('Package', { ...inputs, startDate: '2026-12-16' });
    c.ok('bb21-save', c.save(renewal, { issue: true }));
    c.ok('bb21-payment', { id: renewal.id, date, amount: 250 });
    c.ok('bb24-attendance', c.attend(next));
    const cycles = c.ok('bb24-history', 'alice').packages.find(row => row.id === 'package').cycles;
    assert.deepEqual(Array.from(cycles, cycle => [cycle.id, cycle.used, cycle.capacity]), [[purchase.id, 1, 1], [renewal.id, 1, 1]]);
    assert.equal(c.ok('bb25-list').attendanceAudit.length, 2);
});

test('legacy packages keep historical usage and never enter the unbilled queue', t => {
    const c = context(t);
    const app = c.appointment([['alice', 'legacy']]);
    c.ok('bb24-attendance', c.attend(app));
    const calendar = c.read('appointments');
    delete calendar[0].attendance[0].packageCycleId;
    delete calendar[0].attendance[0].billingUnit;
    c.write('appointments', calendar);
    const cycle = c.ok('bb24-history', 'alice').packages.find(row => row.id === 'legacy').cycles[0];
    assert.equal(cycle.used, 1);
    assert.equal(cycle.capacity, 2);
    assert.equal(c.ok('bb25-list').sessions.length, 0);
});

test('manual invoices, payments, correction and reversal retain transaction history', async t => {
    const c = context(t);
    const draft = c.ok('bb21-save', {
        clientId: 'bob', number: 'Manual-01', date, due: date, items: [{ description: 'Additional item', qty: 2, rate: 50 }],
        taxRate: 13, discount: 10
    }).invoice;
    assert.equal(draft.total, 10170);
    c.reject('bb21-payment', { id: draft.id, date, amount: 50 }, /Issue invoice first/);
    c.ok('bb21-save', c.save(draft, { issue: true }));
    const input = { id: draft.id, date, amount: 60, requestId: 'single-operation' };
    const payment = c.ok('bb21-payment', input).invoice.payments[0];
    assert.equal(c.ok('bb21-payment', input).invoice.payments.length, 1);
    c.reject('bb25-void', { id: draft.id, reason: 'Duplicate' }, /Reverse recorded payments/);
    const adjustment = { id: draft.id, paymentId: payment.id, date, mode: 'Correction', reason: 'Entry error' };
    c.reject('bb25-adjust-payment', { ...adjustment, amount: 200 }, /invalid balance/);
    const corrected = c.ok('bb25-adjust-payment', { ...adjustment, amount: 45 }).invoice;
    assert.deepEqual(Array.from(corrected.payments, payment => payment.amount), [6000, -6000, 4500]);
    c.reject('bb25-adjust-payment', adjustment, /has not been reversed/);
    const reversed = c.ok('bb25-adjust-payment', {
        ...adjustment, mode: 'Reversal', paymentId: corrected.payments[2].id, reason: 'Returned payment'
    }).invoice;
    assert.equal(reversed.payments.reduce((sum, payment) => sum + payment.amount, 0), 0);
    const voided = c.ok('bb25-void', { id: draft.id, reason: 'Cancelled invoice' }).invoice;
    assert.equal(voided.payments.length, 4);
    assert.equal(voided.audit.length, 6);
    assert((await c.call('bb21-pdf', draft.id)).success);
    assert.match(c.pdfHtml(), /Tax \(13%\)/);
});

test('invalid generation is all-or-nothing and corrupt ledgers are preserved', t => {
    const c = context(t);
    const app = c.appointment([['bob', 'session']]);
    c.ok('bb24-attendance', c.attend(app));
    const key = c.ok('bb25-list').sessions[0].key;
    c.reject('bb25-generate', { kind: 'Session', date, taxRate: 0, keys: [key, 'missing'] }, /no longer available/);
    assert.equal(c.ok('bb21-list').invoices.length, 0);
    c.write('invoices', { existing: 'preserve' });
    c.reject('bb25-generate', { kind: 'Session', date, taxRate: 0, keys: [key] }, /Invalid invoice ledger/);
    assert.deepEqual(c.read('invoices'), { existing: 'preserve' });
});

test('empty installation safely opens the finance workspace', t => {
    const c = context(t);
    c.write('clients', []);
    const state = c.ok('bb25-list');
    assert.equal(state.invoices.length + state.clients.length + state.sessions.length, 0);
});

test('Client Services counts saved attendance separately from completion and charges', t => {
    const c = context(t);
    const app = c.appointment([['alice', 'hour'], ['bob', 'session']]);
    const counts = (clientId, id) => c.ok('bb24-history', clientId).serviceCounts.find(row => row.id === id);
    assert.equal(counts('alice', 'hour').pending, 1);
    assert.equal(counts('alice', 'hour').attended, 0);
    c.ok('bb24-attendance', c.attend(app, {
        alice: { chargeable: false }, bob: { outcome: 'No-show' }
    }));
    assert.equal(counts('alice', 'hour').pending, 0);
    assert.equal(counts('alice', 'hour').attended, 1);
    assert.equal(counts('alice', 'hour').chargeable, 0);
    assert.equal(counts('bob', 'session').attended, 0);
    assert.equal(counts('bob', 'session').chargeable, 1);
    assert.equal(c.ok('bb25-list').sessions.length, 1);
});

test('Client Services shows each participant’s invoice payment status without adding package credits', t => {
    const c = context(t);
    const clients = c.read('clients');
    clients.push({ id: 'casey', firstName: 'Casey', serviceAssignments: [
        { ...assignment('third', 'Package', 120, 3), packageLedgerRequired: true }
    ] });
    c.write('clients', clients);
    c.appointment([['alice', 'package'], ['bob', 'session'], ['casey', 'third']], { type: 'Group' });
    const participants = [['alice', 'package'], ['bob', 'session'], ['casey', 'third']];
    const invoices = participants.map(([clientId, assignmentId], index) => {
        const row = c.ok('bb21-save', {
            clientId, number: 'Group-' + index, date, due: date, issue: true,
            items: [{ description: 'Group coaching', qty: 1, rate: 120, assignmentId }],
            taxRate: 0, discount: 0
        }).invoice;
        c.ok('bb21-payment', { id: row.id, date, amount: 120 });
        return row;
    });
    for (const [index, [id, assignmentId]] of participants.entries()) {
        const { serviceInvoices } = c.ok('bb24-history', id);
        assert.equal(serviceInvoices.length, 1);
        assert.equal(serviceInvoices[0].number, invoices[index].number);
        assert.equal(serviceInvoices[0].assignmentIds[0], assignmentId);
        assert.equal(serviceInvoices[0].status, 'Paid in full');
    }
    assert.equal(c.ok('bb24-history', 'casey').packages[0].cycles.length, 0);
    const paid = c.read('invoices')[0].payments[0];
    c.ok('bb25-adjust-payment', { id: invoices[0].id, date, mode: 'Reversal', reason: 'Test reversal', paymentId: paid.id });
    assert.equal(c.ok('bb24-history', 'alice').serviceInvoices[0].status, 'Unpaid');
});

test('an existing paid invoice can be applied once to the correct package', t => {
    const c = context(t);
    const invoice = c.ok('bb21-save', {
        clientId: 'alice', number: '30', date, due: date, issue: true,
        items: [{ description: 'Group coaching package', qty: 1, rate: 250 }], taxRate: 0, discount: 0
    }).invoice;
    const input = { clientId: 'alice', assignmentId: 'package', invoiceId: invoice.id, startDate: date };
    c.reject('bb25-link-package-payment', input, /eligible paid invoice/);
    const paid = c.ok('bb21-payment', { id: invoice.id, date, amount: 250 }).invoice;
    const view = () => c.ok('bb24-history', 'alice');
    assert.equal(view().packages[0].paidInvoiceCandidates.length, 1);
    c.reject('bb25-link-package-payment', { ...input, clientId: 'bob' }, /eligible paid invoice/);
    const linked = c.ok('bb25-link-package-payment', input).invoice;
    assert.equal(linked.payments[0].id, paid.payments[0].id);
    assert.deepEqual(linked.items, paid.items);
    assert.equal(view().serviceInvoices[0].assignmentIds[0], 'package');
    assert.equal(view().packages[0].cycles[0].capacity, 1);
    assert.equal(view().packages[0].cycles[0].eligible, true);
    c.reject('bb25-link-package-payment', input, /eligible paid invoice/);
    c.reject('bb22-delete-assignment', { clientId: 'alice', id: 'package' }, /linked to an invoice/);
});

test('a paid 12-session invoice can fund a matching 12-session package', t => {
    const c = context(t);
    const clients = c.read('clients');
    Object.assign(clients[0].serviceAssignments.find(row => row.id === 'package'), { price: 600, sessions: 12 });
    c.write('clients', clients);
    const makeInvoice = (number, qty, rate) => {
        const invoice = c.ok('bb21-save', {
            clientId: 'alice', number, date, due: date, issue: true,
            items: [{ description: 'Group coaching', qty, rate }], taxRate: 13, discount: 0
        }).invoice;
        c.ok('bb21-payment', { id: invoice.id, date, amount: invoice.total / 100 });
        return invoice;
    };
    const correct = makeInvoice('Group-12', 12, 50);
    makeInvoice('Group-10', 10, 60);
    makeInvoice('Group-12-Wrong-Price', 12, 60);
    const view = () => c.ok('bb24-history', 'alice').packages.find(row => row.id === 'package');
    assert.deepEqual(Array.from(view().paidInvoiceCandidates, row => row.id), [correct.id]);
    const linked = c.ok('bb25-link-package-payment', {
        clientId: 'alice', assignmentId: 'package', invoiceId: correct.id, startDate: date
    }).invoice;
    assert.equal(linked.total, 67800);
    assert.equal(view().cycles[0].capacity, 12);
    assert.equal(view().cycles[0].eligible, true);
});

test('business report separates billed totals, net receipts and current balances across dates', t => {
    const c = context(t);
    c.write('invoices', [
        { clientId: 'alice', status: 'Issued', issuedDate: '2026-12-01', date: '2026-11-25',
            total: 12000, items: [], payments: [{ date: '2026-12-02', amount: 4000 }] },
        { clientId: 'bob', status: 'Draft', date: '2026-12-03', total: 9900, items: [], payments: [] },
        { clientId: 'bob', status: 'Issued', date: '2026-11-15', total: 2500, items: [], payments: [] },
        { clientId: 'alice', status: 'Voided', issuedDate: '2026-11-01', total: 2000, items: [],
            payments: [{ date: '2026-11-10', amount: 2000 }, { date: '2026-12-04', amount: -2000 }] }
    ]);
    const december = { from: '2026-12-01', to: '2026-12-31' };
    const report = c.ok('bb26-business-report', december).report;
    assert.equal(report.summary.invoiced, 12000);
    assert.equal(report.summary.payments, 2000);
    assert.equal(report.summary.outstanding, 10500);
    assert.equal(report.summary.invoiceCount, 1);
    assert.equal(c.ok('bb26-business-report', { ...december, clientId: 'alice' }).report.summary.outstanding, 8000);
    const november = c.ok('bb26-business-report', { from: '2026-11-01', to: '2026-11-30' }).report;
    assert.equal(november.summary.invoiced, 2500);
    assert.equal(november.summary.payments, 2000);
    c.reject('bb26-business-report', { ...december, clientId: 'missing' }, /existing client/);
    c.reject('bb26-business-report', { ...december, to: '2026-11-30' }, /start date/);
});

test('business report counts group appointments once and participant attendance individually', t => {
    const c = context(t);
    const group = c.appointment([['alice', 'hour'], ['bob', 'session']], { type: 'Group' });
    c.ok('bb24-attendance', c.attend(group, { bob: { outcome: 'No-show', chargeable: false } }));
    c.appointment([['bob', 'session']], { start: '10:00' });
    const filters = { from: date, to: date };
    const report = c.ok('bb26-business-report', filters).report;
    assert.equal(report.summary.completedAppointments, 2);
    assert.equal(report.summary.attended, 1);
    assert.equal(report.summary.noShows, 1);
    assert.equal(report.summary.awaitingAttendance, 1);
    assert.equal(report.summary.unbilledCount, 1);
    assert.equal(report.summary.unbilled, 9001);
    assert.equal(report.months[0].attended, 1);
    const bob = c.ok('bb26-business-report', { ...filters, clientId: 'bob' }).report;
    assert.equal(bob.summary.completedAppointments, 2);
    assert.equal(bob.summary.unbilledCount, 0);
    assert.equal(bob.summary.attended, 0);
    assert.equal(bob.summary.awaitingAttendance, 1);
    assert.equal(bob.services[0].service, 'session');
});

test('CSV exports the filtered report and escapes spreadsheet formula markers', async t => {
    const c = context(t);
    c.write('clients', [{ id: 42, firstName: '=formula, "quoted"', serviceAssignments: [] }]);
    c.write('invoices', [{ clientId: 42, date, status: 'Issued', total: 5000, items: [], payments: [] }]);
    const filters = { from: date, to: date, clientId: '42' };
    const result = await c.call('bb26-export-business-report', filters);
    assert(result.success, result.error);
    const csv = fs.readFileSync(result.filePath, 'utf8');
    assert(csv.startsWith('\uFEFF'));
    assert.match(csv, /"'=formula, ""quoted"""/);
    assert.match(csv, /"50\.00","0\.00","50\.00"/);
    assert.match(csv, /"2026-12"/);
});

test('communication queue respects the window and keeps group reminders private', t => {
    const { buildReminders } = require('../communications');
    const clients = [
        { id: 'alice', firstName: 'Alice', email: 'alice@example.test' },
        { id: 'bob', firstName: 'Bob', email: 'bob@example.test' }
    ];
    const appointment = { id: 'group', date: '2026-12-15', start: '11:00', title: 'Group coaching', status: 'Scheduled',
        location: 'Studio', participants: [{ clientId: 'alice' }, { clientId: 'bob' }] };
    const invoices = [
        { id: 'paid', clientId: 'alice', number: '1', status: 'Issued', due: '2026-12-14', total: 5000,
            payments: [{ amount: 5000 }] },
        { id: 'open', clientId: 'alice', number: '2', status: 'Issued', due: '2026-12-14', total: 5000,
            payments: [{ amount: 3000 }] },
        { id: 'draft', clientId: 'alice', number: '3', status: 'Draft', due: '2026-12-14', total: 5000, payments: [] }
    ];
    const input = { clients, history: [], today: '2026-12-15', through: '2026-12-21', nowTime: '10:00', invoices,
        appointments: [appointment, { ...appointment, id: 'past', start: '09:00' },
            { ...appointment, id: 'cancelled', status: 'Cancelled' }, { ...appointment, id: 'far', date: '2026-12-22' }] };
    const queue = buildReminders(input);
    assert.equal(queue.length, 3);
    const group = queue.filter(row => row.type === 'Appointment');
    assert.equal(group.length, 2);
    assert.equal(group[0].recipient, 'alice@example.test');
    assert.doesNotMatch(group[0].message, /Bob|bob@/);
    assert.match(queue.find(row => row.type === 'Invoice').message, /20\.00 CAD/);
    const history = [{ ...group[0], sentAt: '2026-12-15T14:15:00Z' }];
    assert(buildReminders({ ...input, history }).find(row => row.key === group[0].key).sentAt);
    assert.equal(buildReminders({ ...input, history, appointments: [{ ...appointment, start: '12:00' }] })
        .find(row => row.key === group[0].key).sentAt, null);
});

test('reminder history rejects stale balances and duplicate sent logs and survives restart', t => {
    const c = context(t);
    const invoice = { id: 'invoice', clientId: 'alice', number: '4', status: 'Issued', due: '2020-01-01',
        total: 5000, payments: [], items: [] };
    c.write('invoices', [invoice]);
    const reminder = () => c.ok('bb27-communications', { days: 7 }).reminders[0];
    const original = reminder();
    const input = { key: original.key, revision: original.revision, days: 7, channel: 'Email',
        subject: 'Friendly reminder', message: 'Edited before sending' };
    invoice.payments.push({ amount: 2000 });
    c.write('invoices', [invoice]);
    c.reject('bb27-log-reminder', input, /reminder changed/);
    const edited = { ...input, revision: reminder().revision };
    c.ok('bb27-log-reminder', edited);
    c.reject('bb27-log-reminder', edited, /already been recorded/);
    c.load();
    assert(reminder().sentAt);
    const history = c.ok('bb27-communications', { days: 7 }).history;
    assert.equal(history.length, 1);
    assert.equal(history[0].message, 'Edited before sending');
    invoice.payments.push({ amount: 3000 });
    c.write('invoices', [invoice]);
    assert.equal(c.ok('bb27-communications', { days: 7 }).reminders.length, 0);
    assert.equal(c.ok('bb27-communications', { days: 7 }).history.length, 1);
});
