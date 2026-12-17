const TEST_MONTH = '2004-05';

describe('Prakiraan penjualan minuman di dashboard', () => {
  beforeEach(() => {
    cy.apiLogin('management').then(({ token }) => cy.api({ method: 'DELETE', path: `/beverage-sales/${TEST_MONTH}`, token }));
    cy.intercept('GET', '**/api/beverage-forecast*').as('forecast');
    cy.loginBySession('management');
    cy.wait('@forecast').its('response.body').as('data');
    cy.get('.forecast-panel').scrollIntoView();
  });
  after(() => {
    cy.apiLogin('management').then(({ token }) => cy.api({ method: 'DELETE', path: `/beverage-sales/${TEST_MONTH}`, token }));
  });
  const openEditor = () => cy.contains('summary', 'Kelola data bulanan').click();

  it('FE-41 [Positif] Menampilkan satu grafik garis aktual dan prakiraan beserta angkanya', () => {
    cy.get('[data-testid="forecast-chart"]').should('have.length', 1).and('be.visible').within(() => {
      cy.get('path.chart-line-actual').should('have.length', 1);
      cy.get('path.chart-line-fitted').should('have.length', 1).and('have.css', 'stroke-dasharray').and('not.eq', 'none');
      cy.get('[data-testid="forecast-point"]').should('have.length', 1);
      cy.get('.chart-y-label').first().should('have.text', '0');
    });
    cy.get('.chart-legend').should('contain.text', 'Penjualan aktual').and('contain.text', 'Prakiraan SES');
    cy.get('@data').then((data) => {
      cy.get('[data-testid="forecast-value"]').should('have.text', `${Math.round(data.forecast).toLocaleString('id-ID')} gelas`);
      cy.get('[data-testid="forecast-alpha"]').should('have.text', data.alpha.toLocaleString('id-ID'));
    });
    cy.get('[data-testid="forecast-mape"]').invoke('text').should('match', /%$/);
    cy.get('[data-testid="forecast-mae"]').invoke('text').should('match', /gelas$/);
  });

  it('FE-42 [Positif] Mengarahkan kursor menampilkan garis bantu dan tooltip', () => {
    cy.get('[data-testid="forecast-tooltip"]').should('not.exist');
    cy.get('[data-testid="forecast-chart"]').trigger('pointermove', 'center', { pointerType: 'mouse' });
    cy.get('.chart-crosshair').should('exist');
    cy.get('[data-testid="forecast-tooltip"]').should('be.visible').and('contain.text', 'ktual').and('contain.text', 'rakiraan');
  });

  it('FE-43 [Positif] Mengganti α memuat ulang prakiraan', () => {
    cy.intercept('GET', '**/api/beverage-forecast?alpha=0.9').as('newAlpha');
    cy.get('.forecast-alpha select').select('0.9');
    cy.wait('@newAlpha').then(({ response }) => {
      expect(response.statusCode).to.eq(200);
      cy.get('[data-testid="forecast-alpha"]').should('have.text', '0,9');
      cy.get('[data-testid="forecast-value"]').should('have.text', `${Math.round(response.body.forecast).toLocaleString('id-ID')} gelas`);
    });
  });

  it('FE-44 [Negatif] Formulir data bulanan menolak isian yang tidak valid', () => {
    cy.intercept('PUT', '**/api/beverage-sales/**', cy.spy().as('saveRequest'));
    openEditor();
    cy.contains('button', 'Simpan data').click();
    cy.get('.monthly-editor [role="alert"]').should('contain.text', 'Pilih bulan');
    cy.get('input[name="month"]').type(TEST_MONTH);
    cy.contains('button', 'Simpan data').click();
    cy.get('.monthly-editor [role="alert"]').should('contain.text', 'bilangan bulat');
    cy.get('input[name="qty"]').type('-5');
    cy.contains('button', 'Simpan data').click();
    cy.get('.monthly-editor [role="alert"]').should('contain.text', 'bilangan bulat');
    cy.get('input[name="month"]').type('2099-01');
    cy.contains('button', 'Simpan data').click();
    cy.get('.monthly-editor [role="alert"]').should('contain.text', 'Bulan mendatang');
    cy.get('@saveRequest').should('not.have.been.called');
  });

  it('FE-45 [Positif] Menambah, mengubah, dan menghapus data bulanan', () => {
    openEditor();
    cy.get('input[name="month"]').type(TEST_MONTH);
    cy.get('input[name="qty"]').type('700');
    cy.contains('button', 'Simpan data').click();
    cy.get(`tr[data-month="${TEST_MONTH}"]`).should('contain.text', '700');
    cy.get('.forecast-missing').should('contain.text', 'bulan belum diisi').and('contain.text', 'bulan lainnya');

    cy.get(`tr[data-month="${TEST_MONTH}"] [aria-label^="Ubah"]`).click();
    cy.get('input[name="qty"]').should('have.value', '700').type('{selectall}725');
    cy.contains('button', 'Perbarui data').click();
    cy.get(`tr[data-month="${TEST_MONTH}"]`).should('contain.text', '725');

    cy.get(`tr[data-month="${TEST_MONTH}"] [aria-label^="Hapus"]`).click();
    cy.get(`tr[data-month="${TEST_MONTH}"]`).contains('button', 'Batal').click();
    cy.get(`tr[data-month="${TEST_MONTH}"] [aria-label^="Hapus"]`).click();
    cy.contains('button', 'Ya, hapus').click();
    cy.get(`tr[data-month="${TEST_MONTH}"]`).should('not.exist');
  });

  it('FE-46 [Positif] Cara menghitung menampilkan rumus SES', () => {
    cy.get('.forecast-formula').should('not.be.visible');
    cy.contains('summary', 'Cara menghitung').click();
    cy.get('.forecast-formula').should('be.visible').and('contain.text', 'F₁ = A₁').and('contain.text', '(1 − α)');
  });

  it('FE-47 [Positif] Grafik mengikuti lebar layar', () => {
    cy.get('[data-testid="forecast-chart"]').invoke('attr', 'width').then((desktopWidth) => {
      cy.viewport(390, 844);
      cy.get('[data-testid="forecast-chart"]').should(($chart) => {
        expect(Number($chart.attr('width'))).to.be.lessThan(Number(desktopWidth)).and.at.most(390);
      });
    });
  });

  it('FE-48 [Negatif] Staff tidak melihat prakiraan', () => {
    cy.loginBySession('staff');
    cy.contains('h1', 'Shift saya').should('be.visible');
    cy.get('.forecast-panel').should('not.exist');
    cy.contains('.side-nav a', /prakiraan/i).should('not.exist');
  });
});
