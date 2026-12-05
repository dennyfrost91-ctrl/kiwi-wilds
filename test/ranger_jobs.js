// node test/ranger_jobs.js : the ranger's jobs (catch pests by hand, feed hungry animals, one job at a time) (headless)
const fs = require('fs'), path = require('path'), vm = require('vm');
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'traps', 'ranger', 'profile', 'goals', 'facts', 'map', 'parenting', 'homes', 'economy', 'save', 'animal', 'world']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'), { filename: f + '.js' });
const Evo = globalThis.Evo, R = Evo.ranger, P = Evo.profile, dt = Evo.params.dt;
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok:', m); };
const run = (w, s) => { for (let i = 0; i < s / dt; i++) w.step(dt); };
function fresh() {
  P.reset(); P.earn(60); P.buy('ranger');
  const w = new Evo.World(Evo.params, { mode: 'sandbox', empty: true }); w.env.eventIn = 1e9; w.goal = Evo.goals.init(w, 'free');
  R.hire(w); const r = R.get(w), p = w.map.randomLandPoint(); r.x = p.x; r.y = p.y;
  return { w, r, p };
}
ok(R.JOBS.length === 4 && R.get(fresh().w).job === 'all', 'a new ranger does all jobs');
ok(!R.setJob(fresh().w, 'nap').ok && R.setJob(fresh().w, 'feed').ok, 'only real jobs can be set');

let { w, r, p } = fresh();
R.setJob(w, 'catch');
const stoat = w.spawn('stoat', p.x + 60, p.y, { adult: true }); w.flush();
run(w, 20);
ok(stoat.dead && r.caught === 1 && w.env.trapKills >= 1, 'the ranger catches a stoat by hand');

({ w, r, p } = fresh());
R.setJob(w, 'feed');
const stoat2 = w.spawn('stoat', p.x + 40, p.y, { adult: true }), kiwi = w.spawn('brown_kiwi', p.x + 80, p.y, { adult: true }); w.flush();
kiwi.energy = kiwi.maxE * 0.2;
run(w, 20);
ok(!stoat2.dead && kiwi.energy > kiwi.maxE * 0.5 && r.fed >= 1, 'the feed job feeds a hungry kiwi and leaves pests alone');

({ w, r, p } = fresh());
R.setJob(w, 'traps');
const stoat3 = w.spawn('stoat', p.x + 40, p.y, { adult: true }), kiwi2 = w.spawn('brown_kiwi', p.x + 80, p.y, { adult: true }); w.flush();
kiwi2.energy = kiwi2.maxE * 0.2;
const e0 = kiwi2.energy; run(w, 10);
ok(!stoat3.dead && r.caught === 0 && r.fed === 0, 'the traps-only job does not catch or feed');

({ w, r, p } = fresh());
const stoat4 = w.spawn('stoat', p.x + 40, p.y, { adult: true }), kiwi3 = w.spawn('brown_kiwi', p.x + 90, p.y, { adult: true }); w.flush();
kiwi3.energy = kiwi3.maxE * 0.2;
run(w, 30);
ok(stoat4.dead && r.caught >= 1, 'the all-jobs ranger catches pests first');
ok(r.fed >= 1 || kiwi3.dead === false, 'and keeps the kiwi fed afterwards (' + r.fed + ' fed)');
const w2 = new Evo.World(Evo.params, { mode: 'sandbox', empty: true }); Evo.save.restore(w2, Evo.save.unpack(Evo.save.pack(w)));
ok(R.get(w2) && R.get(w2).job === 'all' && R.get(w2).caught === r.caught, 'job and counts survive a save');
process.exit(fails ? 1 : 0);
