import path from 'node:path';
import { pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';

const root = 'D:\\TA Chhing\\Website';
const output = path.join(root, 'revised', 'diagrams');
const names = ['02-activity-shift-report', '05-erd-core', '09-activity-shift-report-compact', '13-activity-shift-report-final'];
const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--allow-file-access-from-files'],
});

for (const name of names) {
  const page = await browser.newPage();
  await page.setViewport({ width: 2400, height: 1800, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(path.join(output, `${name}.html`)).href, { waitUntil: 'load' });
  await page.waitForFunction(() => document.title.startsWith('READY:'), { timeout: 15_000 });
  const diagram = await page.$('#diagram');
  if (!diagram) throw new Error(`Diagram ${name} tidak ditemukan.`);
  await diagram.screenshot({ path: path.join(output, `${name}.png`), omitBackground: false });
  await page.close();
}

await browser.close();
console.log(`Rendered ${names.length} synchronized activity diagrams.`);
