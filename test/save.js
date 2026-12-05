// node test/save.js [seconds] : save/load round trip for the sandbox (all species) and the zoo
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'goals', 'facts', 'map', 'parenting', 'homes', 'economy', 'save', 'animal', 'world']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'), { filename: f + '.js' });
const Evo = globalThis.Evo, S = Evo.save, dt = Evo.params.dt;
const secs = +(process.argv[2] || 400);
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok:', m); };
const run = (w, s) => { for (let i = 0; i < s / dt; i++) w.step(dt); };

function roundTrip(label, w) {
  const text = S.pack(w);
  const copy = new Evo.World(Evo.params, { mode: w.mode, empty: true });
  S.restore(copy, S.unpack(text));
  ok(copy.animals.length === w.animals.length, label + ': animal count ' + w.animals.length + ' (' + (text.length / 1024).toFixed(0) + ' KB)');
  ok(copy.map.plants.length === w.map.plants.length, label + ': plant count ' + w.map.plants.length);
  ok(copy.shelters.length === w.shelters.length, label + ': shelters ' + w.shelters.length);
  ok(Math.abs(copy.time - w.time) < 0.01 && copy.mode === w.mode, label + ': time and mode');
  ok(!!copy.eco === !!w.eco && (!w.eco || Math.abs(copy.eco.money - w.eco.money) < 0.01), label + ': economy');
  const strip = s => s.replace(/"savedAt":\d+/, '');
  ok(strip(S.pack(copy)) === strip(text), label + ': re-saving gives identical data');
  ok(copy.history.length === w.history.length, label + ': history kept (' + w.history.length + ')');
  const withShelter = copy.animals.filter(a => a.shelter);
  ok(withShelter.every(a => copy.shelters.includes(a.shelter) && a.shelter.members.includes(a.id)), label + ': shelter links intact (' + withShelter.length + ')');
  ok(copy.animals.every(a => a.world === copy && a.sp === Evo.species[a.sp.id]), label + ': animals bound to world and species');
  const pl = copy.animals.filter(a => a.tgt && a.tgt.ref);
  ok(pl.every(a => copy.map.plants.includes(a.tgt.ref)), label + ': plant targets point at real plants (' + pl.length + ')');
  run(copy, 120);
  ok(true, label + ': restored world ran 120s, ' + copy.animals.length + ' animals');
  return copy;
}

// sandbox with every species so parenting, nests, hunts and shelters are all in play
const sb = new Evo.World(Evo.params);
for (const g of Evo.groups) for (const id of g.species) for (let i = 0; i < 2; i++) { const p = sb.map.randomLandPoint(); sb.spawn(id, p.x, p.y, { adult: true }); }
run(sb, secs);
roundTrip('sandbox', sb);

const ty = new Evo.World(Evo.params, { mode: 'tycoon' });
Evo.economy.start(ty, 'rowi');
run(ty, secs);
roundTrip('zoo', ty);

// an unstarted zoo saves too
const fresh = new Evo.World(Evo.params, { mode: 'tycoon' });
const f2 = new Evo.World(Evo.params, { mode: 'tycoon' });
S.restore(f2, S.unpack(S.pack(fresh)));
ok(f2.eco && !f2.eco.started, 'unstarted zoo round trip');
let bad = false;
try { S.restore(f2, { v: 99 }); } catch (e) { bad = true; }
ok(bad, 'rejects an incompatible save');
console.log(fails ? fails + ' FAILED' : 'ALL OK');
process.exit(fails ? 1 : 0);
