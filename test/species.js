// node test/species.js [seconds] [runs] [speciesId] : each non-predator species alone (12 adults); runs survived + mean final pop
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'goals', 'map', 'parenting', 'homes', 'economy', 'animal', 'world']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'));
const Evo = globalThis.Evo;
const total = +(process.argv[2] || 1500), runs = +(process.argv[3] || 4), only = process.argv[4];
for (const id of Evo.speciesIds) {
  if ((only && !only.split(',').includes(id)) || (Evo.species[id].isPredator && !only)) continue;
  let alive = 0, sum = 0, births = 0;
  for (let r = 0; r < runs; r++) {
    const w = new Evo.World(Evo.params);
    w.removeAll('brown_kiwi'); w.flush();
    const c = w.map.randomLandPoint();
    for (let i = 0; i < 12; i++) {
      const p = w.map.nearestLand(c.x + (Math.random() - 0.5) * 120, c.y + (Math.random() - 0.5) * 120);
      w.spawn(id, p.x, p.y);
    }
    while (w.time < total) w.step(Evo.params.dt);
    const n = w.counts()[id];
    if (n > 0) alive++;
    sum += n; births += w.births[id];
  }
  console.log(id.padEnd(22), 'survived', alive + '/' + runs, 'mean final', (sum / runs).toFixed(0).padStart(4), 'mean births', (births / runs).toFixed(0));
}
