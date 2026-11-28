// autoplay bot: plays the whole level through the real UI at high speed; reports outcome, pacing and any errors
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path');
const three = fs.readFileSync(path.join(__dirname, '../node_modules/three/build/three.min.js'));
const seeds = (process.argv[2] || '7').split(',').map(Number);
const shotAt = process.argv[3] || '';
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const seed of seeds) {
    const page = await browser.newPage({ viewport: { width: 1360, height: 820 } });
    const errors = [];
    page.on('pageerror', e => errors.push('PAGEERROR ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 5).join('\n')));
    page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errors.push(m.text()); });
    await page.route('**/*', r => { const u = r.request().url(); if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'application/javascript' }); if (u.startsWith('file:')) return r.continue(); return r.abort(); });
    await page.goto('file://' + path.join(__dirname, '../dist/index.html'));
    await page.waitForTimeout(1500);
    const run = page.evaluate(async ({ seed, shotAt }) => {
      const F = window.__ftk, sleep = ms => new Promise(r => setTimeout(r, ms));
      F.speed(40);
      F.newGame(seed); F.startPlay();
      const order = ['hermit', 'witch', 'tower', 'gate', 'boss'], ev = [], seen = new Set();
      const bfs = t => { const d = new Map([[t, 0]]), q = [t]; while (q.length) { const h = q.shift(); for (const n of F.MAP.nb(h)) { if (n.terrain !== 'land' || d.has(n)) continue; d.set(n, d.get(h) + 1); q.push(n); } } return d; };
      let stuck = 0, lastMode = '', battles = 0;
      for (let guard = 0; guard < 40000; guard++) {
        await sleep(12);
        const G = F.G;
        if (G.mode !== lastMode) { if (G.mode === 'battle') { battles++; ev.push(`d${G.day} L${G.party.level} rot${G.rot} fight ${F.B.opts.enemies.join('+')} hp ${G.party.heroes.map(h => h.hp + '/' + h.maxHp).join(' ')}`); } lastMode = G.mode; }
        if (shotAt && G.mode === shotAt && !seen.has(shotAt) && (shotAt !== 'battle' || (F.B.opts.boss && F.B.sel))) { seen.add(shotAt); F.speed(1); window.__pause = true; while (window.__pause) await sleep(50); F.speed(40); }
        if (G.mode === 'over') break;
        const res = document.querySelector('#result:not([hidden]) #res-ok');
        if (res) { res.click(); continue; }
        if (G.mode === 'dialog') {
          const roll = document.querySelector('#chk-roll:not(:disabled)');
          if (roll) { roll.click(); continue; }
          if (!document.querySelector('#dlg-check').hidden || document.querySelector('#dlg-choices').hidden || document.querySelector('#dialog').hidden) continue;
          const ch = [...document.querySelectorAll('#dlg-choices .choice:not(:disabled)')];
          if (!ch.length) continue;
          const sp = document.querySelector('#dlg-speaker').textContent, find = re => ch.find(b => re.test(b.textContent));
          let b = ch[0];
          if (/Капитан|Староста/.test(sp)) b = find(/Отдохнуть/) || find(/Заточить|Укрепить/) || (G.party.herbs < 3 ? find(/траву/) : null) || ch[ch.length - 1];
          else if (/Кострище/.test(sp)) b = G.party.heroes.some(h => h.hp < h.maxHp * .7) ? ch[0] : ch[ch.length - 1];
          b.click();
          continue;
        }
        if (G.mode === 'battle') {
          const s = F.B.sel;
          if (!s) continue;
          const en = F.B.units.filter(u => u.side === 'enemy' && u.alive), hs = G.party.heroes.filter(h => h.hp > 0);
          const hurt = hs.slice().sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
          if (!s.ab && !s.item) {
            let id = s.u.abilities[0];
            if (s.u.id === 'miron' && hurt.hp < hurt.maxHp * .5) id = 'mend';
            else if (hurt.hp < hurt.maxHp * .3 && G.party.herbs > 0) { document.querySelector('[data-item="herb"]').click(); continue; }
            else if (en.length >= 3 && s.u.id !== 'iva') id = s.u.abilities[1];
            else if (s.u.id === 'brand' && !s.u.statuses.length && Math.random() < .25) id = 'guard';
            document.querySelector(`[data-ab="${id}"]`).click();
            continue;
          }
          if (s.item) { hurt.plate.click(); continue; }
          const plus = document.querySelector('[data-f="1"]:not(:disabled)');
          if (plus && en.some(e => e.def.boss || e.maxHp > 40) && s.focus < 1) { plus.click(); continue; }
          const go = document.querySelector('[data-go]');
          if (go) { go.click(); continue; }
          if (s.ab === 'mend') hurt.plate.click(); else en.slice().sort((a, b) => a.hp - b.hp)[0].plate.click();
          continue;
        }
        if (G.mode === 'world' && !G.busy) {
          const low = G.party.heroes.findIndex(h => h.hp < h.maxHp * .5);
          if (low >= 0 && G.party.herbs > 0) { document.querySelector(`[data-use="herb"][data-i="${low}"]`).click(); continue; }
          const target = order.map(t => F.MAP.pois.find(p => p.type === t)).find(p => !p.done);
          if (!target) break;
          const reach = F.REACH;
          if (!reach || !reach.size) { if (++stuck > 400) { ev.push('STUCK no reach'); break; } F.endTurn(); continue; }
          const d = bfs(target.hex), here = d.get(G.party.hex);
          let best = null, bd = here;
          for (const [h, v] of reach) { const dd = d.get(h); if (dd != null && (dd < bd || (dd === bd && best && v.cost < reach.get(best).cost))) { bd = dd; best = h; } }
          if (!best) { if (++stuck > 400) { ev.push('STUCK no progress'); break; } if (low >= 0 && !G.moved) document.querySelector('#btn-rest').click(); else F.endTurn(); continue; }
          stuck = 0;
          F.onHexClick(best);
        }
      }
      const G = F.G;
      return { seed, ending: G.ending, mode: G.mode, day: G.day, turn: G.turn, level: G.party.level, rot: G.rot, seals: Object.values(G.seals).filter(Boolean).length, gold: G.party.gold, fights: G.stats.fights, battles, hp: G.party.heroes.map(h => h.hp + '/' + h.maxHp).join(' '), ev };
    }, { seed, shotAt });
    if (shotAt) {
      await page.waitForFunction(() => window.__pause === true, null, { timeout: 240000 }).catch(() => {});
      await page.waitForTimeout(1500);
      await page.screenshot({ path: path.join(__dirname, 'out', `bot_${shotAt}_${seed}.png`) });
      await page.evaluate(() => { window.__pause = false; });
    }
    const out = await run;
    console.log(JSON.stringify(out, null, 1));
    await page.screenshot({ path: path.join(__dirname, 'out', `bot_end_${seed}.png`) });
    if (errors.length) console.log('ERRORS:\n' + errors.join('\n'));
    await page.close();
  }
  await browser.close();
})();
