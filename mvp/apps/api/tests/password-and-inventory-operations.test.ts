import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

const app = createApp();
let managementToken = '';
let staffToken = '';

beforeAll(async () => {
  managementToken = (await request(app).post('/api/auth/login').send({ email: 'management@moodstation.local', password: 'Manage123!' })).body.token;
  staffToken = (await request(app).post('/api/auth/login').send({ email: 'staff@moodstation.local', password: 'Staff123!' })).body.token;
});

describe('temporary password policy', () => {
  it('forces a newly provisioned user to change the temporary password', async () => {
    const created = await request(app).post('/api/master/users').set('Authorization', `Bearer ${managementToken}`).send({
      fullName: 'Staff Password Test', email: 'forced-change@moodstation.local', role: 'STAFF', isActive: true,
    });
    expect(created.status).toBe(201);
    expect(created.body.temporaryPassword).toMatch(/.{10,}/);
    expect(created.body.user.mustChangePassword).toBe(true);

    const signedIn = await request(app).post('/api/auth/login').send({
      email: 'forced-change@moodstation.local', password: created.body.temporaryPassword,
    });
    expect(signedIn.status).toBe(200);
    expect(signedIn.body.user.mustChangePassword).toBe(true);

    const blocked = await request(app).get('/api/dashboard/staff').set('Authorization', `Bearer ${signedIn.body.token}`);
    expect(blocked.status).toBe(428);

    const changed = await request(app).post('/api/auth/change-password').set('Authorization', `Bearer ${signedIn.body.token}`).send({
      currentPassword: created.body.temporaryPassword, newPassword: 'PersonalBaru123!',
    });
    expect(changed.status).toBe(200);
    expect(changed.body.user.mustChangePassword).toBe(false);
    expect((await request(app).get('/api/dashboard/staff').set('Authorization', `Bearer ${changed.body.token}`)).status).toBe(200);
  });
});

describe('purchase and stock adjustment flow', () => {
  it('rejects fractional quantities for pcs', async () => {
    const purchase = await request(app).post('/api/purchases').set('Authorization', `Bearer ${managementToken}`).send({
      purchaseDate: '2026-11-04', lines: [{ inventoryItemId: 1, quantity: 1.5, unitCost: 1000 }],
    });
    expect(purchase.status).toBe(422);
    expect(purchase.body.message).toContain('bilangan bulat');

    const adjustment = await request(app).post('/api/stock-adjustments').set('Authorization', `Bearer ${managementToken}`).send({
      inventoryItemId: 1, quantityDelta: -0.5, reason: 'Koreksi pecahan yang tidak valid untuk pcs.',
    });
    expect(adjustment.status).toBe(422);
    expect(adjustment.body.message).toContain('bilangan bulat');
  });

  it('limits operations to Management and preserves reversal history', async () => {
    expect((await request(app).get('/api/inventory-operations').set('Authorization', `Bearer ${staffToken}`)).status).toBe(403);
    const before = await request(app).get('/api/inventory-operations').set('Authorization', `Bearer ${managementToken}`);
    const startingQty = before.body.positions.find((position: { inventoryItemId: number }) => position.inventoryItemId === 1).quantity;

    const purchase = await request(app).post('/api/purchases').set('Authorization', `Bearer ${managementToken}`).send({
      purchaseDate: '2026-11-04', supplierName: 'Supplier Test', note: 'Nota pembelian untuk automated test.',
      lines: [{ inventoryItemId: 1, quantity: 10, unitCost: 1000 }],
    });
    expect(purchase.status).toBe(201);
    expect(purchase.body.purchase.totalAmount).toBe(10000);

    const adjusted = await request(app).post('/api/stock-adjustments').set('Authorization', `Bearer ${managementToken}`).send({
      inventoryItemId: 1, quantityDelta: -2, reason: 'Koreksi stock opname automated test.',
    });
    expect(adjusted.status).toBe(201);
    expect(adjusted.body.adjustment.quantityAfter).toBe(startingQty + 8);

    const reversed = await request(app).post(`/api/stock-adjustments/${adjusted.body.adjustment.id}/reverse`)
      .set('Authorization', `Bearer ${managementToken}`).send({ reason: 'Hasil hitung ulang menunjukkan adjustment keliru.' });
    expect(reversed.status).toBe(200);
    expect(reversed.body.adjustment.status).toBe('REVERSED');

    const after = await request(app).get('/api/inventory-operations').set('Authorization', `Bearer ${managementToken}`);
    expect(after.body.positions.find((position: { inventoryItemId: number }) => position.inventoryItemId === 1).quantity).toBe(startingQty + 10);
    expect(after.body.movements.some((movement: { movementType: string }) => movement.movementType === 'REVERSAL')).toBe(true);
  });
});
