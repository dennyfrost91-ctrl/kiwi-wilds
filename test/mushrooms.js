// node test/mushrooms.js : several mushrooms share a tile, and eating one removes it (headless)
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = path.join(__dirname, '..', 'src');
globalThis.window = globalThis;
for (const f of ['params', 'genes', 'plants', 'species', 'facts', 'map']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'));
const Evo = globalThis.Evo;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok  ' : 'FAIL') + ' ' + m); if (!c) fails++; };
const m = new Evo.TileMap(Evo.params);
const id = 'fly_agaric', t = m.tile;
let n = 0; for (let k = 0; k < 6; k++) if (m.addPlant(5.5 * t, 5.5 * t, id)) n++;
ok(n === 4, 'a tile holds 4 mushrooms (got ' + n + ')');
ok(m.addPlant(5.5 * t, 5.5 * t, 'kawakawa') !== null, 'a normal plant can still grow on that tile');
const v = m.plants.find(p => p.sp.id === id && p.tx === 5 && p.ty === 5);
m.removePlant(v);
ok(m.addPlant(5.5 * t, 5.5 * t, id) !== null, 'room again after one is gone');
process.exit(fails ? 1 : 0);
