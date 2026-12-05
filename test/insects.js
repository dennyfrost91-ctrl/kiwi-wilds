// node test/insects.js [seconds] : insects appear while insect eaters live, stay capped, and stop arriving without eaters
const fs = require('fs'), path = require('path'), vm = require('vm');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'goals', 'facts', 'foodweb', 'map', 'parenting', 'homes', 'economy', 'animal', 'world', 'starter']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'src', f + '.js'), 'utf8'), { filename: f });
const Evo = globalThis.Evo;
const total = +(process.argv[2] || 900);
const assert = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('ok  ' + m); };
const ids = Evo.insectIds;
assert(ids.length >= 6 && ids.every(id => Evo.facts.animal(id).status === 'native'), 'there are several native insects (' + ids.length + ')');
assert(ids.every(id => !Evo.species[id].isPredator && !Evo.species[id].shelter), 'insects are not predators and need no home');
const eaters = Evo.speciesIds.filter(id => Evo.species[id].eatsBugs);
console.log('    insect eaters: ' + eaters.join(', '));
assert(eaters.includes('fantail') && eaters.includes('brown_kiwi') && !eaters.includes('stoat') && !eaters.includes('feral_cat'), 'small insect eaters eat insects, stoats and cats do not');
const bugs = w => ids.reduce((n, id) => n + w.bySpecies[id].length, 0);
const run = (w, secs, f) => { const end = w.time + secs; while (w.time < end) { w.step(Evo.params.dt); if (f) f(); } };

// no eaters: no insects
let w = new Evo.World(Evo.params, {});
w.removeAll('brown_kiwi'); w.flush();
w.spawn('brushtail_possum', 300, 300, { adult: true }); w.flush();
run(w, 60);
assert(bugs(w) === 0 && w.bugTarget() === 0, 'no insect eaters: no insects spawn');

// eaters: insects arrive and stay under the target
w = new Evo.World(Evo.params, {});
w.removeAll('brown_kiwi'); w.flush();
for (let i = 0; i < 8; i++) w.spawn('fantail', 200 + i * 30, 300, { adult: true });
for (let i = 0; i < 4; i++) w.spawn('robin', 200 + i * 30, 400, { adult: true });
w.flush();
const target0 = w.bugTarget();
let peak = 0, over = 0;
run(w, total, () => { const b = bugs(w); peak = Math.max(peak, b); if (b > w.bugTarget() + 4) over++; });
const kinds = ids.filter(id => w.births[id] > 0).length;
console.log('    target ' + target0 + ', peak ' + peak + ', now ' + bugs(w) + ', kinds seen ' + kinds + ', eaters ' + w.counts().fantail);
assert(peak > 0, 'insects appear automatically');
assert(peak <= w.p.maxAnimals * 0.12, 'never above the share of the animal cap');
assert(over < 5, 'insects stay near the target');
assert(kinds >= 3, 'several kinds of insect turn up');
assert(w.counts().fantail > 0, 'the insect eaters live on');

// eaters die out: insects stop arriving and fade away
for (const a of w.animals) if (a.sp.eatsBugs) w.removeAnimal(a);
w.flush();
run(w, 400);
assert(w.bugTarget() === 0 && bugs(w) <= 2, 'with no eaters left the insects die away (' + bugs(w) + ')');
console.log('all insect checks passed');
