import { ACCOUNTS } from '../../support/helpers';

describe('Login dan logout', () => {
  it('FE-01 [Positif] Halaman login menampilkan formulir tanpa tombol akun demo', () => {
    cy.visit('/login');
    cy.contains('h1', 'Masuk ke laporan shift').should('be.visible');
    cy.get('input[type="email"]').should('be.visible').and('have.value', '');
    cy.get('input[type="password"]').should('be.visible');
    cy.contains('button', 'Masuk').should('be.enabled');
    cy.contains(/pilih jenis akun/i).should('not.exist');
    cy.get('.login-card').should('not.contain.text', ACCOUNTS.staff.email).and('not.contain.text', ACCOUNTS.management.email);
  });

  it('FE-02 [Positif] Staff login dan masuk ke Shift saya', () => {
    cy.loginUI('staff');
    cy.location('pathname').should('eq', '/staff');
    cy.contains('h1', 'Shift saya').should('be.visible');
  });

  it('FE-03 [Positif] Management login dan masuk ke Ringkasan cafe', () => {
    cy.loginUI('management');
    cy.location('pathname').should('eq', '/management');
    cy.contains('h1', 'Ringkasan cafe').should('be.visible');
  });

  it('FE-04 [Negatif] Password salah menampilkan pesan dan tetap di halaman login', () => {
    cy.loginUI({ email: ACCOUNTS.staff.email, password: 'PasswordSalah1' });
    cy.get('[role="alert"]').should('contain.text', 'tidak sesuai');
    cy.location('pathname').should('eq', '/login');
  });

  it('FE-05 [Negatif] Formulir kosong dan email tidak valid tidak dikirim', () => {
    cy.intercept('POST', '**/api/auth/login', cy.spy().as('loginRequest'));
    cy.visit('/login');
    cy.contains('button', 'Masuk').click();
    cy.get('input[type="email"]:invalid').should('exist');
    cy.get('input[type="email"]').type('bukan-email');
    cy.get('input[type="password"]').type('rahasia');
    cy.contains('button', 'Masuk').click();
    cy.get('input[type="email"]').then(([input]) => expect(input.validity.typeMismatch).to.eq(true));
    cy.get('@loginRequest').should('not.have.been.called');
  });

  it('FE-06 [Positif] Petunjuk Lupa password dapat dibuka dan ditutup', () => {
    cy.visit('/login');
    cy.contains('button', 'Lupa password?').click();
    cy.get('#login-help').should('be.visible').and('contain.text', 'Hubungi Management');
    cy.contains('button', 'Lupa password?').click();
    cy.get('#login-help').should('not.exist');
  });

  it('FE-07 [Positif] Logout menghapus sesi dan email terakhir tetap terisi', () => {
    cy.loginUI('staff');
    cy.location('pathname').should('eq', '/staff');
    cy.get('[aria-label="Keluar"]').click();
    cy.location('pathname').should('eq', '/login');
    cy.window().then((window) => expect(window.localStorage.getItem('moodstation.token')).to.eq(null));
    cy.get('input[type="email"]').should('have.value', ACCOUNTS.staff.email);
    cy.get('input[type="password"]').should('have.value', '').and('have.focus');
    cy.visit('/staff');
    cy.location('pathname').should('eq', '/login');
  });

  it('FE-08 [Negatif] Konfirmasi password baru yang berbeda ditolak', () => {
    cy.apiLogin('management').then(({ token }) => {
      cy.createStaff(token).then((account) => {
        cy.api({ method: 'POST', path: `/master/users/${account.id}/reset-password`, token }).then(({ body }) => {
          cy.loginUI({ email: account.email, password: body.temporaryPassword });
          cy.location('pathname').should('eq', '/change-password');
          cy.get('input[type="password"]').eq(0).type(body.temporaryPassword);
          cy.get('input[type="password"]').eq(1).type('PasswordBaru456!');
          cy.get('input[type="password"]').eq(2).type('PasswordLain456!');
          cy.contains('button', 'Simpan dan lanjut').click();
          cy.get('[role="alert"]').should('contain.text', 'belum sama');
          cy.location('pathname').should('eq', '/change-password');
        });
      });
    });
  });
});
