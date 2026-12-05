// node test/maps.js [seconds] : every map size generates forests and trees, runs, and survives a save/load round trip
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'goals', 'facts', 'map', 'parenting', 'homes', 'economy', 'animal', 'world', 'save']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'));
const Evo = globalThis.Evo;
const secs = +(process.argv[2] || 60);
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok: ' : 'FAIL: ') + m); if (!c) bad++; };
for (const id in Evo.sizes) {
  Evo.setSize(id);
  let t0 = Date.now();
  const w = new Evo.World(Evo.params);
  const gen = Date.now() - t0, m = w.map;
  let forest = 0;
  for (let i = 0; i < m.forest.length; i++) forest += m.forest[i];
  const trees = m.plants.filter(v => ({ tree: 1, conifer: 1, palm: 1 })[v.sp.shape]).length;
  const kinds = Object.keys(m.plantCount).filter(k => m.plantCount[k] > 0).length;
  console.log(id, m.cols + 'x' + m.rows, 'gen ' + gen + 'ms', 'forest ' + (100 * forest / m.forest.length).toFixed(1) + '%', 'plants ' + m.plants.length + '/' + Evo.params.maxPlants, 'trees ' + trees, 'kinds ' + kinds, 'kiwi ' + w.counts().brown_kiwi);
  ok(forest > m.forest.length * 0.05 && forest < m.forest.length * 0.5, id + ': sensible forest cover');
  ok(trees > m.plants.length * 0.3, id + ': mostly trees');
  ok(m.plants.length < Evo.params.maxPlants, id + ': under plant cap');
  t0 = Date.now();
  for (let i = 0; i < secs * 30; i++) w.step(Evo.params.dt);
  console.log('  ' + secs + 's sim took ' + (Date.now() - t0) + 'ms, plants ' + w.map.plants.length + ', kiwi ' + w.counts().brown_kiwi);
  ok(w.counts().brown_kiwi > 0, id + ': kiwi alive');
  const data = JSON.parse(Evo.save.pack(w));
  const w2 = new Evo.World(Evo.params, { mode: 'tycoon' });
  Evo.setSize('normal');
  w.sizeId = id;
  Evo.save.restore(w2, Object.assign({}, data, { mode: 'tycoon' }));
  ok(Evo.params.size === id && w2.map.cols === m.cols, id + ': restore adopts the saved map size');
  let f2 = 0;
  for (let i = 0; i < w2.map.forest.length; i++) f2 += w2.map.forest[i];
  ok(f2 === forest, id + ': forest saved');
  ok(w2.map.plants.length === w.map.plants.length, id + ': plants restored');
}
console.log(bad ? 'FAILURES: ' + bad : 'ALL OK');
process.exit(bad ? 1 : 0);
