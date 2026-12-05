// node test/decompose.js : dead animals sometimes grow decomposer fungi (headless)
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'goals', 'map', 'parenting', 'homes', 'economy', 'animal', 'world']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'));
const Evo = globalThis.Evo;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok  ' : 'FAIL') + ' ' + m); if (!c) fails++; };
const w = new Evo.World(Evo.params);
w.removeAll('brown_kiwi');
ok(Evo.decomposers.length >= 4, 'there are several decomposer fungi');
ok(Evo.plantGroups.filter(g => ['capfungi', 'brackets', 'puffballs', 'cups'].includes(g.id)).length === 4, 'fungi have 4 groups');
const before = w.map.plants.filter(v => Evo.decomposers.includes(v.sp.id)).length;
const c = w.map.randomLandPoint();
for (let i = 0; i < 40; i++) { const a = w.spawn('european_rabbit', c.x, c.y); w.flush(); w.kill(a, 'old'); }
const after = w.map.plants.filter(v => Evo.decomposers.includes(v.sp.id)).length;
ok(after > before, 'bodies grew decomposer fungi (' + before + ' -> ' + after + ')');
process.exit(fails ? 1 : 0);
