// ===== low-poly models built from primitives =====
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, n = 6) => new THREE.CylinderGeometry(rt, rb, h, n);
const cone = (r, h, n = 6) => new THREE.ConeGeometry(r, h, n);
const ico = r => new THREE.IcosahedronGeometry(r, 0);
const dode = r => new THREE.DodecahedronGeometry(r, 0);
const octa = r => new THREE.OctahedronGeometry(r, 0);

function TM(x = 0, y = 0, z = 0, s = 1, rx = 0, ry = 0, rz = 0) {
  const sc = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(s[0], s[1], s[2]);
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), sc);
}
// one coloured piece of a merged static mesh
function P(geo, color, x, y, z, s, rx, ry, rz) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.applyMatrix4(TM(x, y, z, s, rx, ry, rz));
  const n = g.attributes.position.count, col = new Float32Array(n * 3), c = new THREE.Color(color);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  return { pos: g.attributes.position.array, col };
}
function mergeParts(parts) {
  let total = 0;
  parts.forEach(p => total += p.pos.length);
  const pos = new Float32Array(total), col = new Float32Array(total);
  let o = 0;
  for (const p of parts) { pos.set(p.pos, o); col.set(p.col, o); o += p.pos.length; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();   // non-indexed => faceted
  return g;
}

const MATS = new Map();
function lam(color) { let m = MATS.get(color); if (!m) { m = new THREE.MeshLambertMaterial({ color }); MATS.set(color, m); } return m; }
function glow(color) { const k = 'g' + color; let m = MATS.get(k); if (!m) { m = new THREE.MeshBasicMaterial({ color }); MATS.set(k, m); } return m; }
let propMat = null;
function getPropMat() { return propMat || (propMat = new THREE.MeshLambertMaterial({ vertexColors: true })); }
const darken = (c, f) => new THREE.Color(c).multiplyScalar(f).getHex();

function M(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
function SM(parts) { const m = new THREE.Mesh(mergeParts(parts), getPropMat()); m.castShadow = true; m.receiveShadow = true; return m; }

// ---------- scenery (instanced per type) ----------
const PROP_BUILDERS = {
  pine: () => [P(cyl(.06, .09, .3, 5), 0x6b4a2f, 0, .15, 0), P(cone(.34, .5, 6), 0x2f6b3a, 0, .5, 0), P(cone(.27, .45, 6), 0x377a42, 0, .8, 0), P(cone(.18, .4, 6), 0x3f8a4a, 0, 1.08, 0)],
  oak: () => [P(cyl(.07, .1, .42, 5), 0x6b4a2f, 0, .21, 0), P(ico(.36), 0x5fa043, 0, .7, 0), P(ico(.24), 0x6fb04d, .22, .55, .1), P(ico(.2), 0x54953c, -.2, .58, -.12)],
  bush: () => [P(ico(.2), 0x4f9440, 0, .13, 0, [1, .75, 1]), P(ico(.13), 0x5aa348, .16, .1, .08)],
  grass: () => [P(cone(.05, .26, 4), 0x6fae4a, 0, .13, 0), P(cone(.045, .2, 4), 0x7cbb55, .09, .1, .04, 1, 0, 0, -.25), P(cone(.045, .22, 4), 0x62a043, -.08, .11, -.03, 1, 0, 0, .25)],
  wheat: () => [0, 1, 2, 3, 4].map(i => P(cone(.04, .42, 4), i % 2 ? 0xe0bf4c : 0xd2ae3c, Math.cos(i * 1.26) * .11, .21, Math.sin(i * 1.26) * .11, 1, Math.sin(i) * .12, 0, Math.cos(i) * .12)),
  haystack: () => [P(cyl(.2, .3, .3, 7), 0xd4a93c, 0, .15, 0), P(cone(.24, .22, 7), 0xc79a32, 0, .41, 0)],
  rock: () => [P(dode(.22), 0x8a8f96, 0, .12, 0, [1, .7, 1]), P(dode(.12), 0x9aa0a6, .2, .07, .1, [1, .8, 1], .4, .6, 0)],
  deadTree: () => [P(cyl(.04, .08, .75, 5), 0x5a4a42, 0, .37, 0), P(cyl(.02, .035, .36, 4), 0x5a4a42, .13, .58, 0, 1, 0, 0, -.9), P(cyl(.02, .03, .28, 4), 0x4f413a, -.1, .46, .03, 1, 0, 0, 1)],
  mushroom: () => [P(cyl(.04, .05, .18, 5), 0xe6dcc8, 0, .09, 0), P(cone(.17, .12, 7), 0xb0413e, 0, .24, 0), P(cyl(.025, .03, .1, 5), 0xe6dcc8, .16, .05, .08), P(cone(.09, .07, 6), 0x9a4a8a, .16, .13, .08)],
  reeds: () => [0, 1, 2, 3].flatMap(i => { const x = Math.cos(i * 1.7) * .1, z = Math.sin(i * 1.7) * .1, h = .42 + i * .06; return [P(cyl(.012, .012, h, 3), 0x7c8b4a, x, h / 2, z), P(cyl(.028, .028, .11, 4), 0x5a3d2a, x, h, z)]; }),
  snowPine: () => [P(cyl(.06, .09, .3, 5), 0x5a4638, 0, .15, 0), P(cone(.34, .5, 6), 0x4f7f75, 0, .5, 0), P(cone(.27, .45, 6), 0xdfecef, 0, .8, 0), P(cone(.18, .4, 6), 0xf4f9fa, 0, 1.08, 0)],
  iceShard: () => [P(octa(.2), 0x9fd8ea, 0, .3, 0, [.6, 1.8, .6]), P(octa(.13), 0xbfe6f2, .17, .16, .06, [.6, 1.6, .6], 0, 0, -.4)],
  mountain: () => [P(cone(.86, 1.5, 5), 0xa9aeb4, 0, .75, 0), P(cone(.37, .65, 5), 0xf6f8fa, 0, 1.19, 0), P(cone(.52, .9, 5), 0x959aa1, .42, .45, .22, 1, 0, .6, 0), P(cone(.4, .6, 4), 0x8b9097, -.45, .3, -.2, 1, 0, .3, 0)],
  ashSpike: () => [P(cone(.12, .72, 4), 0x2a2226, 0, .36, 0, 1, .12, 0, .1), P(cone(.08, .42, 4), 0x35292c, .18, .21, .08, 1, -.15, 0, -.2)],
  lava: () => [P(cyl(.22, .22, .02, 5), 0xffffff, 0, .012, 0, [1.5, 1, .45], 0, .5, 0), P(cyl(.14, .14, .02, 5), 0xffffff, .2, .012, .2, [1.3, 1, .4], 0, -.7, 0)],
};
const PROP_GEO = {};
function propGeo(type) { if (!PROP_GEO[type]) { PROP_GEO[type] = mergeParts(PROP_BUILDERS[type]()); PROP_GEO[type].userData.shared = true; } return PROP_GEO[type]; }
// frees GPU buffers of a removed object; cached materials and shared scenery geometry stay
function disposeObj(obj) {
  obj.traverse(c => {
    if (c.isInstancedMesh) c.dispose();
    if (c.geometry && !c.geometry.userData.shared) c.geometry.dispose();
    if (c.userData.own && c.material) c.material.dispose();
  });
}

// ---------- characters ----------
function makeWeapon(type, o) {
  const w = new THREE.Group(), wood = lam(0x6b4a2f), steel = lam(0xb9c2cc);
  w.position.y = -.42;
  if (type === 'hammer') { w.add(M(cyl(.03, .03, .7, 5), wood, 0, .28, 0), M(box(.28, .17, .17), lam(0x7d858e), 0, .64, 0)); w.rotation.x = .5; }
  else if (type === 'sword') { w.add(M(box(.06, .56, .025), steel, 0, .36, 0), M(box(.2, .04, .05), lam(0x8a6a2a), 0, .07, 0)); w.rotation.x = .6; }
  else if (type === 'dagger') { w.add(M(box(.05, .3, .02), steel, 0, .2, 0), M(box(.13, .03, .04), wood, 0, .05, 0)); w.rotation.x = .7; }
  else if (type === 'staff') { w.add(M(cyl(.025, .03, 1.15, 5), wood, 0, .35, 0), M(octa(.09), glow(o.gem || 0x72d3e3), 0, 1, 0)); }
  else if (type === 'greatsword') { w.add(M(box(.14, 1.2, .04), glow(0xff8a3a), 0, .72, 0), M(box(.07, 1.1, .05), lam(0x2a2024), 0, .68, 0), M(box(.36, .06, .08), lam(0x1f181b), 0, .1, 0)); w.rotation.x = .55; }
  else if (type === 'scythe') { const b = M(box(.44, .07, .02), steel, .2, .9, 0); b.rotation.z = -.3; w.add(M(cyl(.025, .025, 1.15, 5), wood, 0, .35, 0), b); w.rotation.x = .25; }
  return w;
}
function makeHumanoid(o = {}) {
  const g = new THREE.Group(), parts = {};
  const skin = o.skin ?? 0xe0a37a, bodyC = o.body ?? 0x666666, legC = o.legs ?? 0x333333;
  if (o.pole) g.add(M(cyl(.04, .04, .5, 5), lam(0x6b4a2f), 0, .2, 0));
  else g.add(M(box(.15, .34, .17), lam(legC), -.11, .17, 0), M(box(.15, .34, .17), lam(legC), .11, .17, 0));
  const torso = new THREE.Group();
  torso.position.y = .34;
  g.add(torso); parts.torso = torso;
  torso.add(M(box(.44, .46, .27), lam(bodyC), 0, .23, 0));
  if (o.belt) torso.add(M(box(.46, .07, .29), lam(o.belt), 0, .06, 0));
  if (o.cape) { const c = M(box(.44, .66, .04), lam(o.cape), 0, .14, -.18); c.rotation.x = .14; torso.add(c); }
  if (o.spikes) { for (const s of [-1, 1]) { const sp = M(cone(.09, .3, 4), lam(o.spikes), s * .3, .56, 0); sp.rotation.z = -s * .5; torso.add(sp); } }
  if (o.ember) torso.add(M(octa(.09), glow(o.ember), 0, .27, .14));
  const head = new THREE.Group();
  head.position.y = .46;
  torso.add(head); parts.head = head;
  head.add(M(box(.3, .28, .28), lam(skin), 0, .15, 0));
  const eye = o.glowEyes ? glow(o.glowEyes) : lam(0x1a1a1a);
  head.add(M(box(.05, .05, .02), eye, -.07, .17, .145), M(box(.05, .05, .02), eye, .07, .17, .145));
  const hc = o.hatColor ?? 0x555555;
  if (o.hat === 'helm') head.add(M(box(.34, .14, .32), lam(hc), 0, .31, 0), M(box(.05, .14, .03), lam(hc), 0, .2, .15));
  else if (o.hat === 'hood') { const c = M(cone(.26, .34, 4), lam(hc), 0, .42, -.02); c.rotation.y = Math.PI / 4; head.add(c, M(box(.32, .3, .06), lam(hc), 0, .16, -.16)); }
  else if (o.hat === 'wizard') { const c = M(cone(.2, .48, 6), lam(hc), 0, .55, -.03); c.rotation.x = -.14; head.add(M(cyl(.3, .3, .03, 8), lam(hc), 0, .3, 0), c); }
  else if (o.hat === 'crown') { head.add(M(cyl(.2, .18, .1, 6), glow(hc), 0, .33, 0)); for (let i = 0; i < 6; i++) head.add(M(cone(.04, .16, 4), glow(hc), Math.sin(i * TAU / 6) * .17, .45, Math.cos(i * TAU / 6) * .17)); }
  else if (o.hat === 'horns') { for (const s of [-1, 1]) { const h = M(cone(.05, .2, 4), lam(hc), s * .12, .37, 0); h.rotation.z = -s * .45; head.add(h); } }
  else if (o.hat === 'straw') head.add(M(cyl(.36, .36, .03, 8), lam(hc), 0, .3, 0), M(cone(.18, .2, 8), lam(hc), 0, .41, 0));
  else if (o.hat === 'weeds') { for (let i = 0; i < 4; i++) head.add(M(box(.04, .22, .04), lam(hc), -.12 + i * .08, .3 - (i % 2) * .05, -.1 + (i % 2) * .12)); }
  for (const s of [-1, 1]) {   // the character's right hand is on -X when it faces +Z
    const arm = new THREE.Group();
    arm.position.set(s * .29, .4, 0);
    torso.add(arm);
    arm.add(M(box(.13, .4, .14), lam(o.sleeve ?? bodyC), 0, -.17, 0), M(box(.11, .09, .12), lam(skin), 0, -.4, 0));
    parts[s < 0 ? 'armR' : 'armL'] = arm;
  }
  if (o.weapon === 'bow') {
    const b = new THREE.Group(), wood = lam(0x8a5a30);
    const u = M(box(.035, .36, .035), wood, 0, .17, 0), l = M(box(.035, .36, .035), wood, 0, -.17, 0);
    u.rotation.x = -.3; l.rotation.x = .3;
    b.add(u, l, M(box(.008, .64, .008), lam(0xf1e8d3), 0, 0, -.055));
    b.position.set(.31, .26, .3);
    torso.add(b);
    parts.armL.rotation.x = -1.25;
  } else if (o.weapon && o.weapon !== 'none') parts.armR.add(makeWeapon(o.weapon, o));
  if (o.shield) {
    const sh = M(cyl(.24, .24, .05, 6), lam(o.shield), .1, -.28, .03);
    sh.rotation.z = Math.PI / 2;
    parts.armL.add(sh, M(ico(.06), lam(0xb9c2cc), .14, -.28, .03));
  }
  if (o.wings) { for (const s of [-1, 1]) { const wg = M(cone(.22, .46, 3), lam(o.wings), s * .22, .4, -.2); wg.rotation.set(.3, 0, -s * 1.1); wg.scale.z = .15; torso.add(wg); } }
  if (o.hunch) torso.rotation.x = o.hunch;
  g.scale.setScalar(o.scale || 1);
  g.userData = { parts, height: 1.38 * (o.scale || 1), baseY: .34 };
  return g;
}
function makeWolf(tint = 0x6b6f76, scale = 1) {
  const g = new THREE.Group(), parts = {}, c = lam(tint), dk = lam(darken(tint, .68));
  const torso = new THREE.Group();
  torso.position.y = .3;
  g.add(torso); parts.torso = torso;
  torso.add(M(box(.3, .3, .72), c, 0, .17, 0));
  const tail = M(box(.08, .08, .36), c, 0, .28, -.5);
  tail.rotation.x = .6;
  torso.add(tail);
  const head = new THREE.Group();
  head.position.set(0, .32, .44);
  torso.add(head); parts.head = head;
  head.add(M(box(.26, .24, .26), c), M(box(.13, .11, .18), dk, 0, -.05, .2), M(cone(.05, .13, 4), dk, -.09, .17, -.03), M(cone(.05, .13, 4), dk, .09, .17, -.03),
    M(box(.04, .04, .02), glow(0xffd24a), -.07, .04, .131), M(box(.04, .04, .02), glow(0xffd24a), .07, .04, .131));
  for (const [x, z] of [[-.1, .26], [.1, .26], [-.1, -.26], [.1, -.26]]) g.add(M(box(.09, .32, .09), dk, x, .16, z));
  g.scale.setScalar(scale);
  g.userData = { parts, height: .85 * scale, baseY: .3 };
  return g;
}
function makeToad() {
  const g = new THREE.Group(), parts = {}, torso = new THREE.Group();
  torso.position.y = .05;
  g.add(torso); parts.torso = torso;
  const b = M(ico(.36), lam(0x5f8a3a), 0, .26, 0); b.scale.set(1.2, .72, 1.15);
  const belly = M(ico(.26), lam(0xbfc98a), 0, .2, .16); belly.scale.set(1.1, .7, .9);
  torso.add(b, belly);
  for (const s of [-1, 1]) torso.add(M(ico(.09), lam(0xe0d04a), s * .16, .5, .18), M(box(.04, .05, .02), lam(0x1a1a1a), s * .16, .5, .265), M(box(.16, .12, .3), lam(0x4f7a30), s * .36, .08, -.02), M(ico(.07), lam(0x9a4a8a), s * .2, .44, -.14));
  g.userData = { parts, height: .8, baseY: .05 };
  return g;
}
function makeGolem() {
  const g = new THREE.Group(), parts = {}, ice = lam(0xa9cfe0), dk = lam(0x7fa9c0);
  g.add(M(box(.3, .5, .32), dk, -.24, .25, 0), M(box(.3, .5, .32), dk, .24, .25, 0));
  const torso = new THREE.Group();
  torso.position.y = .5;
  g.add(torso); parts.torso = torso;
  torso.add(M(box(.86, .72, .52), ice, 0, .4, 0), M(octa(.2), lam(0xd5eef7), -.36, .86, 0), M(octa(.16), lam(0xd5eef7), .38, .84, .05), M(octa(.1), glow(0x72d3e3), 0, .42, .27));
  const head = new THREE.Group();
  head.position.y = .76;
  torso.add(head); parts.head = head;
  head.add(M(box(.32, .26, .3), dk, 0, .13, 0), M(box(.06, .05, .02), glow(0x9fe9ff), -.08, .15, .155), M(box(.06, .05, .02), glow(0x9fe9ff), .08, .15, .155));
  for (const s of [-1, 1]) { const arm = new THREE.Group(); arm.position.set(s * .58, .66, 0); torso.add(arm); arm.add(M(box(.28, .82, .3), ice, 0, -.36, 0)); parts[s < 0 ? 'armR' : 'armL'] = arm; }
  g.userData = { parts, height: 1.75, baseY: .5 };
  return g;
}
const ENEMY_MODELS = {
  wolf: d => makeWolf(d.tint, d.scale || 1),
  toad: () => makeToad(),
  golem: () => makeGolem(),
  bandit: () => makeHumanoid({ body: 0x5a4636, legs: 0x2f2a26, hat: 'hood', hatColor: 0x3a2f2a, weapon: 'dagger', belt: 0x8a6a2a }),
  chief: () => makeHumanoid({ body: 0x7a2f2a, legs: 0x2f2a26, hat: 'helm', hatColor: 0x6f757c, weapon: 'sword', cape: 0x3a2022, scale: 1.15 }),
  scarecrow: () => makeHumanoid({ body: 0x8a6a3a, skin: 0xd8c27a, sleeve: 0x6f5530, hat: 'straw', hatColor: 0xd4a93c, weapon: 'scythe', pole: true, glowEyes: 0xff7a2a }),
  lurker: () => makeHumanoid({ body: 0x3f5f4a, legs: 0x2f4a3a, skin: 0x6f8f6a, hat: 'weeds', hatColor: 0x2f5a3a, weapon: 'none', hunch: .28, glowEyes: 0xd8f0a0, scale: 1.1 }),
  witch: () => makeHumanoid({ body: 0x4a2f5a, legs: 0x2a1f33, skin: 0x9fbf8a, hat: 'wizard', hatColor: 0x2f1f3a, weapon: 'staff', gem: 0x8ce36f, cape: 0x33203f, scale: 1.1 }),
  imp: () => makeHumanoid({ body: 0xa8382e, legs: 0x7a2a22, skin: 0xc04a3a, hat: 'horns', hatColor: 0x2a1a1a, weapon: 'none', wings: 0x5a1f1a, glowEyes: 0xffd24a, scale: .72 }),
  ashguard: () => makeHumanoid({ body: 0x4a4046, legs: 0x332c31, skin: 0x5a4c52, hat: 'helm', hatColor: 0x2f282c, weapon: 'sword', shield: 0x2a2226, glowEyes: 0xff7a2a, ember: 0xff7a2a, scale: 1.15 }),
  king: () => makeHumanoid({ body: 0x4a343a, legs: 0x33262b, skin: 0x5a4444, hat: 'crown', hatColor: 0xffb03a, weapon: 'greatsword', cape: 0x6a2216, spikes: 0x1a1417, glowEyes: 0xffc24a, ember: 0xff7a2a, scale: 1.75 }),
};
function makeEnemyModel(id) { const d = ENEMIES[id]; return ENEMY_MODELS[d.model](d); }
function makeHeroModel(def) { return makeHumanoid(def.model); }
function ghostify(obj) {
  const m = new THREE.MeshLambertMaterial({ color: 0x9fd8ff, emissive: 0x2a5a7a, transparent: true, opacity: .55 });
  obj.traverse(c => { if (c.isMesh) { c.material = m; c.castShadow = false; } });
  return obj;
}

// ---------- points of interest ----------
function houseParts(x, z, ry, s, roof) {
  return [P(box(.34, .26, .3), 0xe6d7b8, x, .13 * s, z, s, 0, ry), P(cone(.3, .22, 4), roof, x, .37 * s, z, s, 0, ry + Math.PI / 4), P(box(.08, .14, .02), 0x5a4030, x + Math.sin(ry) * .155 * s, .07 * s, z + Math.cos(ry) * .155 * s, s, 0, ry)];
}
const POI_BUILDERS = {
  town(poi) {
    const g = new THREE.Group(), out = poi.townId === 'outpost', roof = out ? 0xb5482f : 0xc79a32;
    const parts = [...houseParts(-.36, .12, .4, 1, roof), ...houseParts(.3, .3, -.5, .9, roof), ...houseParts(.02, -.38, .1, 1.1, roof)];
    if (out) {
      for (let i = 0; i < 12; i++) { if (i === 3 || i === 4) continue; const a = i / 12 * TAU; parts.push(P(cone(.05, .34, 4), 0x6b4a2f, Math.cos(a) * .82, .17, Math.sin(a) * .82)); }
      parts.push(P(cyl(.11, .13, .62, 6), 0x9a8f80, .5, .31, -.3), P(cone(.16, .2, 6), roof, .5, .72, -.3), P(cyl(.012, .012, .5, 4), 0x3b3028, .5, 1.05, -.3), P(box(.2, .12, .01), 0xe08a4a, .6, 1.2, -.3));
      g.add(SM(parts));
    } else {
      parts.push(P(cyl(.13, .19, .7, 6), 0xe9e1cf, .52, .35, -.34), P(cone(.19, .2, 6), 0x8a5a30, .52, .8, -.34), P(haystackGeo(), 0xd4a93c, -.55, 0, -.3));
      g.add(SM(parts));
      const blades = new THREE.Group();
      for (let i = 0; i < 4; i++) { const b = M(box(.07, .46, .012), lam(0xf1e8d3), 0, .25, 0); const piv = new THREE.Group(); piv.rotation.z = i * Math.PI / 2; piv.add(b); blades.add(piv); }
      blades.position.set(.52, .62, -.15);
      g.add(blades);
      g.userData.update = (t, dt) => { blades.rotation.z += dt * .9; };
    }
    return g;
  },
  camp() {
    const g = new THREE.Group(), parts = [P(cone(.3, .42, 4), 0x9a7b4f, -.34, .21, -.2, 1, 0, .6, 0), P(cyl(.035, .035, .34, 5), 0x5a4030, .1, .04, .12, 1, 0, .4, Math.PI / 2), P(cyl(.035, .035, .34, 5), 0x5a4030, .1, .04, .12, 1, 0, -.7, Math.PI / 2)];
    for (let i = 0; i < 6; i++) parts.push(P(dode(.05), 0x8a8f96, .1 + Math.cos(i * 1.05) * .2, .03, .12 + Math.sin(i * 1.05) * .2));
    g.add(SM(parts));
    const f1 = M(cone(.1, .3, 5), glow(0xff7a2a), .1, .2, .12), f2 = M(cone(.055, .18, 5), glow(0xffd24a), .1, .16, .12);
    f1.castShadow = f2.castShadow = false;
    g.add(f1, f2);
    g.userData.update = t => { const s = 1 + Math.sin(t * 9) * .12 + Math.sin(t * 13.7) * .08; f1.scale.set(1, s, 1); f2.scale.set(1, 2 - s, 1); };
    return g;
  },
  chest() {
    const g = new THREE.Group();
    g.add(SM([P(box(.34, .2, .22), 0x7a4f2a, 0, .1, 0), P(box(.36, .04, .24), 0xe6ad42, 0, .19, 0), P(box(.05, .2, .23), 0xe6ad42, -.11, .1, 0), P(box(.05, .2, .23), 0xe6ad42, .11, .1, 0)]));
    const lid = new THREE.Group();
    lid.position.set(0, .2, -.11);
    lid.add(M(box(.36, .09, .24), lam(0x8a5a30), 0, .045, .12), M(box(.06, .07, .02), lam(0xe6ad42), 0, .01, .245));
    g.add(lid);
    g.userData.onDone = () => { lid.rotation.x = -1.1; };
    return g;
  },
  shrine() {
    const g = new THREE.Group();
    g.add(SM([P(cyl(.3, .36, .1, 6), 0x8f959c, 0, .05, 0), P(cyl(.08, .14, .72, 4), 0xa6acb3, 0, .46, 0, 1, 0, Math.PI / 4, 0), P(dode(.07), 0x8f959c, .3, .06, .2), P(dode(.06), 0x8f959c, -.28, .05, -.18)]));
    const cr = M(octa(.12), glow(0x72d3e3), 0, 1.02, 0);
    cr.castShadow = false;
    g.add(cr);
    g.userData.update = t => { cr.rotation.y = t * 1.4; cr.position.y = 1.02 + Math.sin(t * 2) * .05; };
    g.userData.onDone = () => { cr.visible = false; };
    return g;
  },
  hermit() {
    const g = new THREE.Group(), parts = [P(cyl(.16, .26, .95, 6), 0x5a4030, 0, .47, -.15), P(ico(.62), 0x2f7a3a, 0, 1.38, -.15), P(ico(.4), 0x3f8a4a, .45, 1.1, 0), P(ico(.36), 0x26682f, -.42, 1.15, -.3), P(cyl(.03, .08, .5, 4), 0x5a4030, .22, .2, -.02, 1, 0, 0, -.9)];
    const stones = [];
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .4; parts.push(P(box(.09, .22, .06), 0x8f959c, Math.cos(a) * .62, .11, Math.sin(a) * .62, 1, 0, -a, .08)); const r = M(box(.05, .05, .01), glow(0x8ce36f), Math.cos(a) * .59, .14, Math.sin(a) * .59); r.castShadow = false; stones.push(r); }
    g.add(SM(parts), ...stones);
    const h = makeHumanoid({ body: 0x4f6b3a, legs: 0x3b3028, skin: 0xcfa07a, hat: 'hood', hatColor: 0x3f5a30, weapon: 'staff', gem: 0x8ce36f, scale: .5 });
    h.position.set(.2, 0, .35);
    g.add(h);
    g.userData.update = t => { stones.forEach((s, i) => s.visible = Math.sin(t * 2 + i * 1.3) > -.4); };
    return g;
  },
  witch() {
    const g = new THREE.Group(), parts = [P(box(.44, .32, .38), 0x4a3a35, -.1, .6, -.1, 1, 0, .2, 0), P(cone(.38, .44, 4), 0x2f3f3a, -.1, .98, -.1, 1, 0, .2 + Math.PI / 4, .12), P(cyl(.13, .09, .13, 6), 0x1f1f22, .42, .07, .25), P(box(.1, .16, .02), 0xffc24a, -.02, .58, .09, 1, 0, .2, 0)];
    for (const [x, z] of [[-.28, .06], [.1, .0], [-.3, -.26], [.06, -.3]]) parts.push(P(cyl(.025, .03, .46, 4), 0x3b3028, x, .23, z));
    g.add(SM(parts));
    const brew = M(cyl(.11, .11, .02, 6), glow(0x8ce36f), .42, .14, .25);
    brew.castShadow = false;
    const w = makeEnemyModel('witch');
    w.scale.setScalar(.5); w.position.set(.5, 0, -.1); w.rotation.y = -.6;
    g.add(brew, w);
    g.userData.update = t => { brew.scale.setScalar(1 + Math.sin(t * 5) * .08); };
    return g;
  },
  tower() {
    const g = new THREE.Group(), parts = [P(cyl(.3, .37, 1.25, 6), 0x9aa5b0, -.1, .62, -.1), P(cyl(.36, .33, .1, 6), 0x7f8a96, -.1, 1.28, -.1), P(octa(.2), 0x9fd8ea, .3, .22, .2, [.6, 1.6, .6]), P(octa(.14), 0xbfe6f2, -.5, .16, .25, [.6, 1.5, .6], 0, 0, .3), P(box(.12, .22, .02), 0x2a3440, -.1, .2, .255)];
    for (let i = 0; i < 6; i++) { if (i === 1 || i === 4) continue; const a = i / 6 * TAU; parts.push(P(box(.13, .16, .1), 0x9aa5b0, -.1 + Math.cos(a) * .29, 1.4, -.1 + Math.sin(a) * .29, 1, 0, -a + Math.PI / 2, 0)); }
    g.add(SM(parts));
    const gh = ghostify(makeHumanoid({ hat: 'helm', weapon: 'sword', cape: 0x888888, scale: .55 }));
    gh.position.set(.42, .1, -.2); gh.rotation.y = .5;
    g.add(gh);
    g.userData.update = t => { gh.position.y = .12 + Math.sin(t * 1.6) * .06; };
    return g;
  },
  gate(poi) {
    const g = new THREE.Group();
    g.add(SM([P(box(.26, 1.35, .3), 0x1f1b1f, -.5, .67, 0), P(box(.26, 1.35, .3), 0x1f1b1f, .5, .67, 0), P(box(1.34, .24, .34), 0x2a2226, 0, 1.46, 0), P(cone(.12, .3, 4), 0x1f1b1f, -.5, 1.72, 0), P(cone(.12, .3, 4), 0x1f1b1f, .5, 1.72, 0)]));
    const door = new THREE.Mesh(box(.76, 1.32, .08), new THREE.MeshBasicMaterial({ color: 0xff6a2a, transparent: true, opacity: .7 }));
    door.position.set(0, .66, 0);
    const sockets = ['roots', 'waters', 'winds'].map((k, i) => { const s = new THREE.Mesh(octa(.085), new THREE.MeshBasicMaterial({ color: 0x3a3236 })); s.position.set(-.3 + i * .3, 1.46, .18); s.userData.seal = k; return s; });
    g.add(door, ...sockets);
    g.rotation.y = poi.facing || 0;
    g.userData.update = t => { door.material.opacity = .55 + Math.sin(t * 3) * .15; };
    g.userData.onDone = () => { door.visible = false; };
    g.userData.sockets = sockets;
    return g;
  },
  boss() {
    const g = new THREE.Group(), parts = [P(cyl(.36, .5, 1.5, 6), 0x2a2226, -.2, .75, -.25), P(cyl(.5, .4, .12, 6), 0x1f1b1f, -.2, 1.56, -.25), P(cone(.14, .5, 4), 0x1f1b1f, .5, .25, -.5, 1, .2, 0, -.3), P(cone(.1, .36, 4), 0x1f1b1f, -.72, .18, .2, 1, 0, 0, .3), P(box(.14, .3, .02), 0xff7a2a, -.2, .3, .2)];
    for (let i = 0; i < 6; i += 2) { const a = i / 6 * TAU; parts.push(P(box(.1, .22, .1), 0x1f1b1f, -.2 + Math.cos(a) * .4, 1.7, -.25 + Math.sin(a) * .4)); }
    g.add(SM(parts));
    const fire = M(ico(.2), glow(0xff5a1a), -.2, 1.82, -.25);
    fire.castShadow = false;
    const k = makeEnemyModel('king');
    k.scale.setScalar(.6); k.position.set(.36, 0, .28); k.rotation.y = .5;
    g.add(fire, k);
    g.userData.update = t => { fire.scale.setScalar(.8 + Math.sin(t * 4) * .15 + Math.sin(t * 9.1) * .08); fire.rotation.y = t; };
    g.userData.onDone = () => { k.visible = false; fire.material = glow(0xfff0c0); };
    return g;
  },
  courier() {
    const g = new THREE.Group();
    g.add(SM([P(cyl(.2, .2, .05, 8), 0x6b4a2f, .4, .2, -.2, 1, 1.2, .4, 0), P(box(.2, .14, .1), 0x8a5a30, -.3, .07, .22, 1, 0, .5, 0), P(dode(.12), 0x8a8f96, .1, .06, -.42)]));
    const h = makeHumanoid({ body: 0xb5482f, legs: 0x3b3028, hat: 'none', weapon: 'none', scale: .5 });
    h.rotation.x = -.9; h.position.set(0, .12, .1);
    g.add(h);
    return g;
  },
  mill() {
    const g = new THREE.Group();
    g.add(SM([P(cyl(.2, .3, .95, 6), 0xbfb6a2, 0, .47, 0), P(cone(.28, .3, 6), 0x5a4030, 0, 1.1, 0), P(box(.14, .24, .02), 0x2a2226, 0, .12, .29), P(box(.08, .6, .014), 0x9a8f80, 0, .86, .3, 1, 0, 0, .5), P(box(.08, .34, .014), 0x9a8f80, .2, .7, .3, 1, 0, 0, 2.2), P(box(.08, .5, .014), 0x9a8f80, -.2, .62, .3, 1, 0, 0, -1.2), P(haystackGeo(), 0xb89a3c, .5, 0, -.3)]));
    return g;
  },
  wisps() {
    const g = new THREE.Group(), ws = [0, 1, 2].map(() => { const w = M(ico(.07), glow(0x9ff0d0)); w.castShadow = false; return w; });
    g.add(SM([P(cyl(.04, .07, .5, 5), 0x4f413a, -.3, .25, -.2, 1, 0, 0, .2), P(dode(.1), 0x6f7a70, .3, .05, .3)]), ...ws);
    g.userData.update = t => ws.forEach((w, i) => w.position.set(Math.cos(t * .9 + i * 2.1) * .42, .5 + Math.sin(t * 1.7 + i) * .14, Math.sin(t * .9 + i * 2.1) * .42));
    return g;
  },
  enemy(poi) {
    const g = new THREE.Group(), n = poi.group.length;
    const order = [...poi.group].sort((a, b) => ENEMIES[b].xp - ENEMIES[a].xp);
    order.forEach((id, i) => { const m = makeEnemyModel(id); m.scale.multiplyScalar(.52); const a = i / n * TAU + .6, r = n > 1 ? .3 : 0; m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); m.rotation.y = a + 1.2; g.add(m); });
    g.userData.update = t => g.children.forEach((m, i) => { const p = m.userData.parts; if (p && p.torso) p.torso.position.y = m.userData.baseY + Math.sin(t * 2.4 + i * 1.7) * .025; });
    return g;
  },
};
function haystackGeo() { const g = new THREE.CylinderGeometry(.16, .24, .26, 7); g.translate(0, .13, 0); return g; }
const MARKER_COLORS = { quest: 0xffc84a, boss: 0xff5a2a, enemy: 0xe5583c, service: 0x72d3e3, event: 0xf1e8d3 };
