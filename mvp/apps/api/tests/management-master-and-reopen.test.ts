import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

const app = createApp();
let staffToken = '';
let managementToken = '';
let recordedReportId = 0;

beforeAll(async () => {
  staffToken = (await request(app).post('/api/auth/login').send({ email: 'staff@moodstation.local', password: 'Staff123!' })).body.token;
  managementToken = (await request(app).post('/api/auth/login').send({ email: 'management@moodstation.local', password: 'Manage123!' })).body.token;
  const demoNow = '2027-01-13T22:45:00+07:00';
  const draft = await request(app).post('/api/shift-reports').set('Authorization', `Bearer ${staffToken}`).set('x-demo-now', demoNow).send({ shiftId: 2 });
  recordedReportId = draft.body.report.id;
  const inventory = draft.body.report.inventory.map((line: { inventoryItemId: number }) => ({ inventoryItemId: line.inventoryItemId, outgoingQty: 0 }));
  await request(app).put(`/api/shift-reports/${recordedReportId}`).set('Authorization', `Bearer ${staffToken}`).set('x-demo-now', demoNow).send({ sales: [{ menuItemId: 1, qtySold: 1 }], inventory, shiftNote: 'Data uji reopen.' });
  await request(app).post(`/api/shift-reports/${recordedReportId}/submit`).set('Authorization', `Bearer ${staffToken}`).set('x-demo-now', demoNow);
});

describe('management master data and reopen flow', () => {
  it('protects master data and lets Management create a menu', async () => {
    expect((await request(app).get('/api/master').set('Authorization', `Bearer ${staffToken}`)).status).toBe(403);
    const master = await request(app).get('/api/master').set('Authorization', `Bearer ${managementToken}`);
    expect(master.status).toBe(200);
    expect(master.body.users[0].passwordHash).toBeUndefined();
    const created = await request(app).post('/api/master/menus').set('Authorization', `Bearer ${managementToken}`).send({
      code: 'TST-001', name: 'Menu Test', category: 'Test', price: 12000, commissionPerUnit: 500, isActive: true,
    });
    expect(created.status).toBe(201);
    expect(created.body.menu.name).toBe('Menu Test');
  });

  it('rejects decimal sales quantity at the API boundary', async () => {
    const draft = await request(app).post('/api/shift-reports')
      .set('Authorization', `Bearer ${staffToken}`).set('x-demo-now', '2027-01-14T16:30:00+07:00').send({ shiftId: 2 });
    const inventory = draft.body.report.inventory.map((line: { inventoryItemId: number }) => ({ inventoryItemId: line.inventoryItemId, outgoingQty: 0 }));
    const response = await request(app).put(`/api/shift-reports/${draft.body.report.id}`)
      .set('Authorization', `Bearer ${staffToken}`).set('x-demo-now', '2027-01-14T16:30:00+07:00')
      .send({ sales: [{ menuItemId: 1, qtySold: 1.5 }], inventory, shiftNote: 'Uji qty decimal.' });
    expect(response.status).toBe(400);
  });

  it('lets Management cancel a draft and reuses the same audited slot when staff opens it again', async () => {
    const demoNow = '2027-01-15T16:30:00+07:00';
    const draft = await request(app).post('/api/shift-reports')
      .set('Authorization', `Bearer ${staffToken}`).set('x-demo-now', demoNow).send({ shiftId: 2 });
    const reportId = draft.body.report.id;

    const forbidden = await request(app).post(`/api/shift-reports/${reportId}/cancel`)
      .set('Authorization', `Bearer ${staffToken}`).send({ reason: 'Draft dibuat pada shift yang keliru.' });
    expect(forbidden.status).toBe(403);

    const invalid = await request(app).post(`/api/shift-reports/${reportId}/cancel`)
      .set('Authorization', `Bearer ${managementToken}`).send({ reason: 'keliru' });
    expect(invalid.status).toBe(400);

    const cancelled = await request(app).post(`/api/shift-reports/${reportId}/cancel`)
      .set('Authorization', `Bearer ${managementToken}`).send({ reason: 'Draft dibuat pada shift yang keliru.' });
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.report.status).toBe('CANCELLED');

    const reopenedSlot = await request(app).post('/api/shift-reports')
      .set('Authorization', `Bearer ${staffToken}`).set('x-demo-now', demoNow).send({ shiftId: 2 });
    expect(reopenedSlot.status).toBe(201);
    expect(reopenedSlot.body.report.id).toBe(reportId);
    expect(reopenedSlot.body.report.status).toBe('DRAFT');
  });

  it('reopens a recorded report for its original submitted by', async () => {
    const detail = await request(app).get(`/api/shift-reports/${recordedReportId}`).set('Authorization', `Bearer ${managementToken}`);
    const recorded = detail.body.report;
    const reopened = await request(app).post(`/api/shift-reports/${recordedReportId}/reopen`)
      .set('Authorization', `Bearer ${managementToken}`).send({ reason: 'Kuantitas penjualan perlu diperbaiki berdasarkan catatan kasir.' });
    expect(reopened.status).toBe(200);
    expect(reopened.body.report.status).toBe('REOPENED');
    const report = reopened.body.report;
    const inventory = report.inventory.map((line: { inventoryItemId: number; outgoingQty: number }) => ({ inventoryItemId: line.inventoryItemId, outgoingQty: line.outgoingQty }));
    const corrected = await request(app).put(`/api/shift-reports/${recordedReportId}`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ sales: report.sales.map((line: { menuItemId: number; qtySold: number }) => ({ menuItemId: line.menuItemId, qtySold: line.qtySold })), inventory, shiftNote: report.shiftNote });
    expect(corrected.status).toBe(200);
  });
});
