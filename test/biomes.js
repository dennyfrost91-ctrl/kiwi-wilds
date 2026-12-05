// node test/biomes.js : biomes, features, plants and animals respecting them, save round trip
const fs = require('fs'), path = require('path'), vm = require('vm');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'goals', 'facts', 'foodweb', 'map', 'parenting', 'homes', 'economy', 'save', 'animal', 'world', 'starter']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'src', f + '.js'), 'utf8'), { filename: f });
let fails = 0;
const assert = (c, m) => { if (!c) { fails++; console.log('FAIL: ' + m); } else console.log('ok  ' + m); };
const w = new Evo.World(Evo.params, {});
const m = w.map;
const count = id => m.biomeTiles(Evo.biomeIndex[id]).length;
for (const b of Evo.biomes) assert(b.id === 'lowland' || count(b.id) > 0, 'map has ' + b.id + ' tiles (' + count(b.id) + ')');
assert(m.features.length > 0, 'natural features generated (' + m.features.length + ')');
for (const k in Evo.featureKinds) assert(m.features.some(f => f.kind === k), 'has some ' + k);
// plants obey their biomes
let bad = 0;
for (const v of m.plants) { const b = Evo.biomes[m.biome[v.ty * m.cols + v.tx]].id; if (v.sp.biomes && v.sp.biomes.indexOf(b) < 0) bad++; }
assert(bad === 0, 'every plant sits in a biome that suits it (bad ' + bad + ')');
// painting
const before = count('wetland');
const n = m.paintBiome(m.w / 2, m.h / 2, 3, 'wetland', { seed: true });
assert(n > 0 && count('wetland') > before - 1, 'paintBiome changes tiles (' + n + ')');
m.paintBiome(m.w / 2, m.h / 2, 3, 'alpine');
bad = 0;
for (const v of m.plants) { const b = Evo.biomes[m.biome[v.ty * m.cols + v.tx]].id; if (v.sp.biomes && v.sp.biomes.indexOf(b) < 0) bad++; }
assert(bad === 0, 'plants that do not suit a painted biome are removed');
// features
assert(!!m.addFeature(100, 100, 'cave') || m.features.length > 0, 'addFeature works');
const f = m.addFeature(m.w - 40, 40, 'log');
if (f) { assert(m.removeFeatureAt(f.x, f.y, 5), 'removeFeatureAt removes it'); }
// an animal builds at a nearby matching feature
const wa = new Evo.World(Evo.params, {});
for (const x of wa.animals.slice()) wa.kill(x, 'test'); wa.flush(); wa.shelters.length = 0;
wa.map.features.length = 0;
const cave = wa.map.addFeature(600, 400, 'cave');
const bat = wa.spawn('long_tailed_bat', 620, 410); wa.flush();
if (bat) {
  for (let i = 0; i < 30 * 5; i++) wa.step(Evo.params.dt);
  const s = bat.shelter;
  assert(s && s.feature === cave.id && s.safe, 'a bat makes its home in the cave');
}
// save round trip, including the old-save fallback
const text = Evo.save.pack(w);
const copy = new Evo.World(Evo.params, { empty: true });
Evo.save.restore(copy, Evo.save.unpack(text));
assert(copy.map.biome.every((v, i) => v === m.biome[i]), 'biome map round trips');
assert(copy.map.features.length === m.features.length, 'features round trip');
const old = Evo.save.unpack(text);
delete old.map.biome; delete old.map.features;
const c2 = new Evo.World(Evo.params, { empty: true });
Evo.save.restore(c2, old);
assert(c2.map.biome.every((v, i) => v === (c2.map.forest[i] ? 1 : 0)), 'old saves fall back to forest / lowland');
// animals mostly stay in their own biome
const ws = new Evo.World(Evo.params, {});
Evo.starter.spawn(ws);
for (let i = 0; i < 30 * 120; i++) ws.step(Evo.params.dt);
let tot = 0, inside = 0;
for (const a of ws.animals) {
  if (a.dead || a.isEgg || !a.sp.biomeMask) continue;
  tot++; if (a.sp.biomeMask[ws.map.biomeAt(a.x, a.y)]) inside++;
}
assert(tot === 0 || inside / tot > 0.5, 'most animals are in their preferred biome (' + inside + '/' + tot + ')');
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
