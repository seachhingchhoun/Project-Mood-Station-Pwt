import 'cypress-mochawesome-reporter/register';
import './commands';

const isBackendSpec = () => Cypress.spec.relative.replaceAll('\\', '/').includes('/backend/');
const safeFileName = (value) => value.replace(/[<>:"/\\|?*\x00-\x1f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 150);

// Test menulis akun, laporan, dan data bulanan, jadi hanya boleh berjalan pada data demo.
before(() => {
  cy.request(`${Cypress.expose('apiUrl')}/health`).its('body.mode')
    .should('eq', 'memory', 'API harus berjalan dengan DB_MODE=memory (npm.cmd run dev:memory)');
});

afterEach(function () {
  const { title, state } = this.currentTest;
  // Test API tidak membuka halaman, sehingga yang direkam adalah daftar perintah di runner.
  cy.screenshot(safeFileName(`${title} (${state === 'failed' ? 'failed' : 'passed'})`), { capture: isBackendSpec() ? 'runner' : 'viewport', overwrite: true });
});
