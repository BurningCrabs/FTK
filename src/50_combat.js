// ===== turn-based battle: slot rolls, focus, statuses, boss phases =====
const XP_LEVELS = [0, 18, 45, 85, 135, 200];
const STATUS_LABEL = { stun: 'оглушён', poison: 'яд', burn: 'огонь', guard: 'щит', weak: 'слаб' };
const B = { scene: null, cam: null, hemi: null, sun: null, units: [], arena: null, opts: null, sel: null, current: null, resolve: null, fled: false, t: 0 };
const ENEMY_SLOTS = { 1: [[3.7, -.6]], 2: [[3.5, -2], [3.5, .8]], 3: [[3, -3.1], [4.4, -.6], [3.3, 1.9]], 4: [[3.2, -3.4], [4.2, -1.6], [4.2, .4], [3.2, 2.2]] };
const SUMMON_SLOTS = [[1.6, -3.2], [1.6, 2]];

function initBattle() {
  B.scene = new THREE.Scene();
  B.scene.background = new THREE.Color(0x9fd4ee);
  B.scene.fog = new THREE.Fog(0x9fd4ee, 22, 60);
  B.cam = new THREE.PerspectiveCamera(40, 1, .5, 200);
  B.hemi = new THREE.HemisphereLight(0xdcefff, 0x5a4a3a, 1.6);
  B.sun = new THREE.DirectionalLight(0xffffff, 2.6);
  B.sun.position.set(6, 14, 8);
  B.sun.castShadow = true;
  B.sun.shadow.mapSize.set(1024, 1024);
  Object.assign(B.sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 40 });
  B.sun.shadow.normalBias = .04;
  B.ember = new THREE.PointLight(0xff7a3a, 220, 40, 1.7);
  B.ember.position.set(1, 5, 1);
  B.scene.add(B.hemi, B.sun, B.ember);
}
// orbit camera: drag turns and tilts it, wheel or pinch zooms; it resets at the start of every battle
const BCAM_PITCH = .496, bcam = { yaw: 0, pitch: BCAM_PITCH, zoom: 1, gyaw: 0, gpitch: BCAM_PITCH, gzoom: 1 };
function resetBattleCam(snap) {
  bcam.yaw = Math.atan2(Math.sin(bcam.yaw), Math.cos(bcam.yaw));     // unwind full turns so the reset takes the short way round
  bcam.gyaw = 0; bcam.gpitch = BCAM_PITCH; bcam.gzoom = 1;
  if (snap) { bcam.yaw = 0; bcam.pitch = BCAM_PITCH; bcam.zoom = 1; }
}
function orbitBattleCam(dx, dy) { bcam.gyaw -= dx * .006; bcam.gpitch = clamp(bcam.gpitch + dy * .004, .2, 1.3); }
function zoomBattleCam(k) { bcam.gzoom = clamp(bcam.gzoom * k, .4, 1.7); }
function placeBattleCam(dt) {
  const aspect = innerWidth / innerHeight, f = Math.max(1, 1.5 / aspect * (aspect < 1 ? .66 : 1)), k = dt ? 1 - Math.pow(.0005, dt) : 1;
  bcam.yaw = lerp(bcam.yaw, bcam.gyaw, k); bcam.pitch = lerp(bcam.pitch, bcam.gpitch, k); bcam.zoom = lerp(bcam.zoom, bcam.gzoom, k);
  const d = 13.9 * f * bcam.zoom, yaw = bcam.yaw + Math.sin(B.t * .25) * .035, cp = Math.cos(bcam.pitch) * d, lead = 1.3 * f * bcam.zoom, cz = -.6;
  B.cam.aspect = aspect;
  B.cam.position.set(Math.sin(yaw) * cp, Math.sin(bcam.pitch) * d, cz + Math.cos(yaw) * cp);
  B.cam.lookAt(Math.sin(yaw) * lead, 0, cz + Math.cos(yaw) * lead);     // aimed in front of the squads so they sit above the action dock
  B.cam.updateProjectionMatrix();
  $('#btn-bcam').hidden = Math.abs(bcam.gyaw) < .02 && Math.abs(bcam.gpitch - BCAM_PITCH) < .02 && Math.abs(bcam.gzoom - 1) < .02;
}

const alive = side => B.units.filter(u => u.alive && u.side === side);
const hasStatus = (u, type) => u.statuses.some(s => s.type === type);
const spdOf = u => u.side === 'hero' ? u.stats.spd : u.spd;
function armorOf(u) { const g = u.statuses.find(s => s.type === 'guard'); return u.armor + (u.side === 'hero' ? G.party.arm : 0) + (g ? g.power : 0); }
function addStatus(u, s) {
  const cur = u.statuses.find(x => x.type === s.type);
  if (cur) { cur.turns = Math.max(cur.turns, s.turns); if (s.power) cur.power = Math.max(cur.power || 0, s.power); }
  else u.statuses.push({ type: s.type, turns: s.turns, power: s.power || 0 });
  updatePlate(u);
}

function makeEnemyUnit(id, slot) {
  const d = ENEMIES[id], f = 1 + .1 * G.rot, hp = Math.round(d.hp * f);
  const u = { side: 'enemy', def: d, id, name: d.name, hp, maxHp: hp, armor: d.armor, acc: d.acc, spd: d.spd, abilities: d.abilities, statuses: [], alive: true, dmgMult: f };
  u.model = makeEnemyModel(id);
  u.model.position.set(slot[0] * B.xk, 0, slot[1]);
  u.model.rotation.y = -Math.PI / 2;
  B.scene.add(u.model);
  B.units.push(u);
  makePlate(u);
  return u;
}

function setupBattle(opts) {
  B.opts = opts; B.fled = false; B.units = []; B.sel = null; B.current = null;
  B.xk = innerWidth / innerHeight < 1 ? .62 : 1;     // portrait screens: squads stand closer together
  G.mode = 'battle'; setScreen(); showTip(0, 0, null);
  $('#plates').innerHTML = ''; $('#floaters').innerHTML = ''; $('#actionbar').innerHTML = ''; $('#rollstrip').innerHTML = ''; $('#turnstrip').innerHTML = '';
  if (B.arena) { B.scene.remove(B.arena); B.arena.traverse(c => { if (c.isInstancedMesh) c.material.dispose(); }); disposeObj(B.arena); }
  B.scene.background.copy(scene.background); B.scene.fog.color.copy(scene.background);
  B.hemi.color.copy(hemi.color); B.hemi.intensity = Math.max(1.35, hemi.intensity);
  B.sun.color.copy(sun.color); B.sun.intensity = Math.max(2, sun.intensity);
  B.ember.visible = opts.biome === 'ash';
  // arena: a patch of the same hex board, flat in the middle, rough and wooded at the rim
  const bio = BIOMES[opts.biome] || BIOMES.forest, arena = new THREE.Group(), R = mulberry32(G.turn * 31 + 5), S = 1.8;
  const cells = [];
  for (let q = -5; q <= 5; q++) for (let r = -5; r <= 5; r++) { const ring = (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2; if (ring <= 5) cells.push({ q, r, ring }); }
  const tiles = new THREE.InstancedMesh(tileMesh.geometry.clone(), new THREE.MeshLambertMaterial({ vertexColors: true }), cells.length);
  tiles.receiveShadow = true; tiles.frustumCulled = false;
  const types = bio.decor.map(d => d[0]).filter(t => t !== 'lava');
  cells.forEach((c, i) => {
    const x = SQ3 * (c.q + c.r / 2) * S, z = 1.5 * c.r * S, y = c.ring <= 2 ? 0 : Math.round((R() - .3) * 5) / 10 * (c.ring - 2);
    tiles.setMatrixAt(i, _m4.compose(_v3.set(x, y, z), _q4.identity(), _s3.set(S, 1, S)));
    tiles.setColorAt(i, _col.setHex(bio.colors[Math.floor(R() * 3)]));
    if (c.ring >= 3 && R() < .7 && !(z > 3 && Math.abs(x) < 7)) {
      const m = new THREE.Mesh(propGeo(pick(types, R)), getPropMat());
      m.position.set(x + (R() - .5), y, z + (R() - .5)); m.rotation.y = R() * TAU; m.scale.setScalar(1.6 + R() * 1.2);
      m.castShadow = true;
      arena.add(m);
    }
  });
  arena.add(tiles);
  B.scene.add(arena); B.arena = arena;
  G.party.heroes.forEach((h, i) => {
    h.side = 'hero'; h.statuses = []; h.alive = h.hp > 0;
    h.model = makeHeroModel(h.def);
    h.model.position.set([-3, -4.5, -3.5][i] * B.xk, 0, [-3.1, -.6, 1.9][i]);
    h.model.rotation.y = Math.PI / 2;
    B.scene.add(h.model);
    B.units.push(h);
    makePlate(h);
  });
  const slots = ENEMY_SLOTS[opts.enemies.length] || ENEMY_SLOTS[4];
  opts.enemies.forEach((id, i) => makeEnemyUnit(id, slots[i]));
  if (opts.boss) {
    const k = B.units.find(u => u.def && u.def.boss);
    if (G.flags.kingShaken) { k.armor -= 1; addStatus(k, { type: 'stun', turns: 1 }); say('Имя попало в цель: Король дрогнул и пропускает первый ход.'); }
    if (G.flags.kingDoubt) { k.hp = Math.round(k.maxHp * .8); say('Сомнение стоило Королю пятой части сил.'); }
    updatePlate(k);
  }
  resetBattleCam(true);
  placeBattleCam();
}

function startBattle(opts) {
  return new Promise(resolve => { B.resolve = resolve; setupBattle(opts); runBattle(); });
}

// ---------- DOM: plates above units, floaters, roll strip ----------
const _p3 = new THREE.Vector3();
function toScreen(v, yOff) {
  _p3.copy(v); _p3.y += yOff;
  _p3.project(B.cam);
  return { x: (_p3.x * .5 + .5) * innerWidth, y: (-_p3.y * .5 + .5) * innerHeight };
}
function makePlate(u) {
  const p = el('button', 'plate ' + u.side);
  p.onclick = () => onPlateClick(u);
  $('#plates').appendChild(p);
  u.plate = p;
  updatePlate(u);
}
function updatePlate(u) {
  if (!u.plate) return;
  const st = u.statuses.map(s => `<span class="st ${s.type}">${STATUS_LABEL[s.type]}${s.type === 'poison' || s.type === 'burn' ? ' ' + s.turns : ''}</span>`).join('');
  u.plate.innerHTML = `<b>${u.name}</b><div class="bar"><i style="width:${u.hp / u.maxHp * 100}%"></i><em>${u.hp} / ${u.maxHp}</em></div>
    <div class="plate-row">${u.side === 'hero' ? `<span class="pips">${pipRow(u.focus, u.maxFocus, 'focus')}</span>` : ''}<span class="arm" title="Броня">броня ${armorOf(u)}</span>${st}</div>`;
  u.plate.classList.toggle('dead', !u.alive);
}
function floater(u, text, cls = '') {
  const s = toScreen(u.model.position, u.model.userData.height * .8), f = el('div', 'floater ' + cls, text);
  f.style.left = s.x + (rng() - .5) * 30 + 'px'; f.style.top = s.y + 'px';
  $('#floaters').appendChild(f);
  setTimeout(() => f.remove(), 1100);
}
async function showRoll(u, ab, rolls) {
  const strip = $('#rollstrip');
  strip.className = 'show ' + u.side;
  strip.innerHTML = `<b>${u.name}</b><span>${ab.name}</span><span class="pips big">${rolls.map(() => PIP('empty')).join('')}</span>`;
  const pips = [...strip.querySelectorAll('.pip')];
  for (let i = 0; i < rolls.length; i++) { await sleep(rolls[i] === 'focus' ? 60 : 150); pips[i].className = 'pip pop ' + rolls[i]; }
  await sleep(rolls.length ? 260 : 380);
}
function renderTurnStrip(order, idx) {
  $('#turnstrip').innerHTML = order.map((u, i) => `<span class="${u.side} ${i === idx ? 'now' : ''} ${!u.alive || i < idx ? 'past' : ''}">${u.name}</span>`).join('');
}
function setTargets(list) { B.units.forEach(u => u.plate.classList.toggle('target', !!list && list.includes(u))); }

// ---------- effects ----------
function flash(model, color = 0xff4a2a) {
  const mats = [];
  model.traverse(c => {
    if (c.isMesh && c.material.isMeshLambertMaterial && !c.material.transparent) {
      if (!c.userData.own) { c.material = c.material.clone(); c.userData.own = true; }
      mats.push(c.material);
    }
  });
  tween(.32, k => mats.forEach(m => m.emissive.setHex(color).multiplyScalar(1 - k)), linear);
}
function damage(t, n, cls = 'dmg') {
  t.hp = Math.max(0, t.hp - n);
  floater(t, '−' + n, cls);
  flash(t.model);
  if (t.hp <= 0) {
    t.alive = false; t.statuses = [];
    const m = t.model, hero = t.side === 'hero';
    tween(.45, k => { m.rotation.z = k * Math.PI / 2 * (hero ? 1 : -1); m.position.y = -k * .05; }).then(() => { if (!hero) tween(.4, k => m.scale.setScalar(Math.max(.001, m.scale.x * (1 - k * .5)))).then(() => { m.visible = false; }); });
  } else tween(.25, k => { t.model.rotation.z = Math.sin(k * 19) * .09 * (1 - k); }, linear);
  updatePlate(t);
}
function heal(t, n) {
  const before = t.hp;
  t.hp = Math.min(t.maxHp, t.hp + n);
  floater(t, '+' + (t.hp - before), 'heal');
  flash(t.model, 0x3a8a3a);
  updatePlate(t);
}
async function animAttack(u, targets, ab, onImpact) {
  const m = u.model, home = m.position.clone(), arm = m.userData.parts.armR;
  if (ab.ranged != null) {
    if (arm) await tween(.18, k => { arm.rotation.x = -1.6 * k; });
    const from = home.clone(); from.y += m.userData.height * .7;
    await Promise.all(targets.map(t => {
      const p = new THREE.Mesh(ico(.14), glow(ab.ranged)), to = t.model.position.clone();
      to.y += t.model.userData.height * .55;
      B.scene.add(p);
      return tween(.3, k => { p.position.lerpVectors(from, to, k); p.position.y += Math.sin(k * Math.PI) * .7; }, linear).then(() => B.scene.remove(p));
    }));
    onImpact();
    if (arm) tween(.22, k => { arm.rotation.x = -1.6 * (1 - k); });
    await sleep(160);
  } else {
    const tp = targets.length === 1 ? targets[0].model.position.clone() : new THREE.Vector3(u.side === 'hero' ? 1.6 : -1.6, 0, 0);
    const dir = tp.sub(home), d = dir.length(), stop = home.clone().add(dir.normalize().multiplyScalar(Math.max(0, d - 1.35)));
    if (arm) tween(.24, k => { arm.rotation.x = -2.3 * k; });
    await tween(.28, k => { m.position.lerpVectors(home, stop, k); m.position.y = Math.sin(k * Math.PI) * .4; }, easeOut);
    if (arm) await tween(.09, k => { arm.rotation.x = lerp(-2.3, .5, k); }, linear);
    else await tween(.09, k => { m.userData.parts.torso.rotation.x = k * .5; }, linear);
    onImpact();
    await sleep(140);
    if (arm) tween(.25, k => { arm.rotation.x = .5 * (1 - k); }); else tween(.2, k => { m.userData.parts.torso.rotation.x = .5 * (1 - k); });
    await tween(.3, k => { m.position.lerpVectors(stop, home, k); });
  }
}

// ---------- resolving an ability ----------
async function performAbility(u, ab, targets, focusUsed) {
  const chance = u.side === 'hero' ? u.stats[ab.stat] : u.acc, rolls = [];
  for (let i = 0; i < ab.slots; i++) rolls.push(i < focusUsed ? 'focus' : (rng() * 100 < chance ? 'hit' : 'miss'));
  const succ = rolls.filter(r => r !== 'miss').length, perfect = ab.slots > 0 && succ === ab.slots, ratio = ab.slots ? succ / ab.slots : 1;
  await showRoll(u, ab, rolls);
  if (ab.kind === 'buff') {
    addStatus(u, ab.status);
    floater(u, 'Щит поднят', 'heal'); flash(u.model, 0x3a6a9a);
    await sleep(450);
    return;
  }
  if (succ === 0) {
    if (ab.kind === 'heal') { floater(u, 'Не вышло', 'miss'); await sleep(450); return; }
    await animAttack(u, targets, ab, () => targets.forEach(t => floater(t, 'Промах', 'miss')));
    return;
  }
  if (ab.kind === 'heal') {
    const amt = Math.max(1, Math.round(ab.heal * ratio)), arm = u.model.userData.parts.armR;
    if (arm) await tween(.2, k => { arm.rotation.x = -2 * k; });
    targets.forEach(t => {
      heal(t, amt);
      if (perfect && ab.perfect && ab.perfect.cleanse) { t.statuses = t.statuses.filter(s => s.type !== 'poison' && s.type !== 'burn'); updatePlate(t); }
    });
    if (arm) tween(.25, k => { arm.rotation.x = -2 * (1 - k); });
    await sleep(450);
    return;
  }
  await animAttack(u, targets, ab, () => {
    for (const t of targets) {
      if (!t.alive) continue;
      let raw = (ab.dmg + (u.side === 'hero' ? G.party.wpn * 2 : 0)) * ratio * (u.dmgMult || 1);
      if (perfect) raw *= (ab.perfect && ab.perfect.mult) || 1.2;
      if (hasStatus(u, 'weak')) raw *= .7;
      const pierce = ab.kind === 'magic' || (perfect && ab.perfect && ab.perfect.pierce);
      damage(t, Math.max(1, Math.round(raw) - (pierce ? 0 : armorOf(t))), perfect ? 'dmg crit' : 'dmg');
      if (!t.alive) continue;
      if (perfect && ab.perfect) {
        if (ab.perfect.stun) { if (t.def && t.def.boss) floater(t, 'Не оглушить', 'miss'); else addStatus(t, { type: 'stun', turns: 1 }); }
        if (ab.perfect.status) addStatus(t, ab.perfect.status);
      }
      if (ab.status && succ >= (ab.status.need ?? ab.slots)) addStatus(t, ab.status);
    }
  });
}

// ---------- turn flow ----------
function battleResult() {
  if (!alive('enemy').length) return 'win';
  if (!alive('hero').length) return 'lose';
  return null;
}
async function turnStart(u) {
  if (u.def && u.def.boss) {
    if (!u.phase2 && u.hp <= u.maxHp / 2) await bossPhase2(u);
    if (u.phase2 && u.regen && u.hp < u.maxHp) { heal(u, 8); await sleep(400); }
  }
  for (const s of [...u.statuses]) {
    if (s.type === 'poison' || s.type === 'burn') { damage(u, s.power, 'dmg ' + s.type); await sleep(420); if (!u.alive) return false; }
  }
  const stunned = hasStatus(u, 'stun');
  u.statuses.forEach(s => s.turns--);
  u.statuses = u.statuses.filter(s => s.turns > 0);
  updatePlate(u);
  if (stunned) { floater(u, 'Оглушён', 'miss'); await sleep(520); return false; }
  return true;
}
async function bossPhase2(u) {
  u.phase2 = true;
  banner('Корона вспыхивает', 'Король сражается в полную силу');
  flash(u.model, 0xff8a2a);
  await sleep(1100);
  if (!G.seals.winds) {
    SUMMON_SLOTS.forEach(s => { const imp = makeEnemyUnit('imp', s); imp.model.scale.multiplyScalar(.01); const m = imp.model, k0 = .72; tween(.4, k => m.scale.setScalar(Math.max(.01, k0 * k)), easeOutBack); });
    say('Из пепла поднимаются бесы.');
  } else say('Печать Ветров прибивает пепел к земле: бесы не приходят.');
  if (!G.seals.roots) { u.regen = true; say('Корона затягивает раны Короля: +8 здоровья в начале его хода.'); }
  else say('Печать Корней держит раны Короля открытыми.');
  await sleep(700);
}
async function enemyTurn(u) {
  await sleep(320);
  let pool = u.abilities.slice();
  if (u.def.boss && G.seals.waters) pool = pool.map(a => a === 'firewave' ? 'firewave_weak' : a);
  let id = pick(pool);
  if (u.lastAb === id && ABILITIES[id].target === 'allEnemies' && pool.some(a => a !== id)) id = pool.find(a => a !== id);
  u.lastAb = id;
  const ab = ABILITIES[id], heroes = alive('hero');
  let targets = heroes;
  if (ab.target !== 'allEnemies') {
    const g = heroes.find(h => hasStatus(h, 'guard'));
    if (g && rng() < .65) targets = [g];
    else {
      const w = heroes.map(h => 1 + (1 - h.hp / h.maxHp));
      let x = rng() * w.reduce((a, b) => a + b, 0), t = heroes[0];
      for (let i = 0; i < heroes.length; i++) { x -= w[i]; if (x <= 0) { t = heroes[i]; break; } }
      targets = [t];
    }
  }
  await performAbility(u, ab, targets, 0);
}
function heroTurn(u) {
  return new Promise(resolve => { B.sel = { u, ab: null, item: null, focus: 0, resolve }; renderActionBar(); });
}
function validTargets() {
  const s = B.sel;
  if (!s) return null;
  if (s.item) return alive('hero').filter(h => s.item === 'herb' ? h.hp < h.maxHp : h.focus < h.maxFocus);
  if (!s.ab) return null;
  const ab = ABILITIES[s.ab];
  return ab.target === 'enemy' ? alive('enemy') : ab.target === 'ally' ? alive('hero') : null;
}
function renderActionBar() {
  const s = B.sel, bar = $('#actionbar');
  if (!s) { bar.innerHTML = ''; setTargets(null); return; }
  const u = s.u, P = G.party;
  const cards = u.abilities.map((id, i) => {
    const ab = ABILITIES[id], dmg = ab.dmg ? `урон до ${ab.dmg + P.wpn * 2}` : ab.heal ? `лечение до ${ab.heal}` : 'без броска';
    return `<button class="abil ${s.ab === id ? 'sel' : ''}" data-ab="${id}"><kbd>${i + 1}</kbd><b>${ab.name}</b>
      <span class="pips">${pipRow(0, ab.slots, 'x')}</span><small>${ab.stat ? `${STAT_NAMES[ab.stat]} ${u.stats[ab.stat]} % · ` : ''}${dmg}</small><em>${ab.desc}</em></button>`;
  }).join('');
  let foot = '<span class="hint">Выберите способность</span>';
  if (s.item) foot = `<span class="hint">Кому дать ${s.item === 'herb' ? 'траву' : 'тоник'}? Нажмите на героя.</span>`;
  else if (s.ab) {
    const ab = ABILITIES[s.ab], p = ab.stat ? u.stats[ab.stat] / 100 : 1, maxF = Math.min(u.focus, ab.slots);
    const ctl = ab.slots ? `<span class="focusctl">Фокус <button class="mini" data-f="-1" ${s.focus <= 0 ? 'disabled' : ''}>−</button><b>${s.focus}</b><button class="mini" data-f="1" ${s.focus >= maxF ? 'disabled' : ''}>+</button></span>
      <span class="chance">Все слоты: ${Math.round(chanceAtLeast(ab.slots - s.focus, ab.slots - s.focus, p) * 100)} % · хотя бы один: ${Math.round(chanceAtLeast(ab.slots - s.focus, Math.max(0, 1 - s.focus), p) * 100)} %</span>` : '';
    foot = ctl + (validTargets() ? '<span class="hint">Нажмите на цель</span>' : '<button class="btn" data-go="1">Применить</button>');
  }
  bar.innerHTML = `<div class="ab-head" style="--tint:${u.def.tint}"><b>${u.name}</b><span>${u.cls} · ходит сейчас</span></div>
    <div class="ab-row">${cards}</div>
    <div class="ab-foot">${foot}<span class="spacer"></span>
      <button class="mini" data-item="herb" ${P.herbs ? '' : 'disabled'}>Трава ×${P.herbs}</button>
      <button class="mini" data-item="tonic" ${P.tonics ? '' : 'disabled'}>Тоник ×${P.tonics}</button>
      ${B.opts.canFlee ? '<button class="mini" data-flee="1">Бежать</button>' : ''}</div>`;
  setTargets(validTargets());
}
function onActionClick(e) {
  const s = B.sel, t = e.target.closest('button');
  if (!s || !t) return;
  if (t.dataset.ab) { s.ab = t.dataset.ab; s.item = null; s.focus = 0; renderActionBar(); }
  else if (t.dataset.f) { s.focus = clamp(s.focus + Number(t.dataset.f), 0, Math.min(s.u.focus, ABILITIES[s.ab].slots)); renderActionBar(); }
  else if (t.dataset.item) { s.item = s.item === t.dataset.item ? null : t.dataset.item; s.ab = null; renderActionBar(); }
  else if (t.dataset.go) commitAction(null);
  else if (t.dataset.flee) commitFlee();
}
function onPlateClick(u) {
  const list = validTargets();
  if (list && list.includes(u)) commitAction(u);
}
async function commitAction(target) {
  const s = B.sel;
  if (!s || (!s.ab && !s.item)) return;
  B.sel = null; renderActionBar();
  const u = s.u;
  if (s.item === 'herb') { G.party.herbs--; heal(target, Math.ceil(target.maxHp * .45)); await sleep(500); }
  else if (s.item === 'tonic') { G.party.tonics--; target.focus = Math.min(target.maxFocus, target.focus + 2); floater(target, '+фокус', 'heal'); updatePlate(target); await sleep(500); }
  else {
    const ab = ABILITIES[s.ab];
    u.focus -= s.focus; updatePlate(u);
    const targets = ab.target === 'allEnemies' ? alive('enemy') : ab.target === 'self' ? [u] : [target];
    await performAbility(u, ab, targets, s.focus);
  }
  s.resolve();
}
async function commitFlee() {
  const s = B.sel;
  B.sel = null; renderActionBar();
  const hs = alive('hero'), sp = hs.reduce((a, h) => a + h.stats.spd, 0) / hs.length, rolls = [0, 1, 2].map(() => rng() * 100 < sp ? 'hit' : 'miss');
  await showRoll(s.u, { name: 'Бегство: нужно 2 из 3' }, rolls);
  if (rolls.filter(r => r === 'hit').length >= 2) B.fled = true;
  else { floater(s.u, 'Не уйти', 'miss'); await sleep(400); }
  s.resolve();
}

async function runBattle() {
  const o = B.opts;
  banner(o.boss ? 'Пепельный Король' : 'Бой', o.boss && !o.ambush ? 'Последний Смотритель маяка' : o.ambush === 'party' ? 'Засада удалась: враги пропускают раунд' : o.ambush === 'enemy' ? 'Вас застали врасплох: герои пропускают раунд' : groupName(o.enemies));
  await sleep(900);
  for (let round = 1; ; round++) {
    const order = B.units.filter(u => u.alive).map(u => ({ u, ini: spdOf(u) + rng() * 25 })).sort((a, b) => b.ini - a.ini).map(x => x.u);
    for (let i = 0; i < order.length; i++) {
      const u = order[i];
      if (!u.alive) continue;
      B.current = u;
      renderTurnStrip(order, i);
      B.units.forEach(x => x.plate.classList.toggle('now', x === u));
      if (round === 1 && ((o.ambush === 'party' && u.side === 'enemy') || (o.ambush === 'enemy' && u.side === 'hero'))) { floater(u, 'Врасплох', 'miss'); await sleep(380); continue; }
      const can = await turnStart(u);
      if (battleResult()) return finishBattle(battleResult());
      if (!can) continue;
      if (u.side === 'hero') await heroTurn(u); else await enemyTurn(u);
      if (B.fled) return finishBattle('flee');
      if (battleResult()) return finishBattle(battleResult());
    }
  }
}

function levelUp() {
  const P = G.party;
  P.level++;
  P.heroes.forEach(h => {
    h.maxHp += h.def.hpGain;
    for (const k in h.stats) h.stats[k] = Math.min(92, h.stats[k] + (k === h.def.main ? 3 : 1));
    h.hp = Math.min(h.maxHp, Math.max(h.hp, 1) + Math.ceil(h.maxHp * .4));
    if (P.level === 3 || P.level === 5) { h.maxFocus++; h.focus++; }
  });
}
async function finishBattle(res) {
  B.sel = null; renderActionBar(); setTargets(null);
  B.units.forEach(u => u.plate.classList.remove('now'));
  await sleep(700);
  const P = G.party;
  if (res === 'lose') { gameOver(); return; }
  if (res === 'win') {
    let xp = 0, gold = 0;
    B.units.filter(u => u.side === 'enemy').forEach(u => { xp += u.def.xp; gold += randInt(u.def.gold[0], u.def.gold[1]); });
    const lines = [`Золото: +${gold}`, `Опыт: +${xp}`];
    P.gold += gold; P.xp += xp;
    if (rng() < .3) { P.herbs++; lines.push('Найдена целебная трава'); }
    P.heroes.forEach(h => { if (h.hp <= 0) { h.hp = Math.ceil(h.maxHp * .3); lines.push(`${h.name} приходит в себя`); } });
    while (P.level < 6 && P.xp >= XP_LEVELS[P.level]) { levelUp(); lines.push(`Уровень ${P.level}: здоровье и характеристики выросли${P.level === 3 || P.level === 5 ? ', фокус +1' : ''}`); }
    G.stats.fights++;
    await new Promise(r => {
      const box = $('#result');
      box.innerHTML = `<h2>Победа</h2><ul>${lines.map(l => `<li>${l}</li>`).join('')}</ul><button class="btn" id="res-ok">Продолжить</button>`;
      box.hidden = false;
      $('#res-ok').onclick = () => { box.hidden = true; r(); };
    });
  } else { G.stats.fled++; say('Отряд вырвался из боя.'); }
  clearBattle();
  G.mode = 'world'; setScreen(); refreshHUD();
  B.resolve(res);
}

function clearBattle() {
  B.units.forEach(u => { if (u.model) { B.scene.remove(u.model); disposeObj(u.model); } u.model = null; u.plate = null; if (u.side === 'hero') { u.statuses = []; u.alive = true; } });
  B.units = []; B.sel = null; B.current = null;
  $('#plates').innerHTML = ''; $('#floaters').innerHTML = ''; $('#turnstrip').innerHTML = ''; $('#actionbar').innerHTML = ''; $('#rollstrip').className = '';
}

function updateBattle(dt, t) {
  B.t = t;
  placeBattleCam(dt);
  const narrow = innerWidth < 760, live = B.units.filter(u => u.model);
  const pts = live.map(u => toScreen(u.model.position, u.model.userData.height * (narrow ? 1.25 : .62)));
  const midX = pts.reduce((a, p) => a + p.x, 0) / (pts.length || 1);     // plates hang on the outer side of each squad, whichever way the camera faces
  live.forEach((u, i) => {
    const m = u.model, ph = u.plate, s = pts[i];
    if (u.alive) {
      m.userData.parts.torso.position.y = m.userData.baseY + Math.sin(t * 2.4 + m.position.z) * .025;
      if (u === B.current && u.side === 'hero' && B.sel) m.position.y = Math.abs(Math.sin(t * 4)) * .06;
    }
    const w = ph.offsetWidth, off = (22 + m.userData.height * 14) / Math.sqrt(bcam.zoom);
    const px = clamp(narrow ? s.x - w / 2 : s.x < midX ? s.x - off - w : s.x + off, 4, innerWidth - w - 4), py = clamp(s.y - (narrow ? ph.offsetHeight : 28), 40, innerHeight - 70);
    ph.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px)`;
  });
}
