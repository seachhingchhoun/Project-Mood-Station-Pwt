const TEST_MONTHS = ['2003-01', '2003-02'];
const ALPHAS = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((step) => step / 10);

/** Perhitungan pembanding yang ditulis terpisah dari kode aplikasi. */
const expectedForecast = (actuals, alpha) => {
  let fitted = actuals[0];
  const errors = [];
  actuals.forEach((actual, index) => {
    if (index > 0) errors.push({ error: Math.abs(actual - fitted), actual });
    fitted = alpha * actual + (1 - alpha) * fitted;
  });
  const average = (pick) => errors.reduce((total, item) => total + pick(item), 0) / errors.length;
  return {
    forecast: fitted,
    mae: average(({ error }) => error),
    mse: average(({ error }) => error ** 2),
    mape: average(({ error, actual }) => error / actual * 100),
  };
};

describe('API prakiraan penjualan minuman', () => {
  let management;
  let staff;
  const removeTestMonths = () => TEST_MONTHS.forEach((month) => cy.api({ method: 'DELETE', path: `/beverage-sales/${month}`, token: management }));
  const forecast = (alpha) => cy.api({ path: `/beverage-forecast?alpha=${alpha}`, token: management });

  beforeEach(() => {
    cy.apiLogin('staff').then((session) => { staff = session.token; });
    cy.apiLogin('management').then((session) => { management = session.token; removeTestMonths(); });
  });
  after(removeTestMonths);

  it('BE-50 [Positif] GET /beverage-forecast dengan α 0,3 sesuai rumus SES', () => {
    forecast('0.3').then(({ status, body }) => {
      expect(status).to.eq(200);
      const expected = expectedForecast(body.history.map((item) => item.actual), 0.3);
      ['forecast', 'mae', 'mse', 'mape'].forEach((key) => expect(body[key], key).to.be.closeTo(expected[key], 0.01));
      expect(body.history[0].fitted, 'F1 = A1').to.eq(body.history[0].actual);
    });
  });

  it('BE-51 [Positif] α otomatis memilih MSE terkecil dari 0,1 sampai 0,9', () => {
    forecast('auto').then(({ status, body }) => {
      expect(status).to.eq(200);
      const actuals = body.history.map((item) => item.actual);
      const smallest = Math.min(...ALPHAS.map((alpha) => expectedForecast(actuals, alpha).mse));
      expect(body.mse).to.be.closeTo(smallest, 0.01);
      expect(expectedForecast(actuals, body.alpha).mse).to.be.closeTo(smallest, 0.01);
    });
  });

  it('BE-52 [Negatif] GET /beverage-forecast menolak α di luar 0,1–0,9 dengan 400', () => {
    ['0', '0.05', '1', 'abc'].forEach((alpha) => forecast(alpha).its('status').should('eq', 400));
  });

  it('BE-53 [Positif] PUT /beverage-sales/:month menambah (201) lalu memperbarui (200) data', () => {
    const path = `/beverage-sales/${TEST_MONTHS[0]}`;
    cy.api({ method: 'PUT', path, token: management, body: { qtySold: 800, note: 'Nota lama' } }).then(({ status, body }) => {
      expect(status).to.eq(201);
      expect(body.entry).to.include({ month: TEST_MONTHS[0], qtySold: 800, note: 'Nota lama' });
    });
    cy.api({ method: 'PUT', path, token: management, body: { qtySold: 850 } }).then(({ status, body }) => {
      expect(status).to.eq(200);
      expect(body.entry.qtySold).to.eq(850);
    });
    forecast('auto').its('body.missingMonths').should('include', TEST_MONTHS[1]);
  });

  it('BE-54 [Positif] DELETE /beverage-sales/:month menghapus data dan tercatat di audit log', () => {
    const path = `/beverage-sales/${TEST_MONTHS[1]}`;
    cy.api({ method: 'PUT', path, token: management, body: { qtySold: 10 } });
    cy.api({ method: 'DELETE', path, token: management }).its('status').should('eq', 200);
    cy.api({ path: '/audit-logs?limit=100', token: management }).then(({ body }) => {
      expect(body.auditLogs.some((entry) => entry.action === 'DELETE' && entry.entityId === 200302)).to.eq(true);
    });
  });

  it('BE-55 [Negatif] DELETE /beverage-sales/:month yang tidak ada mengembalikan 404', () => {
    cy.api({ method: 'DELETE', path: `/beverage-sales/${TEST_MONTHS[0]}`, token: management }).its('status').should('eq', 404);
  });

  it('BE-56 [Negatif] PUT /beverage-sales/:month menolak qty dan bulan yang salah dengan 400', () => {
    [{ qtySold: -1 }, { qtySold: 2.5 }, {}].forEach((body) => {
      cy.api({ method: 'PUT', path: `/beverage-sales/${TEST_MONTHS[0]}`, token: management, body }).its('status').should('eq', 400);
    });
    cy.api({ method: 'PUT', path: '/beverage-sales/2003-13', token: management, body: { qtySold: 1 } }).its('status').should('eq', 400);
  });

  it('BE-57 [Negatif] PUT /beverage-sales/:month menolak bulan mendatang dengan 422', () => {
    cy.api({ method: 'PUT', path: '/beverage-sales/2031-07', token: management, demoNow: '2031-06-30T12:00:00+07:00', body: { qtySold: 1 } }).its('status').should('eq', 422);
  });

  it('BE-58 [Negatif] Staff tidak dapat mengubah data bulanan (403)', () => {
    cy.api({ method: 'PUT', path: `/beverage-sales/${TEST_MONTHS[0]}`, token: staff, body: { qtySold: 1 } }).its('status').should('eq', 403);
    cy.api({ method: 'DELETE', path: `/beverage-sales/${TEST_MONTHS[0]}`, token: staff }).its('status').should('eq', 403);
  });
});
