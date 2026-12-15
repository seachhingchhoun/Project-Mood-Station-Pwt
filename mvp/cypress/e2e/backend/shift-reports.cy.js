import { addDays, atTime, demoDate, randomDemoLate, randomDemoMorning, randomDemoNow, stockOut } from '../../support/helpers';

const REOPEN_REASON = 'Laporan belum lengkap saat shift berakhir.';
const ASSIGN_REASON = 'Staff semula pulang karena sakit.';

describe('API laporan shift', () => {
  let staff;
  let management;
  beforeEach(() => {
    cy.apiLogin('staff').then((session) => { staff = session.token; });
    cy.apiLogin('management').then((session) => { management = session.token; });
  });

  it('BE-11 [Positif] GET /bootstrap mengembalikan shift, menu, dan barang aktif', () => {
    cy.api({ path: '/bootstrap', token: staff }).then(({ status, body }) => {
      expect(status).to.eq(200);
      expect(body.shifts).to.have.length(4);
      expect(body.menus).to.be.an('array').and.not.be.empty;
      expect(body.inventoryItems).to.be.an('array').and.not.be.empty;
    });
  });

  it('BE-12 [Positif] GET /dashboard/staff menampilkan shift aktif sesuai waktu', () => {
    cy.api({ path: '/dashboard/staff', token: staff, demoNow: randomDemoMorning() }).then(({ status, body }) => {
      expect(status).to.eq(200);
      const pagi = body.availableShifts.find((shift) => shift.id === 1);
      expect(pagi.access).to.include({ state: 'ACTIVE', canCreate: true, canSubmit: false });
    });
  });

  it('BE-13 [Negatif] GET /dashboard/staff menolak Management dengan 403', () => {
    cy.api({ path: '/dashboard/staff', token: management }).its('status').should('eq', 403);
  });

  it('BE-14 [Positif] POST /shift-reports membuat draft dengan 201', () => {
    const demoNow = randomDemoNow();
    cy.api({ method: 'POST', path: '/shift-reports', token: staff, demoNow, body: { shiftId: 1 } }).then(({ status, body }) => {
      expect(status).to.eq(201);
      expect(body.report).to.include({ status: 'DRAFT', shiftId: 1, operationalDate: demoDate(demoNow) });
      expect(body.report.inventory).to.be.an('array').and.not.be.empty;
    });
  });

  it('BE-15 [Negatif] POST /shift-reports menolak shift yang belum dimulai dengan 422', () => {
    cy.api({ method: 'POST', path: '/shift-reports', token: staff, demoNow: randomDemoMorning(), body: { shiftId: 2 } }).then(({ status, body }) => {
      expect(status).to.eq(422);
      expect(body.message).to.be.a('string').and.not.be.empty;
    });
  });

  it('BE-16 [Negatif] POST /shift-reports menolak body tanpa shiftId dengan 400', () => {
    cy.api({ method: 'POST', path: '/shift-reports', token: staff, body: {} }).its('status').should('eq', 400);
  });

  it('BE-17 [Negatif] POST /shift-reports menolak shift yang sudah diambil staff lain dengan 409', () => {
    const demoNow = randomDemoNow();
    cy.createDraft({ token: staff, demoNow });
    cy.createStaff(management)
      .then((other) => cy.apiLogin(other))
      .then(({ token }) => cy.api({ method: 'POST', path: '/shift-reports', token, demoNow, body: { shiftId: 1 } }))
      .its('status').should('eq', 409);
  });

  it('BE-18 [Positif] PUT /shift-reports/:id menyimpan penjualan dan menghitung total', () => {
    const demoNow = randomDemoNow();
    cy.createDraft({ token: staff, demoNow }).then((report) => {
      cy.api({ method: 'PUT', path: `/shift-reports/${report.id}`, token: staff, demoNow, body: { sales: [{ menuItemId: 2, qtySold: 4 }], inventory: stockOut(report) } }).then(({ status, body }) => {
        expect(status).to.eq(200);
        const line = body.report.sales.find((sale) => sale.menuItemId === 2);
        expect(line.qtySold).to.eq(4);
        expect(body.report.totalSalesAmount).to.eq(4 * line.unitPriceSnapshot);
      });
    });
  });

  it('BE-19 [Negatif] PUT /shift-reports/:id menolak qty desimal dengan 400', () => {
    const demoNow = randomDemoNow();
    cy.createDraft({ token: staff, demoNow }).then((report) => {
      cy.api({ method: 'PUT', path: `/shift-reports/${report.id}`, token: staff, demoNow, body: { sales: [{ menuItemId: 2, qtySold: 1.5 }], inventory: stockOut(report) } }).its('status').should('eq', 400);
    });
  });

  it('BE-20 [Positif] POST /shift-reports/:id/submit merekam laporan', () => {
    cy.createRecordedReport({ token: staff, demoNow: randomDemoNow() }).then((report) => {
      expect(report.status).to.eq('RECORDED');
      expect(report.totalSalesAmount).to.be.greaterThan(0);
    });
  });

  it('BE-21 [Negatif] POST /shift-reports/:id/submit menolak sebelum waktu kirim dibuka dengan 422', () => {
    const demoNow = randomDemoMorning();
    cy.createDraft({ token: staff, demoNow }).then((report) => {
      cy.api({ method: 'POST', path: `/shift-reports/${report.id}/submit`, token: staff, demoNow }).then(({ status, body }) => {
        expect(status).to.eq(422);
        expect(body.message).to.contain('16.30');
      });
    });
  });

  it('BE-22 [Negatif] POST /shift-reports/:id/submit menolak 0 penjualan tanpa catatan dengan 422', () => {
    const demoNow = randomDemoNow();
    cy.createDraft({ token: staff, demoNow }).then((report) => {
      cy.api({ method: 'POST', path: `/shift-reports/${report.id}/submit`, token: staff, demoNow }).then(({ status, body }) => {
        expect(status).to.eq(422);
        expect(body.message).to.match(/catatan/i);
      });
    });
  });

  it('BE-23 [Negatif] PUT pada laporan yang sudah direkam ditolak dengan 409', () => {
    const demoNow = randomDemoNow();
    cy.createRecordedReport({ token: staff, demoNow }).then((report) => {
      cy.api({ method: 'PUT', path: `/shift-reports/${report.id}`, token: staff, demoNow, body: { sales: [], inventory: stockOut(report) } }).its('status').should('eq', 409);
    });
  });

  it('BE-24 [Positif] GET /shift-reports/:id mengembalikan rincian laporan', () => {
    const demoNow = randomDemoNow();
    cy.createDraft({ token: staff, demoNow }).then((report) => {
      cy.api({ path: `/shift-reports/${report.id}`, token: management, demoNow }).then(({ status, body }) => {
        expect(status).to.eq(200);
        expect(body.report).to.include({ id: report.id, reportNo: report.reportNo });
      });
    });
  });

  it('BE-25 [Negatif] GET /shift-reports/:id yang tidak ada mengembalikan 404', () => {
    cy.api({ path: '/shift-reports/99999999', token: management }).its('status').should('eq', 404);
  });

  it('BE-26 [Positif] Draft yang belum dikirim terkirim otomatis dengan isi terakhirnya saat shift berakhir', () => {
    const demoNow = randomDemoNow();
    cy.createDraft({ token: staff, demoNow }).then((report) => {
      cy.api({ method: 'PUT', path: `/shift-reports/${report.id}`, token: staff, demoNow, body: { sales: [{ menuItemId: 2, qtySold: 4 }], inventory: stockOut(report) } });
      const at = (time) => cy.api({ path: `/shift-reports/${report.id}`, token: staff, demoNow: atTime(demoNow, time) }).its('body.report');
      at('16:59').its('status').should('eq', 'DRAFT');
      at('17:00').then((sent) => {
        expect(sent).to.include({ status: 'RECORDED', submittedBy: report.submittedBy });
        expect(sent.totals.totalQty).to.eq(4);
        expect(sent.flags.find((flag) => flag.type === 'AUTO_SUBMITTED').severity).to.eq('WARNING');
      });
      cy.api({ path: '/audit-logs?limit=500', token: management }).then(({ body }) => {
        expect(body.auditLogs.find((entry) => entry.action === 'AUTO_SUBMIT' && entry.entityId === report.id).actorName).to.eq('Sistem');
      });
    });
  });

  it('BE-27 [Positif] Shift yang tidak dibuka siapa pun mendapat laporan kosong otomatis', () => {
    cy.emptyReport({ demoNow: randomDemoLate() }).then((report) => {
      expect(report).to.include({ status: 'RECORDED', needsAssignee: true, totalSalesAmount: 0 });
      expect(report.flags.find((flag) => flag.type === 'AUTO_SUBMITTED').severity).to.eq('CRITICAL');
    });
  });

  it('BE-28 [Positif] Management menunjuk staff saat membuka laporan kosong, lalu staff melengkapinya', () => {
    const demoNow = randomDemoLate();
    cy.emptyReport({ demoNow }).then((report) => {
      const path = `/shift-reports/${report.id}`;
      cy.api({ method: 'POST', path: `${path}/reopen`, token: management, demoNow, body: { reason: REOPEN_REASON } }).its('status').should('eq', 422);
      cy.apiLogin('staff').then(({ user }) => {
        cy.api({ method: 'POST', path: `${path}/reopen`, token: management, demoNow, body: { reason: REOPEN_REASON, assigneeId: user.id } }).then(({ status, body }) => {
          expect(status).to.eq(200);
          expect(body.report).to.include({ status: 'REOPENED', submittedBy: user.id, needsAssignee: false });
        });
      });
      cy.api({ method: 'PUT', path, token: staff, demoNow, body: { sales: [{ menuItemId: 2, qtySold: 3 }], inventory: stockOut(report) } }).its('status').should('eq', 200);
      cy.api({ method: 'POST', path: `${path}/submit`, token: staff, demoNow }).then(({ status, body }) => {
        expect(status).to.eq(200);
        expect(body.report.totals.totalQty).to.eq(3);
        expect(body.report.flags.map((flag) => flag.type)).not.to.include('AUTO_SUBMITTED');
      });
    });
  });

  it('BE-29 [Negatif] Staff tidak dapat membuat, mengubah, atau mengirim laporan setelah shift berakhir', () => {
    const demoNow = randomDemoNow();
    const ended = atTime(demoNow, '17:00');
    cy.createDraft({ token: staff, demoNow }).then((report) => {
      const path = `/shift-reports/${report.id}`;
      cy.api({ method: 'PUT', path, token: staff, demoNow: ended, body: { sales: [], inventory: stockOut(report) } }).its('status').should('eq', 409);
      cy.api({ method: 'POST', path: `${path}/submit`, token: staff, demoNow: ended }).its('status').should('eq', 409);
      cy.api({ method: 'POST', path: '/shift-reports', token: staff, demoNow: ended, body: { shiftId: 1, operationalDate: demoDate(demoNow) } }).its('status').should('eq', 422);
    });
  });

  it('BE-60 [Negatif] Akun Sistem tidak dapat login dan tidak tampil di master data', () => {
    cy.api({ method: 'POST', path: '/auth/login', body: { email: 'sistem@moodstation.local', password: 'Sistem123!' } }).its('status').should('eq', 401);
    cy.api({ path: '/master', token: management }).then(({ body }) => {
      expect(body.users.map((user) => user.email)).not.to.include('sistem@moodstation.local');
    });
  });

  it('BE-30 [Positif] Stok keluar melebihi stok sistem dicatat apa adanya dan ditandai CRITICAL', () => {
    const demoNow = randomDemoNow();
    cy.createDraft({ token: staff, demoNow }).then((report) => {
      const item = report.inventory.find((line) => Number.isInteger(line.openingQty));
      const outgoingQty = item.openingQty + 5;
      const body = { sales: [{ menuItemId: 2, qtySold: 1 }], inventory: stockOut(report, { [item.inventoryItemId]: outgoingQty }) };
      cy.api({ method: 'PUT', path: `/shift-reports/${report.id}`, token: staff, demoNow, body }).then((response) => {
        expect(response.status).to.eq(200);
        const line = response.body.report.inventory.find((entry) => entry.inventoryItemId === item.inventoryItemId);
        expect(line).to.include({ outgoingQty, expectedEndingQty: -5, actualEndingQty: 0, varianceQty: 5 });
      });
      cy.api({ method: 'POST', path: `/shift-reports/${report.id}/submit`, token: staff, demoNow }).then((response) => {
        expect(response.body.report.flags.find((flag) => flag.type === 'STOCK_CONTINUITY').severity).to.eq('CRITICAL');
      });
    });
  });

  it('BE-59 [Positif] Stok awal shift Malam mengikuti laporan shift Pagi yang dikirim belakangan', () => {
    cy.newestDemoNow(management).then((demoNow) => {
      cy.createDraft({ token: staff, demoNow, shiftId: 1 }).then((pagi) => {
        cy.createDraft({ token: staff, demoNow, shiftId: 2 }).then((malam) => {
          const item = pagi.inventory.find((line) => line.openingQty >= 5);
          const body = (report, qty) => ({ sales: [{ menuItemId: 2, qtySold: 1 }], inventory: stockOut(report, { [item.inventoryItemId]: qty }) });
          cy.api({ method: 'PUT', path: `/shift-reports/${pagi.id}`, token: staff, demoNow, body: body(pagi, 2) });
          cy.api({ method: 'POST', path: `/shift-reports/${pagi.id}/submit`, token: staff, demoNow }).its('status').should('eq', 200);
          cy.api({ method: 'PUT', path: `/shift-reports/${malam.id}`, token: staff, demoNow, body: body(malam, 1) }).then((response) => {
            const line = response.body.report.inventory.find((entry) => entry.inventoryItemId === item.inventoryItemId);
            expect(line).to.include({ openingQty: item.openingQty - 2, actualEndingQty: item.openingQty - 3 });
          });
        });
      });
    });
  });

  it('BE-61 [Positif] Koreksi laporan lama tetap mengubah stok walau shift berikutnya sudah terkirim', () => {
    const stockOf = (id) => cy.api({ path: '/inventory-operations', token: management }).then(({ body }) => body.positions.find((entry) => entry.inventoryItemId === id).quantity);
    cy.newestDemoNow(management).then((demoNow) => {
      cy.createDraft({ token: staff, demoNow, shiftId: 1 }).then((pagi) => {
        const item = pagi.inventory.find((line) => line.openingQty >= 10);
        const save = (report, qty, time) => cy.api({ method: 'PUT', path: `/shift-reports/${report.id}`, token: staff, demoNow: time, body: { sales: [{ menuItemId: 2, qtySold: 1 }], inventory: stockOut(report, { [item.inventoryItemId]: qty }) } }).its('status').should('eq', 200);
        save(pagi, 2, demoNow);
        cy.createDraft({ token: staff, demoNow, shiftId: 2 }).then((malam) => {
          save(malam, 1, demoNow);
          const nextDay = atTime(addDays(demoNow, 1), '00:00');
          cy.api({ path: '/dashboard/staff', token: staff, demoNow: nextDay });
          stockOf(item.inventoryItemId).should('eq', item.openingQty - 3);
          cy.api({ method: 'POST', path: `/shift-reports/${pagi.id}/reopen`, token: management, demoNow: nextDay, body: { reason: REOPEN_REASON } }).its('status').should('eq', 200);
          stockOf(item.inventoryItemId).should('eq', item.openingQty - 1);
          save(pagi, 5, nextDay);
          cy.api({ method: 'POST', path: `/shift-reports/${pagi.id}/submit`, token: staff, demoNow: nextDay }).its('status').should('eq', 200);
          stockOf(item.inventoryItemId).should('eq', item.openingQty - 6);
        });
      });
    });
  });

  it('BE-62 [Positif] Pembelian setelah laporan terkirim tetap terhitung sesudah laporan dikoreksi', () => {
    const stockOf = (id) => cy.api({ path: '/inventory-operations', token: management }).then(({ body }) => body.positions.find((entry) => entry.inventoryItemId === id).quantity);
    cy.newestDemoNow(management).then((demoNow) => {
      cy.createRecordedReport({ token: staff, demoNow }).then((report) => {
        const item = report.inventory.find((line) => line.openingQty >= 5);
        cy.api({ method: 'POST', path: '/purchases', token: management, body: { purchaseDate: '2026-12-01', lines: [{ inventoryItemId: item.inventoryItemId, quantity: 10, unitCost: 1000 }] } }).its('status').should('eq', 201);
        cy.api({ method: 'POST', path: `/shift-reports/${report.id}/reopen`, token: management, demoNow, body: { reason: REOPEN_REASON } });
        cy.api({ method: 'PUT', path: `/shift-reports/${report.id}`, token: staff, demoNow, body: { sales: [{ menuItemId: 2, qtySold: 1 }], inventory: stockOut(report, { [item.inventoryItemId]: 3 }) } });
        cy.api({ method: 'POST', path: `/shift-reports/${report.id}/submit`, token: staff, demoNow }).its('status').should('eq', 200);
        stockOf(item.inventoryItemId).should('eq', item.openingQty + 10 - 3);
      });
    });
  });

  it('BE-31 [Positif] POST /shift-reports/:id/assign mengalihkan draft ke staff lain', () => {
    const demoNow = randomDemoNow();
    cy.createStaff(management).then((other) => {
      cy.createDraft({ token: staff, demoNow }).then((report) => {
        cy.api({ method: 'POST', path: `/shift-reports/${report.id}/assign`, token: management, demoNow, body: { assigneeId: other.id, reason: ASSIGN_REASON } }).then(({ status, body }) => {
          expect(status).to.eq(200);
          expect(body.report.submittedBy).to.eq(other.id);
        });
        cy.api({ path: `/shift-reports/${report.id}`, token: staff, demoNow }).its('status').should('eq', 403);
      });
    });
  });

  it('BE-32 [Negatif] Pengalihan ditolak untuk Staff (403), alasan pendek (400), dan penerima bukan staff (422)', () => {
    cy.createDraft({ token: staff, demoNow: randomDemoNow() }).then((report) => {
      cy.apiLogin('management').then(({ user }) => {
        const path = `/shift-reports/${report.id}/assign`;
        cy.api({ method: 'POST', path, token: staff, body: { assigneeId: user.id, reason: ASSIGN_REASON } }).its('status').should('eq', 403);
        cy.api({ method: 'POST', path, token: management, body: { assigneeId: user.id, reason: 'sakit' } }).its('status').should('eq', 400);
        cy.api({ method: 'POST', path, token: management, body: { assigneeId: user.id, reason: ASSIGN_REASON } }).its('status').should('eq', 422);
      });
    });
  });

  it('BE-33 [Negatif] Pengalihan laporan yang sudah direkam ditolak dengan 409', () => {
    cy.createStaff(management).then((other) => {
      cy.createRecordedReport({ token: staff, demoNow: randomDemoNow() }).then((report) => {
        cy.api({ method: 'POST', path: `/shift-reports/${report.id}/assign`, token: management, body: { assigneeId: other.id, reason: ASSIGN_REASON } }).its('status').should('eq', 409);
      });
    });
  });

  it('BE-34 [Positif] POST /shift-reports/:id/reopen membuka laporan untuk diperbaiki', () => {
    cy.createRecordedReport({ token: staff, demoNow: randomDemoNow() }).then((report) => {
      cy.api({ method: 'POST', path: `/shift-reports/${report.id}/reopen`, token: management, body: { reason: 'Jumlah penjualan perlu dikoreksi.' } }).then(({ status, body }) => {
        expect(status).to.eq(200);
        expect(body.report.status).to.eq('REOPENED');
      });
    });
  });

  it('BE-35 [Positif] POST /shift-reports/:id/cancel membatalkan draft', () => {
    cy.createDraft({ token: staff, demoNow: randomDemoNow() }).then((report) => {
      cy.api({ method: 'POST', path: `/shift-reports/${report.id}/cancel`, token: management, body: { reason: 'Draft dibuat pada shift keliru.' } }).then(({ status, body }) => {
        expect(status).to.eq(200);
        expect(body.report.status).to.eq('CANCELLED');
      });
    });
  });
});
