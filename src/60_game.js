// ===== game flow: turns, movement, encounters, input, boot =====
let REACH = null, clockT = 0, lastT = 0, partyMoving = false;

function makeHero(def) {
  return { def, id: def.id, name: def.name, cls: def.cls, hp: def.hp, maxHp: def.hp, focus: def.focus, maxFocus: def.focus, armor: def.armor, stats: { ...def.stats }, abilities: def.abilities, statuses: [], side: 'hero', alive: true };
}
const sealCount = () => Object.values(G.seals).filter(Boolean).length;
const addGold = n => { G.party.gold += n; };
const addRot = n => { G.rot = clamp(G.rot + n, 0, 6); };
const healAll = f => G.party.heroes.forEach(h => { h.hp = Math.min(h.maxHp, h.hp + Math.ceil(h.maxHp * f)); });
const restoreFocus = () => G.party.heroes.forEach(h => { h.focus = h.maxFocus; });
const partyHurt = () => G.party.heroes.some(h => h.hp < h.maxHp || h.focus < h.maxFocus);
function hurtAll(n) { G.party.heroes.forEach(h => { h.hp = Math.max(1, h.hp - n); }); }
function hurtRandom(n) { const h = pick(G.party.heroes), d = Math.min(n, h.hp - 1); h.hp -= d; return `${h.name} теряет ${d} здоровья`; }
function giveSeal(k) {
  if (G.seals[k]) return;
  G.seals[k] = true;
  banner(SEALS[k].name, SEALS[k].effect);
  say(`Получена ${SEALS[k].name}. ${SEALS[k].effect}.`);
  refreshPoi(MAP.gate.poi);
}
function chestLoot(poi) {
  const tier = { forest: 0, plains: 1, swamp: 2, frost: 2, ash: 3 }[poi.hex.biome], g = 14 + tier * 7 + randInt(0, 7);
  addGold(g);
  let s = `Внутри ${g} золота`;
  if (rng() < .6) { G.party.herbs++; s += ', целебная трава'; }
  if (rng() < .35) { G.party.tonics++; s += ', тоник'; }
  return s + '.';
}
function revealQuestSites() { for (const p of MAP.pois) if (['hermit', 'witch', 'tower'].includes(p.type)) revealAround(p.hex, 1); }
const isNight = () => G.phase >= 4;
const visionRadius = () => isNight() ? 1 : 2;

function newGame(seed) {
  clearBattle();
  G = {
    seed, mode: 'title', busy: false, turn: 1, day: 1, phase: 0, rot: 0, moves: 0, movesMax: 0, moved: false, rested: false,
    seals: { roots: false, waters: false, winds: false }, flags: {}, stats: { fights: 0, fled: 0 }, ending: null, endTurnAfter: false,
    party: { hex: null, heroes: HERO_DEFS.map(makeHero), gold: 15, herbs: 2, tonics: 1, xp: 0, level: 1, wpn: 0, arm: 0 },
  };
  buildWorld(generateMap(seed));
  G.party.hex = MAP.start;
  revealAround(MAP.start, 3);
  setLighting(0, true);
  camRig.yaw = .55; camRig.goalDist = camRig.dist = 16; camRig.orbit = true;
  REACH = null;
  $('#log').innerHTML = ''; $('#endscreen').hidden = true; $('#dialog').hidden = true; $('#result').hidden = true;
  $('#seedtext').textContent = seed;
  $('#title').hidden = false;
  refreshHUD(); setScreen();
}
async function startPlay() {
  if (G.mode !== 'title') return;
  $('#title').hidden = true;
  G.mode = 'world'; setScreen();
  camRig.orbit = false; camRig.yaw = 0; camRig.goalDist = 21;
  beginTurn();
  await sleep(500);
  await triggerPoi(MAP.start.poi);
  afterAction();
}

function beginTurn() {
  const hs = G.party.heroes, sp = hs.reduce((a, h) => a + h.stats.spd, 0) / hs.length;
  let n = 0;
  for (let i = 0; i < 4; i++) if (rng() * 100 < sp) n++;
  G.moves = G.movesMax = 2 + n; G.moved = false;
  refreshHUD(); updateReach();
}
function updateReach() {
  if (G.mode !== 'world' || G.busy || G.ending) { REACH = null; showReach(null); return; }
  REACH = computeReach(G.party.hex, G.moves);
  showReach(REACH);
}
function ambushDialog(group) {
  return { speaker: 'Ночная засада', role: BIOMES[G.party.hex.biome].name, tint: '#e5583c', start: 'a', nodes: {
    a: { text: `Часовой клюёт носом, и темнота этим пользуется. К стоянке выходят: ${groupName(group)}.`, choices: [{ label: 'К оружию', to: { fight: { enemies: group, ambush: 'enemy', canFlee: true }, win: 'won' } }] },
    won: { auto: true },
  } };
}
async function endTurn() {
  if (!G || G.mode !== 'world' || G.busy || G.ending) return;
  G.busy = true; REACH = null; showReach(null); showPath(null);
  G.turn++; G.phase = (G.phase + 1) % 6;
  if (G.phase === 0) {
    G.day++; addRot(1);
    G.party.heroes.forEach(h => { h.focus = Math.min(h.maxFocus, h.focus + 1); });
    banner(`День ${G.day}`, G.rot >= 6 ? 'Гниль в полной силе' : 'Гниль крепнет: враги стали сильнее');
  } else if (G.phase === 3) banner('Вечер', 'Скоро стемнеет');
  else if (G.phase === 4) banner('Ночь', 'Обзор меньше, в глуши возможны засады');
  setLighting(G.phase);
  refreshHUD();
  await sleep(650);
  const h = G.party.hex, safe = h.poi && (h.poi.type === 'town' || h.poi.type === 'camp');
  const risk = isNight() && !safe && rng() < (G.rested ? .3 : .18);
  G.rested = false; G.busy = false;
  if (risk) { await openDialog(ambushDialog(pick(BIOMES[h.biome].groups)), {}); if (G.mode !== 'world') return; }
  beginTurn();
}
function rest() {
  if (!G || G.mode !== 'world' || G.busy || G.moved) return;
  healAll(.15);
  G.party.heroes.forEach(h => { h.focus = Math.min(h.maxFocus, h.focus + 1); });
  G.rested = true;
  say('Привал: немного здоровья и по одному очку фокуса каждому.');
  endTurn();
}
function useItem(kind, i) {
  if (!G || (G.mode !== 'world' && G.mode !== 'dialog')) return;
  const h = G.party.heroes[i], P = G.party;
  if (kind === 'herb' && P.herbs > 0 && h.hp < h.maxHp) { P.herbs--; h.hp = Math.min(h.maxHp, h.hp + Math.ceil(h.maxHp * .45)); say(`${h.name}: целебная трава.`); }
  if (kind === 'tonic' && P.tonics > 0 && h.focus < h.maxFocus) { P.tonics--; h.focus = Math.min(h.maxFocus, h.focus + 2); say(`${h.name}: тоник фокуса.`); }
  refreshHUD();
}

async function triggerPoi(poi) {
  const def = poi.type === 'town' ? DIALOGS[poi.townId] : poi.type === 'enemy' ? enemyDialog(poi) : poi.type === 'boss' ? DIALOGS.king : DIALOGS[poi.type];
  showReach(null); showPath(null);
  const ctx = await openDialog(def, { poi });
  if (G.ending) { poi.done = true; refreshPoi(poi); showEnding(); return ctx; }
  refreshPoi(poi); refreshHUD();
  return ctx;
}
async function onHexClick(h) {
  if (!G || G.mode !== 'world' || G.busy || G.ending || !h) return;
  if (h === G.party.hex) {
    const p = h.poi;
    if (p && (!p.done || p.type === 'town' || p.type === 'camp')) { await triggerPoi(p); afterAction(); }
    return;
  }
  if (!REACH || !REACH.has(h)) return;
  G.busy = true;
  const reach = REACH, path = pathTo(reach, h), poi = h.poi, blocked = isBlocking(poi), walk = blocked ? path.slice(0, -1) : path;
  const triggers = poi && (blocked || stopsAt(h) || poi.type === 'town' || poi.type === 'camp');
  showReach(null); showPath(null); showHover(null); showTip(0, 0, null);
  partyMoving = true;
  await animateMove(walk, visionRadius);
  partyMoving = false;
  G.moved = true;
  G.moves -= walk.length ? reach.get(walk[walk.length - 1]).cost : 0;
  refreshHUD();
  if (triggers) {
    const ctx = await triggerPoi(poi);
    if (G.mode !== 'world' || G.ending) { G.busy = false; return; }
    if (blocked && ctx.enter) {
      G.moves = Math.max(0, G.moves - BIOMES[h.biome].cost);
      partyMoving = true;
      await animateMove([h], visionRadius);
      partyMoving = false;
    }
  }
  G.busy = false;
  afterAction();
}
function afterAction() {
  if (G.mode !== 'world' || G.ending) return;
  refreshHUD();
  if (G.endTurnAfter) { G.endTurnAfter = false; endTurn(); return; }
  updateReach();
  if (G.moves <= 0 || !REACH || REACH.size === 0) { const turn = G.turn; setTimeout(() => { if (G.turn === turn && G.mode === 'world' && !G.busy) endTurn(); }, 900 / TIME_SCALE); }
}

function showEnding() {
  const e = ENDINGS[G.ending], box = $('#endscreen');
  G.mode = 'over'; setScreen(); showReach(null);
  camRig.orbit = true; camRig.goalDist = 15; setLighting(0);
  for (const h of MAP.hexes) if (!h.seen) { h.seen = true; revealAnims.push({ h, t: -hexDist(h, G.party.hex) * .05 }); }
  box.innerHTML = `<div class="end-card"><small>Маяк свободен</small><h2>${e.title}</h2><p>${e.text}</p>
    <ul><li>Дней в пути: ${G.day}</li><li>Печатей собрано: ${sealCount()} из 3</li><li>Боёв выиграно: ${G.stats.fights}</li><li>Гниль: ${G.rot} из 6</li></ul>
    <div class="end-row"><button class="btn" data-new="same">Пройти эту карту ещё раз</button><button class="btn ghost" data-new="rand">Новая карта</button></div></div>`;
  box.hidden = false;
}
function gameOver() {
  const box = $('#endscreen');
  G.mode = 'over'; setScreen();
  box.innerHTML = `<div class="end-card bad"><small>День ${G.day}, ${BIOMES[G.party.hex.biome].name}</small><h2>Отряд пал</h2><p>Некому донести печати до Врат. Гниль дойдёт до заставы к утру.</p>
    <div class="end-row"><button class="btn" data-new="same">Начать заново на этой карте</button><button class="btn ghost" data-new="rand">Новая карта</button></div></div>`;
  box.hidden = false;
}

function hexTip(h) {
  if (!h.seen) return '<b>Неизведанные земли</b><span>Подойдите ближе, чтобы открыть</span>';
  if (h.terrain === 'water') return '<b>Вода</b><span>Непроходимо</span>';
  const B0 = BIOMES[h.biome];
  let s = `<b>${B0.name}</b>`;
  if (h.terrain === 'mountain') return s + `<span>${h.wall ? 'Стена Пустоши: непроходимо' : 'Горы: непроходимо'}</span>`;
  s += `<span>Шагов на гекс: ${B0.cost}</span>`;
  const p = h.poi;
  if (p && !p.hidden) {
    const info = POI_INFO[p.type], name = typeof info.name === 'function' ? info.name(p) : info.name;
    s += `<hr><b class="${info.cat}">${name}</b><span>${p.done && p.type !== 'town' && p.type !== 'camp' ? 'Здесь больше нечего делать' : info.hint}</span>`;
  }
  if (REACH && REACH.has(h)) s += `<em>Путь: ${REACH.get(h).cost} из ${G.moves}</em>`;
  else if (h === G.party.hex) s += p ? '<em>Нажмите, чтобы осмотреться</em>' : '<em>Отряд здесь</em>';
  return s;
}

// ---------- input ----------
function initInput() {
  const cv = renderer.domElement, ptrs = new Map();
  let drag = null, pinch = 0;
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerdown', e => {
    ptrs.set(e.pointerId, e);
    try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    drag = { x: e.clientX, y: e.clientY, moved: false, rot: e.button === 2 || e.shiftKey };
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); drag.moved = true; }
  });
  cv.addEventListener('pointermove', e => {
    if (!G) return;
    const battle = G.mode === 'battle';
    if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, e);
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (pinch) { if (battle) zoomBattleCam(pinch / d); else camRig.goalDist = clamp(camRig.goalDist * pinch / d, 9, 40); }
      pinch = d;
      return;
    }
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > 6) drag.moved = true;
      if (drag.moved) {
        if (battle) orbitBattleCam(dx, dy);
        else if (drag.rot) camRig.yaw -= dx * .006;
        else { const k = camRig.dist * .0017, cy = Math.cos(camRig.yaw), sy = Math.sin(camRig.yaw); camRig.goal.x -= (cy * dx + sy * dy) * k; camRig.goal.z -= (-sy * dx + cy * dy) * k; }
        drag.x = e.clientX; drag.y = e.clientY;
        showTip(0, 0, null);
      }
      return;
    }
    if (battle) { cv.style.cursor = 'grab'; return; }
    if (G.mode !== 'world' || G.busy) { showHover(null); showTip(0, 0, null); return; }
    const h = hexAtScreen(e.clientX, e.clientY);
    showHover(h);
    showPath(h && REACH && REACH.has(h) ? pathTo(REACH, h) : null);
    showTip(e.clientX, e.clientY, h ? hexTip(h) : null);
    cv.style.cursor = h && ((REACH && REACH.has(h)) || (h === G.party.hex && h.poi)) ? 'pointer' : 'grab';
  });
  const up = e => {
    ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch = 0;
    if (drag && !drag.moved && G && G.mode === 'world') onHexClick(hexAtScreen(e.clientX, e.clientY));
    if (!ptrs.size) drag = null;
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); drag = null; });
  cv.addEventListener('pointerleave', () => { showHover(null); showTip(0, 0, null); showPath(null); });
  cv.addEventListener('wheel', e => { e.preventDefault(); const k = e.deltaY > 0 ? 1.12 : .89; if (G && G.mode === 'battle') zoomBattleCam(k); else camRig.goalDist = clamp(camRig.goalDist * k, 9, 40); }, { passive: false });
  addEventListener('keydown', e => {
    if (!G || e.target.closest('input,textarea')) return;
    if (G.mode === 'world') {
      if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); endTurn(); }
      if (e.code === 'KeyC') camRig.goal.set(G.party.hex.x, 0, G.party.hex.z);
      if (e.code === 'KeyQ') camRig.yaw += .35;
      if (e.code === 'KeyE') camRig.yaw -= .35;
    } else if (G.mode === 'battle') {
      if (e.code === 'KeyQ') orbitBattleCam(-60, 0);
      if (e.code === 'KeyE') orbitBattleCam(60, 0);
      if (e.code === 'KeyC') resetBattleCam();
      const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
      if (B.sel && i >= 0 && B.sel.u.abilities[i]) { B.sel.ab = B.sel.u.abilities[i]; B.sel.item = null; B.sel.focus = 0; renderActionBar(); }
    }
    if (e.code === 'Escape') $('#help').hidden = true;
  });
  $('#btn-end').onclick = endTurn;
  $('#btn-rest').onclick = rest;
  $('#btn-center').onclick = () => camRig.goal.set(G.party.hex.x, 0, G.party.hex.z);
  $('#btn-help').onclick = () => { $('#help').hidden = false; };
  $('#help-close').onclick = () => { $('#help').hidden = true; };
  $('#btn-bcam').onclick = () => resetBattleCam();
  $('#btn-start').onclick = startPlay;
  $('#btn-reseed').onclick = () => newGame(1 + Math.floor(Math.random() * 9999));
  $('#party').addEventListener('click', e => { const b = e.target.closest('[data-use]'); if (b) useItem(b.dataset.use, Number(b.dataset.i)); });
  $('#actionbar').addEventListener('click', onActionClick);
  $('#endscreen').addEventListener('click', e => { const b = e.target.closest('[data-new]'); if (b) { const s = b.dataset.new === 'same' ? G.seed : 1 + Math.floor(Math.random() * 9999); newGame(s); startPlay(); } });
}
function onResize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - lastT) / 1000 || 0);
  lastT = now; clockT += dt;
  updateTweens(dt);
  if (G.mode === 'battle' || (G.mode === 'over' && B.units.length)) { updateBattle(dt, clockT); renderer.render(B.scene, B.cam); }
  else {
    if (!partyMoving && G.party.hex) partyObj.position.y = G.party.hex.curY;
    updateWorld(dt, clockT);
    renderer.render(scene, camera);
  }
}
function boot() {
  try {
    renderer = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: true, powerPreference: 'high-performance' });
  } catch (err) {
    $('#title').innerHTML = '<div class="title-card"><h1>Нужен WebGL</h1><p>Браузер не смог создать 3D-контекст. Откройте страницу в свежем Chrome, Firefox или Safari с включённым аппаратным ускорением.</p></div>';
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, .5, 300);
  initBattle();
  newGame(7);
  initInput();
  onResize();
  addEventListener('resize', onResize);
  requestAnimationFrame(frame);
  window.__ftk = { get G() { return G; }, get MAP() { return MAP; }, get REACH() { return REACH; }, B, speed: v => { TIME_SCALE = v; }, newGame, startPlay, onHexClick, endTurn, startBattle, openDialog, triggerPoi, DIALOGS, revealAround, giveSeal, camRig, bcam, setLighting, get revealAnims() { return revealAnims; } };
}
boot();
