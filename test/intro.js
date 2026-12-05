// node test/intro.js [warmup] [after] : establish prey, then introduce predators (4 stoat, 2 ferret, 2 weasel, 3 cat)
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'goals', 'map', 'parenting', 'homes', 'economy', 'animal', 'world']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'));
const Evo = globalThis.Evo;
const w = new Evo.World(Evo.params);
const add = (id, n) => { for (let i = 0; i < n; i++) { const p = w.map.randomLandPoint(); w.spawn(id, p.x, p.y); } };
add('european_rabbit', 40); add('red_deer', 16); add('brushtail_possum', 16);
const warm = +(process.argv[2] || 900), after = +(process.argv[3] || 1500);
let intro = false;
while (w.time < warm + after) {
  w.step(Evo.params.dt);
  if (!intro && w.time >= warm) { intro = true; add('stoat', 4); add('ferret', 2); add('weasel', 2); add('feral_cat', 3); }
  if (Math.round(w.time * 30) % (150 * 30) === 0) {
    const c = w.counts();
    console.log('t=' + (w.time | 0), Evo.speciesIds.filter(i => c[i]).map(i => i + ':' + c[i]).join(' '));
  }
}
const pr=["stoat","ferret","weasel","feral_cat"]; for(const id of pr) console.log(id,"births",w.births[id],JSON.stringify(w.deaths[id]));
