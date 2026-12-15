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
    cy.get('.side-nav a').should('have.length', 5);
    [['Laporan shift', '/reports'], ['Stok & pembelian', '/management/inventory-operations'], ['Master data', '/management/master'], ['Audit log', '/management/audit'], ['Dashboard', '/management']].forEach(([label, path]) => {
      cy.contains('.side-nav a', label).click();
      cy.location('pathname').should('eq', path);
      cy.contains('.side-nav a', label).should('have.class', 'active');
      cy.get('main h1').should('be.visible');
    });
  });

  it('FE-13 [Positif] Staff hanya melihat menu Dashboard dan Laporan shift', () => {
    cy.loginBySession('staff');
    cy.get('.side-nav a').should('have.length', 2);
    cy.contains('.side-nav a', 'Laporan shift').click();
    cy.location('pathname').should('eq', '/reports');
  });

  it('FE-14 [Positif] Menu mobile dapat dibuka, dipakai, dan ditutup dengan Escape', () => {
    cy.viewport(390, 844);
    cy.loginBySession('management');
    cy.get('.sidebar').should('not.have.class', 'sidebar-open');
    cy.get('.mobile-header [aria-label="Buka menu"]').click();
    cy.get('.sidebar').should('have.class', 'sidebar-open');
    cy.get('body').type('{esc}');
    cy.get('.sidebar').should('not.have.class', 'sidebar-open');
    cy.get('.mobile-header [aria-label="Buka menu"]').click();
    cy.contains('.side-nav a', 'Audit log').click();
    cy.location('pathname').should('eq', '/management/audit');
    cy.get('.sidebar').should('not.have.class', 'sidebar-open');
  });

  it('FE-15 [Positif] Halaman utama tidak melebar melewati layar mobile', () => {
    cy.viewport(390, 844);
    cy.loginBySession('management');
    cy.get('[data-testid="forecast-chart"]').should('exist');
    cy.document().then(({ documentElement }) => expect(documentElement.scrollWidth).to.be.at.most(documentElement.clientWidth));
  });
});
