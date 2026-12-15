import { uniqueId } from '../../support/helpers';

describe('API Management', () => {
  let staff;
  let management;
  let managementId;
  beforeEach(() => {
    cy.apiLogin('staff').then((session) => { staff = session.token; });
    cy.apiLogin('management').then((session) => { management = session.token; managementId = session.user.id; });
  });
  const newMenu = () => ({ code: `CY-${uniqueId()}`, name: 'Menu Cypress', category: 'Uji', price: 12000, commissionPerUnit: 500, isActive: true });

  it('BE-36 [Positif] GET /dashboard/management mengembalikan ringkasan hari ini', () => {
    cy.api({ path: '/dashboard/management', token: management }).then(({ status, body }) => {
      expect(status).to.eq(200);
      expect(body).to.include.keys('today', 'todayShifts', 'attentionReports');
      expect(body.todayShifts).to.have.length(4);
    });
  });

  it('BE-37 [Negatif] Endpoint Management menolak Staff dengan 403', () => {
    ['/dashboard/management', '/recaps', '/master', '/inventory-operations', '/audit-logs', '/beverage-forecast'].forEach((path) => {
      cy.api({ path, token: staff }).its('status').should('eq', 403);
    });
  });

  it('BE-38 [Positif] GET /recaps mengembalikan rekap bulan yang dipilih', () => {
    cy.api({ path: '/recaps?month=2026-01', token: management }).then(({ status, body }) => {
      expect(status).to.eq(200);
      expect(body.selectedMonth).to.eq('2026-01');
      expect(body.daily).to.be.an('array');
    });
  });

  it('BE-39 [Positif] GET /master tidak membocorkan hash password', () => {
    cy.api({ path: '/master', token: management }).then(({ status, body }) => {
      expect(status).to.eq(200);
      expect(body).to.include.keys('users', 'shifts', 'menus', 'inventoryItems');
      expect(body.users.some((user) => 'passwordHash' in user)).to.eq(false);
    });
  });

  it('BE-40 [Positif] POST lalu PUT /master/menus membuat dan memperbarui menu', () => {
    const input = newMenu();
    cy.api({ method: 'POST', path: '/master/menus', token: management, body: input }).then(({ status, body }) => {
      expect(status).to.eq(201);
      cy.api({ method: 'PUT', path: `/master/menus/${body.menu.id}`, token: management, body: { ...input, price: 15000, isActive: false } }).then((updated) => {
        expect(updated.status).to.eq(200);
        expect(updated.body.menu).to.include({ price: 15000, isActive: false });
      });
    });
  });

  it('BE-41 [Negatif] POST /master/menus menolak kode ganda dengan 409', () => {
    cy.api({ path: '/master', token: management }).then(({ body }) => {
      cy.api({ method: 'POST', path: '/master/menus', token: management, body: { ...newMenu(), code: body.menus[0].code } }).its('status').should('eq', 409);
    });
  });

  it('BE-42 [Negatif] PUT /master/menus/:id yang tidak ada mengembalikan 404', () => {
    cy.api({ method: 'PUT', path: '/master/menus/99999999', token: management, body: newMenu() }).its('status').should('eq', 404);
  });

  it('BE-43 [Positif] POST /purchases menambah stok barang', () => {
    const quantity = () => cy.api({ path: '/inventory-operations', token: management })
      .then(({ body }) => body.positions.find((item) => item.inventoryItemId === 1).quantity);
    quantity().then((before) => {
      cy.api({ method: 'POST', path: '/purchases', token: management, body: { purchaseDate: '2026-11-04', supplierName: 'Supplier Cypress', lines: [{ inventoryItemId: 1, quantity: 10, unitCost: 500 }] } }).then(({ status, body }) => {
        expect(status).to.eq(201);
        expect(body.purchase.totalAmount).to.eq(5000);
      });
      quantity().should('eq', before + 10);
    });
  });

  it('BE-44 [Negatif] POST /purchases menolak pembelian tanpa barang dengan 400', () => {
    cy.api({ method: 'POST', path: '/purchases', token: management, body: { purchaseDate: '2026-11-04', lines: [] } }).its('status').should('eq', 400);
  });

  it('BE-45 [Positif] POST /stock-adjustments dan /reverse mencatat koreksi beserta pembatalannya', () => {
    cy.api({ method: 'POST', path: '/stock-adjustments', token: management, body: { inventoryItemId: 2, quantityDelta: 3, reason: 'Koreksi hasil hitung fisik.' } }).then(({ status, body }) => {
      expect(status).to.eq(201);
      const request = { method: 'POST', path: `/stock-adjustments/${body.adjustment.id}/reverse`, token: management, body: { reason: 'Hitung ulang menunjukkan keliru.' } };
      cy.api(request).its('body.adjustment.status').should('eq', 'REVERSED');
      cy.api(request).its('status').should('eq', 409);
    });
  });

  it('BE-46 [Negatif] POST /stock-adjustments menolak stok minus dengan 422', () => {
    cy.api({ method: 'POST', path: '/stock-adjustments', token: management, body: { inventoryItemId: 2, quantityDelta: -999999, reason: 'Membuat stok menjadi minus.' } }).its('status').should('eq', 422);
  });

  it('BE-47 [Positif] POST /master/users/:id/reset-password mengganti password dan mewajibkan penggantian', () => {
    cy.createStaff(management).then((account) => {
      cy.api({ method: 'POST', path: `/master/users/${account.id}/reset-password`, token: management }).then(({ status, body }) => {
        expect(status).to.eq(200);
        cy.api({ method: 'POST', path: '/auth/login', body: { email: account.email, password: account.password } }).its('status').should('eq', 401);
        cy.apiLogin({ email: account.email, password: body.temporaryPassword }).its('user.mustChangePassword').should('eq', true);
      });
    });
  });

  it('BE-48 [Negatif] Reset password ditolak untuk Staff (403), akun sendiri (422), dan akun tidak ada (404)', () => {
    const reset = (id, token) => cy.api({ method: 'POST', path: `/master/users/${id}/reset-password`, token }).its('status');
    reset(managementId, staff).should('eq', 403);
    reset(managementId, management).should('eq', 422);
    reset(99999999, management).should('eq', 404);
  });

  it('BE-49 [Positif] GET /audit-logs mencatat tindakan terbaru', () => {
    const input = newMenu();
    cy.api({ method: 'POST', path: '/master/menus', token: management, body: input });
    cy.api({ path: '/audit-logs?limit=100', token: management }).then(({ status, body }) => {
      expect(status).to.eq(200);
      expect(JSON.stringify(body)).to.contain(input.code);
    });
  });
});
