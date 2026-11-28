// ===== HUD, dialogue engine, skill checks =====
const PIP = cls => `<i class="pip ${cls}"></i>`;
const pipRow = (on, max, cls) => { let s = ''; for (let i = 0; i < max; i++) s += PIP(i < on ? cls : 'off'); return s; };

function say(text) {
  const log = $('#log'), d = el('div', 'logline', text);
  log.appendChild(d);
  while (log.children.length > 5) log.firstChild.remove();
  setTimeout(() => { d.classList.add('gone'); setTimeout(() => d.remove(), 600); }, 7000);
}
let bannerTimer = 0;
function banner(title, sub) {
  const b = $('#banner');
  b.innerHTML = `<b>${title}</b>${sub ? `<span>${sub}</span>` : ''}`;
  b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => b.classList.remove('show'), 2600);
}
function showTip(x, y, html) {
  const t = $('#tooltip');
  if (!html) { t.hidden = true; return; }
  t.innerHTML = html; t.hidden = false;
  const w = t.offsetWidth, h = t.offsetHeight;
  t.style.left = clamp(x + 16, 8, innerWidth - w - 8) + 'px';
  t.style.top = clamp(y + 18, 8, innerHeight - h - 8) + 'px';
}
function objectiveText() {
  const n = sealCount(), gateOpen = MAP.gate.poi.done;
  if (gateOpen) return 'Погасший маяк ждёт в глубине Пустоши. Пепельный Король внутри.';
  if (n >= 2) return n === 3 ? 'Все три печати собраны. Идите к Вратам Пепла.' : 'Двух печатей хватит для Врат Пепла. Третья отнимет у Короля ещё одну силу.';
  return `Соберите печати Смотрителей: ${n} из 3. Врата Пепла откроются двум.`;
}
function refreshHUD() {
  if (!G) return;
  const P = G.party;
  $('#party').innerHTML = P.heroes.map((h, i) => `
    <div class="card" style="--tint:${h.def.tint}">
      <div class="card-top"><b>${h.name}</b><span>${h.cls}</span></div>
      <div class="bar"><i style="width:${h.hp / h.maxHp * 100}%"></i><em>${h.hp} / ${h.maxHp}</em></div>
      <div class="card-row"><span class="pips" title="Фокус">${pipRow(h.focus, h.maxFocus, 'focus')}</span>
        ${P.herbs > 0 && h.hp < h.maxHp ? `<button class="mini" data-use="herb" data-i="${i}">трава</button>` : ''}
        ${P.tonics > 0 && h.focus < h.maxFocus ? `<button class="mini" data-use="tonic" data-i="${i}">тоник</button>` : ''}
      </div>
    </div>`).join('');
  let dial = '';
  for (let i = 0; i < 6; i++) dial += `<i class="seg ${i >= 4 ? 'night' : i === 3 ? 'dusk' : 'day'} ${i === G.phase ? 'now' : ''}"></i>`;
  $('#dial').innerHTML = dial;
  $('#daytext').textContent = `День ${G.day} · ${PHASE_NAMES[G.phase]}`;
  $('#rot').innerHTML = pipRow(G.rot, 6, 'rot');
  $('#rotnote').textContent = G.rot ? `враги +${G.rot * 10} %` : 'враги без усиления';
  $('#seals').innerHTML = Object.entries(SEALS).map(([k, s]) => `<span class="seal ${G.seals[k] ? 'on' : ''}" style="--c:${s.color}" title="${s.name}: ${s.effect}"><i></i>${s.name.replace('Печать ', '')}</span>`).join('');
  $('#gold').textContent = P.gold; $('#herbs').textContent = P.herbs; $('#tonics').textContent = P.tonics;
  const need = XP_LEVELS[P.level] ?? null;
  $('#level').textContent = `Уровень ${P.level}` + (need ? ` · опыт ${P.xp} / ${need}` : ' · предел');
  $('#gear').textContent = `Оружие +${P.wpn * 2} · Броня +${P.arm}`;
  $('#objective').textContent = objectiveText();
  const max = G.movesMax || 0;
  $('#movepips').innerHTML = pipRow(G.moves, max, 'hit');
  $('#movetext').textContent = G.moves > 0 ? `Шагов осталось: ${G.moves}` : 'Шаги кончились';
  $('#btn-rest').disabled = G.moved || G.busy;
  $('#btn-end').disabled = G.busy;
  $('#btn-end').classList.toggle('pulse', G.moves <= 0 && !G.busy);
}
function setScreen() {
  const m = G ? G.mode : 'title';
  document.body.dataset.mode = m;
}

// ---------- skill check: slots rolled against the best hero's stat, focus buys guaranteed slots ----------
function bestHero(stat) { return G.party.heroes.filter(h => h.hp > 0).sort((a, b) => b.stats[stat] - a.stats[stat])[0]; }
function runCheck(check, mount) {
  return new Promise(resolve => {
    const hero = bestHero(check.stat), p = hero.stats[check.stat] / 100;
    let focus = 0;
    const box = mount || $('#dlg-check');
    box.hidden = false;
    const draw = () => {
      const ch = chanceAtLeast(check.slots - focus, check.need - focus, p);
      box.innerHTML = `
        <div class="chk-title">Проверка: ${STAT_NAMES[check.stat]}</div>
        <div class="chk-sub">${hero.name} · ${hero.stats[check.stat]} % на слот · нужно ${check.need} из ${check.slots}</div>
        <div class="pips big" id="chk-pips">${pipRow(focus, check.slots, 'focus').replace(/off/g, 'empty')}</div>
        <div class="chk-row">
          <span class="focusctl">Фокус <button class="mini" id="chk-minus" ${focus <= 0 ? 'disabled' : ''}>−</button><b>${focus}</b><button class="mini" id="chk-plus" ${focus >= Math.min(hero.focus, check.slots) ? 'disabled' : ''}>+</button><small>у героя ${hero.focus}</small></span>
          <span class="chance">Шанс ${Math.round(ch * 100)} %</span>
          <button class="btn" id="chk-roll">Бросить</button>
        </div>`;
      $('#chk-minus').onclick = () => { focus--; draw(); };
      $('#chk-plus').onclick = () => { focus++; draw(); };
      $('#chk-roll').onclick = roll;
    };
    const roll = async () => {
      hero.focus -= focus;
      refreshHUD();
      box.querySelectorAll('button').forEach(b => b.disabled = true);
      const pips = [...box.querySelectorAll('#chk-pips .pip')];
      let succ = focus;
      for (let i = focus; i < check.slots; i++) {
        await sleep(190);
        const ok = rng() < p;
        if (ok) succ++;
        pips[i].className = 'pip pop ' + (ok ? 'hit' : 'miss');
      }
      const ok = succ >= check.need;
      box.querySelector('.chance').outerHTML = `<span class="chance ${ok ? 'good' : 'bad'}">${ok ? 'Успех' : 'Провал'}</span>`;
      await sleep(850);
      box.hidden = true; box.innerHTML = '';
      resolve(ok);
    };
    draw();
  });
}

// ---------- dialogue engine ----------
function openDialog(def, ctx = {}) {
  return new Promise(resolve => {
    const box = $('#dialog'), textEl = $('#dlg-text'), listEl = $('#dlg-choices');
    let nodeId = def.start, busy = false;
    G.mode = 'dialog'; setScreen(); showTip(0, 0, null); showHover(null);
    box.hidden = false;
    box.style.setProperty('--tint', def.tint || '#e6ad42');
    $('#dlg-speaker').textContent = def.speaker;
    $('#dlg-role').textContent = def.role || '';
    const val = (v, ...a) => typeof v === 'function' ? v(...a) : v;
    const close = () => { box.hidden = true; G.mode = 'world'; setScreen(); refreshHUD(); resolve(ctx); };
    const enter = (id, runFx = true) => {
      const node = def.nodes[id];
      nodeId = id;
      if (runFx && node.fx) node.fx(ctx);
      if (ctx.poi) refreshPoi(ctx.poi);
      refreshHUD();
      if (node.auto) return close();
      render(node);
    };
    const render = node => {
      textEl.textContent = val(node.text, ctx);
      textEl.classList.remove('fade'); void textEl.offsetWidth; textEl.classList.add('fade');
      listEl.hidden = false; listEl.innerHTML = '';
      const choices = (val(node.choices, ctx) || [{ label: 'Дальше', end: true }]).filter(c => !c.if || c.if(ctx));
      choices.forEach((c, i) => {
        const cost = val(c.cost, ctx), fight = (c.to && c.to.fight) || null;
        let tag = '';
        if (c.check) { const h = bestHero(c.check.stat); tag = `<span class="tag chk">${STAT_NAMES[c.check.stat]} · ${c.check.need} из ${c.check.slots} · ${Math.round(chanceAtLeast(c.check.slots, c.check.need, h.stats[c.check.stat] / 100) * 100)} %</span>`; }
        else if (cost) tag = `<span class="tag gold">${cost.gold} зол.</span>`;
        else if (fight) tag = `<span class="tag fight">бой</span>`;
        const b = el('button', 'choice', `<span>${val(c.label, ctx)}</span>${tag}`);
        b.dataset.i = i;
        if (cost && G.party.gold < cost.gold) b.disabled = true;
        b.onclick = () => choose(c, cost);
        listEl.appendChild(b);
      });
    };
    const choose = async (c, cost) => {
      if (busy) return;
      busy = true;
      if (cost) G.party.gold -= cost.gold;
      let next = c.to;
      if (c.check) { listEl.hidden = true; const ok = await runCheck(c.check); next = ok ? c.ok : c.fail; }
      if (c.fx) c.fx(ctx);
      refreshHUD();
      if (next && typeof next === 'object') {
        box.hidden = true;
        const res = await startBattle(Object.assign({ biome: (ctx.poi ? ctx.poi.hex : G.party.hex).biome }, next.fight));
        busy = false;
        if (res === 'win') { G.mode = 'dialog'; setScreen(); box.hidden = false; return enter(next.win); }
        if (res === 'flee') { ctx.fled = true; return close(); }
        return;   // defeat: the game-over screen has taken over
      }
      busy = false;
      if (c.stay) return render(def.nodes[nodeId]);
      if (c.end || !next) return close();
      enter(next);
    };
    enter(nodeId);
  });
}
