// node test/ecosystem.js [seconds] [perSpecies] [predatorEvery]: all species together; prints populations, then per-species births/deaths
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'goals', 'map', 'parenting', 'homes', 'economy', 'animal', 'world']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'));
const Evo = globalThis.Evo;
if (process.env.NOHOME) { Evo.homes.restTime = () => false; for (const s of Object.values(Evo.species)) s.shelter = null; }
const total = +(process.argv[2] || 1800), n = +(process.argv[3] || 10);
const w = new Evo.World(Evo.params);
w.removeAll('brown_kiwi');
const t0 = Date.now();
for (const id of Evo.speciesIds) {
  const sp = Evo.species[id];
  const k = sp.isPredator ? Math.max(2, Math.round(n / 4)) : n;
  const c = w.map.randomLandPoint();
  for (let i = 0; i < k; i++) { const p = w.map.nearestLand(c.x + (Math.random() - 0.5) * 300, c.y + (Math.random() - 0.5) * 300); w.spawn(id, p.x, p.y); }
}
let next = 0;
while (w.time < total) {
  w.step(Evo.params.dt);
  if (w.time >= next) {
    next += 300;
    const c = w.counts();
    console.log('t=' + (w.time | 0), 'total', w.animals.length, 'plants', Object.values(w.map.plantCount).join('/'), Evo.speciesIds.filter(i => c[i]).map(i => i + ':' + c[i]).join(' '));
  }
}
const c = w.counts();
console.log('ms', Date.now() - t0);
console.log('EXTINCT:', Evo.speciesIds.filter(i => !c[i]).join(', ') || 'none');
