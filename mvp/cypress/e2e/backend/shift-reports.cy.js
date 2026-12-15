import { addDays, atTime, demoDate, randomDemoLate, randomDemoMorning, randomDemoNewest, randomDemoNow, stockOut } from '../../support/helpers';

const LATE_REASON = 'Internet cafe mati sampai shift berakhir.';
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

  it('BE-26 [Positif] GET /dashboard/staff memuat daftar laporan terlewat', () => {
    const demoNow = randomDemoLate();
    cy.api({ path: '/dashboard/staff', token: staff, demoNow }).then(({ status, body }) => {
      expect(status).to.eq(200);
      const pagi = body.missedReports.find(({ access }) => access.operationalDate === demoDate(demoNow) && access.shiftId === 1);
      expect(pagi.access).to.include({ state: 'LATE', isLate: true });
      const lateUntil = new Date(atTime(addDays(demoNow, 1), '17:00')).getTime();
      expect(new Date(pagi.access.lateUntil).getTime()).to.eq(lateUntil);
    });
  });

  it('BE-27 [Positif] Laporan terlambat dengan alasan direkam dan ditandai LATE_SUBMISSION', () => {
    const demoNow = randomDemoLate();
    const operationalDate = demoDate(addDays(demoNow, -1));
    cy.createDraft({ token: staff, demoNow, shiftId: 2, operationalDate }).then((report) => {
      expect(report.operationalDate).to.eq(operationalDate);
      cy.api({ method: 'PUT', path: `/shift-reports/${report.id}`, token: staff, demoNow, body: { sales: [{ menuItemId: 2, qtySold: 1 }], inventory: stockOut(report) } });
      cy.api({ method: 'POST', path: `/shift-reports/${report.id}/submit`, token: staff, demoNow, body: { lateReason: LATE_REASON } }).then(({ status, body }) => {
        expect(status).to.eq(200);
        expect(body.report.lateReason).to.eq(LATE_REASON);
        expect(body.report.flags.find((flag) => flag.type === 'LATE_SUBMISSION').severity).to.eq('WARNING');
      });
    });
  });

  it('BE-28 [Negatif] Laporan terlambat tanpa alasan ditolak 422 dan alasan pendek ditolak 400', () => {
    const demoNow = randomDemoLate();
    cy.createDraft({ token: staff, demoNow, operationalDate: demoDate(demoNow) }).then((report) => {
      const path = `/shift-reports/${report.id}/submit`;
      cy.api({ method: 'POST', path, token: staff, demoNow }).its('status').should('eq', 422);
      cy.api({ method: 'POST', path, token: staff, demoNow, body: { lateReason: 'lupa' } }).its('status').should('eq', 400);
    });
  });

  it('BE-29 [Negatif] Shift yang lewat lebih dari 24 jam terkunci dengan 422', () => {
    const demoNow = randomDemoLate();
    cy.api({ method: 'POST', path: '/shift-reports', token: staff, demoNow, body: { shiftId: 1, operationalDate: demoDate(addDays(demoNow, -1)) } }).its('status').should('eq', 422);
  });

  it('BE-60 [Positif] Laporan masih normal sampai menit terakhir shift dan langsung terlambat saat shift berakhir', () => {
    const demoNow = randomDemoNow();
    cy.createDraft({ token: staff, demoNow }).then((report) => {
      const accessAt = (time) => cy.api({ path: `/shift-reports/${report.id}`, token: staff, demoNow: atTime(demoNow, time) }).its('body.report.access');
      accessAt('16:59').should('include', { state: 'ACTIVE', canSubmit: true, isLate: false });
      accessAt('17:00').should('include', { state: 'LATE', canSubmit: true, isLate: true });
      cy.api({ method: 'PUT', path: `/shift-reports/${report.id}`, token: staff, demoNow, body: { sales: [{ menuItemId: 2, qtySold: 1 }], inventory: stockOut(report) } });
      const submit = (time) => cy.api({ method: 'POST', path: `/shift-reports/${report.id}/submit`, token: staff, demoNow: atTime(demoNow, time) });
      submit('17:00').its('status').should('eq', 422);
      submit('16:59').then(({ status, body }) => {
        expect(status).to.eq(200);
        expect(body.report.flags.map((flag) => flag.type)).not.to.include('LATE_SUBMISSION');
      });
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
    const demoNow = randomDemoNewest();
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
