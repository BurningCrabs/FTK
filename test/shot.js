// headless smoke test: loads the built page, takes screenshots of each mode, reports console errors
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path');
const three = fs.readFileSync(path.join(__dirname, '../node_modules/three/build/three.min.js'));
const out = path.join(__dirname, 'out');
fs.mkdirSync(out, { recursive: true });
const steps = (process.argv[2] || 'title,world,dialog,battle').split(',');
const W = Number(process.argv[3] || 1360), H = Number(process.argv[4] || 820);
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
  await page.route('**/*', r => {
    const u = r.request().url();
    if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'application/javascript' });
    if (u.startsWith('file:')) return r.continue();
    return r.abort();
  });
  await page.goto('file://' + path.join(__dirname, '../dist/index.html'));
  await page.waitForTimeout(2500);
  const shot = n => page.screenshot({ path: path.join(out, n + '.png') });
  if (steps.includes('title')) await shot('1_title');
  if (steps.includes('world') || steps.includes('dialog') || steps.includes('battle')) {
    await page.click('#btn-start');
    await page.waitForTimeout(2200);
    if (steps.includes('dialog')) await shot('2_dialog');
    // leave the outpost dialogue
    await page.evaluate(() => [...document.querySelectorAll('#dlg-choices .choice')].pop().click());
    await page.waitForTimeout(900);
    await page.mouse.move(W / 2 + 60, H / 2 + 20);
    await page.waitForTimeout(400);
    if (steps.includes('world')) await shot('3_world');
  }
  if (steps.includes('battle')) {
    await page.evaluate(() => { window.__p = __ftk.startBattle({ enemies: ['bandit', 'chief', 'wolf'], biome: 'forest', canFlee: true }); });
    await page.waitForSelector('.abil', { timeout: 20000 });
    await page.evaluate(() => document.querySelector('.abil').click());
    await page.waitForTimeout(300);
    await shot('4_battle');
  }
  console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
  await browser.close();
})();
