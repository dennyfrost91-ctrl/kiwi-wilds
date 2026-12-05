// node test/predation.js : rabbits + a few predators only, reports hunt outcomes
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'goals', 'map', 'parenting', 'homes', 'economy', 'animal', 'world']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'));
const Evo = globalThis.Evo;
const w = new Evo.World(Evo.params);
for (const a of w.animals.concat(w.pending)) a.dead = true; w.flush();
const spec = (process.argv[2] || 'european_rabbit:40,stoat:4').split(',');
for (const e of spec) { const [id, n] = e.split(':'); for (let i = 0; i < +n; i++) { const p = w.map.randomLandPoint(); w.spawn(id, p.x, p.y); } }
let hunts = 0;
const orig = Evo.Animal.prototype.setTarget;
Evo.Animal.prototype.setTarget = function (s, t) { if (s === 'hunt' && this.state !== 'hunt') hunts++; return orig.call(this, s, t); };
const total = +(process.argv[3] || 900);
while (w.time < total) {
  w.step(Evo.params.dt);
  if (Math.round(w.time * 30) % (120 * 30) === 0) {
    const c = w.counts();
    console.log(`t=${w.time | 0}`, Evo.speciesIds.filter(i => c[i]).map(i => i + ':' + c[i]).join(' '), 'hunts', hunts);
  }
}
console.log(JSON.stringify(w.deaths));
