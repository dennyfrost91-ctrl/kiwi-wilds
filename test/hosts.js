// node test/hosts.js : host-bound fungi only grow near what they need (headless)
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'goals', 'map', 'parenting', 'homes', 'economy', 'animal', 'world']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'));
const Evo = globalThis.Evo;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok  ' : 'FAIL') + ' ' + m); if (!c) fails++; };
const w = new Evo.World(Evo.params), m = w.map;
for (const v of m.plants.slice()) m.removePlant(v);
m.features.length = 0;
let c; for (let i = 0; i < 200; i++) { c = m.randomLandPoint(); if (m.biome[m.idx(...m.tileOf(c.x, c.y))] >= 0) break; }
m.biome.fill(1); m.water.fill(0); m.waterDist.fill(0);
const bf = Evo.plants.bracket_fungus, wo = Evo.plants.wood_ear;
ok(!m.habitatOk(bf, c.x, c.y), 'bracket fungus cannot grow on bare ground');
m.addPlant(c.x + m.tile, c.y, 'red_beech');
ok(m.habitatOk(bf, c.x, c.y), 'bracket fungus can grow near a tree');
ok(!m.habitatOk(wo, c.x, c.y), 'wood ear needs a log, a tree is not enough');
m.addFeature(c.x + 10, c.y + 10, 'log');
ok(m.habitatOk(wo, c.x, c.y), 'wood ear grows near a rotting log');
process.exit(fails ? 1 : 0);
