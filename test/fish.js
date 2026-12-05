// node test/fish.js [seconds] : native fish stay in water, eat, breed and survive; hunters can catch them
const fs = require('fs'), path = require('path'), vm = require('vm');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'goals', 'facts', 'foodweb', 'map', 'parenting', 'homes', 'economy', 'animal', 'world']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'src', f + '.js'), 'utf8'), { filename: f });
const Evo = globalThis.Evo;
const total = +(process.argv[2] || 900);
const assert = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('ok  ' + m); };
const fish = Evo.groups.find(g => g.id === 'fish').species;
assert(fish.length >= 6 && fish.every(id => Evo.facts.animal(id).status === 'native'), 'there are several native fish (' + fish.length + ')');
assert(fish.every(id => Evo.species[id].aquatic && !Evo.species[id].shelter && Evo.species[id].diet.length), 'fish are aquatic, homeless and have a diet');

const bigLake = w => {
  // centre of the largest lake: the water tile with the most water around it
  const m = w.map; let best = null, bs = -1;
  for (let k = 0; k < 400; k++) {
    const p = m.randomWaterPoint(); if (!p) continue;
    let s = 0; for (let dx = -4; dx <= 4; dx++) for (let dy = -4; dy <= 4; dy++) if (m.inLake(p.x + dx * 20, p.y + dy * 20)) s++;
    if (s > bs) { bs = s; best = p; }
  }
  return best;
};

for (const id of fish.filter(i => !Evo.species[i].isPredator)) {
  const w = new Evo.World(Evo.params, {});
  w.removeAll('brown_kiwi'); w.flush();
  const c = bigLake(w);
  for (let i = 0; i < 12; i++) w.spawn(id, c.x + (Math.random() - 0.5) * 60, c.y + (Math.random() - 0.5) * 60, { adult: true });
  w.flush();
  assert(w.counts()[id] === 12, id + ': 12 placed');
  let dry = 0, drank = 0;
  while (w.time < total) {
    w.step(Evo.params.dt);
    for (const a of w.animals) { if (a.sp.id === id) { if (!w.map.inLake(a.x, a.y)) dry++; if (a.thirst > 0) drank++; } }
  }
  const n = w.counts()[id];
  assert(dry === 0, id + ': never leaves the water');
  assert(drank === 0, id + ': never thirsty');
  console.log('    ' + id + ' final ' + n + ', births ' + w.births[id]);
  assert(n > 0 && w.births[id] > 0, id + ': survives and breeds');
}

// land animals cannot walk into a lake, and a kingfisher / eel can eat a fish
{
  const w = new Evo.World(Evo.params, {});
  w.removeAll('brown_kiwi'); w.flush();
  const c = bigLake(w);
  for (let i = 0; i < 20; i++) w.spawn('common_bully', c.x + (Math.random() - 0.5) * 50, c.y + (Math.random() - 0.5) * 50, { adult: true });
  for (let i = 0; i < 2; i++) w.spawn('longfin_eel', c.x, c.y, { adult: true });
  w.flush();
  while (w.time < 400) w.step(Evo.params.dt);
  const eaten = w.deaths.common_bully.eaten || 0;
  assert(eaten > 0, 'eels eat fish (' + eaten + ' eaten)');
  const e = w.animals.filter(a => a.sp.id === 'longfin_eel');
  assert(e.every(a => w.map.inLake(a.x, a.y)), 'eels stay in the water');
}
{
  const w = new Evo.World(Evo.params, {});
  w.removeAll('brown_kiwi'); w.flush();
  const c = bigLake(w);
  for (let i = 0; i < 20; i++) w.spawn('inanga', c.x + (Math.random() - 0.5) * 50, c.y + (Math.random() - 0.5) * 50, { adult: true });
  for (let i = 0; i < 3; i++) w.spawn('kotare', c.x, c.y, { adult: true });
  w.flush();
  while (w.time < 400) w.step(Evo.params.dt);
  assert((w.deaths.inanga.eaten || 0) > 0, 'kingfishers catch fish (' + w.deaths.inanga.eaten + ' eaten)');
}
// dropping a fish on dry land puts it in the nearest water; a drained lake strands fish
{
  const w = new Evo.World(Evo.params, {});
  w.removeAll('brown_kiwi'); w.flush();
  const l = w.map.randomLandPoint();
  const a = w.spawn('koaro', l.x, l.y, { adult: true });
  assert(a && w.map.inLake(a.x, a.y), 'a fish placed on land goes into the nearest water');
}
console.log('ALL OK');
