// node test/goals.js [scenario] [seconds]: runs a scenario headless, optionally dropping 1080 on the pests; prints progress
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'goals', 'facts', 'foodweb', 'starter', 'map', 'parenting', 'homes', 'economy', 'animal', 'world'])
  vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'), { filename: f + '.js' });
const Evo = globalThis.Evo, id = process.argv[2] || 'kakapo', total = Number(process.argv[3] || 600), drop = process.argv[4] === 'drop';
const w = new Evo.World(Evo.params, {});
w.reset({ scenario: id });
const dt = Evo.params.dt, t0 = Date.now();
let next = 0, dropAt = 20;
function bestSpot() {
  const pests = w.animals.filter(a => !a.dead && Evo.goals.PESTS.has(a.sp.id));
  let best = null, bn = -1;
  const r = 0.18 * Math.sqrt(w.map.w * w.map.h);
  for (let i = 0; i < 25 && pests.length; i++) {
    const p = pests[Math.floor(Math.random() * pests.length)];
    let n = 0;
    for (const q of pests) if (Math.hypot(q.x - p.x, q.y - p.y) < r) n++;
    if (n > bn) { bn = n; best = { x: p.x, y: p.y }; }
  }
  return best || w.map.randomLandPoint();
}
console.log(id, 'goal', JSON.stringify({ s: w.goal.status, drops: w.goal.drops, s0: w.goal.s0 }), 'animals', w.animals.length);
while (w.time < total && w.goal.status === 'active') {
  w.step(dt);
  if (drop && w.time >= dropAt) { dropAt += 300; const r = Evo.events.trigger(w, 'poison', bestSpot()); console.log('  drop', r.ok, 'left', w.goal.drops); }
  if (w.time >= next) { next += 120; console.log('t=' + Math.round(w.time), w.goal.status, 'score', w.goal.score, w.goal.lines.map(l => l.text).join(' | '), 'animals', w.animals.length); }
}
console.log('end', w.goal.status, 'score', w.goal.score, 'at', Math.round(w.time), 'ms', Date.now() - t0);
console.log(w.env.log.slice(-6).map(l => l.text).join(' | '));
