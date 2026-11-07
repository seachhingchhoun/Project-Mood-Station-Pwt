const baseUrl = process.env.SMOKE_API_URL || 'http://127.0.0.1:4001/api';
const managementEmail = process.env.SMOKE_MANAGEMENT_EMAIL;
const managementPassword = process.env.SMOKE_MANAGEMENT_PASSWORD;
const staffEmail = process.env.SMOKE_STAFF_EMAIL;
const staffPassword = process.env.SMOKE_STAFF_PASSWORD;
const demoNow = '2026-11-04T22:45:00+07:00';

if (!managementEmail || !managementPassword || !staffEmail || !staffPassword) {
  throw new Error('Smoke credentials belum tersedia pada environment.');
}

const call = async (path, { token, method = 'GET', body, now } = {}) => {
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
  if (!response.ok) throw new Error(`${method} ${path} -> ${response.status}: ${payload.message || JSON.stringify(payload)}`);
  return payload;
};

const health = await call('/health');
if (health.mode !== 'mysql') throw new Error(`API tidak berjalan dalam mysql mode: ${health.mode}`);

const management = await call('/auth/login', { method: 'POST', body: { email: managementEmail, password: managementPassword } });
const staff = await call('/auth/login', { method: 'POST', body: { email: staffEmail, password: staffPassword } });

const master = await call('/master', { token: management.token });
if (master.shifts.length !== 3 || master.menus.length < 5 || master.inventoryItems.length < 4) {
  throw new Error('Seed master data tidak lengkap.');
}

await call('/master/menus', {
  token: management.token,
  method: 'POST',
  body: { code: 'SMK-001', name: 'Smoke Test Menu', category: 'Smoke', price: 10000, commissionPerUnit: 500, isActive: true },
});

const created = await call('/shift-reports', { token: staff.token, method: 'POST', body: { shiftId: 2 }, now: demoNow });
const report = created.report;
const inventory = report.inventory.map((line) => ({
  inventoryItemId: line.inventoryItemId,
  outgoingQty: 0,
}));

await call(`/shift-reports/${report.id}`, {
  token: staff.token,
  method: 'PUT',
  now: demoNow,
  body: { sales: [{ menuItemId: master.menus[0].id, qtySold: 2 }], inventory, shiftNote: 'Smoke test MySQL.' },
});

const submitted = await call(`/shift-reports/${report.id}/submit`, { token: staff.token, method: 'POST', now: demoNow });
if (submitted.report.status !== 'RECORDED') throw new Error('Submit tidak menghasilkan status RECORDED.');

const reopened = await call(`/shift-reports/${report.id}/reopen`, {
  token: management.token,
  method: 'POST',
  body: { reason: 'Smoke test reopen dan resubmit pada persistence MySQL.' },
});
if (reopened.report.status !== 'REOPENED') throw new Error('Reopen tidak menghasilkan status REOPENED.');

await call(`/shift-reports/${report.id}`, {
  token: staff.token,
  method: 'PUT',
  body: { sales: [{ menuItemId: master.menus[0].id, qtySold: 3 }], inventory, shiftNote: 'Smoke test dikoreksi.' },
});
const resubmitted = await call(`/shift-reports/${report.id}/submit`, { token: staff.token, method: 'POST' });
if (resubmitted.report.status !== 'RECORDED' || resubmitted.report.totals.totalQty !== 3) {
  throw new Error('Resubmit tidak tersimpan dengan qty koreksi.');
}

const dashboard = await call('/dashboard/management', { token: management.token });
if (!dashboard.recentReports.some((item) => item.id === report.id)) throw new Error('Laporan tidak muncul pada dashboard Management.');

console.log(JSON.stringify({
  health: health.status,
  mode: health.mode,
  seeded: { shifts: master.shifts.length, menus: master.menus.length, inventoryItems: master.inventoryItems.length },
  reportId: report.id,
  finalStatus: resubmitted.report.status,
  finalQty: resubmitted.report.totals.totalQty,
  masterWrite: 'ok',
  reopenResubmit: 'ok',
}, null, 2));
