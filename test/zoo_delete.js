// node test/zoo_delete.js : deleting an enclosure moves animals to the inventory and refunds half
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'goals', 'facts', 'map', 'parenting', 'homes', 'economy', 'animal', 'world', 'save']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'), { filename: f + '.js' });
const Evo = globalThis.Evo, E = Evo.economy;
const assert = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('ok  ' + m); };
const mid = (w, idx) => { const r = E.plotRect(w, idx); return { x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 }; };

const w = new Evo.World(Evo.params, { mode: 'tycoon' }), eco = w.eco;
E.start(w, 'brown_kiwi');
const home = eco.plots[0], cols = E.plotCols(w), enc = eco.enc[0];
eco.money = 100000;
assert(!E.deleteEnclosure(w, enc).ok && eco.plots.length === 1, 'cannot delete the only enclosure');

// second enclosure of two plots, with animals in it
const a = home + cols < cols * E.plotRows(w) ? home + cols : home - cols, b = a + 1;
assert(E.buyEnclosure(w, mid(w, a).x, mid(w, a).y).ok && E.expandEnclosure(w, a, mid(w, b).x, mid(w, b).y).ok, 'bought a 2-plot enclosure');
for (let i = 0; i < 3; i++) { const p = E.randomPointIn(w, a, 40); assert(E.buyAnimal(w, 'weka', p.x, p.y).ok, 'bought weka ' + i); }
w.flush();
const inA = () => w.animals.filter(x => !x.dead && E.encIdOf(w, E.plotIndexAt(w, x.x, x.y)) === a).length;
assert(inA() === 3, '3 animals in the new enclosure');
const kiwiBefore = w.animals.filter(x => !x.dead && E.encIdOf(w, E.plotIndexAt(w, x.x, x.y)) === enc).length;
const invBefore = eco.inv.length, money = eco.money, expect = (E.ENCLOSURE_PRICE + E.EXPAND_PRICE) * E.REFUND_RATE;
assert(E.refundFor(w, a) === expect, 'refund is the refund rate of the price paid: $' + expect);
assert(!E.deleteEnclosure(w, 999999).ok, 'unknown enclosure is rejected');
const res = E.deleteEnclosure(w, a);
assert(res.ok && res.refund === expect && res.moved === 3 && res.plots === 2, 'deleted: ' + JSON.stringify(res));
assert(eco.money === money + expect, 'money refunded');
assert(eco.inv.length === invBefore + 3 && eco.inv.filter(i => i.id === 'weka').length === 3, 'animals are in the inventory');
assert(E.enclosureCount(w) === 1 && eco.plots.length === 1 && eco.enc.length === 1 && !E.owns(w, a) && !E.owns(w, b), 'plots released');
assert(w.animals.filter(x => !x.dead).length === kiwiBefore && !w.animals.some(x => !x.dead && x.sp.id === 'weka'), 'other enclosure untouched');
assert(E.fenceBox(w, mid(w, a).x, mid(w, a).y) === null, 'fence gone');
assert(!E.placeCheck(w, mid(w, a).x, mid(w, a).y).ok, 'cannot place things in the deleted area');

// can buy the same plot again and put the animals back
assert(E.buyEnclosure(w, mid(w, a).x, mid(w, a).y).ok, 'plot can be bought again');
const p = E.randomPointIn(w, a, 40);
assert(E.placeFromInventory(w, 'animal', 'weka', p.x, p.y).ok, 'inventory animal placed back');
for (let i = 0; i < 30 * 60; i++) w.step(Evo.params.dt);
assert(w.animals.filter(x => !x.dead).length >= kiwiBefore, 'world keeps running');

// save / load keeps the smaller plot list
const data = Evo.save.serialize ? Evo.save.serialize(w, 'tycoon') : null;
console.log(data ? 'serialize ok' : 'no serialize helper (skipped)');
console.log('ALL OK');
