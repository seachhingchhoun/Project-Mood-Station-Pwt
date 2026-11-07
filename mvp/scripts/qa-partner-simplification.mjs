import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

const base = process.env.QA_BASE_URL || 'http://127.0.0.1:5173';
const api = process.env.QA_API_URL || 'http://127.0.0.1:4100';
const phase = process.env.QA_PHASE || 'before';
const out = path.resolve(`.taste-skill/partner-simplification/${phase}`);
fs.mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage();
const errors = [];
let failRecaps = false;
page.on('pageerror', (error) => errors.push(error.message));
await page.setRequestInterception(true);
page.on('request', (request) => {
  const url = new URL(request.url());
  if (failRecaps && url.pathname === '/api/recaps') return request.respond({ status: 503, contentType: 'application/json', body: JSON.stringify({ message: 'Simulasi koneksi terputus.' }) });
  if (url.pathname.startsWith('/api/')) return request.continue({ url: `${api}${url.pathname}${url.search}`, headers: { ...request.headers(), 'x-demo-now': '2026-11-07T22:45:00+07:00' } });
  request.continue();
});
const auth = async (role) => {
  const response = await fetch(`${api}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: `${role}@moodstation.local`, password: role === 'staff' ? 'Staff123!' : 'Manage123!' }) });
  assert.equal(response.status, 200);
  const login = await response.json();
  await page.goto(`${base}/login`);
  await page.evaluate(({ user, token }) => { localStorage.clear(); localStorage.setItem('moodstation.user', JSON.stringify(user)); localStorage.setItem('moodstation.token', token); localStorage.setItem(`moodstation.theme.${user.id}`, 'dark'); }, login);
  return login;
};
const capture = async (name) => {
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewport({ width, height: width < 500 ? 844 : 1000, deviceScaleFactor: 1 });
    await page.evaluate(() => document.fonts.ready);
    await new Promise((resolve) => setTimeout(resolve, 300));
    await page.screenshot({ path: path.join(out, `${name}-${width}.png`), fullPage: false });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (phase !== 'before') assert.ok(overflow <= 1, `${name} overflows ${overflow}px at ${width}`);
  }
  if (phase !== 'before') {
    // Static authenticated DOM for taste inspector; no scripts, credentials or API calls.
    const html = await page.evaluate(() => {
      const clone = document.documentElement.cloneNode(true);
      clone.querySelectorAll('script,link[rel="modulepreload"]').forEach((element) => element.remove());
      clone.querySelectorAll('[src],[href]').forEach((element) => {
        for (const attr of ['src', 'href']) if (element.hasAttribute(attr)) element.setAttribute(attr, new URL(element.getAttribute(attr), location.href).href);
      });
      return '<!DOCTYPE html>' + clone.outerHTML;
    });
    fs.writeFileSync(path.join(out, `${name}.html`), html);
  }
};
try {
  const health = await fetch(`${api}/api/health`).then((response) => response.json());
  assert.equal(health.mode, 'memory', 'QA refuses non-memory databases; never run these mutations against partner MySQL');
  await auth('staff');
  await page.goto(`${base}/staff`, { waitUntil: 'networkidle0' });
  await capture('staff');
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => !b.disabled && /Mulai|Lanjutkan/.test(b.textContent))?.click());
  await page.waitForSelector('.report-tabs');
  if (phase !== 'before') await verifySales();
  await capture('sales');
  await page.click('.report-tabs button:nth-child(2)');
  await capture('inventory');
  if (phase !== 'before') await verifyInventory();
  await auth('management');
  await page.goto(`${base}/management`, { waitUntil: 'networkidle0' });
  await capture('management');
  if (phase !== 'before') {
    await page.click('[data-period="month"]');
    await page.waitForSelector('.monthly-recap .simple-totals');
    await capture('monthly');
    assert.equal(await page.$eval('.daily-breakdown', (element) => element.open), false);
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    assert.equal(await page.$eval('.daily-breakdown', (element) => element.open), true);
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    assert.equal(await page.$eval('.daily-breakdown', (element) => element.open), false);
    failRecaps = true;
    await page.click('[aria-label="Muat ulang ringkasan"]');
    await page.waitForSelector('.monthly-recap [role="alert"]');
    await page.click('[data-period="day"]');
    await page.waitForSelector('.daily-summary .simple-totals');
    assert.equal(await page.$('.dashboard-load-error'), null, 'Monthly error must not hide today');
    failRecaps = false;
    await page.click('[data-period="month"]');
    await page.waitForSelector('.monthly-recap .simple-totals');
    await page.evaluate(() => document.documentElement.dataset.theme = 'light');
    await capture('monthly-light');
    await page.click('[data-period="day"]');
    await capture('management-light');
    await page.setViewport({ width: 1440, height: 1000 });
    await page.evaluate(() => document.documentElement.style.zoom = '2');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '200% CSS zoom reflow');
    await page.screenshot({ path: path.join(out, 'management-zoom200.png') });
  }
  assert.deepEqual(errors, []);
  console.log(`${phase}: screenshots and checks passed (${out})`);
} finally { await browser.close(); }

async function setNumber(selector, value) {
  await page.$eval(selector, (element, text) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(element, text);
    element.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
}

async function verifySales() {
  const inputs = await page.$$('.sales-row .qty-stepper input');
  assert.equal(inputs.length, 28, 'All partner menu quantities are rendered');
  assert.ok(await page.$$eval('.sales-row .qty-stepper input', (elements) => elements.every((element) => element.value === '0')), 'Every sales quantity starts at 0');
  const first = '.sales-row:first-child .qty-stepper input';
  assert.equal(await page.$eval(first, (element) => element.step), '1');
  await page.click('.sales-row:first-child .qty-stepper button:last-child');
  assert.equal(await page.$eval(first, (element) => element.value), '1');
  await setNumber(first, '2.7');
  assert.equal(await page.$eval(first, (element) => element.value), '2', 'Sales quantity remains an integer');
  await setNumber(first, '');
  assert.equal(await page.$eval(first, (element) => element.value), '0', 'Clearing a sales quantity restores 0');
  await page.click('.entry-filter-controls select');
  await page.select('.entry-filter-controls select', 'sold');
  assert.equal((await page.$$('.sales-row')).length, 0, 'Sold filter is empty when every quantity is 0');
  await page.select('.entry-filter-controls select', 'all');
}

async function verifyInventory() {
  const count = await page.$$eval('.stock-outgoing-row', (rows) => rows.length);
  assert.equal(count, 49, 'All partner inventory items are visible by default');
  assert.deepEqual(await page.$$eval('.stock-find select', (elements) => elements.map((element) => element.value)), ['all', 'Semua']);
  assert.equal((await page.$$('.stock-outgoing-row:first-child input[type="number"]')).length, 1, 'Staff gets only one stock input per item');
  assert.match(await page.$eval('.stock-outgoing-row:first-child', (element) => element.textContent), /Stok awal.*Stok keluar.*Stok akhir/s);
  assert.equal(await page.$('.stock-outgoing-ledger input[aria-label*="fisik"]'), null);
  assert.equal(await page.$('.stock-outgoing-ledger input[aria-label*="masuk"]'), null);

  const firstInput = '.stock-outgoing-row:first-child .stock-outgoing-input input';
  const firstOpening = await page.$eval('.stock-outgoing-row:first-child .stock-figure strong', (element) => Number(element.textContent.replace(/[^0-9,-]/g, '').replace('.', '').replace(',', '.')));
  assert.equal(await page.$eval(firstInput, (element) => element.value), '0');
  assert.equal(await page.$eval(firstInput, (element) => element.step), '1');
  await page.click('.stock-outgoing-row:first-child .stock-outgoing-input button:last-child');
  assert.equal(await page.$eval(firstInput, (element) => element.value), '1');
  assert.match(await page.$eval('.stock-outgoing-row:first-child .stock-ending output', (element) => element.textContent), new RegExp(String(firstOpening - 1)));
  await setNumber(firstInput, '2.8');
  assert.equal(await page.$eval(firstInput, (element) => element.value), '2', 'PCS stock-out is kept as a whole number');
  await setNumber(firstInput, String(firstOpening + 100));
  assert.equal(await page.$eval(firstInput, (element) => Number(element.value)), firstOpening, 'Stock-out cannot exceed available stock');
  await setNumber(firstInput, '2');

  await page.click('.stock-find summary');
  await page.select('.stock-find select', 'used');
  assert.equal((await page.$$('.stock-outgoing-row')).length, 1);
  await page.select('.stock-find select', 'all');
  await page.click('.stock-find summary');
  await setNumber('.stock-find input', 'barang-tidak-ada-xyz');
  await page.waitForSelector('.stock-empty');
  await page.click('.stock-empty button');
  assert.equal(await page.$$eval('.stock-outgoing-row', (rows) => rows.length), count);

  await page.$eval('.stock-outgoing-row:nth-child(30)', (element) => element.scrollIntoView({ block: 'start' }));
  const searchTop = await page.$eval('.stock-find', (element) => element.getBoundingClientRect().top);
  assert.ok(searchTop >= 55 && searchTop <= 57, 'Mobile search stays below the 56px header when scrolling');
  await page.screenshot({ path: path.join(out, 'inventory-scrolled-320.png') });
  await page.evaluate(() => window.scrollTo(0, 0));

  await page.waitForSelector('.autosave-state.save-saved', { timeout: 15000 });
  const persisted = await page.evaluate(async () => {
    const result = await fetch(`/api/shift-reports/${location.pathname.split('/').pop()}`, { headers: { Authorization: `Bearer ${localStorage.getItem('moodstation.token')}` } });
    return result.json();
  });
  const firstId = await page.$eval('.stock-outgoing-row:first-child', (element) => Number(element.querySelector('input').getAttribute('aria-label').match(/\d+$/)?.[0] || 0));
  const line = firstId
    ? persisted.report.inventory.find((item) => item.inventoryItemId === firstId)
    : persisted.report.inventory.find((item) => item.outgoingQty === 2);
  assert.ok(line, 'Updated stock line is persisted');
  assert.equal(line.outgoingQty, 2);
  assert.equal(line.expectedEndingQty, line.openingQty + line.incomingQty - 2);
  assert.equal(line.actualEndingQty, line.expectedEndingQty);
  assert.equal(line.varianceQty, 0);
  await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; window.scrollTo(0, 0); });
  await capture('inventory-light');
}

