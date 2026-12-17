const { defineConfig } = require('cypress');
const mochawesome = require('cypress-mochawesome-reporter/plugin');

module.exports = defineConfig({
  reporter: 'cypress-mochawesome-reporter',
  reporterOptions: {
    reportDir: 'cypress/reports',
    reportFilename: 'laporan-cypress',
    reportPageTitle: 'Laporan Pengujian Mood Station',
    charts: true,
    embeddedScreenshots: true,
    inlineAssets: true,
    showPassed: true,
    code: true,
  },
  // Variabel publik untuk spec; dibaca dengan Cypress.expose('apiUrl').
  expose: { apiUrl: 'http://127.0.0.1:4000/api' },
  // Screenshot dibuat satu kali untuk setiap test di cypress/support/e2e.js.
  screenshotOnRunFailure: false,
  video: false,
  viewportWidth: 1280,
  viewportHeight: 800,
  e2e: {
    baseUrl: 'http://127.0.0.1:5173',
    setupNodeEvents(on, config) {
      mochawesome(on);
      return config;
    },
  },
});
