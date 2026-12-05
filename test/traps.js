// node test/traps.js : traps and bait stations, stock, zoo costs and bounty, saves
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'traps', 'profile', 'goals', 'facts', 'map', 'parenting', 'homes', 'economy', 'save', 'animal', 'world']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'), { filename: f + '.js' });
const Evo = globalThis.Evo, T = Evo.traps, E = Evo.economy, dt = Evo.params.dt;
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok:', m); };
const run = (w, s) => { for (let i = 0; i < s / dt; i++) w.step(dt); };
const quiet = w => { w.env.eventIn = 1e9; };
const land = w => { for (let i = 0; i < 200; i++) { const p = w.map.randomLandPoint(); if (!w.map.isWaterAt(p.x, p.y)) return p; } };
const pests = (w, id, n, p) => { for (let i = 0; i < n; i++) w.spawn(id, p.x + (i % 3) * 4, p.y + Math.floor(i / 3) * 4, { adult: true }); w.flush(); };
const alive = (w, id) => w.animals.filter(a => a.sp.id === id && !a.dead).length;

// free play: unlimited, kills pests, needs a reset
let w = new Evo.World(Evo.params, { mode: 'sandbox' }); quiet(w);
w.goal = Evo.goals.init(w, 'free');
let p = land(w);
const r1 = T.place(w, 'trap', p.x, p.y);
ok(r1.ok && w.env.traps.length === 1 && w.goal.stock === null, 'free play: place a trap with no limit');
ok(!T.place(w, 'bait', p.x + 5, p.y).ok, 'devices cannot overlap');
let wat = null; for (let i = 0; i < 4000 && !wat; i++) { const x = Math.random() * w.map.w, y = Math.random() * w.map.h; if (w.map.isWaterAt(x, y)) wat = { x, y }; }
ok(!wat || !T.place(w, 'trap', wat.x, wat.y).ok, 'cannot place on water');
w.removeAll('stoat'); pests(w, 'stoat', 6, p);
const n0 = alive(w, 'stoat');
for (const a of w.animals) if (a.sp.id === 'stoat') { a.x = p.x; a.y = p.y; }
run(w, 20);
ok(alive(w, 'stoat') === n0 - 2 && w.env.traps[0].left === 0 && w.env.traps[0].kills === 2, 'a trap kills its capacity then stops (' + (n0 - alive(w, 'stoat')) + ' caught)');
ok(w.deaths.stoat.trapped === 2 && w.env.trapKills === 2, 'deaths are counted as trapped');
const left = alive(w, 'stoat'); run(w, 20);
ok(alive(w, 'stoat') === left && w.env.trapKills === 2, 'a full trap catches nothing more');
ok(T.service(w, w.env.traps[0].id).ok && w.env.traps[0].left === 2 && !T.service(w, w.env.traps[0].id).ok, 'servicing resets it; a ready trap needs nothing');

// bait station only takes rodents and possums
w.removeAll('ship_rat'); w.removeAll('weka'); w.removeAll('stoat'); w.removeAll('feral_cat'); w.removeAll('ferret');
let p2 = land(w);
while (!T.place(w, 'bait', p2.x, p2.y).ok) p2 = land(w);
pests(w, 'ship_rat', 6, p2); pests(w, 'weka', 3, p2);
for (const a of w.animals) if (a.sp.id === 'ship_rat' || a.sp.id === 'weka') { a.x = p2.x; a.y = p2.y; }
for (let i = 0; i < 20; i++) { run(w, 1); for (const a of w.animals) if (!a.dead && (a.sp.id === 'ship_rat' || a.sp.id === 'weka')) { a.x = p2.x; a.y = p2.y; } }
ok((w.deaths.ship_rat.poisoned || 0) >= 5 && alive(w, 'weka') === 3, 'bait stations poison rats and leave natives alone');

// picking up
const id = w.env.traps[0].id;
ok(T.remove(w, id).ok && w.env.traps.length === 1 && !T.remove(w, id).ok, 'devices can be picked up');

// scenario stock
w = new Evo.World(Evo.params, { mode: 'sandbox' }); quiet(w);
w.goal = Evo.goals.init(w, 'kiwi');
ok(w.goal.stock.trap === T.STOCK.trap && w.goal.stock.bait === T.STOCK.bait, 'scenarios start with a stock');
p = land(w);
let placed = 0;
for (let i = 0; i < 400 && placed < T.STOCK.bait; i++) { const q = land(w); if (T.place(w, 'bait', q.x, q.y).ok) placed++; }
const q2 = land(w), over = T.place(w, 'bait', q2.x + 500, q2.y);
ok(placed === T.STOCK.bait && w.goal.stock.bait === 0 && !over.ok && /stock/.test(over.reason), 'running out of stock stops placing');
const b = w.env.traps[0]; T.remove(w, b.id);
ok(w.goal.stock.bait === 1, 'picking one up returns it to the stock');
const s0 = w.goal.stock.trap; run(w, Evo.goals.yearLen(w) + 30);
ok(w.goal.stock.trap >= s0 + T.STOCK.trap * 0 + 2, 'a year brings more traps: ' + s0 + ' -> ' + w.goal.stock.trap);

// zoo: costs, bounty, refund
w = new Evo.World(Evo.params, { mode: 'tycoon' }); E.start(w, 'brown_kiwi'); quiet(w);
const eco = w.eco; eco.money = 1000;
p = land(w);
ok(T.place(w, 'trap', p.x, p.y).ok && eco.money === 1000 - 150, 'a zoo trap costs $150');
let bp = land(w); while (Math.hypot(bp.x - p.x, bp.y - p.y) < 40) bp = land(w);
ok(T.place(w, 'bait', bp.x, bp.y).ok && eco.money === 1000 - 150 - 250, 'a bait station costs $250');
eco.money = 100; let cp = land(w); while (Math.hypot(cp.x - p.x, cp.y - p.y) < 40 || Math.hypot(cp.x - bp.x, cp.y - bp.y) < 40) cp = land(w);
ok(!T.place(w, 'trap', cp.x, cp.y).ok, 'cannot afford one');
w.removeAll('stoat'); pests(w, 'stoat', 3, p);
for (const a of w.animals) if (a.sp.id === 'stoat') { a.x = p.x; a.y = p.y; }
const m0 = eco.money; run(w, 15);
ok(eco.money >= m0 + T.BOUNTY && w.env.trapKills >= 1, 'each pest caught pays a bounty');
const t0 = w.env.traps[0]; eco.money = 5;
ok(!T.service(w, t0.id).ok, 'servicing needs cash');
t0.left = 0; eco.money = 500; const sc = T.serviceCost(w, t0);
ok(T.service(w, t0.id).ok && eco.money === 500 - sc && sc === 40, 'resetting a full trap costs $40');
const m1 = eco.money; T.remove(w, t0.id);
ok(eco.money === m1 + Math.round(150 * E.cfg(w).sell), 'picking up refunds part of the price');

// saves
w = new Evo.World(Evo.params, { mode: 'sandbox' }); quiet(w); p = land(w);
T.place(w, 'trap', p.x, p.y); w.env.trapKills = 4;
if (!w.env.traps.length) { p = land(w); T.place(w, 'trap', p.x, p.y); }
const w2 = new Evo.World(Evo.params, { mode: 'sandbox', empty: true }); Evo.save.restore(w2, Evo.save.unpack(Evo.save.pack(w)));
ok(w2.env.traps.length === 1 && w2.env.traps[0].kind === 'trap' && w2.env.trapKills === 4, 'traps survive a save');
const d = Evo.save.unpack(Evo.save.pack(w)); delete d.env.traps; delete d.env.trapId;
const w3 = new Evo.World(Evo.params, { mode: 'sandbox', empty: true }); Evo.save.restore(w3, d);
ok(Array.isArray(w3.env.traps) && w3.env.trapId === 0, 'an older save loads with no traps');
run(w3, 5);

// hand removal: stoats are too quick, rats hide in cover, possums are fine; trap catches pay Mauri
const w4 = new Evo.World(Evo.params, { mode: 'sandbox' }); quiet(w4);
w4.goal = Evo.goals.init(w4, 'free'); w4.removeAll('stoat'); w4.removeAll('ship_rat'); w4.removeAll('brushtail_possum');
const q = land(w4); pests(w4, 'stoat', 1, q); pests(w4, 'brushtail_possum', 1, q);
const st = w4.animals.find(a => a.sp.id === 'stoat'), po = w4.animals.find(a => a.sp.id === 'brushtail_possum');
ok(/too quick/.test(T.manualBlock(w4, st)), 'a stoat cannot be removed by hand');
ok(T.manualBlock(w4, po) === null, 'a possum still can');
pests(w4, 'ship_rat', 1, q); const rat = w4.animals.find(a => a.sp.id === 'ship_rat');
for (const v of w4.map.plants.slice()) w4.map.removePlant(v);
ok(T.manualBlock(w4, rat) === null, 'a rat in the open can be removed by hand');
w4.map.addPlant(rat.x, rat.y, Object.keys(Evo.plants.TYPES || Evo.plants.types || {})[0] || 'tussock');
ok(!w4.map.plantNear(rat.x, rat.y, 12) || /cover/.test(T.manualBlock(w4, rat)), 'a rat in cover slips away');
const P = Evo.profile; P.reset(); const mau0 = P.mauri();
T.place(w4, 'trap', q.x + 60, q.y);
w4.env.trapKills = 4; const tt = w4.env.traps[0]; tt.left = 1;
pests(w4, 'stoat', 3, { x: tt.x, y: tt.y }); for (const a of w4.animals) if (a.sp.id === 'stoat') { a.x = tt.x; a.y = tt.y; }
run(w4, 10);
ok(w4.env.trapKills === 5 && P.mauri() === mau0 + 1 && w4.env.trapMauri === 1, 'every 5th trap catch pays 1 Mauri in free play');
ok(P.winValue('x', { trapKills: 20 }).parts.some(p => p[0] === 'Pest trapping' && p[1] === 5), 'trapping adds to a scenario win');
console.log(fails ? fails + ' FAILED' : 'ALL OK');
process.exit(fails ? 1 : 0);
