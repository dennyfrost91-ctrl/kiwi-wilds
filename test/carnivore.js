// node test/carnivore.js : carnivorous plants trap insects, digest slowly, then reopen (headless)
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'goals', 'map', 'parenting', 'homes', 'economy', 'animal', 'world']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'));
const Evo = globalThis.Evo;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok  ' : 'FAIL') + ' ' + m); if (!c) fails++; };
const w = new Evo.World(Evo.params);
w.removeAll('brown_kiwi');
let c, v = null;
while (!v) { c = w.map.randomLandPoint(); v = w.map.addPlant(c.x, c.y, 'sundew'); }
const bug = w.spawn('cicada', v.x + 2, v.y), far = w.spawn('cicada', c.x + 300, c.y);
w.flush();
w.tickTraps(0.1);
ok(bug.dead && v.digest > 0, 'the sundew caught the insect and is digesting');
ok(!far.dead, 'an insect far away is safe');
const bird = w.spawn('fantail', c.x + 1, c.y); w.flush(); const before = bird.dead;
w.tickTraps(0.1);
ok(!bird.dead, 'a digesting plant ignores other animals');
const wasp = w.spawn('german_wasp', v.x + 1, v.y); w.flush(); v.digest = 0; w.tickTraps(0.1);
ok(wasp.dead, 'wasps get caught too');
const f0 = v.fruit; w.tickTraps(25);
ok(v.digest === 0 && v.fruit > f0, 'it finishes digesting and gains energy');
process.exit(fails ? 1 : 0);
