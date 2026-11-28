// ===== util: rng, noise, hex math, tweens =====
const TAU = Math.PI * 2, SQ3 = Math.sqrt(3);
let TIME_SCALE = 1;          // raised by the test harness to fast-forward animations
let G = null;                // game state, created in newGame()

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
let rng = Math.random;       // gameplay rolls
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const pick = (arr, r = rng) => arr[Math.floor(r() * arr.length)];
const randInt = (a, b) => a + Math.floor(rng() * (b - a + 1));
const sleep = ms => new Promise(r => setTimeout(r, ms / TIME_SCALE));

function hash2(x, y, s) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash2(xi, yi, s), hash2(xi + 1, yi, s), u), lerp(hash2(xi, yi + 1, s), hash2(xi + 1, yi + 1, s), u), v);
}

// pointy-top hexes, axial coords
const HEX_DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
const hkey = (q, r) => q + ',' + r;
const hexDist = (a, b) => { const dq = a.q - b.q, dr = a.r - b.r; return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2; };

// tweens driven by the render loop
const tweens = [];
const easeInOut = k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
const easeOut = k => 1 - Math.pow(1 - k, 3);
const easeOutBack = k => { const c = 1.70158; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
const linear = k => k;
function tween(dur, fn, ease = easeInOut) {
  return new Promise(res => tweens.push({ t: 0, dur: Math.max(.001, dur / TIME_SCALE), fn, ease, res }));
}
function updateTweens(dt) {
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i];
    tw.t += dt;
    const k = Math.min(1, tw.t / tw.dur);
    tw.fn(tw.ease(k));
    if (k >= 1) { tweens.splice(i, 1); tw.res(); }
  }
}

// P(successes >= need) for n independent slots at chance p
function chanceAtLeast(n, need, p) {
  if (need <= 0) return 1;
  if (need > n) return 0;
  let tot = 0;
  const C = (a, b) => { let r = 1; for (let i = 1; i <= b; i++) r = r * (a - b + i) / i; return r; };
  for (let k = need; k <= n; k++) tot += C(n, k) * Math.pow(p, k) * Math.pow(1 - p, n - k);
  return tot;
}
const $ = sel => document.querySelector(sel);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
