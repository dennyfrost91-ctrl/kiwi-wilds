// node test/zoo.js : zoo enclosures (buy, fence, confinement) and inventory (stash, place, sell), plus save round trip
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'goals', 'facts', 'map', 'parenting', 'homes', 'economy', 'animal', 'world', 'save']) {
  const p = path.join(src, f + '.js');
  if (fs.existsSync(p)) vm.runInThisContext(fs.readFileSync(p, 'utf8'), { filename: f + '.js' });
}
const Evo = globalThis.Evo, E = Evo.economy;
const assert = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('ok  ' + m); };
const dt = Evo.params.dt;

const w = new Evo.World(Evo.params, { mode: 'tycoon' });
const eco = w.eco;
assert(Array.isArray(eco.plots) && Array.isArray(eco.inv), 'fresh zoo has plots and inventory');
assert(E.start(w, 'brown_kiwi') && eco.plots.length === 1, 'start gives one enclosure');
const home = eco.plots[0], hr = E.plotRect(w, home);
assert(E.waterIn(w, home) >= 10, 'starter enclosure has water');
assert(w.animals.every(a => a.x > hr.x0 && a.x < hr.x1 && a.y > hr.y0 && a.y < hr.y1), 'starters are inside the enclosure');

// neighbouring plot
const cols = E.plotCols(w);
const nb = home % cols < cols - 1 ? home + 1 : home - 1, nr = E.plotRect(w, nb);
const inNb = { x: (nr.x0 + nr.x1) / 2, y: (nr.y0 + nr.y1) / 2 };
let r = E.buyAnimal(w, 'brown_kiwi', inNb.x, inNb.y);
assert(!r.ok && /enclosure/i.test(r.reason), 'cannot place in an unowned plot: ' + r.reason);
assert(!E.buyEnclosure(w, inNb.x, inNb.y).ok && eco.plots.length === 1, 'cannot afford an enclosure at $' + eco.money.toFixed(0));
eco.money = 1500;
r = E.buyEnclosure(w, inNb.x, inNb.y);
assert(r.ok && eco.plots.length === 2 && Math.abs(eco.money - (1500 - E.ENCLOSURE_PRICE)) < 1e-9 && eco.paid[1] === E.ENCLOSURE_PRICE, 'buying the second enclosure costs $' + E.ENCLOSURE_PRICE);
assert(E.waterIn(w, nb) >= 10, 'new enclosure got a pond');
assert(!E.buyEnclosure(w, inNb.x, inNb.y).ok && eco.money === 1500 - E.ENCLOSURE_PRICE, 'cannot buy the same plot twice');
const wet = p => w.map.isWaterAt(p.x, p.y);
const dry = E.randomPointIn(w, nb, 60);
assert(!wet(dry) && E.buyPlant(w, 'karaka', dry.x, dry.y).ok, 'can plant in the new enclosure');

// confinement: add animals to the new plot, run, and check nobody crosses a fence
w.env.eventIn = 1e9; // keep random events (disease, fire) out of the confinement check
const pend = [];
for (let i = 0; i < 4; i++) { const p = E.randomPointIn(w, nb, 60); const a = w.spawn('little_spotted_kiwi', p.x, p.y, { adult: true }); if (a) pend.push(a); }
const stoatSpot = E.randomPointIn(w, home, 60);
const ownStoat = w.spawn('stoat', stoatSpot.x, stoatSpot.y, { adult: true });
w.flush();
for (let i = 0; i < 30 * 600; i++) {
  w.step(dt);
  if (i % 30 === 0) for (const a of w.animals) {
    if (a.dead || a.isEgg || a.sp.group !== 'kiwi' && a !== ownStoat) continue; // event-spawned pests roam the wild
    const z = E.zoneAt(w, a.x, a.y);
    if (z !== home && z !== nb) { console.error('animal outside every enclosure', a.sp.id, a.x, a.y); process.exit(1); }
  }
}
const lsk = w.animals.filter(a => a.sp.id === 'little_spotted_kiwi' && !a.dead);
assert(lsk.length >= 4 && lsk.every(a => E.zoneAt(w, a.x, a.y) === nb), 'second enclosure animals stayed in it and the stoat next door did not reach them (' + lsk.length + ')');

// inventory (clear out the stoat and restock the home enclosure)
w.removeAll('stoat');
for (let i = 0; i < 3; i++) { const p = E.randomPointIn(w, home, 60); w.spawn('brown_kiwi', p.x, p.y, { adult: true }); }
w.flush();
const k = w.animals.find(a => a.sp.id === 'brown_kiwi' && !a.dead && !a.isEgg);
const g0 = JSON.stringify(k.genes), sex0 = k.sex, n0 = w.animals.length;
let s = E.stashAnimal(w, k); w.flush();
assert(s.ok && eco.inv.length === 1 && eco.inv[0].kind === 'animal' && w.animals.length === n0 - 1, 'removing an animal stores it');
const egg = w.animals.find(a => a.isEgg);
if (egg) assert(!E.stashAnimal(w, egg).ok, 'eggs are not stored');
const plant = w.map.plants[0], np0 = w.map.plants.length;
E.stashPlant(w, plant);
assert(eco.inv.length === 2 && w.map.plants.length === np0 - 1, 'removing a plant stores it');
assert(E.invCount(w, 'animal', 'brown_kiwi') === 1, 'inventory counts stacks');
const out = { x: nr.x1 + 5, y: nr.y1 + 5 };
r = E.placeFromInventory(w, 'animal', 'brown_kiwi', out.x, out.y);
assert(!r.ok && eco.inv.length === 2, 'cannot place outside an enclosure; item stays');
const spot = E.randomPointIn(w, nb, 60);
r = E.placeFromInventory(w, 'animal', 'brown_kiwi', spot.x, spot.y); w.flush();
const back = w.animals.find(a => a.sp.id === 'brown_kiwi' && Math.abs(a.x - spot.x) < 1 && Math.abs(a.y - spot.y) < 1);
assert(r.ok && back && JSON.stringify(back.genes) === g0 && back.sex === sex0 && eco.inv.length === 1, 'placing from inventory restores the same animal in another enclosure');
const m1 = eco.money, pid = plant.sp.id;
assert(E.sellInventory(w, 'plant', pid, false) === 1 && Math.abs(eco.money - m1 - E.sellValue('plant', pid)) < 1e-9 && eco.inv.length === 0, 'selling pays the sell rate');
assert(E.sellValue('animal', 'brown_kiwi') === Math.round(E.animalPrice('brown_kiwi') * E.SELL_RATE), 'animal sell value');
E.stashAnimal(w, back); E.stashAnimal(w, w.animals.find(a => a.sp.id === 'brown_kiwi' && !a.dead && !a.isEgg)); w.flush();
const m2 = eco.money;
assert(E.sellInventory(w, 'animal', 'brown_kiwi', true) === 2 && eco.money > m2, 'sell all');

// save round trip keeps enclosures and inventory
E.stashAnimal(w, w.animals.find(a => a.sp.id === 'little_spotted_kiwi' && !a.dead)); w.flush();
const data = Evo.save.unpack(Evo.save.pack(w));
const w2 = new Evo.World(Evo.params, { mode: 'tycoon' });
Evo.save.restore(w2, data);
assert(JSON.stringify(w2.eco.plots) === JSON.stringify(eco.plots) && w2.eco.inv.length === eco.inv.length && w2.eco.inv[0].genes && w2.eco.inv[0].kind === 'animal', 'save keeps plots and inventory');
for (let i = 0; i < 30 * 60; i++) w2.step(dt);
assert(w2.animals.every(a => a.dead || a.sp.group !== 'kiwi' || E.zoneAt(w2, a.x, a.y) >= 0), 'restored zoo keeps animals fenced');

// older saves have no plots: nothing is fenced and placement is free
delete data.eco.plots; delete data.eco.inv;
const w3 = new Evo.World(Evo.params, { mode: 'tycoon' });
Evo.save.restore(w3, data);
assert(w3.eco.plots.length === 0 && w3.eco.inv.length === 0 && E.placeCheck(w3, 100, 100).ok, 'old save migrates to an unfenced zoo');
console.log('ALL OK');
