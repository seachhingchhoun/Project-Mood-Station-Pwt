import { ACCOUNTS, addDays, stockOut, uniqueId } from './helpers';

const apiUrl = () => Cypress.expose('apiUrl');

/** cy.api({ method, path, token, body, demoNow }) – status gagal tidak menghentikan test. */
Cypress.Commands.add('api', ({ method = 'GET', path, token, body, demoNow }) =>
  cy.request({
    method,
    url: `${apiUrl()}${path}`,
    body,
    failOnStatusCode: false,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(demoNow ? { 'x-demo-now': demoNow } : {}) },
  }));

/** Login lewat API. Menerima 'staff', 'management', atau { email, password }; menghasilkan { token, user }. */
Cypress.Commands.add('apiLogin', (account = 'staff') =>
  cy.api({ method: 'POST', path: '/auth/login', body: ACCOUNTS[account] ?? account }).then((response) => {
    expect(response.status, 'login API').to.eq(200);
    return response.body;
  }));

/** Login lewat formulir dengan mengetik email dan password. */
Cypress.Commands.add('loginUI', (account = 'staff') => {
  const { email, password } = ACCOUNTS[account] ?? account;
  cy.visit('/login');
  cy.get('input[type="email"]').clear().type(email);
  cy.get('input[type="password"]').type(password, { log: false });
  cy.contains('button', 'Masuk').click();
});

/** Login cepat: token disimpan ke localStorage sebelum halaman dibuka. */
Cypress.Commands.add('loginBySession', (account = 'staff', path = '/') =>
  cy.apiLogin(account).then((session) => {
    cy.visit(path, {
      onBeforeLoad(window) {
        window.localStorage.setItem('moodstation.token', session.token);
        window.localStorage.setItem('moodstation.user', JSON.stringify(session.user));
        window.localStorage.setItem(`moodstation.theme.${session.user.id}`, 'light');
      },
    });
    return cy.wrap(session, { log: false });
  }));

/** Menambahkan header x-demo-now ke setiap permintaan /api dari browser. */
Cypress.Commands.add('useDemoTime', (demoNow) =>
  cy.intercept({ url: '**/api/**', middleware: true }, (request) => { request.headers['x-demo-now'] = demoNow; }));

/** 16.45 WIB pada bulan setelah laporan paling baru, untuk test yang membutuhkan laporan stok terakhir. */
Cypress.Commands.add('newestDemoNow', (managementToken) =>
  cy.api({ path: '/recaps', token: managementToken })
    .then(({ body }) => addDays(`${body.monthly.at(-1).reportMonth}-28T16:45:00+07:00`, 7)));

Cypress.Commands.add('createDraft', ({ token, demoNow, shiftId = 1, operationalDate }) =>
  cy.api({ method: 'POST', path: '/shift-reports', token, demoNow, body: { shiftId, operationalDate } }).then((response) => {
    expect(response.status, 'draft dibuat').to.eq(201);
    return response.body.report;
  }));

/** Laporan shift Pagi pada tanggal `demoNow` yang dibuat sistem karena tidak ada staff yang membukanya. */
Cypress.Commands.add('emptyReport', ({ demoNow }) =>
  cy.apiLogin('staff')
    .then(({ token }) => cy.api({ path: '/dashboard/staff', token, demoNow }))
    .then(({ body }) => body.availableShifts.find((shift) => shift.id === 1).report));

/** Membuat, mengisi, dan mengirim laporan shift Pagi. */
Cypress.Commands.add('createRecordedReport', ({ token, demoNow }) =>
  cy.createDraft({ token, demoNow }).then((report) => {
    cy.api({ method: 'PUT', path: `/shift-reports/${report.id}`, token, demoNow, body: { sales: [{ menuItemId: 2, qtySold: 3 }], inventory: stockOut(report) } });
    return cy.api({ method: 'POST', path: `/shift-reports/${report.id}/submit`, token, demoNow }).then((response) => {
      expect(response.status, 'laporan terkirim').to.eq(200);
      return response.body.report;
    });
  }));

/** Akun staff baru yang siap dipakai; menghasilkan { id, fullName, email, password }. */
Cypress.Commands.add('createStaff', (managementToken) => {
  const account = { fullName: `Staff ${uniqueId()}`, email: `staff-${uniqueId()}@test.local`, password: 'PasswordBaru123!' };
  return cy.api({ method: 'POST', path: '/master/users', token: managementToken, body: { fullName: account.fullName, email: account.email, role: 'STAFF', isActive: true } })
    .then(({ body }) => cy.apiLogin({ email: account.email, password: body.temporaryPassword })
      .then(({ token }) => cy.api({ method: 'POST', path: '/auth/change-password', token, body: { currentPassword: body.temporaryPassword, newPassword: account.password } }))
      .then(() => ({ ...account, id: body.user.id })));
});

/** Membuka drawer navigasi (menu samping) dan menunggu sampai terbuka. */
Cypress.Commands.add('openMenu', () => {
  cy.get('[aria-label="Buka menu navigasi"]').click();
  cy.get('.st-drawer-root').should('have.class', 'is-open');
});

/** Keluar lewat tombol "Keluar" di drawer navigasi. */
Cypress.Commands.add('logoutUI', () => {
  cy.openMenu();
  cy.contains('.st-drawer button', 'Keluar').click();
});
