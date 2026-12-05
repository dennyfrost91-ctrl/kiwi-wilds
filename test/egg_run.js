// node test/egg_run.js : Egg run = carry the egg to the nest while hunters chase you (headless)
const fs = require('fs'), path = require('path'), vm = require('vm');
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'traps', 'upgrades', 'profile', 'goals', 'quests', 'facts', 'foodweb', 'starter', 'map', 'parenting', 'player', 'course', 'homes', 'economy', 'save', 'animal', 'world']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'), { filename: f + '.js' });
const Evo = globalThis.Evo, Q = Evo.quests, dt = Evo.params.dt;
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok:', m); };
const v = Q.fromTheme('egg', { animal: 'brown_kiwi', level: 2 });
ok(v.ok && v.spec.kind === 'race' && v.spec.course.carry && v.spec.course.hunters === 3 && v.spec.course.rivals === 0, 'egg theme is a carry race with 3 hunters at level 2');
const id = Q.register(v.spec);
const w = new Evo.World(Evo.params, { mode: 'sandbox', scenario: id }); w.env.eventIn = 1e9; w.flush();
const hunters = w.animals.filter(a => a.hunter);
ok(hunters.length === 3 && hunters.every(a => a.sp.carnivore !== false), 'three hunters spawned');
ok(w.goal.course.carry && w.goal.course.pts.length === 2, 'course has an egg spot and a nest');
const me = w.animals.find(a => a.sp.id === 'brown_kiwi' && !a.hunter);
for (let i = 0; i < 20 / dt; i++) w.step(dt);
ok(w.goal.status === 'active' || w.goal.status === 'lost' || w.goal.status === 'won', 'it runs for 20 seconds without errors (status ' + w.goal.status + ')');
// carry the egg by hand: teleport to the egg, then the nest
w.goal.go = 0;
const [p0, p1] = w.goal.course.pts;
if (me && !me.dead) { me.x = p0.x; me.y = p0.y; for (let i = 0; i < 3; i++) w.step(dt); ok(w.goal.cp >= 1, 'touching the egg spot picks it up'); me.x = p1.x; me.y = p1.y; for (let i = 0; i < 3; i++) w.step(dt); ok(w.goal.status === 'won' || w.goal.cp >= 2 || w.goal.status === 'lost', 'reaching the nest finishes the run'); }
else ok(w.goal.status === 'lost', 'being eaten loses the run');
process.exit(fails ? 1 : 0);
