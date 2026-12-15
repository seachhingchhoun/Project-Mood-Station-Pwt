import { atTime, randomDemoLate, randomDemoMorning, randomDemoNow } from '../../support/helpers';

const setNumber = (label, value) => cy.get(`input[aria-label="${label}"]`).type(`{selectall}${value}`).should('have.value', String(value));

describe('Laporan shift', () => {
  /** Membuat draft lewat API lalu membukanya sebagai pemilik laporan. */
  const openDraft = (demoNow) => {
    cy.useDemoTime(demoNow);
    return cy.apiLogin('staff')
      .then(({ token }) => cy.createDraft({ token, demoNow }))
      .then((report) => {
        cy.loginBySession('staff', `/reports/${report.id}`);
        cy.get('.sales-row').should('have.length.greaterThan', 0);
        return cy.wrap(report, { log: false });
      });
  };

  it('FE-16 [Positif] Staff melihat shift aktif dan memulai laporan', () => {
    cy.useDemoTime(randomDemoMorning());
    cy.loginBySession('staff');
    cy.get('.shift-task').should('contain.text', 'Shift Pagi').and('contain.text', 'Sedang berlangsung').and('contain.text', 'Bisa dikirim mulai 16.30 WIB');
    cy.contains('button', 'Mulai laporan').click();
    cy.location('pathname').should('match', /^\/reports\/\d+$/);
    cy.contains('h1', 'Shift Pagi').should('be.visible');
  });

  it('FE-17 [Positif] Mengubah qty menghitung total penjualan', () => {
    openDraft(randomDemoNow()).then(() => {
      cy.get('.sales-row').first().as('row').find('[aria-label^="Tambah "]').click().click();
      cy.get('@row').find('input[type="number"]').should('have.value', '2');
      cy.get('@row').find('[aria-label^="Kurangi "]').click();
      cy.get('.form-completion strong').should('have.text', '1');
      cy.get('@row').find('.line-total').invoke('text').then((total) => {
        expect(total).to.match(/[1-9]/);
        cy.contains('.summary-list > div', 'Total penjualan').should('contain.text', total);
      });
    });
  });

  it('FE-18 [Positif] Staff mengisi lalu mengirim laporan', () => {
    openDraft(randomDemoNow()).then((report) => {
      cy.get('.sales-row').first().find('input[type="number"]').type('{selectall}3');
      cy.contains('.report-tabs button', 'Stok').click();
      setNumber(`Stok keluar ${report.inventory[0].itemNameSnapshot}`, 1);
      cy.get('#submit-hint').should('contain.text', 'Siap dikirim');
      cy.get('.submit-report').click();
      cy.get('.alert-success').should('be.visible');
      cy.get('.submit-report').should('not.exist');
      cy.contains('Hasil laporan').should('be.visible');
    });
  });

  it('FE-19 [Negatif] Tombol kirim nonaktif sebelum waktunya dan menampilkan jam buka', () => {
    openDraft(randomDemoMorning()).then(() => {
      cy.get('.submit-report').should('have.length', 1).and('be.disabled');
      cy.get('#submit-hint').should('have.text', 'Bisa dikirim mulai 16.30 WIB');
    });
  });

  it('FE-20 [Negatif] Catatan shift wajib saat belum ada penjualan', () => {
    openDraft(randomDemoNow()).then(() => {
      cy.contains('label', 'Catatan shift').find('.required-mark').should('have.text', 'Wajib');
      cy.get('.submit-report').click();
      cy.get('.alert-error').should('contain.text', 'catatan');
      cy.get('.submit-report').should('exist');
      cy.get('.sales-row').first().find('[aria-label^="Tambah "]').click();
      cy.contains('label', 'Catatan shift').should('contain.text', '(opsional)').find('.required-mark').should('not.exist');
    });
  });

  it('FE-21 [Positif] Laporan yang terkirim otomatis ditandai di halaman staff', () => {
    const demoNow = randomDemoNow();
    cy.apiLogin('staff').then(({ token }) => cy.createDraft({ token, demoNow })).then((report) => {
      cy.useDemoTime(atTime(demoNow, '17:05'));
      cy.loginBySession('staff');
      cy.get('.shift-task').should('contain.text', 'Shift Malam');
      cy.get('.auto-submitted').should('contain.text', 'Terkirim otomatis').find(`a[href="/reports/${report.id}"]`).click();
      cy.get('.recorded-flags').should('contain.text', 'Terkirim otomatis');
      cy.get('.submit-report').should('not.exist');
      cy.contains('Laporan sudah dikunci').should('be.visible');
    });
  });

  it('FE-51 [Positif] Halaman yang masih terbuka beralih ke hasil laporan saat shift berakhir', () => {
    const demoNow = randomDemoNow();
    openDraft(demoNow).then(() => {
      cy.get('#submit-hint').should('exist');
      cy.get('.sales-row').first().find('[aria-label^="Tambah "]').click();
      cy.contains('.autosave-state', 'Tersimpan otomatis').should('exist');
      cy.useDemoTime(atTime(demoNow, '17:00'));
      cy.get('.sales-row').first().find('[aria-label^="Tambah "]').click();
      cy.get('.alert-success').should('contain.text', 'Laporan terkirim otomatis');
      cy.get('.submit-report').should('not.exist');
      cy.get('.sales-row').first().find('input[type="number"]').should('have.value', '1').and('be.disabled');
    });
  });

  it('FE-22 [Positif] Management memilih staff saat membuka laporan yang tidak diisi siapa pun', () => {
    const demoNow = randomDemoLate();
    cy.emptyReport({ demoNow }).then((report) => {
      cy.useDemoTime(demoNow);
      cy.loginBySession('management', `/reports/${report.id}`);
      cy.get('.report-header').should('contain.text', 'Belum diisi staff');
      cy.get('#reopen-reason').type('Staff lupa mengisi laporan shift ini.');
      cy.contains('button', 'Buka untuk diperbaiki').click();
      cy.get('.alert-error').should('contain.text', 'Pilih staff');
      cy.get('#reopen-staff').select('Alya Pratama');
      cy.contains('button', 'Buka untuk diperbaiki').click();
      cy.get('.alert-success').should('contain.text', 'Alya Pratama');
      cy.get('.report-header').should('contain.text', 'Diisi oleh Alya Pratama');
      cy.loginBySession('staff');
      cy.get('.staff-corrections').find(`a[href="/reports/${report.id}"]`).should('be.visible');
    });
  });

  it('FE-23 [Positif] Stok keluar melebihi stok sistem diterima dengan peringatan', () => {
    openDraft(randomDemoNow()).then((report) => {
      const item = report.inventory.find((line) => Number.isInteger(line.openingQty));
      cy.contains('.report-tabs button', 'Stok').click();
      setNumber(`Stok keluar ${item.itemNameSnapshot}`, item.openingQty + 4);
      cy.get('.stock-exceeded').should('have.length', 1).within(() => {
        cy.get('.stock-warning').should('be.visible').and('contain.text', 'Melebihi stok sistem 4');
        cy.get('output').invoke('text').should('match', /^0\s/);
      });
    });
  });

  it('FE-24 [Positif] Filter stok langsung terlihat dan menyaring barang', () => {
    openDraft(randomDemoNow()).then((report) => {
      cy.contains('.report-tabs button', 'Stok').click();
      cy.get('.stock-filters select').should('have.length', 2).and('be.visible');
      setNumber(`Stok keluar ${report.inventory[0].itemNameSnapshot}`, 1);
      cy.contains('.stock-filters label', 'Jumlah keluar').find('select').select('Lebih dari 0');
      cy.get('.stock-row').should('have.length', 1).and('contain.text', report.inventory[0].itemNameSnapshot);
    });
  });

  it('FE-25 [Positif] Kata pencarian tetap ada setelah berpindah bagian', () => {
    openDraft(randomDemoNow()).then(() => {
      cy.get('input[placeholder="Cari menu atau kode"]').type('kopi');
      cy.contains('.report-tabs button', 'Stok').click();
      cy.get('input[placeholder="Cari nama barang"]').should('have.value', '').type('susu');
      cy.contains('.report-tabs button', 'Penjualan').click();
      cy.get('input[placeholder="Cari menu atau kode"]').should('have.value', 'kopi');
      cy.contains('.report-tabs button', 'Stok').click();
      cy.get('input[placeholder="Cari nama barang"]').should('have.value', 'susu');
    });
  });

  it('FE-26 [Positif] Desktop menampilkan ringkasan terbuka dan satu tombol kirim', () => {
    openDraft(randomDemoNow()).then(() => {
      cy.get('.report-summary-disclosure').should('have.attr', 'open');
      cy.get('.submit-report').should('have.length', 1);
      cy.get('.mobile-report-bar').should('not.exist');
    });
  });

  it('FE-27 [Positif] Mobile hanya menampilkan tombol kirim pada bar bawah', () => {
    cy.viewport(390, 844);
    openDraft(randomDemoNow()).then(() => {
      cy.get('.submit-report').should('have.length', 1);
      cy.get('.mobile-report-bar .submit-report').should('be.visible').and('be.enabled');
    });
  });

  it('FE-28 [Positif] Shift malam ditampilkan pada tanggal mulainya', () => {
    cy.apiLogin('staff').then(({ token }) => cy.createDraft({ token, demoNow: '2099-12-14T19:00:00+07:00', shiftId: 2 }));
    cy.useDemoTime('2099-12-15T19:00:00+07:00');
    cy.loginBySession('staff');
    cy.get('.auto-submitted').should('contain.text', 'Shift Malam').and('contain.text', '14 Des 2099');
  });

  it('FE-49 [Positif] Pukul 16.00–17.00 shift Pagi dan Malam sama-sama dapat dibuka', () => {
    cy.useDemoTime(atTime(randomDemoNow(), '16:15'));
    cy.loginBySession('staff');
    cy.get('.shift-task').should('contain.text', 'Full Time - Shift Pagi').and('contain.text', '08:00–17:00');
    cy.contains('.shift-schedule .simple-shift-row', 'Full Time - Shift Malam').should('be.visible').contains('button', 'Buka').click();
    cy.location('pathname').should('match', /^\/reports\/\d+$/);
    cy.contains('h1', 'Full Time - Shift Malam').should('be.visible');
  });

  it('FE-50 [Positif] Staff malam langsung melihat shift Malam saat shift Pagi sudah ditangani', () => {
    const demoNow = atTime(randomDemoNow(), '16:15');
    cy.apiLogin('staff').then(({ token }) => cy.createDraft({ token, demoNow }));
    cy.apiLogin('management').then(({ token }) => cy.createStaff(token)).then((other) => {
      cy.useDemoTime(demoNow);
      cy.loginBySession(other);
      cy.get('.shift-task').should('contain.text', 'Full Time - Shift Malam').contains('button', 'Mulai laporan').should('be.enabled');
    });
  });

  it('FE-29 [Positif] Management mengalihkan penanggung jawab laporan', () => {
    const demoNow = randomDemoNow();
    cy.apiLogin('management').then(({ token }) => cy.createStaff(token)).then((other) => {
      cy.apiLogin('staff').then(({ token }) => cy.createDraft({ token, demoNow })).then((report) => {
        cy.useDemoTime(demoNow);
        cy.loginBySession('management', `/reports/${report.id}`);
        cy.get('.assign-box').should('contain.text', 'Alihkan penanggung jawab');
        cy.get('#assign-staff').select(other.fullName);
        cy.get('#assign-reason').type('sakit');
        cy.contains('button', 'Alihkan laporan').click();
        cy.get('.assign-error').should('be.visible');
        cy.get('#assign-reason').clear().type('Staff semula pulang karena sakit.');
        cy.contains('button', 'Alihkan laporan').click();
        cy.get('.alert-success').should('be.visible');
        cy.get('.report-header').should('contain.text', `Diisi oleh ${other.fullName}`);
      });
    });
  });

  it('FE-30 [Positif] Management membuka kembali laporan yang sudah direkam', () => {
    const demoNow = randomDemoNow();
    cy.apiLogin('staff').then(({ token }) => cy.createRecordedReport({ token, demoNow })).then((report) => {
      cy.useDemoTime(demoNow);
      cy.loginBySession('management', '/reports');
      cy.get('input[placeholder^="Cari nomor"]').type(report.reportNo);
      cy.get('.report-list-row').should('have.length', 1).click();
      cy.get('#reopen-reason').type('Jumlah penjualan perlu dikoreksi.');
      cy.contains('button', 'Buka untuk diperbaiki').click();
      cy.get('.alert-success').should('be.visible');
      cy.get('#assign-staff').should('exist');
    });
  });
});
