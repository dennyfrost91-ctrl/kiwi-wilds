// node test/ecosystems.js : the Add ecosystem tool (5 ecosystems), alone and through the server
const fs = require('fs'), path = require('path'), vm = require('vm');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'goals', 'facts', 'foodweb', 'map', 'parenting', 'homes', 'economy', 'animal', 'world', 'ecosystems']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'src', f + '.js'), 'utf8'), { filename: f });
const Evo = globalThis.Evo;
const assert = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('ok  ' + m); };
const L = Evo.ecosystems.list;
assert(L.length === 5, 'there are 5 ecosystems');
assert(L.every(e => Evo.biomeIndex[e.biome] !== undefined && Object.keys(e.animals).every(id => Evo.species[id])), 'every ecosystem uses real biomes and animals');
for (const e of L) {
  const w = new Evo.World(Evo.params, {});
  const x = w.map.w / 2, y = w.map.h / 2, before = w.animals.length + w.pending.length;
  const r = Evo.ecosystems.place(w, e.id, x, y);
  const kinds = new Set(w.animals.concat(w.pending).slice(before).map(a => a.sp.id));
  assert(r.ok && r.added >= 15 && kinds.size >= 6, e.name + ': adds ' + r.added + ' animals of ' + kinds.size + ' kinds');
  let painted = 0;
  for (let dy = -60; dy <= 60; dy += 12) for (let dx = -60; dx <= 60; dx += 12) if (w.map.biomeAt(x + dx, y + dy) === Evo.biomeIndex[e.biome]) painted++;
  assert(painted >= 10, e.name + ': the land around becomes its biome');
}
const w2 = new Evo.World(Evo.params, {});
assert(!Evo.ecosystems.place(w2, 'nope', 10, 10).ok, 'an unknown ecosystem is refused');
w2.p = Object.assign({}, w2.p, { maxAnimals: 1 });
assert(!Evo.ecosystems.place(w2, 'native', 100, 100).ok, 'a full world refuses more animals');
const { loadGame, applyAct } = require('../server/room.js');
const sw = new (loadGame().World)(loadGame().params, {}), sn = sw.animals.length + sw.pending.length;
assert(applyAct(sw, { tool: 'ecosystem', id: 'invasive', x: 800, y: 600 }).ok && sw.animals.length + sw.pending.length > sn + 10, 'the server can place an ecosystem for online players');
console.log('all ecosystem tests passed');
