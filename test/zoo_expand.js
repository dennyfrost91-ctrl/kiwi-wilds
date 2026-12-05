// node test/zoo_expand.js : expanding enclosures (joined plots), unlimited enclosures (map grows), save of a grown map
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'goals', 'facts', 'map', 'parenting', 'homes', 'economy', 'animal', 'world', 'save']) {
  const p = path.join(src, f + '.js');
  if (fs.existsSync(p)) vm.runInThisContext(fs.readFileSync(p, 'utf8'), { filename: f + '.js' });
}
const Evo = globalThis.Evo, E = Evo.economy;
const assert = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('ok  ' + m); };
const dt = Evo.params.dt;
const mid = (w, idx) => { const r = E.plotRect(w, idx); return { x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 }; };

const w = new Evo.World(Evo.params, { mode: 'tycoon' });
const eco = w.eco;
E.start(w, 'brown_kiwi');
const home = eco.plots[0], cols = E.plotCols(w), enc = eco.enc[0];
assert(eco.enc.length === 1 && enc === home, 'enclosure id is its founding plot');
eco.money = 100000;

// pick a horizontal neighbour and a diagonal one
const side = home % cols < cols - 1 ? home + 1 : home - 1, diag = side + cols;
const homeMid = mid(w, home), sideMid = mid(w, side), diagMid = mid(w, diag);
assert(!E.expandEnclosure(w, enc, diagMid.x, diagMid.y).ok, 'a diagonal plot cannot be added');
assert(!E.expandEnclosure(w, enc, homeMid.x, homeMid.y).ok, 'cannot expand into an owned plot');
const m0 = eco.money;
const r = E.expandEnclosure(w, enc, sideMid.x, sideMid.y);
assert(r.ok && Math.abs(m0 - eco.money - E.EXPAND_PRICE) < 1e-9 && eco.paid[1] === E.EXPAND_PRICE, 'expanding costs $' + E.EXPAND_PRICE);
assert(eco.plots.length === 2 && E.enclosureCount(w) === 1 && E.zoneAt(w, homeMid.x, homeMid.y) === E.zoneAt(w, sideMid.x, sideMid.y), 'the two plots are one enclosure');
eco.money = 100;
assert(!E.expandEnclosure(w, enc, diagMid.x, diagMid.y).ok && !E.expandEnclosure(w, enc, mid(w, home + cols).x, mid(w, home + cols).y).ok, 'cannot afford to expand at $100');
eco.money = 100000;

// the shared border is open, the outer edge is fenced
const b = E.fenceBox(w, homeMid.x, homeMid.y);
const seam = Math.max(E.plotRect(w, home).x0, E.plotRect(w, side).x0);
const outer = home < side ? E.plotRect(w, side).x1 : E.plotRect(w, side).x0;
assert(b.has(seam, homeMid.y) && b.has(seam - 3, homeMid.y) && b.has(seam + 3, homeMid.y), 'no fence along the join');
assert(!b.has(outer + (home < side ? -2 : 2), homeMid.y) && !b.has(outer + (home < side ? 20 : -20), homeMid.y), 'fence on the far edge');
assert(b.has(sideMid.x, sideMid.y) && b.has(homeMid.x, homeMid.y), 'both plots are walkable');

// animals roam both plots and stay inside
for (const a of w.animals) a.energy = a.maxE;
let visited = false;
for (let i = 0; i < 30 * 1800 && !(visited && i >= 30 * 600); i++) { w.step(dt); if (i % 600 === 0) for (const a of w.animals) a.energy = a.maxE; if (i % 15 === 0 && w.animals.some(a => !a.dead && E.plotIndexAt(w, a.x, a.y) === side)) visited = true; }
const kiwi = w.animals.filter(a => !a.dead && a.sp.group === 'kiwi');
assert(kiwi.length >= 3 && kiwi.every(a => E.fenceBox(w, a.x, a.y) && E.fenceBox(w, a.x, a.y).has(a.x, a.y)), 'animals stayed inside the joined enclosure (' + kiwi.length + ')');
assert(visited, 'animals wander into the added plot');

// a separate neighbouring enclosure keeps its own fence
const other = home + cols < E.plotCols(w) * E.plotRows(w) ? home + cols : home - cols;
const om = mid(w, other);
assert(E.buyEnclosure(w, om.x, om.y).ok && E.enclosureCount(w) === 2 && E.zoneAt(w, om.x, om.y) !== E.zoneAt(w, homeMid.x, homeMid.y), 'buying a plot gives a separate enclosure');
const hr = E.plotRect(w, home), orr = E.plotRect(w, other), border = other > home ? hr.y1 : hr.y0;
assert(!E.fenceBox(w, homeMid.x, homeMid.y).has(homeMid.x, border + (other > home ? -2 : 2)) && !E.fenceBox(w, om.x, om.y).has(om.x, border + (other > home ? 2 : -2)), 'fence between separate enclosures');

// unlimited enclosures: the map grows downward so there is always a free row
const rows0 = E.plotRows(w), plants0 = w.map.plants.length, h0 = w.map.h;
const aliveBefore = w.animals.filter(a => !a.dead).length;
eco.money = 1e12;
for (let k = 0; k < 12; k++) {
  const lastRow = E.plotRows(w) - 1;
  const p = mid(w, lastRow * cols + (k % cols));
  if (E.owns(w, lastRow * cols + (k % cols))) continue;
  const res = E.buyEnclosure(w, p.x, p.y);
  assert(res.ok, 'bought a plot on the last row #' + k);
}
assert(E.plotRows(w) > rows0 && w.map.h > h0 && w.map.rows * w.map.cols === w.map.water.length && w.map.grass.length === w.map.water.length, 'map grew with its arrays (' + rows0 + ' -> ' + E.plotRows(w) + ' rows)');
assert(w.map.plantGrid.length === w.map.water.length && w.map.plants.length >= plants0, 'plants kept');
assert(w.gc * w.gr === w.grid.length && w.grid.length >= Math.ceil(w.map.w / 80) * Math.ceil(w.map.h / 80), 'animal grid resized');
assert(w.animals.filter(a => !a.dead).length === aliveBefore, 'animals kept');
let lastOwned = 0; for (const p of eco.plots) lastOwned = Math.max(lastOwned, Math.floor(p / cols));
assert(lastOwned < E.plotRows(w) - 1, 'always a free row below your land');
const last = E.plotRows(w) - 1;
assert(E.buyEnclosure(w, mid(w, last * cols).x, mid(w, last * cols).y).ok, 'can keep buying forever');
assert([...w.map.plants].every(v => v.tx >= 0 && v.ty < w.map.rows && w.map.plantGrid[v.ty * w.map.cols + v.tx] === v), 'plant grid consistent');
for (let i = 0; i < 30 * 60; i++) w.step(dt);
assert(w.animals.every(a => a.dead || a.sp.group !== 'kiwi' || E.zoneAt(w, a.x, a.y) >= 0), 'sim keeps running on the grown map');

// save and load a grown zoo
const data = Evo.save.unpack(Evo.save.pack(w));
const w2 = new Evo.World(Evo.params, { mode: 'tycoon' });
Evo.save.restore(w2, data);
assert(w2.map.rows === w.map.rows && w2.map.cols === w.map.cols, 'grown map size restored');
assert(JSON.stringify(w2.eco.plots) === JSON.stringify(eco.plots) && JSON.stringify(w2.eco.enc) === JSON.stringify(eco.enc), 'plots and enclosure ids restored');
assert(w2.map.plants.length === w.map.plants.length, 'plants restored');
for (let i = 0; i < 30 * 30; i++) w2.step(dt);
assert(w2.animals.every(a => a.dead || a.sp.group !== 'kiwi' || E.zoneAt(w2, a.x, a.y) >= 0), 'restored grown zoo runs');

// old saves have no enclosure ids
delete data.eco.enc;
const w3 = new Evo.World(Evo.params, { mode: 'tycoon' });
Evo.save.restore(w3, data);
assert(w3.eco.enc.length === w3.eco.plots.length && E.enclosureCount(w3) === w3.eco.plots.length, 'old save: every plot is its own enclosure');
console.log('ALL OK');
