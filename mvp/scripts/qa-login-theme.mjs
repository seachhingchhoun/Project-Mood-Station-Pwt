import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const base = process.env.QA_BASE_URL || 'http://127.0.0.1:4173';
const out = path.resolve('.taste-skill/login-theme');
fs.mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--no-sandbox', '--disable-gpu'],
});
const page = await browser.newPage();

try {
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.goto(`${base}/login`, { waitUntil: 'networkidle0' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle0' });

  await page.evaluate(() => [...document.querySelectorAll('.login-theme-row button')].find((button) => button.textContent?.includes('Gelap'))?.click());
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
  assert.equal(await page.evaluate(() => localStorage.getItem('moodstation.theme.guest')), 'dark');
  assert.equal(await page.$eval('.login-theme-row button[aria-pressed="true"]', (button) => button.textContent?.trim()), 'Gelap');
  await page.screenshot({ path: path.join(out, 'login-dark-1440.png'), fullPage: true });

  await page.reload({ waitUntil: 'networkidle0' });
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark', 'Guest theme survives reload');

  await page.evaluate(() => {
    localStorage.setItem('moodstation.user', JSON.stringify({ id: 1, fullName: 'Alya Pratama', email: 'staff@moodstation.local', role: 'STAFF', isActive: true, mustChangePassword: false }));
    localStorage.setItem('moodstation.token', 'qa-only');
    localStorage.setItem('moodstation.theme.1', 'light');
  });
  await page.goto(`${base}/staff`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.sidebar [aria-label="Keluar"]');
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'light');
  await page.click('.sidebar [aria-label="Keluar"]');
  await page.waitForFunction(() => location.pathname === '/login');
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'light', 'Login keeps the theme used before logout');
  assert.equal(await page.evaluate(() => localStorage.getItem('moodstation.theme.guest')), 'light');
  await page.screenshot({ path: path.join(out, 'login-light-1440.png'), fullPage: true });

  await page.evaluate(() => [...document.querySelectorAll('.login-theme-row button')].find((button) => button.textContent?.includes('Gelap'))?.click());
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  assert.ok(await page.$eval('.login-theme-row', (element) => element.getBoundingClientRect().width <= innerWidth));
  assert.ok(await page.$$eval('.login-theme-row button', (buttons) => buttons.every((button) => button.getBoundingClientRect().height >= 44)));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.screenshot({ path: path.join(out, 'login-dark-390.png'), fullPage: true });

  const html = await page.evaluate(() => {
    const clone = document.documentElement.cloneNode(true);
    clone.querySelectorAll('script,link[rel="modulepreload"]').forEach((element) => element.remove());
    clone.querySelectorAll('[src],[href]').forEach((element) => {
      for (const attribute of ['src', 'href']) if (element.hasAttribute(attribute)) element.setAttribute(attribute, new URL(element.getAttribute(attribute), location.href).href);
    });
    return '<!DOCTYPE html>' + clone.outerHTML;
  });
  fs.writeFileSync(path.join(out, 'login-dark.html'), html);
  console.log(`Login theme QA passed (${out})`);
} finally {
  await browser.close();
}
