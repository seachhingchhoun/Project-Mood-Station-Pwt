import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

const app = createApp();
let staffToken = '';
let managementToken = '';

beforeAll(async () => {
  staffToken = (await request(app).post('/api/auth/login').send({ email: 'staff@moodstation.local', password: 'Staff123!' })).body.token;
  managementToken = (await request(app).post('/api/auth/login').send({ email: 'management@moodstation.local', password: 'Manage123!' })).body.token;
});

describe('authorization and report flow', () => {
  it('routes each role to its own dashboard', async () => {
    expect((await request(app).get('/api/dashboard/staff').set('Authorization', `Bearer ${staffToken}`)).status).toBe(200);
    expect((await request(app).get('/api/dashboard/management').set('Authorization', `Bearer ${staffToken}`)).status).toBe(403);
    expect((await request(app).get('/api/dashboard/management').set('Authorization', `Bearer ${managementToken}`)).status).toBe(200);
  });

  it('creates one draft for a date and shift', async () => {
    const first = await request(app).post('/api/shift-reports').set('Authorization', `Bearer ${staffToken}`).set('x-demo-now', '2027-01-11T06:45:00+07:00').send({ shiftId: 3 });
    const second = await request(app).post('/api/shift-reports').set('Authorization', `Bearer ${staffToken}`).set('x-demo-now', '2027-01-11T06:45:00+07:00').send({ shiftId: 3 });
    expect(first.status).toBe(201);
    expect(second.body.report.id).toBe(first.body.report.id);
    expect(second.body.report.submittedBy).toBe(1);
  });

  it('records a combined sales and inventory report without management approval', async () => {
    const demoNow = '2027-01-12T06:45:00+07:00';
    const draft = await request(app).post('/api/shift-reports').set('Authorization', `Bearer ${staffToken}`).set('x-demo-now', demoNow).send({ shiftId: 3 });
    const reportId = draft.body.report.id;
    const inventory = draft.body.report.inventory.map((line: { inventoryItemId: number }, index: number) => ({
      inventoryItemId: line.inventoryItemId,
      outgoingQty: index === 0 ? 2 : 0,
    }));
    const saved = await request(app).put(`/api/shift-reports/${reportId}`).set('Authorization', `Bearer ${staffToken}`).set('x-demo-now', demoNow).send({
      sales: [{ menuItemId: 1, qtySold: 3 }], inventory, shiftNote: 'Akhir shift malam.',
    });
    expect(saved.status).toBe(200);

    const submitted = await request(app).post(`/api/shift-reports/${reportId}/submit`).set('Authorization', `Bearer ${staffToken}`).set('x-demo-now', demoNow);
    expect(submitted.status).toBe(200);
    expect(submitted.body.report.status).toBe('RECORDED');
    expect(submitted.body.report.totalSalesAmount).toBe(69000);
    const firstStock = submitted.body.report.inventory[0];
    expect(firstStock.expectedEndingQty).toBe(firstStock.openingQty + firstStock.incomingQty - 2);
    expect(firstStock.actualEndingQty).toBe(firstStock.expectedEndingQty);
    expect(firstStock.varianceQty).toBe(0);
    expect(submitted.body.report.flags.some((flag: { type: string }) => flag.type === 'INVENTORY_VARIANCE')).toBe(false);

    const lockedEdit = await request(app).put(`/api/shift-reports/${reportId}`).set('Authorization', `Bearer ${staffToken}`).send({
      sales: [], inventory, shiftNote: 'Percobaan edit.',
    });
    expect(lockedEdit.status).toBe(409);
  });

  it('only accepts stock-out quantity from Staff and rejects attempts to override system stock', async () => {
    const demoNow = '2027-01-16T06:45:00+07:00';
    const draft = await request(app).post('/api/shift-reports').set('Authorization', `Bearer ${staffToken}`).set('x-demo-now', demoNow).send({ shiftId: 3 });
    const inventory = draft.body.report.inventory.map((line: { inventoryItemId: number }) => ({ inventoryItemId: line.inventoryItemId, outgoingQty: 0 }));
    inventory[0] = { ...inventory[0], openingQty: 99999 } as never;
    const response = await request(app).put(`/api/shift-reports/${draft.body.report.id}`).set('Authorization', `Bearer ${staffToken}`).set('x-demo-now', demoNow)
      .send({ sales: [], inventory, shiftNote: 'Uji pembatasan field stok.' });
    expect(response.status).toBe(400);
    expect(response.body.issues.some((issue: { code: string }) => issue.code === 'unrecognized_keys')).toBe(true);
  });

  it('rejects a shift outside its input window', async () => {
    const response = await request(app).post('/api/shift-reports')
      .set('Authorization', `Bearer ${staffToken}`)
      .set('x-demo-now', '2027-01-14T16:01:00+07:00')
      .send({ shiftId: 1 });
    expect(response.status).toBe(422);
    expect(response.body.message).toContain('Batas input');
  });

  it('provides monthly recaps and Management audit history', async () => {
    const recaps = await request(app).get('/api/recaps?month=2027-01').set('Authorization', `Bearer ${managementToken}`);
    expect(recaps.status).toBe(200);
    expect(recaps.body.selected.reportMonth).toBe('2027-01');
    expect(recaps.body.selected.totalSalesAmount).toBeGreaterThan(0);
    const audit = await request(app).get('/api/audit-logs').set('Authorization', `Bearer ${managementToken}`);
    expect(audit.status).toBe(200);
    expect(audit.body.auditLogs.some((entry: { action: string }) => entry.action === 'SUBMIT')).toBe(true);
    expect((await request(app).get('/api/audit-logs').set('Authorization', `Bearer ${staffToken}`)).status).toBe(403);
  });
});

