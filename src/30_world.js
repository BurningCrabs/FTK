// ===== world: map generation, scene, fog of war, pathfinding, camera =====
let MAP = null, scene = null, camera = null, renderer = null, hemi, sun, tileMesh, waterMesh, reachMesh, pathMesh, hoverMesh, partyObj;
let decorBatches = {}, revealAnims = [];
const camRig = { target: new THREE.Vector3(), goal: new THREE.Vector3(), yaw: 0, dist: 21, goalDist: 21, pitch: .93, orbit: false };
const FOG_TILE = new THREE.Color(0x222c39), FLAT_Y = -.25;
const PHASE_NAMES = ['Утро', 'День', 'День', 'Вечер', 'Ночь', 'Ночь'];
const LIGHTING = [
  { sky: 0xbfe3f0, sun: 0xfff1d6, si: 2.5, hi: 1.6, hs: 0xdcefff },
  { sky: 0x9fd4ee, sun: 0xffffff, si: 2.8, hi: 1.75, hs: 0xdcefff },
  { sky: 0x9fd4ee, sun: 0xffffff, si: 2.8, hi: 1.75, hs: 0xdcefff },
  { sky: 0xf0b27a, sun: 0xffb070, si: 2.2, hi: 1.3, hs: 0xffd9b0 },
  { sky: 0x24365c, sun: 0x9fbcff, si: 1.7, hi: 1.25, hs: 0x8fa8e6 },
  { sky: 0x1f3054, sun: 0x9fbcff, si: 1.6, hi: 1.2, hs: 0x8fa8e6 },
];

function generateMap(seed) {
  const W = 24, H = 17, R = mulberry32(seed ^ 0x9e3779b9);
  const SEEDS = { forest: [.17, .55], plains: [.43, .76], swamp: [.42, .24], frost: [.73, .24], ash: [.80, .72] };
  const hexes = [], byKey = new Map(), pois = [];
  const nb = h => { const o = []; for (const d of HEX_DIRS) { const n = byKey.get(hkey(h.q + d[0], h.r + d[1])); if (n) o.push(n); } return o; };
  const duv = (h, u, v) => Math.hypot((h.u - u) * 1.35, h.v - v);

  for (let row = 0; row < H; row++) for (let col = 0; col < W; col++) {
    const q = col - Math.floor(row / 2), r = row, u = col / (W - 1), v = row / (H - 1);
    const wu = u + (vnoise(u * 5, v * 5, seed) - .5) * .18, wv = v + (vnoise(u * 5 + 9, v * 5 + 4, seed) - .5) * .22;
    let biome = 'forest', best = 1e9;
    for (const k in SEEDS) { const d = Math.hypot((wu - SEEDS[k][0]) * 1.35, wv - SEEDS[k][1]); if (d < best) { best = d; biome = k; } }
    const edge = Math.hypot((u - .5) / .5, (v - .5) / .5) + (vnoise(u * 6, v * 6, seed + 7) - .5) * .34;
    let terrain = 'land';
    if (edge > .97 || col === 0 || row === 0 || col === W - 1 || row === H - 1) terrain = 'water';
    else if (biome === 'swamp' && vnoise(u * 11, v * 11, seed + 3) > .7) terrain = 'water';
    else if (biome === 'plains' && vnoise(u * 9, v * 9, seed + 5) > .8) terrain = 'water';
    else {
      const m = vnoise(u * 8, v * 8, seed + 11), th = { frost: .64, ash: .72, forest: .8, plains: .88, swamp: 2 }[biome];
      if (m > th) terrain = 'mountain';
    }
    const h = { i: hexes.length, q, r, col, row, u, v, x: SQ3 * (q + r / 2), z: 1.5 * r, biome, terrain, wall: false, poi: null, decor: [], seen: false, h: 0, curY: FLAT_Y };
    hexes.push(h); byKey.set(hkey(q, r), h);
  }
  // the Ash Waste is ringed by an impassable wall with a single gate
  for (const h of hexes) if (h.biome !== 'ash' && nb(h).some(n => n.biome === 'ash')) { h.wall = true; if (h.terrain === 'land') h.terrain = 'mountain'; }
  let gate = null, gs = 1e9;
  for (const h of hexes) {
    if (!h.wall || h.col < 2 || h.row < 2 || h.col > W - 3 || h.row > H - 3) continue;
    const ns = nb(h);
    if (ns.some(n => n.biome === 'ash') && ns.some(n => n.biome !== 'ash' && !n.wall)) { const d = duv(h, .52, .66); if (d < gs) { gs = d; gate = h; } }
  }
  gate.wall = false; gate.terrain = 'land'; gate.biome = 'ash';
  const outside = nb(gate).filter(n => n.biome !== 'ash' && !n.wall).sort((a, b) => duv(a, .45, .7) - duv(b, .45, .7))[0];
  gate.poi = { type: 'gate', hex: gate, done: false, facing: Math.atan2(outside.x - gate.x, outside.z - gate.z) };
  pois.push(gate.poi);

  function place(type, biome, score, extra) {
    for (let pass = 0; pass < 3; pass++) {
      let best = null, bs = -1e9;
      for (const h of hexes) {
        if (h.biome !== biome || h.wall || h.poi || h === outside) continue;
        if (pass < 2 && h.terrain !== 'land') continue;
        if (h.col < 1 || h.row < 1 || h.col > W - 2 || h.row > H - 2) continue;
        const minD = pass === 0 ? 2 : 1;
        if (pois.some(p => hexDist(h, p.hex) < minD)) continue;
        const s = score(h) + R() * .8;
        if (s > bs) { bs = s; best = h; }
      }
      if (best) { best.terrain = 'land'; const poi = Object.assign({ type, hex: best, done: false }, extra); best.poi = poi; pois.push(poi); return poi; }
    }
    return null;
  }
  const enemies = (biome, n, score) => { for (let i = 0; i < n; i++) place('enemy', biome, score, { group: pick(BIOMES[biome].groups, R) }); };
  const start = place('town', 'forest', h => -duv(h, .12, .55) * 40, { townId: 'outpost' });
  for (const n of nb(start.hex)) if (n.terrain === 'mountain' && !n.wall) n.terrain = 'land';
  const farStart = h => hexDist(h, start.hex) < 3 ? -100 : R() * 4;
  place('hermit', 'forest', h => Math.min(hexDist(h, start.hex), 7) * 2 - duv(h, .2, .22) * 8);
  place('camp', 'forest', h => -Math.abs(hexDist(h, start.hex) - 4) * 2);
  place('chest', 'forest', farStart);
  enemies('forest', 3, farStart);
  place('town', 'plains', h => -duv(h, .43, .78) * 30, { townId: 'village' });
  place('courier', 'plains', h => -duv(h, .33, .62) * 12);
  place('mill', 'plains', h => -duv(h, .54, .86) * 12);
  place('shrine', 'plains', () => R() * 4);
  place('chest', 'plains', () => R() * 4);
  enemies('plains', 3, () => R() * 4);
  place('witch', 'swamp', h => -duv(h, .42, .14) * 20);
  place('wisps', 'swamp', h => -duv(h, .36, .4) * 12);
  place('chest', 'swamp', () => R() * 4);
  place('shrine', 'swamp', () => R() * 4);
  enemies('swamp', 3, () => R() * 4);
  place('tower', 'frost', h => -duv(h, .82, .16) * 20);
  place('camp', 'frost', h => -duv(h, .62, .32) * 12);
  place('shrine', 'frost', () => R() * 4);
  place('chest', 'frost', () => R() * 4);
  enemies('frost', 3, () => R() * 4);
  place('boss', 'ash', h => hexDist(h, gate) * 3);
  place('camp', 'ash', h => -Math.abs(hexDist(h, gate) - 2) * 3);
  enemies('ash', 3, h => hexDist(h, gate) < 2 ? -100 : R() * 4);

  // guarantee every site is reachable: cut passes through mountains, lay fords across water
  function carve(from, targets, allowed) {
    const dist = new Map([[from, 0]]), prev = new Map(), open = [from];
    while (open.length) {
      open.sort((a, b) => dist.get(a) - dist.get(b));
      const h = open.shift();
      for (const n of nb(h)) {
        if (!allowed(n)) continue;
        const nd = dist.get(h) + (n.terrain === 'land' ? 1 : n.terrain === 'mountain' ? 6 : 25);
        if (nd < (dist.get(n) ?? 1e9)) { dist.set(n, nd); prev.set(n, h); open.push(n); }
      }
    }
    for (const t of targets) { let h = t; while (h && h !== from) { h.terrain = 'land'; h = prev.get(h); } }
  }
  const inner = h => h.col > 0 && h.row > 0 && h.col < W - 1 && h.row < H - 1;
  carve(start.hex, pois.filter(p => p.hex.biome !== 'ash').map(p => p.hex).concat([gate]), h => inner(h) && ((h.biome !== 'ash' && !h.wall) || h === gate));
  carve(gate, pois.filter(p => p.hex.biome === 'ash').map(p => p.hex), h => inner(h) && h.biome === 'ash');

  // heights, colours, scenery
  const weighted = list => { let t = 0; list.forEach(e => t += e[1]); let x = R() * t; for (const e of list) { x -= e[1]; if (x <= 0) return e[0]; } return list[0][0]; };
  const gray = v => { const g = Math.round(clamp(v, 0, 1) * 255); return g << 16 | g << 8 | g; };
  for (const h of hexes) {
    const B = BIOMES[h.biome], n = vnoise(h.col * .33, h.row * .33, seed + 21);
    if (h.terrain === 'water') { h.h = -.6; h.colorHex = [0x2b6e8e, 0x2f7696, 0x286684][Math.floor(R() * 3)]; continue; }
    h.h = Math.round(lerp(B.h[0], B.h[1], n) * 10) / 10 + (h.terrain === 'mountain' ? .15 : 0);
    h.colorHex = h.terrain === 'mountain' ? { ash: 0x4a3c3e, frost: 0xb9c4cd, forest: 0x6f8a5a, plains: 0xa3a46a, swamp: 0x5a6f5c }[h.biome] : B.colors[Math.floor(R() * 3)];
    if (h.terrain === 'mountain') {
      h.decor.push({ type: 'mountain', dx: 0, dz: 0, rot: R() * TAU, s: .74 + R() * .22, tint: { ash: 0x6a4a44, frost: 0xffffff, forest: 0xc0c8b8, plains: 0xd8cfb0, swamp: 0xa8b4a8 }[h.biome] });
      continue;
    }
    const cnt = h.poi ? (R() < .6 ? 1 : 0) : B.count[0] + Math.floor(R() * (B.count[1] - B.count[0] + 1));
    for (let k = 0; k < cnt; k++) {
      const type = weighted(B.decor), a = R() * TAU, rad = h.poi ? .68 + R() * .08 : .3 + R() * .4;
      if (h.poi && (type === 'lava' || type === 'oak')) continue;
      h.decor.push({ type, dx: Math.cos(a) * rad, dz: Math.sin(a) * rad, rot: R() * TAU, s: .68 + R() * .4, tint: type === 'lava' ? 0xffffff : gray(.8 + R() * .2) });
    }
  }
  return { W, H, hexes, byKey, pois, nb, start: start.hex, gate };
}

const _m4 = new THREE.Matrix4(), _v3 = new THREE.Vector3(), _q4 = new THREE.Quaternion(), _s3 = new THREE.Vector3(), _col = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);

function buildWorld(map) {
  if (scene) disposeObj(scene);
  MAP = map; decorBatches = {}; revealAnims = [];
  scene = new THREE.Scene();
  scene.background = new THREE.Color(LIGHTING[0].sky);
  scene.fog = new THREE.Fog(LIGHTING[0].sky, 46, 115);
  hemi = new THREE.HemisphereLight(0xdcefff, 0x5a4a3a, 1.6);
  sun = new THREE.DirectionalLight(0xfff1d6, 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 100 });
  sun.shadow.bias = -.0006; sun.shadow.normalBias = .04;
  scene.add(hemi, sun, sun.target);

  // hex tiles: one instanced prism, darker sides via vertex colours
  const tg = new THREE.CylinderGeometry(.985, .985, 2, 6).toNonIndexed();
  tg.translate(0, -1, 0);
  tg.computeVertexNormals();
  const cnt = tg.attributes.position.count, tc = new Float32Array(cnt * 3);
  for (let i = 0; i < cnt; i++) { const v = tg.attributes.normal.getY(i) > .5 ? 1 : .6; tc[i * 3] = tc[i * 3 + 1] = tc[i * 3 + 2] = v; }
  tg.setAttribute('color', new THREE.BufferAttribute(tc, 3));
  tileMesh = new THREE.InstancedMesh(tg, new THREE.MeshLambertMaterial({ vertexColors: true }), map.hexes.length);
  tileMesh.castShadow = tileMesh.receiveShadow = true;
  tileMesh.frustumCulled = false;
  for (const h of map.hexes) {
    h.color = new THREE.Color(h.colorHex);
    tileMesh.setMatrixAt(h.i, _m4.makeTranslation(h.x, FLAT_Y, h.z));
    tileMesh.setColorAt(h.i, FOG_TILE);
  }
  scene.add(tileMesh);

  // scenery batches, hidden (scale 0) until their hex is revealed
  const counts = {};
  for (const h of map.hexes) for (const d of h.decor) counts[d.type] = (counts[d.type] || 0) + 1;
  for (const type in counts) {
    const mesh = new THREE.InstancedMesh(propGeo(type), type === 'lava' ? new THREE.MeshBasicMaterial({ color: 0xff7a2a }) : getPropMat(), counts[type]);
    mesh.castShadow = type !== 'lava'; mesh.receiveShadow = type !== 'lava'; mesh.frustumCulled = false;
    decorBatches[type] = { mesh, n: 0 };
    scene.add(mesh);
  }
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (const h of map.hexes) for (const d of h.decor) {
    const b = decorBatches[d.type];
    d.mesh = b.mesh; d.idx = b.n++;
    d.mesh.setMatrixAt(d.idx, zero);
    d.mesh.setColorAt(d.idx, _col.setHex(d.tint));
  }

  // points of interest with a floating marker
  for (const poi of map.pois) {
    const obj = POI_BUILDERS[poi.type](poi), h = poi.hex;
    obj.position.set(h.x, FLAT_Y, h.z);
    obj.visible = false;
    obj.traverse(c => { if (c.isMesh && c.material.isMeshLambertMaterial) c.receiveShadow = true; });
    const top = new THREE.Box3().setFromObject(obj).max.y - FLAT_Y;
    const marker = new THREE.Mesh(octa(.12), glow(MARKER_COLORS[POI_INFO[poi.type].cat]));
    marker.scale.set(1, 1.5, 1);
    marker.userData.baseY = top + .42;
    marker.visible = false;
    poi.obj = obj; poi.marker = marker;
    scene.add(obj, marker);
  }

  // water, overlays, party
  waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshLambertMaterial({ color: 0x3f9fc4, transparent: true, opacity: .8 }));
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(map.W * SQ3 / 2, -.33, map.H * .75);
  waterMesh.receiveShadow = true;
  scene.add(waterMesh);
  const ring = new THREE.RingGeometry(.7, .8, 6, 1, Math.PI / 6);
  ring.rotateX(-Math.PI / 2);
  reachMesh = new THREE.InstancedMesh(ring, new THREE.MeshBasicMaterial({ transparent: true, opacity: .62, depthWrite: false }), map.hexes.length);
  reachMesh.count = 0; reachMesh.frustumCulled = false; reachMesh.renderOrder = 2;
  const dot = new THREE.CircleGeometry(.2, 6);
  dot.rotateX(-Math.PI / 2);
  pathMesh = new THREE.InstancedMesh(dot, new THREE.MeshBasicMaterial({ color: 0xfff3c8, transparent: true, opacity: .95, depthWrite: false }), 32);
  pathMesh.count = 0; pathMesh.frustumCulled = false; pathMesh.renderOrder = 3;
  const hring = new THREE.RingGeometry(.82, .97, 6, 1, Math.PI / 6);
  hring.rotateX(-Math.PI / 2);
  hoverMesh = new THREE.Mesh(hring, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9, depthWrite: false }));
  hoverMesh.visible = false; hoverMesh.renderOrder = 3;
  scene.add(reachMesh, pathMesh, hoverMesh);

  partyObj = new THREE.Group();
  HERO_DEFS.forEach((d, i) => { const m = makeHeroModel(d); m.scale.setScalar(.58); m.position.set([-.29, .3, 0][i], 0, [.17, .13, -.3][i]); partyObj.add(m); });
  const pring = new THREE.Mesh(new THREE.RingGeometry(.66, .78, 6, 1, Math.PI / 6), new THREE.MeshBasicMaterial({ color: 0xffc84a, transparent: true, opacity: .95, depthWrite: false }));
  pring.rotation.x = -Math.PI / 2; pring.position.y = .05; pring.renderOrder = 3;
  const pole = M(cyl(.014, .014, 1.9, 4), lam(0x3b3028), 0, .95, 0), flag = M(box(.34, .2, .012), glow(0xffc84a), .18, 1.78, 0);
  pole.castShadow = flag.castShadow = false;
  partyObj.add(pring, pole, flag);
  partyObj.userData.flag = flag;
  scene.add(partyObj);
  placeParty(map.start);
  camRig.goal.set(map.start.x, 0, map.start.z);
  camRig.target.copy(camRig.goal);
}

function placeParty(h) { partyObj.position.set(h.x, Math.max(h.curY, h.seen ? h.h : FLAT_Y), h.z); }

function applyHex(h, k) {
  const e = k <= 0 ? 0 : easeOutBack(Math.min(1, k));
  h.curY = lerp(FLAT_Y, h.h, e);
  tileMesh.setMatrixAt(h.i, _m4.makeTranslation(h.x, h.curY, h.z));
  tileMesh.setColorAt(h.i, _col.copy(FOG_TILE).lerp(h.color, clamp(k * 1.4, 0, 1)));
  for (const d of h.decor) {
    _m4.compose(_v3.set(h.x + d.dx, h.curY, h.z + d.dz), _q4.setFromAxisAngle(UP, d.rot), _s3.setScalar(Math.max(0, e) * d.s));
    d.mesh.setMatrixAt(d.idx, _m4);
    d.mesh.instanceMatrix.needsUpdate = true;
  }
  const p = h.poi;
  if (p && p.obj) {
    p.obj.visible = k > 0 && !p.hidden;
    p.obj.position.y = h.curY;
    p.obj.scale.setScalar(Math.max(.001, e));
    p.marker.visible = k >= 1 && markerWanted(p);
  }
}
function markerWanted(p) { return !p.done && !p.hidden; }
function revealAround(center, radius) {
  let n = 0;
  for (const h of MAP.hexes) {
    if (h.seen) continue;
    const d = hexDist(h, center);
    if (d <= radius) { h.seen = true; revealAnims.push({ h, t: -d * .07 }); n++; }
  }
  return n;
}
function refreshPoi(p) {
  if (!p.obj) return;
  if (p.done && p.obj.userData.onDone && !p.doneApplied) { p.doneApplied = true; p.obj.userData.onDone(); }
  if (p.done && p.type === 'enemy' && !p.hidden) { p.hidden = true; const o = p.obj; tween(.35, k => o.scale.setScalar(Math.max(.001, 1 - k))).then(() => { o.visible = false; }); }
  if (p.done && ['courier', 'wisps'].includes(p.type)) { p.hidden = true; p.obj.visible = false; }
  p.marker.visible = p.hex.seen && markerWanted(p) && p.hex.curY === p.hex.h;
  if (p.type === 'gate') p.obj.userData.sockets.forEach(s => s.material.color.set(G.seals[s.userData.seal] ? SEALS[s.userData.seal].color : '#3a3236'));
}

// which hexes the party can reach with its remaining steps
function stopsAt(h) { const p = h.poi; return !!p && !p.done && p.type !== 'town' && p.type !== 'camp'; }
function isBlocking(p) { return !!p && !p.done && (p.type === 'enemy' || p.type === 'gate' || p.type === 'boss'); }
function computeReach(start, mp) {
  const out = new Map([[start, { cost: 0, prev: null }]]), open = [start];
  while (open.length) {
    open.sort((a, b) => out.get(a).cost - out.get(b).cost);
    const h = open.shift(), hc = out.get(h).cost;
    if (h !== start && stopsAt(h)) continue;
    for (const n of MAP.nb(h)) {
      if (n.terrain !== 'land' || !n.seen) continue;
      const c = hc + BIOMES[n.biome].cost;
      if (c > mp) continue;
      const cur = out.get(n);
      if (!cur || c < cur.cost) { out.set(n, { cost: c, prev: h }); open.push(n); }
    }
  }
  out.delete(start);
  return out;
}
function pathTo(reach, h) { const p = []; let c = h; while (c && reach.has(c)) { p.unshift(c); c = reach.get(c).prev; } return p; }
function showReach(reach) {
  let i = 0;
  if (reach) for (const [h] of reach) {
    reachMesh.setMatrixAt(i, _m4.makeTranslation(h.x, h.h + .04, h.z));
    const p = h.poi && !h.poi.done ? h.poi : null;
    reachMesh.setColorAt(i, _col.set(p ? (isBlocking(p) ? 0xff6a4a : 0x8fe6f2) : (h.poi ? 0x8fe6f2 : 0xffe9a8)));
    i++;
  }
  reachMesh.count = i;
  reachMesh.instanceMatrix.needsUpdate = true;
  if (reachMesh.instanceColor) reachMesh.instanceColor.needsUpdate = true;
}
function showPath(path) {
  let i = 0;
  if (path) for (const h of path.slice(0, 32)) pathMesh.setMatrixAt(i++, _m4.makeTranslation(h.x, h.h + .07, h.z));
  pathMesh.count = i;
  pathMesh.instanceMatrix.needsUpdate = true;
}
function showHover(h) {
  hoverMesh.visible = !!h;
  if (h) hoverMesh.position.set(h.x, (h.seen ? Math.max(h.h, -.33) : FLAT_Y) + .06, h.z);
}

async function animateMove(path, radius) {
  for (const h of path) {
    const from = partyObj.position.clone(), to = new THREE.Vector3(h.x, h.h, h.z);
    partyObj.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
    camRig.goal.set(h.x, 0, h.z);
    await tween(.24, k => { partyObj.position.lerpVectors(from, to, k); partyObj.position.y += Math.sin(k * Math.PI) * .22; }, linear);
    G.party.hex = h;
    revealAround(h, radius());
  }
}

function setLighting(phase, instant) {
  const L = LIGHTING[phase], a = { sky: scene.background.clone(), sun: sun.color.clone(), si: sun.intensity, hi: hemi.intensity, hs: hemi.color.clone() };
  const b = { sky: new THREE.Color(L.sky), sun: new THREE.Color(L.sun), hs: new THREE.Color(L.hs) };
  const apply = k => {
    scene.background.copy(a.sky).lerp(b.sky, k); scene.fog.color.copy(scene.background);
    sun.color.copy(a.sun).lerp(b.sun, k); sun.intensity = lerp(a.si, L.si, k);
    hemi.color.copy(a.hs).lerp(b.hs, k); hemi.intensity = lerp(a.hi, L.hi, k);
  };
  if (instant) apply(1); else tween(1.4, apply);
}

function updateWorld(dt, t) {
  // fog-of-war reveal: tiles rise out of the slate board
  if (revealAnims.length) {
    for (let i = revealAnims.length - 1; i >= 0; i--) {
      const a = revealAnims[i];
      a.t += dt * TIME_SCALE;
      const k = a.t / .55;
      applyHex(a.h, k);
      if (k >= 1) { applyHex(a.h, 1); a.h.curY = a.h.h; revealAnims.splice(i, 1); refreshPoi(a.h.poi || {}); }
    }
    tileMesh.instanceMatrix.needsUpdate = true;
    tileMesh.instanceColor.needsUpdate = true;
    if (!revealAnims.length) tileMesh.computeBoundingSphere();
  }
  for (const p of MAP.pois) {
    if (!p.obj.visible) continue;
    if (p.obj.userData.update) p.obj.userData.update(t, dt);
    if (p.marker.visible) { p.marker.position.set(p.hex.x, p.hex.h + p.marker.userData.baseY + Math.sin(t * 2.2 + p.hex.i) * .08, p.hex.z); p.marker.rotation.y = t * 1.5; }
  }
  if (decorBatches.lava) decorBatches.lava.mesh.material.color.setHSL(.06, 1, .5 + Math.sin(t * 2.5) * .08);
  partyObj.children.forEach((m, i) => { if (m.userData.parts) m.userData.parts.torso.position.y = m.userData.baseY + Math.sin(t * 2.6 + i * 2) * .02; });
  partyObj.userData.flag.rotation.y = Math.sin(t * 3) * .25 - partyObj.rotation.y;
  reachMesh.material.opacity = .55 + Math.sin(t * 3) * .15;
  waterMesh.position.y = -.33 + Math.sin(t * .8) * .015;

  // camera
  if (camRig.orbit) camRig.yaw += dt * .05;
  camRig.goal.x = clamp(camRig.goal.x, 0, MAP.W * SQ3); camRig.goal.z = clamp(camRig.goal.z, 0, MAP.H * 1.5);
  const f = 1 - Math.pow(.002, dt);
  camRig.target.lerp(camRig.goal, f);
  camRig.dist = lerp(camRig.dist, camRig.goalDist, f);
  const cp = Math.cos(camRig.pitch) * camRig.dist;
  camera.position.set(camRig.target.x + Math.sin(camRig.yaw) * cp, Math.sin(camRig.pitch) * camRig.dist, camRig.target.z + Math.cos(camRig.yaw) * cp);
  camera.lookAt(camRig.target.x, .4, camRig.target.z);
  sun.position.set(camRig.target.x + 14, 26, camRig.target.z + 9);
  sun.target.position.copy(camRig.target);
}

const _ray = new THREE.Raycaster(), _ndc = new THREE.Vector2();
function hexAtScreen(cx, cy) {
  const r = renderer.domElement.getBoundingClientRect();
  _ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  _ray.setFromCamera(_ndc, camera);
  const hit = _ray.intersectObject(tileMesh, false)[0];
  return hit ? MAP.hexes[hit.instanceId] : null;
}
