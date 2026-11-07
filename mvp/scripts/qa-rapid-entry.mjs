import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import mysql from 'mysql2/promise';
import puppeteer from 'puppeteer-core';

dotenv.config({ path: path.resolve('.env') });
const baseUrl = process.env.QA_BASE_URL || 'http://127.0.0.1:4173';
const output = path.resolve('.taste-skill/rapid-entry');
fs.mkdirSync(output, { recursive: true });

const pool = mysql.createPool(process.env.MYSQL_URL);
const [rows] = await pool.query(`SELECT u.id, u.full_name, u.email, u.must_change_password, r.code AS role
  FROM users u JOIN roles r ON r.id = u.role_id
  WHERE u.is_active = TRUE AND r.code IN ('STAFF', 'MANAGEMENT') ORDER BY u.id`);
await pool.end();
const users = Object.fromEntries(rows.map((row) => [row.role, {
  id: Number(row.id), fullName: row.full_name, email: row.email,
  role: row.role, mustChangePassword: Boolean(row.must_change_password),
}]));
if (!users.STAFF || !users.MANAGEMENT) throw new Error('Active Staff and Management users are required.');
const tokenFor = (user) => jwt.sign(user, process.env.JWT_SECRET || 'mood-station-local-demo-secret-change-me', { expiresIn: '1h' });

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
});
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
const consoleErrors = [];
const networkEvents = [];
page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
page.on('pageerror', (error) => consoleErrors.push(error.message));
page.on('response', (response) => { if (response.request().method() === 'PUT') networkEvents.push(`${response.status()} ${response.url()}`); });

await page.goto(`${baseUrl}/login`, { waitUntil: 'networkidle0' });
await page.evaluate(({ user, token }) => {
  localStorage.setItem('moodstation.user', JSON.stringify(user));
  localStorage.setItem('moodstation.token', token);
}, { user: users.MANAGEMENT, token: tokenFor(users.MANAGEMENT) });
const sourceReport = await page.evaluate(async () => {
  const headers = { Authorization: `Bearer ${localStorage.getItem('moodstation.token')}` };
  const list = await fetch('/api/shift-reports', { headers }).then((response) => response.json());
  if (!list.reports?.[0]?.id) throw new Error('A report is required for rapid-entry QA.');
  return fetch(`/api/shift-reports/${list.reports[0].id}`, { headers }).then((response) => response.json());
});
const fakeReport = {
  ...sourceReport.report,
  submittedBy: users.STAFF.id,
  submittedByName: users.STAFF.fullName,
  status: 'REOPENED',
  access: {
    ...sourceReport.report.access,
    state: 'ACTIVE', canCreate: false, canEdit: true, canSubmit: true, isCurrentShift: true,
    message: 'Laporan dapat diperbaiki dan dikirim kembali.',
  },
};

await page.evaluate(({ user, token, reportId }) => {
  localStorage.setItem('moodstation.user', JSON.stringify(user));
  localStorage.setItem('moodstation.token', token);
  localStorage.setItem(`moodstation.theme.${user.id}`, 'dark');
  localStorage.removeItem(`mood-station-report-draft-${reportId}`);
}, { user: users.STAFF, token: tokenFor(users.STAFF), reportId: fakeReport.id });

let putCount = 0;
await page.setRequestInterception(true);
page.on('request', (request) => {
  const url = new URL(request.url());
  const detailPath = `/api/shift-reports/${fakeReport.id}`;
  if (url.pathname === detailPath && request.method() === 'GET') {
    return request.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ report: fakeReport }) });
  }
  if (url.pathname === detailPath && request.method() === 'PUT') {
    putCount += 1;
    return request.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ report: fakeReport, message: 'Draft berhasil disimpan.' }) });
  }
  request.continue();
});

await page.goto(`${baseUrl}/reports/${fakeReport.id}`, { waitUntil: 'networkidle0' });
await page.waitForSelector('.entry-command');
const before = await page.evaluate(() => ({
  overflow: document.documentElement.scrollWidth - innerWidth,
  progress: document.querySelector('.entry-progress-row strong')?.textContent,
  filter: document.querySelector('.entry-filter-controls label:first-child select')?.value,
  category: document.querySelector('.entry-filter-controls label:nth-child(2) select')?.value,
  categories: document.querySelectorAll('.entry-filter-controls label:nth-child(2) option').length,
}));

let firstSalesInput = null;
for (const input of await page.$$('.sales-row input[type="number"]')) {
  if (await input.evaluate((element) => element.value === '')) { firstSalesInput = input; break; }
}
if (!firstSalesInput) throw new Error('No pending sales input is visible.');
await firstSalesInput.focus();
await page.keyboard.type('0');
const zeroState = await firstSalesInput.evaluate((input) => {
  const row = input.closest('.sales-row');
  return { value: input.value, status: row?.querySelector('.sales-item-copy small')?.textContent };
});
await page.keyboard.press('Enter');
await new Promise((resolve) => setTimeout(resolve, 150));
const nextFocused = await page.evaluate(() => document.activeElement?.getAttribute('aria-label')?.startsWith('Jumlah ') || false);

const categoryZeroButton = await page.$('.entry-category-heading button');
if (categoryZeroButton) {
  page.once('dialog', (dialog) => dialog.accept());
  await categoryZeroButton.click();
  await new Promise((resolve) => setTimeout(resolve, 150));
}

await page.$eval('.report-tabs', (tabs) => {
  const button = [...tabs.querySelectorAll('button')].find((candidate) => candidate.textContent?.includes('Stok barang'));
  button?.click();
});
await page.waitForSelector('.inventory-row');
const inventoryCheck = await page.$('.inventory-check');
if (!inventoryCheck) throw new Error('Inventory check action is missing.');
await inventoryCheck.click();
await new Promise((resolve) => setTimeout(resolve, 5500));

const after = await page.evaluate((reportId) => {
  const visible = (element) => Boolean(element.getClientRects().length);
  const controls = [...document.querySelectorAll('button, input, textarea')].filter(visible);
  return {
    overflow: document.documentElement.scrollWidth - innerWidth,
    overflowElements: [...document.querySelectorAll('body *')].filter((element) => {
      const rect = element.getBoundingClientRect();
      return rect.right > innerWidth + 1 || rect.width > innerWidth + 1;
    }).slice(0, 12).map((element) => ({ className: element.className, tag: element.tagName, right: Math.round(element.getBoundingClientRect().right), width: Math.round(element.getBoundingClientRect().width) })),
    progress: document.querySelector('.entry-progress-row strong')?.textContent,
    autosave: document.querySelector('.autosave-state')?.textContent,
    visibleInventoryRows: document.querySelectorAll('.inventory-row').length,
    localDraft: Boolean(localStorage.getItem(`mood-station-report-draft-${reportId}`)),
    unnamed: controls.filter((element) => {
      const labels = 'labels' in element && element.labels ? [...element.labels].map((label) => label.textContent).join(' ') : '';
      return !(element.getAttribute('aria-label') || labels || element.textContent?.trim());
    }).length,
    smallTargets: controls.filter((element) => element.getBoundingClientRect().height > 0 && element.getBoundingClientRect().height < 38).map((element) => ({
      label: element.getAttribute('aria-label') || element.textContent?.trim(), height: Math.round(element.getBoundingClientRect().height),
    })),
  };
}, fakeReport.id);

await page.evaluate(() => window.scrollTo(0, 0));
await new Promise((resolve) => setTimeout(resolve, 150));
await page.screenshot({ path: path.join(output, 'rapid-entry-mobile-dark.jpg') });
await page.setViewport({ width: 320, height: 700, deviceScaleFactor: 1 });
await page.goto(`${baseUrl}/reports/${fakeReport.id}`, { waitUntil: 'networkidle0' });
await page.waitForSelector('.entry-command');
const narrow = await page.evaluate(() => ({
  overflow: document.documentElement.scrollWidth - innerWidth,
  filter: document.querySelector('.entry-filter-controls label:first-child select')?.value,
  category: document.querySelector('.entry-filter-controls label:nth-child(2) select')?.value,
  inputFontSizes: [...document.querySelectorAll('.entry-command input, .entry-command select, .inventory-input input, .qty-stepper input')]
    .filter((element) => element.getClientRects().length)
    .map((element) => Number.parseFloat(getComputedStyle(element).fontSize)),
}));
await page.screenshot({ path: path.join(output, 'rapid-entry-320-dark.jpg') });
const failures = [];
if (before.overflow > 0 || after.overflow > 0) failures.push(`overflow before=${before.overflow} after=${after.overflow}`);
if (narrow.overflow > 0) failures.push(`overflow-320=${narrow.overflow}`);
if (before.filter !== 'all') failures.push(`default-filter=${before.filter}`);
if (before.category !== 'Semua') failures.push(`default-category=${before.category}`);
if (narrow.filter !== 'all' || narrow.category !== 'Semua') failures.push(`defaults-320=${narrow.filter}/${narrow.category}`);
if (narrow.inputFontSizes.some((size) => size < 16)) failures.push(`mobile-input-font=${Math.min(...narrow.inputFontSizes)}`);
if (before.categories < 2) failures.push(`category-count=${before.categories}`);
if (zeroState.value !== '0' || !zeroState.status?.includes('0 terjual')) failures.push(`zero-state=${JSON.stringify(zeroState)}`);
if (!nextFocused) failures.push('next-empty did not move keyboard focus');
if (!after.localDraft) failures.push('local autosave missing');
if (putCount < 1 || after.autosave !== 'Tersimpan otomatis') failures.push(`server-autosave count=${putCount} label=${after.autosave}`);
if (after.unnamed) failures.push(`unnamed-controls=${after.unnamed}`);
if (consoleErrors.length) failures.push(`console-errors=${consoleErrors.length}`);

await browser.close();
console.log(JSON.stringify({ before, zeroState, nextFocused, after, narrow, putCount, networkEvents, consoleErrors, failures }, null, 2));
if (failures.length) process.exitCode = 1;
