// node test/homes_build.js : animals build their own homes instead of getting them at spawn
const fs = require('fs'), path = require('path'), vm = require('vm');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'goals', 'facts', 'foodweb', 'map', 'parenting', 'homes', 'economy', 'animal', 'world', 'starter']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'src', f + '.js'), 'utf8'), { filename: f });
const assert = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('ok  ' + m); };
const w = new Evo.World(Evo.params, {});
for (const x of w.animals.slice()) w.kill(x, 'test'); w.flush(); w.shelters.length = 0;
const sp = Evo.species.brown_kiwi;
const a = w.spawn(sp.id, 600, 600);
w.flush();
assert(a && !a.shelter && w.shelters.length === 0, 'no home exists the moment an animal spawns');
for (let i = 0; i < 30 * 3; i++) w.step(Evo.params.dt);
assert(a.shelter && w.shelters.length >= 1, 'it starts building one');
assert(!Evo.homes.built(a.shelter) || a.shelter.progress >= 1, 'the new home is not instantly finished');
assert(a.state === 'buildHome' || Evo.homes.built(a.shelter), 'it is in the building state while working');
let sawProgress = false;
for (let i = 0; i < 30 * 60 && !Evo.homes.built(a.shelter); i++) { w.step(Evo.params.dt); if (a.shelter.progress > 0.1 && a.shelter.progress < 0.9) sawProgress = true; }
assert(Evo.homes.built(a.shelter), 'the home gets finished (' + a.shelter.kind + ')');
assert(sawProgress, 'progress rises gradually');
assert(Evo.homes.ensure(a) === a.shelter, 'once finished it is usable');
assert(!Evo.homes.hidden(a) || a.state === 'rest', 'only a sleeper is hidden');
// others do not move into an unfinished home
const half = Evo.homes.createBuilt(a, sp.shelter); half.progress = 0.3; half.x = a.x + 5; half.y = a.y + 5; Evo.homes.leave(a);
const b = w.spawn(sp.id, a.x + 8, a.y + 8); w.flush();
const got = Evo.homes.ensure(b);
assert(got !== half, 'an unfinished home is not joined');
// old saves without progress count as built
assert(Evo.homes.built({ kind: 'burrow' }), 'homes with no progress field count as built');
// homes are sized to fit their biggest adult
const big = w.spawn('great_spotted_kiwi', 900, 900), small = w.spawn('little_spotted_kiwi', 940, 900); w.flush();
const hb = Evo.homes.createBuilt(big, big.sp.shelter), hs = Evo.homes.createBuilt(small, small.sp.shelter);
assert(hb.fit > hs.fit && hb.fit >= big.sp.radius * big.genes.size - 1e-9, 'a bigger animal gets a bigger home (' + hb.fit.toFixed(1) + ' vs ' + hs.fit.toFixed(1) + ')');
