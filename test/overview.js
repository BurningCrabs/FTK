const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path');
const three = fs.readFileSync(path.join(__dirname, '../node_modules/three/build/three.min.js'));
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1360, height: 820 } });
  page.on('pageerror', e => console.log('PAGEERROR', e.message));
  await page.route('**/*', r => { const u = r.request().url(); if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'application/javascript' }); if (u.startsWith('file:')) return r.continue(); return r.abort(); });
  await page.goto('file://' + path.join(__dirname, '../dist/index.html'));
  await page.waitForTimeout(1200);
  await page.evaluate(() => { const F = __ftk; F.speed(20); F.startPlay(); });
  await page.waitForTimeout(600);
  await page.evaluate(() => { [...document.querySelectorAll('#dlg-choices .choice')].pop().click(); const F = __ftk; F.revealAround(F.MAP.start, 99); F.speed(6); });
  const view = async (name, u, v, dist, phase) => {
    await page.evaluate(({ u, v, dist, phase }) => { const F = __ftk, M = F.MAP; F.camRig.goal.set(u * M.W * 1.732, 0, v * M.H * 1.5); F.camRig.goalDist = dist; if (phase != null) F.setLighting(phase, true); }, { u, v, dist, phase });
    await page.waitForTimeout(2600);
    await page.screenshot({ path: path.join(__dirname, 'out', name + '.png') });
  };
  await view('ov_all', .5, .56, 40, 1);
  await view('ov_swamp_frost', .55, .28, 19, 1);
  await view('ov_plains_ash', .62, .68, 19, 3);
  await view('ov_night', .62, .68, 19, 4);
  await browser.close();
})();
