import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import mysql from 'mysql2/promise';
import puppeteer from 'puppeteer-core';

dotenv.config({ path: path.resolve('.env') });
const output = path.resolve('.taste-skill/checkpoint-4-operations');
const baseUrl = process.env.QA_BASE_URL || 'http://127.0.0.1:5173';
fs.mkdirSync(output, { recursive: true });

const pool = mysql.createPool(process.env.MYSQL_URL);
const [rows] = await pool.query(`SELECT u.id, u.full_name, u.email, u.must_change_password, r.code AS role
  FROM users u JOIN roles r ON r.id = u.role_id WHERE r.code = 'MANAGEMENT' AND u.is_active = TRUE LIMIT 1`);
await pool.end();
if (!rows[0]) throw new Error('Management user not found.');
const user = {
  id: Number(rows[0].id), fullName: rows[0].full_name, email: rows[0].email,
  role: rows[0].role, mustChangePassword: Boolean(rows[0].must_change_password),
};
const token = jwt.sign(user, process.env.JWT_SECRET || 'mood-station-local-demo-secret-change-me', { expiresIn: '1h' });

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
});
const page = await browser.newPage();
const errors = [];
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
page.on('pageerror', (error) => errors.push(error.message));

await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });
await page.goto(`${baseUrl}/login`, { waitUntil: 'networkidle0' });
await page.evaluate(({ token, user }) => {
  localStorage.setItem('moodstation.token', token);
  localStorage.setItem('moodstation.user', JSON.stringify(user));
}, { token, user });

const screens = [
  ['reports', '/reports', 'Laporan shift'],
  ['master', '/management/master', 'Master data'],
  ['inventory', '/management/inventory-operations', 'Stok & pembelian'],
  ['audit', '/management/audit', 'Audit log'],
];

const findings = [];
for (const [name, route, expected] of screens) {
  await page.goto(`${baseUrl}${route}`, { waitUntil: 'networkidle0' });
  await page.waitForFunction((text) => document.body.innerText.includes(text), { timeout: 10_000 }, expected);
  const desktop = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth, viewport: innerWidth,
    title: document.querySelector('h1')?.textContent || '', body: document.body.innerText.slice(0, 120),
  }));
  findings.push({ name, mode: 'desktop', ...desktop });
  await page.screenshot({ path: path.join(output, `${name}-light.jpg`), fullPage: true });

  await page.evaluate((id) => {
    document.documentElement.dataset.theme = 'dark';
    localStorage.setItem(`moodstation.theme.${id}`, 'dark');
  }, user.id);
  await new Promise((resolve) => setTimeout(resolve, 150));
  await page.screenshot({ path: path.join(output, `${name}-dark.jpg`), fullPage: true });

  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  await new Promise((resolve) => setTimeout(resolve, 150));
  const mobile = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, viewport: innerWidth }));
  findings.push({ name, mode: 'mobile', ...mobile });
  await page.screenshot({ path: path.join(output, `${name}-mobile-dark.jpg`), fullPage: true });

  await page.evaluate((id) => {
    document.documentElement.dataset.theme = 'light';
    localStorage.setItem(`moodstation.theme.${id}`, 'light');
  }, user.id);
  await page.screenshot({ path: path.join(output, `${name}-mobile-light.jpg`), fullPage: true });
  await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });
}

const interactions = {};
await page.goto(`${baseUrl}/reports`, { waitUntil: 'networkidle0' });
await page.type('.report-search-field input', 'IMP-SLS');
interactions.reportSearchRows = await page.$$eval('.report-list-row', (nodes) => nodes.length);

await page.goto(`${baseUrl}/management/master`, { waitUntil: 'networkidle0' });
await page.type('.master-search input', 'Americano');
interactions.masterSearchRows = await page.$$eval('.master-list > button', (nodes) => nodes.length);

await page.goto(`${baseUrl}/management/inventory-operations`, { waitUntil: 'networkidle0' });
await page.type('.purchase-finder input', 'Tutup Cup');
interactions.purchaseSearchRows = await page.$$eval('.purchase-line:not(.purchase-line-head)', (nodes) => nodes.length);

if (interactions.reportSearchRows !== 1 || interactions.masterSearchRows < 1 || interactions.purchaseSearchRows < 1) {
  errors.push(`Interaction check failed: ${JSON.stringify(interactions)}`);
}

await browser.close();
console.log(JSON.stringify({ findings, interactions, errors }, null, 2));
