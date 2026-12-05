// Headless smoke/tuning run: node test/headless.js [simSeconds] [species:count,...]
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'goals', 'map', 'parenting', 'homes', 'economy', 'animal', 'world']) {
  vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'), { filename: f + '.js' });
}
const Evo = globalThis.Evo;
const total = Number(process.argv[2] || 1200);
const extra = (process.argv[3] || '').split(',').filter(Boolean);

const w = new Evo.World(Evo.params);
for (const e of extra) {
  const [id, n] = e.split(':');
  for (let i = 0; i < Number(n); i++) {
    const p = w.map.randomLandPoint();
    w.spawn(id, p.x, p.y, { adult: true });
  }
}
const dt = Evo.params.dt;
const t0 = Date.now();
let nextReport = 0;
while (w.time < total) {
  w.step(dt);
  if (w.time >= nextReport) {
    nextReport += 120;
    const c = w.counts(), ts = w.traitStats();
    const k = ts[process.argv[4] || "brown_kiwi"];
    console.log(
      `t=${w.time.toFixed(0).padStart(5)} ` +
      Evo.groups.map(g => g.id + ':' + g.species.map(i => c[i]).join('/')).join(' ') +
      ` | plants:${w.map.plants.length} (${Evo.plantIds.map(i => w.map.plantCount[i]).join("/")})` +
      (k.n ? ` | kiwi vis=${k.vision.toFixed(0)} spd=${k.speed.toFixed(1)} size=${k.size.toFixed(2)} met=${k.metabolism.toFixed(2)} rep=${k.repro.toFixed(2)}` : '')
    );
  }
}
console.log('real ms', Date.now() - t0);
console.log('births', JSON.stringify(w.births));
console.log('deaths', JSON.stringify(w.deaths));
