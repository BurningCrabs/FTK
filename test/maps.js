// node test: generate many maps, verify quest sites exist, are reachable, and the Ash Waste is sealed behind the gate
const fs = require('fs'), path = require('path');
const THREE = require('three');
const src = ['00_util.js', '10_data.js', '20_models.js', '30_world.js'].map(f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8')).join('\n');
const api = new Function('THREE', 'document', src + '\nreturn {generateMap, BIOMES};')(THREE, {});
let bad = 0;
const need = ['town', 'hermit', 'witch', 'tower', 'gate', 'boss', 'courier', 'mill', 'wisps'];
for (let seed = 1; seed <= 400; seed++) {
  let m;
  try { m = api.generateMap(seed); } catch (e) { console.log('seed', seed, 'THROW', e.message); bad++; continue; }
  const types = m.pois.map(p => p.type), miss = need.filter(t => !types.includes(t));
  const flood = (from, pass) => { const seen = new Set([from]), q = [from]; while (q.length) { const h = q.pop(); for (const n of m.nb(h)) if (!seen.has(n) && n.terrain === 'land' && pass(n)) { seen.add(n); q.push(n); } } return seen; };
  const noGate = flood(m.start, h => h !== m.gate), all = flood(m.start, () => true);
  const leak = [...noGate].some(h => h.biome === 'ash');
  const unreach = m.pois.filter(p => !all.has(p.hex)).map(p => p.type);
  const outside = m.pois.filter(p => p.hex.biome !== 'ash' && !noGate.has(p.hex)).map(p => p.type);
  const land = m.hexes.filter(h => h.terrain === 'land').length;
  if (miss.length || leak || unreach.length || outside.length || land < 150) { bad++; console.log('seed', seed, { miss, leak, unreach, outside, land, pois: m.pois.length }); }
}
console.log(bad ? `FAILED seeds: ${bad}` : 'all 400 seeds ok');
const m = api.generateMap(7);
const ch = { forest: 'f', plains: 'p', swamp: 's', frost: 'i', ash: 'a' };
for (let r = 0; r < m.H; r++) {
  let line = r % 2 ? ' ' : '';
  for (let c = 0; c < m.W; c++) { const h = m.hexes[r * m.W + c]; line += (h.poi ? h.poi.type[0].toUpperCase() : h.terrain === 'water' ? '~' : h.terrain === 'mountain' ? '^' : ch[h.biome]) + ' '; }
  console.log(line);
}
console.log(m.pois.map(p => p.type + '@' + p.hex.biome).join(' '));
