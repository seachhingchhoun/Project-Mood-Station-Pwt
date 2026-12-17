// Smoke test untuk DB_MODE=mysql. Jalankan HANYA pada database uji: skrip ini menulis laporan, akun, dan data bulanan.
// API harus dijalankan dengan NODE_ENV=test agar header x-demo-now diterima.
import assert from 'node:assert/strict';

const baseUrl = process.env.SMOKE_API_URL || 'http://127.0.0.1:4001/api';
const managementEmail = process.env.SMOKE_MANAGEMENT_EMAIL;
const managementPassword = process.env.SMOKE_MANAGEMENT_PASSWORD;
const staffEmail = process.env.SMOKE_STAFF_EMAIL;
const staffPassword = process.env.SMOKE_STAFF_PASSWORD;

if (!managementEmail || !managementPassword || !staffEmail || !staffPassword) {
  throw new Error('Smoke credentials belum tersedia pada environment.');
}

/** Mengembalikan body; gagal bila status tidak sesuai harapan. */
const call = async (path, { token, method = 'GET', body, now, expect = [200, 201] } = {}) => {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(now ? { 'x-demo-now': now } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = await response.json();
  if (![expect].flat().includes(response.status)) throw new Error(`${method} ${path} -> ${response.status}: ${payload.message || JSON.stringify(payload)}`);
  return payload;
};
const login = (email, password) => call('/auth/login', { method: 'POST', body: { email, password } });
/** Login sekaligus mengganti password sementara bila diwajibkan. */
const signIn = async (email, password) => {
  const session = await login(email, password);
  if (!session.user.mustChangePassword) return session;
  return call('/auth/change-password', { token: session.token, method: 'POST', body: { currentPassword: password, newPassword: `${password}Baru` } });
};
const at = (time, minutes = 0) => new Date(new Date(time).getTime() + minutes * 60_000).toISOString();
// DATETIME MySQL berpresisi detik; beri jeda agar urutan waktu laporan dan pergerakan stok jelas.
const nextSecond = () => new Promise((resolve) => setTimeout(resolve, 1100));
const lines = (report, used = {}) => report.inventory.map(({ inventoryItemId }) => ({ inventoryItemId, outgoingQty: used[inventoryItemId] ?? 0 }));

const health = await call('/health');
assert.equal(health.mode, 'mysql', `API tidak berjalan dalam mysql mode: ${health.mode}`);

const management = (await signIn(managementEmail, managementPassword)).token;
const staffSession = await signIn(staffEmail, staffPassword);
const staff = staffSession.token;
const stamp = Date.now();

const master = await call('/master', { token: management });
assert.ok(master.shifts.length === 4 && master.menus.length >= 28 && master.inventoryItems.length >= 49, 'Seed master data tidak lengkap.');
await call('/master/menus', { token: management, method: 'POST', body: { code: `SMK-${stamp}`, name: 'Smoke Test Menu', category: 'Smoke', price: 10000, commissionPerUnit: 500, isActive: true } });

// Selalu setelah laporan terakhir agar skrip dapat diulang pada database uji yang sama.
const existing = (await call('/shift-reports', { token: management })).reports.map((entry) => entry.operationalDate);
const date = at(`${['2030-01-01', ...existing].sort().at(-1)}T12:00:00Z`, 3 * 1440).slice(0, 10);
const shift = master.shifts.find((item) => item.id === Math.max(...master.shifts.map((entry) => entry.id)));
const probe = (await call('/shift-reports', { token: staff, method: 'POST', now: `${date}T${shift.startTime}:00+07:00`, body: { shiftId: shift.id, operationalDate: date } })).report;
const onTime = at(probe.access.submitOpensAt, 5);
const ended = probe.access.endsAt;
const menuId = master.menus.find((menu) => menu.isActive).id;

// 1. Pembelian harus ikut terhitung pada stok awal draft berikutnya.
const item = probe.inventory[0];
await nextSecond();
await call('/purchases', { token: management, method: 'POST', body: { purchaseDate: date, lines: [{ inventoryItemId: item.inventoryItemId, quantity: 17, unitCost: 100 }] } });
await call(`/shift-reports/${probe.id}/cancel`, { token: management, method: 'POST', body: { reason: 'Smoke test membuka ulang draft.' } });
const report = (await call('/shift-reports', { token: staff, method: 'POST', now: onTime, body: { shiftId: shift.id, operationalDate: date } })).report;
assert.equal(report.inventory.find((line) => line.inventoryItemId === item.inventoryItemId).openingQty, item.openingQty + 17);

// 2. Alihkan penanggung jawab ke staff lain.
const created = await call('/master/users', { token: management, method: 'POST', body: { fullName: 'Smoke Staff', email: `smoke-${stamp}@test.local`, role: 'STAFF', isActive: true } });
const other = await signIn(created.user.email, created.temporaryPassword);
const path = `/shift-reports/${report.id}`;
const assigned = await call(`${path}/assign`, { token: management, method: 'POST', now: onTime, body: { assigneeId: created.user.id, reason: 'Smoke test pengalihan laporan.' } });
assert.equal(assigned.report.submittedBy, created.user.id);
await call(path, { token: staff, expect: 403 });

// 3. Shift berakhir sebelum dikirim: isi terakhir terkirim otomatis, termasuk qty keluar yang melebihi stok.
const opening = item.openingQty + 17;
const body = { sales: [{ menuItemId: menuId, qtySold: 2 }], inventory: lines(report, { [item.inventoryItemId]: opening + 5 }), shiftNote: 'Smoke test MySQL.' };
await call(path, { token: other.token, method: 'PUT', now: onTime, body });
await call(`${path}/submit`, { token: other.token, method: 'POST', now: ended, expect: 409 });
const submitted = (await call(path, { token: other.token, now: ended })).report;
assert.equal(submitted.status, 'RECORDED');
assert.equal(submitted.submittedBy, created.user.id);
assert.equal(submitted.totals.totalQty, 2);
const line = submitted.inventory.find((entry) => entry.inventoryItemId === item.inventoryItemId);
assert.deepEqual([line.expectedEndingQty, line.actualEndingQty, line.varianceQty], [-5, 0, 5]);
assert.deepEqual(submitted.flags.map((flag) => `${flag.type}:${flag.severity}`).sort(), ['AUTO_SUBMITTED:WARNING', 'STOCK_CONTINUITY:CRITICAL']);
const autoAudit = (await call('/audit-logs?limit=100', { token: management })).auditLogs.find((entry) => entry.action === 'AUTO_SUBMIT' && entry.entityId === report.id);
assert.equal(autoAudit.actorName, 'Sistem');

// 4. Reopen dan resubmit; penanda otomatis hilang setelah dikoreksi.
await call(`${path}/reopen`, { token: management, method: 'POST', body: { reason: 'Smoke test reopen dan resubmit.' } });
await call(path, { token: other.token, method: 'PUT', body: { ...body, sales: [{ menuItemId: menuId, qtySold: 3 }], inventory: lines(report, { [item.inventoryItemId]: 1 }) } });
const resubmitted = (await call(`${path}/submit`, { token: other.token, method: 'POST' })).report;
assert.equal(resubmitted.totals.totalQty, 3);
assert.deepEqual(resubmitted.flags.map((flag) => flag.type), []);

// 5. Shift sebelumnya tidak dibuka siapa pun: laporan kosong dibuka kembali untuk staff, dan koreksinya tetap mengubah stok sistem.
const stock = async () => (await call('/inventory-operations', { token: management })).positions.find((entry) => entry.inventoryItemId === item.inventoryItemId).quantity;
const previousDate = at(`${date}T12:00:00Z`, -1440).slice(0, 10);
const before = await stock();
assert.ok(before >= 5, 'Stok uji tidak cukup.');
await nextSecond();
const empty = (await call('/shift-reports', { token: management })).reports.find((entry) => entry.shiftId === shift.id && entry.operationalDate === previousDate);
assert.deepEqual([empty.status, empty.needsAssignee, empty.flags.find((flag) => flag.type === 'AUTO_SUBMITTED').severity], ['RECORDED', true, 'CRITICAL']);
const emptyPath = `/shift-reports/${empty.id}`;
const reopenReason = 'Smoke test laporan kosong.';
await call(`${emptyPath}/reopen`, { token: management, method: 'POST', body: { reason: reopenReason }, expect: 422 });
const correct = async (qty, assigneeId) => {
  await call(`${emptyPath}/reopen`, { token: management, method: 'POST', body: { reason: reopenReason, assigneeId } });
  await call(emptyPath, { token: staff, method: 'PUT', body: { sales: [], inventory: lines(empty, { [item.inventoryItemId]: qty }), shiftNote: 'Smoke test koreksi stok.' } });
  return (await call(`${emptyPath}/submit`, { token: staff, method: 'POST' })).report;
};
assert.equal((await correct(2, staffSession.user.id)).submittedBy, staffSession.user.id);
assert.equal(await stock(), before - 2);
await correct(5);
assert.equal(await stock(), before - 5);

// 5b. Pagi dan Malam tumpang tindih: draft Malam dibuka sebelum Pagi dikirim, stok awalnya tetap mengikuti Pagi.
await nextSecond();
const overlapDate = at(`${date}T12:00:00Z`, 1440).slice(0, 10);
const open = async (code) => (await call('/shift-reports', { token: staff, method: 'POST', now: `${overlapDate}T16:45:00+07:00`, body: { shiftId: master.shifts.find((entry) => entry.code === code).id, operationalDate: overlapDate } })).report;
const fill = (entry, qty, time) => call(`/shift-reports/${entry.id}`, { token: staff, method: 'PUT', now: `${overlapDate}T${time}:00+07:00`, body: { sales: [{ menuItemId: menuId, qtySold: 1 }], inventory: lines(entry, { [item.inventoryItemId]: qty }) } });
const start = await stock();
assert.ok(start >= 2, 'Stok uji tidak cukup untuk shift tumpang tindih.');
const [morning, night] = [await open('FULL_PAGI'), await open('FULL_MALAM')];
await fill(night, 1, '16:45');
await fill(morning, 1, '16:45');
await call(`/shift-reports/${morning.id}/submit`, { token: staff, method: 'POST', now: `${overlapDate}T16:50:00+07:00` });
const nightReport = (await call(`/shift-reports/${night.id}/submit`, { token: staff, method: 'POST', now: `${overlapDate}T23:45:00+07:00` })).report;
const nightLine = nightReport.inventory.find((entry) => entry.inventoryItemId === item.inventoryItemId);
assert.deepEqual([nightLine.openingQty, nightLine.actualEndingQty], [start - 1, start - 2]);
assert.equal(await stock(), start - 2);

// 6. Reset password.
const reset = await call(`/master/users/${created.user.id}/reset-password`, { token: management, method: 'POST' });
await call('/dashboard/staff', { token: other.token, expect: 428 });
await call('/auth/login', { method: 'POST', body: { email: created.user.email, password: created.temporaryPassword }, expect: 401 });
assert.equal((await login(created.user.email, reset.temporaryPassword)).user.mustChangePassword, true);

// 7. Data bulanan dan prakiraan. Bulan lama dipakai agar tidak menimpa data asli, lalu dihapus kembali.
const months = ['2001-01', '2001-02', '2001-03', '2001-04'];
const initialEntries = (await call('/beverage-forecast', { token: management })).entries.length;
for (const [index, month] of months.entries()) await call(`/beverage-sales/${month}`, { token: management, method: 'PUT', body: { qtySold: [100, 120, 110, 130][index], note: 'Smoke' } });
const changed = await call('/beverage-sales/2001-04', { token: management, method: 'PUT', body: { qtySold: 130 } });
assert.equal(changed.entry.note, undefined);
const forecast = await call('/beverage-forecast?alpha=0.5', { token: management });
assert.deepEqual(forecast.history.slice(0, 4).map((entry) => entry.fitted), [100, 100, 110, 110]);
if (initialEntries === 0) assert.deepEqual([forecast.forecast, forecast.nextMonth, forecast.mae], [120, '2001-05', 13.33]);
for (const month of months) await call(`/beverage-sales/${month}`, { token: management, method: 'DELETE' });
await call('/beverage-sales/2001-01', { token: management, method: 'DELETE', expect: 404 });

const audit = (await call('/audit-logs?limit=200', { token: management })).auditLogs;
for (const action of ['ASSIGN', 'RESET_PASSWORD', 'DELETE', 'REOPEN', 'SUBMIT']) assert.ok(audit.some((entry) => entry.action === action), `Audit ${action} tidak ditemukan.`);
assert.ok(!JSON.stringify(audit).includes(reset.temporaryPassword), 'Password sementara bocor ke audit log.');

console.log(JSON.stringify({ status: 'ok', mode: health.mode, shifts: master.shifts.length, reportId: report.id, operationalDate: date }, null, 2));
