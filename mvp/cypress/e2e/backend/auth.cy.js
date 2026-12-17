import { ACCOUNTS, uniqueId } from '../../support/helpers';

describe('API autentikasi', () => {
  it('BE-01 [Positif] GET /health mengembalikan status ok', () => {
    cy.api({ path: '/health' }).then(({ status, body }) => {
      expect(status).to.eq(200);
      expect(body).to.include({ status: 'ok', mode: 'memory' });
    });
  });

  it('BE-02 [Positif] POST /auth/login mengembalikan token dan data pengguna', () => {
    cy.api({ method: 'POST', path: '/auth/login', body: ACCOUNTS.staff }).then(({ status, body }) => {
      expect(status).to.eq(200);
      expect(body.token).to.be.a('string').and.not.be.empty;
      expect(body.user).to.include({ email: ACCOUNTS.staff.email, role: 'STAFF' });
      expect(body.user).not.to.have.property('passwordHash');
    });
  });

  it('BE-03 [Negatif] POST /auth/login menolak password salah dengan 401', () => {
    cy.api({ method: 'POST', path: '/auth/login', body: { email: ACCOUNTS.staff.email, password: 'PasswordSalah1' } }).then(({ status, body }) => {
      expect(status).to.eq(401);
      expect(body.message).to.contain('tidak sesuai');
      expect(body).not.to.have.property('token');
    });
  });

  it('BE-04 [Negatif] POST /auth/login menolak format email salah dengan 400', () => {
    cy.api({ method: 'POST', path: '/auth/login', body: { email: 'bukan-email', password: 'Staff123!' } }).then(({ status, body }) => {
      expect(status).to.eq(400);
      expect(body.issues[0].path).to.deep.eq(['email']);
    });
  });

  it('BE-05 [Positif] GET /auth/me mengembalikan pemilik token', () => {
    cy.apiLogin('management').then(({ token }) => cy.api({ path: '/auth/me', token })).then(({ status, body }) => {
      expect(status).to.eq(200);
      expect(body.user).to.include({ email: ACCOUNTS.management.email, role: 'MANAGEMENT' });
    });
  });

  it('BE-06 [Negatif] Endpoint terlindungi menolak permintaan tanpa token dengan 401', () => {
    cy.api({ path: '/bootstrap' }).its('status').should('eq', 401);
  });

  it('BE-07 [Negatif] Endpoint terlindungi menolak token palsu dengan 401', () => {
    cy.api({ path: '/bootstrap', token: 'token.palsu.sekali' }).its('status').should('eq', 401);
  });

  describe('password sementara', () => {
    let account;
    let session;
    beforeEach(() => {
      const email = `sementara-${uniqueId()}@test.local`;
      cy.apiLogin('management')
        .then(({ token }) => cy.api({ method: 'POST', path: '/master/users', token, body: { fullName: 'Staff Sementara', email, role: 'STAFF', isActive: true } }))
        .then(({ body }) => {
          account = { email, password: body.temporaryPassword };
          cy.apiLogin(account).then((result) => { session = result; });
        });
    });

    it('BE-08 [Positif] POST /auth/change-password membuka akses akun dengan password sementara', () => {
      cy.api({ method: 'POST', path: '/auth/change-password', token: session.token, body: { currentPassword: account.password, newPassword: 'PasswordBaru123!' } }).then(({ status, body }) => {
        expect(status).to.eq(200);
        expect(body.user.mustChangePassword).to.eq(false);
        cy.api({ path: '/dashboard/staff', token: body.token }).its('status').should('eq', 200);
      });
    });

    it('BE-09 [Negatif] Akun dengan password sementara ditahan dengan 428', () => {
      cy.api({ path: '/bootstrap', token: session.token }).then(({ status, body }) => {
        expect(status).to.eq(428);
        expect(body.message).to.contain('wajib diganti');
      });
    });

    it('BE-10 [Negatif] POST /auth/change-password menolak password baru yang terlalu pendek dengan 400', () => {
      cy.api({ method: 'POST', path: '/auth/change-password', token: session.token, body: { currentPassword: account.password, newPassword: 'pendek' } }).its('status').should('eq', 400);
    });
  });
});
