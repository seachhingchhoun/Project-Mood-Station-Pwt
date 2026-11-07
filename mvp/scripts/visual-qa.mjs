import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const root = 'D:\\TA Chhing\\Website\\mvp';
const output = path.join(root, 'qa-screenshots');
const baseUrl = process.env.QA_BASE_URL || 'http://127.0.0.1:5173';
const apiUrl = process.env.QA_API_URL;
fs.mkdirSync(output, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: [
    '--no-sandbox', '--disable-gpu', '--disable-gpu-sandbox',
    '--disable-software-rasterizer', '--disable-dev-shm-usage',
    '--disable-features=Vulkan', '--use-gl=disabled',
  ],
});

const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });

if (apiUrl) {
  await page.setRequestInterception(true);
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.origin === new URL(baseUrl).origin && url.pathname.startsWith('/api/')) {
      request.continue({ url: `${apiUrl}${url.pathname}${url.search}` });
      return;
    }
    request.continue();
  });
}

const waitForText = async (text) => page.waitForFunction(
  (expected) => document.body.innerText.includes(expected),
  { timeout: 10_000 }, text,
);
const settleLayout = async () => page.evaluate(() => new Promise((resolve) => window.setTimeout(resolve, 300)));

const login = async (email, password, expectedText) => {
  await page.goto(`${baseUrl}/login`, { waitUntil: 'networkidle0' });
  await page.click('input[type="email"]');
  await page.keyboard.down('Control');
  await page.keyboard.press('A');
  await page.keyboard.up('Control');
  await page.keyboard.type(email);
  await page.click('input[type="password"]');
  await page.keyboard.down('Control');
  await page.keyboard.press('A');
  await page.keyboard.up('Control');
  await page.keyboard.type(password);
  await page.click('button.button-primary');
  await waitForText(expectedText);
};

await page.goto(`${baseUrl}/login`, { waitUntil: 'networkidle0' });
await page.screenshot({ path: path.join(output, '01-login-desktop.png'), fullPage: true });

await login('staff@moodstation.local', 'Staff123!', 'Laporan shift saya');
await page.screenshot({ path: path.join(output, '02-staff-dashboard.png'), fullPage: true });
await page.setViewport({ width: 768, height: 1024, deviceScaleFactor: 1 });
await settleLayout();
await page.screenshot({ path: path.join(output, '02b-staff-dashboard-tablet.png'), fullPage: true });
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
await settleLayout();
await page.screenshot({ path: path.join(output, '02c-staff-dashboard-mobile.png'), fullPage: true });
await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });
await settleLayout();

await page.evaluate(() => {
  const labels = ['Lanjutkan', 'Mulai', 'Lihat'];
  const button = [...document.querySelectorAll('button')].find((candidate) => !candidate.disabled && labels.some((label) => candidate.textContent?.includes(label)));
  button?.click();
});
await page.waitForFunction(() => location.pathname.startsWith('/reports/'), { timeout: 10_000 });
await waitForText('Penjualan menu');
await page.screenshot({ path: path.join(output, '03-shift-report-sales.png'), fullPage: true });
await page.evaluate(() => {
  const button = [...document.querySelectorAll('button')].find((candidate) => candidate.textContent?.includes('Stok barang'));
  button?.click();
});
await waitForText('Periksa stok barang');
await page.screenshot({ path: path.join(output, '04-shift-report-inventory.png'), fullPage: true });
await page.click('.inventory-answer button:nth-child(2)');
await waitForText('Jumlah fisik');
await page.screenshot({ path: path.join(output, '04c-shift-report-inventory-different.png') });
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
await settleLayout();
await page.screenshot({ path: path.join(output, '04a-shift-report-inventory-mobile-viewport.png') });
await page.screenshot({ path: path.join(output, '04b-shift-report-inventory-mobile.png'), fullPage: true });
await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });
await settleLayout();

await page.evaluate(() => localStorage.clear());
await login('management@moodstation.local', 'Manage123!', 'Ringkasan operasional');
await page.screenshot({ path: path.join(output, '05-management-dashboard.png'), fullPage: true });

await page.goto(`${baseUrl}/management/master`, { waitUntil: 'networkidle0' });
await waitForText('Master data');
await page.screenshot({ path: path.join(output, '07-management-master-data.png'), fullPage: true });

await page.goto(`${baseUrl}/management/inventory-operations`, { waitUntil: 'networkidle0' });
await waitForText('Catat pembelian');
await page.screenshot({ path: path.join(output, '09-inventory-operations.png'), fullPage: true });

await page.goto(`${baseUrl}/reports`, { waitUntil: 'networkidle0' });
await waitForText('Laporan shift');
await page.evaluate(() => {
  const row = [...document.querySelectorAll('.report-list-row')].find((candidate) => candidate.textContent?.includes('Tercatat'));
  row?.click();
});
await waitForText('Buka kembali laporan');
await page.screenshot({ path: path.join(output, '08-management-reopen.png'), fullPage: true });

await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
await settleLayout();
await page.goto(`${baseUrl}/management`, { waitUntil: 'networkidle0' });
await waitForText('Ringkasan operasional');
await page.screenshot({ path: path.join(output, '06-management-mobile.png'), fullPage: true });

await page.evaluate(() => {
  localStorage.setItem('moodstation.user', JSON.stringify({ id: 99, fullName: 'Staff Baru', email: 'staff.baru@moodstation.local', role: 'STAFF', mustChangePassword: true }));
  localStorage.setItem('moodstation.token', 'qa-temporary-token');
});
await page.goto(`${baseUrl}/change-password`, { waitUntil: 'networkidle0' });
await waitForText('Ganti password sementara');
await page.screenshot({ path: path.join(output, '10-change-password-mobile.png'), fullPage: true });

await browser.close();
console.log(`Visual QA screenshots written to ${output}`);

