import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import mysql from 'mysql2/promise';
import puppeteer from 'puppeteer-core';

dotenv.config({ path: path.resolve('.env') });
const baseUrl = process.env.QA_BASE_URL || 'http://127.0.0.1:5173';
const output = path.resolve('.taste-skill/final-system-qa');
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
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
});
const page = await browser.newPage();
const consoleErrors = [];
const responseErrors = [];
page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
page.on('pageerror', (error) => consoleErrors.push(error.message));
page.on('response', (response) => { if (response.status() >= 400) responseErrors.push(`${response.status()} ${response.url()}`); });

const setSession = async (role, theme = 'light') => {
  const user = users[role];
  await page.goto(`${baseUrl}/login`, { waitUntil: 'networkidle0' });
  await page.evaluate(({ user, token, theme }) => {
    localStorage.setItem('moodstation.user', JSON.stringify(user));
    localStorage.setItem('moodstation.token', token);
    localStorage.setItem(`moodstation.theme.${user.id}`, theme);
  }, { user, token: tokenFor(user), theme });
};

const inspect = async (role, route, width) => {
  await page.setViewport({ width, height: width === 390 ? 844 : 1000, deviceScaleFactor: 1 });
  await page.goto(`${baseUrl}${route}`, { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => document.querySelector('h1') || document.querySelector('.error-state'), { timeout: 10_000 }).catch(() => {});
  return page.evaluate(({ role, route, width }) => {
    const visible = (element) => Boolean(element.getClientRects().length) && getComputedStyle(element).visibility !== 'hidden';
    const controls = [...document.querySelectorAll('button, a[href], input, select, textarea, summary')].filter(visible);
    const unnamed = controls.filter((element) => {
      const labels = 'labels' in element && element.labels ? [...element.labels].map((label) => label.textContent).join(' ') : '';
      return !(element.getAttribute('aria-label') || element.getAttribute('title') || labels || element.textContent?.trim());
    }).map((element) => element.outerHTML.slice(0, 160));
    const smallTargets = width === 390 ? controls.filter((element) => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && rect.height < 40;
    }).map((element) => `${element.tagName}:${element.textContent?.trim().slice(0, 24) || element.getAttribute('aria-label')}=${Math.round(element.getBoundingClientRect().height)}`) : [];
    return {
      role, route, width, currentPath: location.pathname, title: document.title, bodyStart: document.body.innerText.slice(0, 120),
      h1Count: document.querySelectorAll('h1').length,
      overflow: document.documentElement.scrollWidth - innerWidth,
      brokenImages: [...document.images].filter((image) => !image.complete || image.naturalWidth === 0).map((image) => image.src),
      unnamed, smallTargets,
    };
  }, { role, route, width });
};

const results = [];

await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });
await page.goto(`${baseUrl}/login`, { waitUntil: 'networkidle0' });
results.push(await inspect('GUEST', '/login', 1440));
await page.screenshot({ path: path.join(output, 'login-desktop.jpg'), fullPage: true });

await setSession('MANAGEMENT', 'light');
const managementReportId = await page.evaluate(async () => {
  const response = await fetch('/api/shift-reports', { headers: { Authorization: `Bearer ${localStorage.getItem('moodstation.token')}` } });
  const data = await response.json();
  return data.reports?.[0]?.id;
});
const managementRoutes = ['/management', '/reports', `/reports/${managementReportId}`, '/management/inventory-operations', '/management/master', '/management/audit'];
for (const route of managementRoutes) {
  results.push(await inspect('MANAGEMENT', route, 1440));
  results.push(await inspect('MANAGEMENT', route, 390));
}
await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });
await page.goto(`${baseUrl}/management`, { waitUntil: 'networkidle0' });
await page.screenshot({ path: path.join(output, 'management-desktop-light.jpg'), fullPage: true });
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
await page.goto(`${baseUrl}/reports`, { waitUntil: 'networkidle0' });
await page.screenshot({ path: path.join(output, 'reports-mobile-light.jpg'), fullPage: true });

await setSession('STAFF', 'dark');
const staffReportId = await page.evaluate(async () => {
  const response = await fetch('/api/shift-reports', { headers: { Authorization: `Bearer ${localStorage.getItem('moodstation.token')}` } });
  const data = await response.json();
  return data.reports?.[0]?.id;
});
const staffRoutes = ['/staff', '/reports', ...(staffReportId ? [`/reports/${staffReportId}`] : [])];
for (const route of staffRoutes) {
  results.push(await inspect('STAFF', route, 1440));
  results.push(await inspect('STAFF', route, 390));
}

await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
await page.goto(`${baseUrl}/staff`, { waitUntil: 'networkidle0' });
const drawer = {};
drawer.initialVisibility = await page.$eval('.sidebar', (element) => getComputedStyle(element).visibility);
await page.click('.mobile-header button[aria-label="Buka menu"]');
await new Promise((resolve) => setTimeout(resolve, 250));
drawer.openVisibility = await page.$eval('.sidebar', (element) => getComputedStyle(element).visibility);
await page.keyboard.press('Escape');
await new Promise((resolve) => setTimeout(resolve, 250));
drawer.closedVisibility = await page.$eval('.sidebar', (element) => getComputedStyle(element).visibility);
drawer.focusReturned = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Buka menu');
await page.screenshot({ path: path.join(output, 'staff-mobile-dark.jpg'), fullPage: true });

await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });
await page.goto(`${baseUrl}/staff`, { waitUntil: 'networkidle0' });
const clickableRow = await page.$('tr.clickable-row');
let keyboardRowNavigation = 'not-applicable';
if (clickableRow) {
  await clickableRow.focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => location.pathname.startsWith('/reports/'), { timeout: 10_000 });
  keyboardRowNavigation = 'passed';
}

const normalConsoleErrors = [...consoleErrors];
const normalResponseErrors = [...responseErrors];
const expectedNetworkErrors = [];
await page.setRequestInterception(true);
const abortDashboard = (request) => request.url().includes('/api/dashboard/staff') ? request.abort('failed') : request.continue();
page.on('request', abortDashboard);
await page.goto(`${baseUrl}/staff`, { waitUntil: 'networkidle0' });
const errorStateVisible = await page.$eval('.error-state', (element) => Boolean(element.getClientRects().length)).catch(() => false);
if (!errorStateVisible) expectedNetworkErrors.push('API failure error state was not visible.');
page.off('request', abortDashboard);
await page.setRequestInterception(false);

const failures = results.flatMap((result) => {
  const issues = [];
  if (result.h1Count !== 1) issues.push(`h1=${result.h1Count}`);
  if (result.overflow > 0) issues.push(`overflow=${result.overflow}`);
  if (result.brokenImages.length) issues.push(`broken-images=${result.brokenImages.length}`);
  if (result.unnamed.length) issues.push(`unnamed-controls=${result.unnamed.length}`);
  return issues.map((issue) => `${result.role} ${result.route} ${result.width}: ${issue}`);
});
if (drawer.initialVisibility !== 'hidden' || drawer.openVisibility !== 'visible' || drawer.closedVisibility !== 'hidden' || !drawer.focusReturned) failures.push(`drawer=${JSON.stringify(drawer)}`);
if (keyboardRowNavigation !== 'passed' && keyboardRowNavigation !== 'not-applicable') failures.push(`keyboard-row=${keyboardRowNavigation}`);
failures.push(...expectedNetworkErrors);

await browser.close();
console.log(JSON.stringify({ results, drawer, keyboardRowNavigation, consoleErrors: normalConsoleErrors, responseErrors: normalResponseErrors, failures }, null, 2));
