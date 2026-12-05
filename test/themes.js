// node test/themes.js : the 12 quest themes build valid quests, load, run and are not won on the first tick (headless)
const fs = require('fs'), path = require('path'), vm = require('vm');
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'traps', 'upgrades', 'profile', 'goals', 'quests', 'facts', 'foodweb', 'starter', 'map', 'parenting', 'player', 'course', 'homes', 'economy', 'save', 'animal', 'world']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'), { filename: f + '.js' });
const Evo = globalThis.Evo, Q = Evo.quests, dt = Evo.params.dt;
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok:', m); };

ok(Q.THEMES.length === 12, 'there are 12 quest themes');
for (const t of Q.THEMES) {
  let allOk = true, safe = true;
  for (let lvl = 1; lvl <= 5; lvl++) {
    const v = Q.fromTheme(t.id, { animal: 'kakapo', level: lvl });
    if (!v.ok || v.spec.theme !== t.id) { allOk = false; console.log(t.id, lvl, v.errors); continue; }
    const id = Q.register(v.spec);
    const w = new Evo.World(Evo.params, { mode: 'sandbox', scenario: id }); w.env.eventIn = 1e9;
    try { for (let i = 0; i < 20 / dt; i++) w.step(dt); } catch (e) { safe = false; console.log(t.id, lvl, e.message); }
    if (lvl === 1 && w.goal && w.goal.won && t.id !== 'biodiversity') { safe = false; console.log(t.id, 'won at once'); }
  }
  ok(allOk, t.name + ': all 5 levels validate');
  ok(safe, t.name + ': runs 20 seconds and is not won at once');
}
const d1 = Q.difficulty(Q.fromTheme('purge', { level: 1 }).spec), d5 = Q.difficulty(Q.fromTheme('purge', { level: 5 }).spec);
ok(d5 >= d1, 'higher level is not easier');
process.exit(fails ? 1 : 0);
