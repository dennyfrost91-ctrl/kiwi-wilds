// node test/ranger.js : the ranger resets traps, costs wages in the zoo, softens disaster bills, saves
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'traps', 'ranger', 'profile', 'goals', 'facts', 'map', 'parenting', 'homes', 'economy', 'save', 'animal', 'world']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'), { filename: f + '.js' });
const Evo = globalThis.Evo, T = Evo.traps, R = Evo.ranger, E = Evo.economy, P = Evo.profile, dt = Evo.params.dt;
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok:', m); };
const run = (w, s) => { for (let i = 0; i < s / dt; i++) w.step(dt); };
const quiet = w => { w.env.eventIn = 1e9; };
const land = w => { for (let i = 0; i < 200; i++) { const p = w.map.randomLandPoint(); if (!w.map.isWaterAt(p.x, p.y)) return p; } };

// locked until bought
P.reset();
let w = new Evo.World(Evo.params, { mode: 'sandbox' }); quiet(w); w.goal = Evo.goals.init(w, 'free');
ok(!R.hire(w).ok && !R.get(w), 'the ranger is locked until you buy it');
P.earn(60); ok(P.buy('ranger').ok && R.hire(w).ok && R.get(w), 'buying the ranger lets you hire one');
ok(!R.hire(w).ok, 'only one ranger at a time');

// walks to an empty trap and resets it, ignores ready ones
const p = land(w); T.place(w, 'trap', p.x, p.y);
let q = land(w); while (Math.hypot(q.x - p.x, q.y - p.y) < 40) q = land(w);
T.place(w, 'bait', q.x, q.y);
w.env.traps[0].left = 0;
run(w, 1); ok(w.env.traps[0].left === 0 || R.get(w).done === 1, 'the ranger takes time to arrive');
run(w, Math.ceil(Math.hypot(w.map.w, w.map.h) / R.SPEED) + 5);
ok(w.env.traps[0].left === 2 && R.get(w).done === 1, 'the ranger resets an empty trap (' + R.get(w).done + ')');
run(w, 10); ok(R.get(w).done === 1, 'ready devices are left alone');
w.env.traps[1].left = 0; run(w, Math.ceil(Math.hypot(w.map.w, w.map.h) / R.SPEED) + 5);
ok(w.env.traps[1].left === 10 && R.get(w).done === 2, 'and bait stations are refilled');

// saves
const w2 = new Evo.World(Evo.params, { mode: 'sandbox', empty: true }); Evo.save.restore(w2, Evo.save.unpack(Evo.save.pack(w)));
ok(R.get(w2) && R.get(w2).done === 2, 'the ranger survives a save');
const d = Evo.save.unpack(Evo.save.pack(w)); delete d.env.ranger;
const w3 = new Evo.World(Evo.params, { mode: 'sandbox', empty: true }); Evo.save.restore(w3, d); run(w3, 5);
ok(!R.get(w3), 'an older save loads with no ranger');
ok(R.dismiss(w).ok && !R.get(w) && !R.dismiss(w).ok, 'a ranger can be dismissed');

// zoo: fee, wages, disaster discount
w = new Evo.World(Evo.params, { mode: 'tycoon' }); E.start(w, 'brown_kiwi'); quiet(w);
const eco = w.eco; eco.money = 1000;
ok(!R.hire(w).ok && eco.money === 1000, 'you need $' + R.HIRE + ' to hire in the zoo');
eco.money = 5000; const f0 = E.finance(w).upkeep;
ok(R.hire(w).ok && eco.money === 5000 - R.HIRE, 'hiring takes the fee');
const f1 = E.finance(w);
ok(Math.abs(f1.upkeep - f0 - R.WAGE) < 1e-9 && f1.ranger === R.WAGE, 'wages join the upkeep');
eco.money = 1000; const c = E.charge(w, 100, 'Test bill');
ok(c === 70 && eco.money === 930, 'a ranger softens disaster bills by 30% (' + c + ')');
R.dismiss(w); eco.money = 1000;
ok(E.charge(w, 100) === 100 && E.finance(w).ranger === 0, 'without one bills and wages are full price');
console.log(fails ? fails + ' FAILED' : 'ALL OK');
process.exit(fails ? 1 : 0);
