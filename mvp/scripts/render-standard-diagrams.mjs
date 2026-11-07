import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';

const root = path.resolve('..');
const sourceDir = path.join(root, 'docs', 'diagrams', 'standard');
const outputDir = path.join(root, 'revised', 'diagrams', 'standard');
const mermaidUrl = pathToFileURL(path.join(root, '.qa-tools', 'node_modules', 'mermaid', 'dist', 'mermaid.min.js')).href;
const chrome = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

fs.mkdirSync(outputDir, { recursive: true });
const files = fs.readdirSync(sourceDir).filter((name) => name.endsWith('.mmd')).sort();

for (const file of files) {
  const stem = path.basename(file, '.mmd');
  const definition = fs.readFileSync(path.join(sourceDir, file), 'utf8');
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>WAIT</title><script src="${mermaidUrl}"></script><style>html,body{margin:0;background:#fff}#diagram{display:inline-block;padding:36px;background:#fff}svg{display:block;max-width:none!important}</style></head><body><div id="diagram"></div><script>mermaid.initialize({startOnLoad:false,securityLevel:'loose',theme:'base',themeVariables:{fontFamily:'Arial, sans-serif',fontSize:'17px',primaryColor:'#ffffff',primaryTextColor:'#111827',primaryBorderColor:'#0f766e',secondaryColor:'#f0fdfa',secondaryTextColor:'#111827',secondaryBorderColor:'#0f766e',tertiaryColor:'#ffffff',lineColor:'#374151',textColor:'#111827',clusterBkg:'#ffffff',clusterBorder:'#64748b',edgeLabelBackground:'#ffffff'},flowchart:{htmlLabels:true,curve:'linear',useMaxWidth:false,nodeSpacing:38,rankSpacing:48},er:{useMaxWidth:false,layoutDirection:'TB',minEntityWidth:180,minEntityHeight:70,entityPadding:15,diagramPadding:24}});mermaid.render('diagram-svg',${JSON.stringify(definition)}).then(({svg})=>{document.getElementById('diagram').innerHTML=svg;document.title='READY'}).catch(e=>{document.body.innerText=String(e.stack||e);document.title='ERROR'});</script></body></html>`;
  fs.writeFileSync(path.join(outputDir, `${stem}.html`), html, 'utf8');
}

const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--disable-gpu', '--allow-file-access-from-files'] });
try {
  for (const file of files) {
    const stem = path.basename(file, '.mmd');
    const page = await browser.newPage();
    await page.setViewport({ width: 3200, height: 2400, deviceScaleFactor: 1 });
    await page.goto(pathToFileURL(path.join(outputDir, `${stem}.html`)).href, { waitUntil: 'load' });
    await page.waitForFunction(() => document.title === 'READY', { timeout: 20_000 });
    const diagram = await page.$('#diagram');
    const box = await diagram.boundingBox();
    const scale = Math.min(1, 2800 / box.width, 2000 / box.height);
    if (scale < 1) await page.setViewport({ width: Math.ceil(box.width * scale) + 80, height: Math.ceil(box.height * scale) + 80, deviceScaleFactor: 1 });
    await diagram.screenshot({ path: path.join(outputDir, `${stem}.png`), omitBackground: false });
    const svg = await diagram.$eval('svg', (element) => element.outerHTML);
    fs.writeFileSync(path.join(outputDir, `${stem}.svg`), svg, 'utf8');
    await page.close();
  }
} finally {
  await browser.close();
}

console.log(`Rendered ${files.length} standard diagrams to ${outputDir}`);
