import { uniqueId } from '../../support/helpers';

const masterField = (label) => cy.contains('.master-field', label).find('input, select');

describe('Halaman Management', () => {
  it('FE-31 [Positif] Dashboard dapat berpindah antara ringkasan harian dan bulanan', () => {
    cy.loginBySession('management');
    cy.get('[data-period="day"]').should('have.attr', 'aria-pressed', 'true');
    cy.get('[data-period="month"]').click().should('have.attr', 'aria-pressed', 'true');
    cy.contains('h2', 'Rekap bulanan').should('be.visible');
    cy.contains('button', 'Unduh CSV').should('be.visible');
  });

  it('FE-32 [Positif] Management menambah menu baru', () => {
    const name = `Menu ${uniqueId()}`;
    cy.loginBySession('management', '/management/master');
    cy.contains('button', 'Data baru').click();
    masterField('Kode').type(`CY-${uniqueId()}`);
    masterField('Nama menu').type(name);
    masterField('Kategori').type('Uji');
    masterField('Harga').type('{selectall}15000');
    cy.get('.master-form button.button-primary').first().click();
    cy.get('.master-form .alert-success').should('be.visible');
    cy.get('input[placeholder="Cari menu…"]').type(name);
    cy.get('.master-list > button').should('have.length', 1).and('contain.text', name);
  });

  it('FE-33 [Negatif] Menu tanpa nama tidak disimpan', () => {
    cy.loginBySession('management', '/management/master');
    cy.intercept('POST', '**/api/master/menus', cy.spy().as('saveRequest'));
    cy.contains('button', 'Data baru').click();
    masterField('Kode').type('CY-KOSONG');
    cy.get('.master-form button.button-primary').first().click();
    masterField('Nama menu').then(([input]) => expect(input.validity.valueMissing).to.eq(true));
    cy.get('@saveRequest').should('not.have.been.called');
  });

  it('FE-34 [Positif] Reset password menampilkan password sementara yang dapat dipakai login', () => {
    cy.apiLogin('management').then(({ token }) => cy.createStaff(token)).then((account) => {
      cy.loginBySession('management', '/management/master');
      cy.contains('.master-tabs button', 'Akun').click();
      cy.get('input[placeholder="Cari akun…"]').type(account.email);
      cy.contains('.master-list button', account.email).click();
      cy.get('.master-form input[type="password"]').should('not.exist');
      cy.contains('button', 'Reset password').click();
      cy.contains('button', 'Ya, reset password').click();
      cy.get('.reset-password-result code').invoke('text').then((password) => {
        cy.get('[aria-label="Keluar"]').click();
        cy.loginUI({ email: account.email, password });
        cy.location('pathname').should('eq', '/change-password');
      });
    });
  });

  it('FE-35 [Negatif] Reset password tidak tersedia untuk akun sendiri', () => {
    cy.loginBySession('management', '/management/master').then(({ user }) => {
      cy.contains('.master-tabs button', 'Akun').click();
      cy.contains('.master-list button', user.email).click();
      cy.contains('h2', 'Edit akun').should('be.visible');
      cy.get('.reset-password-box').should('not.exist');
    });
  });

  it('FE-36 [Positif] Kolom password hanya ada saat membuat akun', () => {
    cy.loginBySession('management', '/management/master');
    cy.contains('.master-tabs button', 'Akun').click();
    cy.contains('button', 'Data baru').click();
    cy.get('.master-form input[type="password"]').should('be.visible');
  });

  it('FE-37 [Positif] Kata pencarian master data tetap ada setelah berpindah tab', () => {
    cy.loginBySession('management', '/management/master');
    cy.get('input[placeholder="Cari menu…"]').type('kopi');
    cy.contains('.master-tabs button', 'Inventory').click();
    cy.get('input[placeholder="Cari inventory…"]').should('have.value', '');
    cy.contains('.master-tabs button', 'Menu').click();
    cy.get('input[placeholder="Cari menu…"]').should('have.value', 'kopi');
  });

  it('FE-38 [Positif] Management mencatat pembelian barang', () => {
    cy.loginBySession('management', '/management/inventory-operations');
    cy.get('.purchase-line').not('.purchase-line-head').first().find('input').as('inputs');
    cy.get('@inputs').eq(0).type('{selectall}5');
    cy.get('@inputs').eq(1).type('{selectall}1000');
    cy.contains('button', 'Konfirmasi pembelian').click();
    cy.get('.alert-success').should('be.visible');
  });

  it('FE-39 [Negatif] Penyesuaian stok sebesar 0 tidak dapat diposting', () => {
    cy.loginBySession('management', '/management/inventory-operations');
    cy.contains('button', 'Penyesuaian').click();
    cy.contains('button', 'Posting penyesuaian').should('be.disabled');
  });

  it('FE-40 [Positif] Audit log menampilkan aktivitas', () => {
    cy.apiLogin('management').then(({ token }) => cy.createStaff(token));
    cy.loginBySession('management', '/management/audit');
    cy.get('main h1').should('be.visible');
    cy.contains('label', 'Tindakan').find('option').should('have.length.greaterThan', 1);
  });
});
