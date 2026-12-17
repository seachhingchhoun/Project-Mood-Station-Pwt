import { randomDemoMorning } from '../../support/helpers';

const MANAGEMENT_PAGES = ['/management', '/management/inventory-operations', '/management/master', '/management/audit'];

describe('Navigasi, hak akses, dan tampilan mobile', () => {
  it('FE-09 [Negatif] Halaman terlindungi mengarahkan pengunjung ke login', () => {
    ['/staff', '/reports', ...MANAGEMENT_PAGES].forEach((path) => {
      cy.visit(path);
      cy.location('pathname').should('eq', '/login');
    });
  });

  it('FE-10 [Negatif] Staff tidak dapat membuka halaman Management', () => {
    MANAGEMENT_PAGES.forEach((path) => {
      cy.loginBySession('staff', path);
      cy.location('pathname').should('eq', '/staff');
    });
  });

  it('FE-11 [Negatif] Management tidak dapat membuka halaman Staff', () => {
    cy.loginBySession('management', '/staff');
    cy.location('pathname').should('eq', '/management');
  });

  it('FE-12 [Positif] Menu Management membuka setiap halaman', () => {
    cy.loginBySession('management');
    cy.openMenu();
    cy.get('.st-drawer-item').should('have.length', 5);
    cy.get('body').type('{esc}');
    [['Laporan shift', '/reports'], ['Stok & pembelian', '/management/inventory-operations'], ['Master data', '/management/master'], ['Audit log', '/management/audit'], ['Ringkasan', '/management']].forEach(([label, path]) => {
      cy.openMenu();
      cy.contains('.st-drawer-item', label).click();
      cy.location('pathname').should('eq', path);
      cy.openMenu();
      cy.contains('.st-drawer-item', label).should('have.class', 'is-active');
      cy.get('body').type('{esc}');
      cy.get('main h1').should('be.visible');
    });
  });

  it('FE-13 [Positif] Staff hanya melihat menu Dashboard, Penjualan, dan Inventori', () => {
    cy.useDemoTime(randomDemoMorning());
    cy.loginBySession('staff');
    cy.openMenu();
    cy.get('.st-drawer-item').should('have.length', 3).then((items) => expect([...items].map((item) => item.textContent.trim())).to.deep.eq(['Dashboard', 'Penjualan', 'Inventori']));
    cy.contains('.st-drawer-item', 'Penjualan').click();
    cy.location('pathname').should('match', /^\/reports\/\d+$/);
    cy.contains('h1', 'Penjualan Hari Ini').should('be.visible');
    cy.openMenu();
    cy.contains('.st-drawer-item', 'Inventori').click();
    cy.location('search').should('eq', '?tab=inventory');
    cy.contains('h1', 'Stok Barang').should('be.visible');
  });

  it('FE-14 [Positif] Menu mobile dapat dibuka, dipakai, dan ditutup dengan Escape', () => {
    cy.viewport(390, 844);
    cy.loginBySession('management');
    cy.get('.st-drawer-root').should('not.have.class', 'is-open');
    cy.openMenu();
    cy.get('body').type('{esc}');
    cy.get('.st-drawer-root').should('not.have.class', 'is-open');
    cy.openMenu();
    cy.contains('.st-drawer-item', 'Audit log').click();
    cy.location('pathname').should('eq', '/management/audit');
    cy.get('.st-drawer-root').should('not.have.class', 'is-open');
  });

  it('FE-15 [Positif] Halaman utama tidak melebar melewati layar mobile', () => {
    cy.viewport(390, 844);
    cy.loginBySession('management');
    cy.get('[data-testid="forecast-chart"]').should('exist');
    cy.document().then(({ documentElement }) => expect(documentElement.scrollWidth).to.be.at.most(documentElement.clientWidth));
  });
});
