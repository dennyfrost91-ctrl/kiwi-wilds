// node test/upgrades.js : zoo upgrades, Sanctuary perks for scenarios, achievements
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'traps', 'ranger', 'upgrades', 'profile', 'goals', 'facts', 'map', 'parenting', 'homes', 'economy', 'save', 'animal', 'world']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'), { filename: f + '.js' });
const Evo = globalThis.Evo, U = Evo.upgrades, A = Evo.achievements, P = Evo.profile, E = Evo.economy, dt = Evo.params.dt;
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok:', m); };
const run = (w, s) => { for (let i = 0; i < s / dt; i++) w.step(dt); };

P.reset();
let w = new Evo.World(Evo.params, { mode: 'tycoon' }); E.start(w, 'brown_kiwi'); w.env.eventIn = 1e9;
const eco = w.eco;
eco.money = 100;
ok(!U.buy(w, 'vet').ok && eco.money === 100 && !U.has(w, 'vet'), 'you need the money to build');
eco.money = 10000; const i0 = E.finance(w).income;
ok(U.buy(w, 'vet').ok && eco.money === 8000 && U.has(w, 'vet') && !U.buy(w, 'vet').ok, 'the vet clinic costs $2000 and is built once');
ok(U.diseaseMult(w) === U.DISEASE_MULT && U.fireMult(w) === 1, 'it only affects disease');
U.buy(w, 'firebreaks'); ok(U.fireMult(w) === U.FIRE_MULT, 'fire breaks shrink fires');
const f0 = E.finance(w).income; U.buy(w, 'visitor');
ok(Math.abs(E.finance(w).income - f0 * U.VISITOR_MULT) < 1e-9, 'the visitor centre lifts income 15%');

// save round trip
const w2 = new Evo.World(Evo.params, { mode: 'tycoon', empty: true }); Evo.save.restore(w2, Evo.save.unpack(Evo.save.pack(w)));
ok(U.has(w2, 'vet') && U.has(w2, 'visitor'), 'upgrades survive a save');
const d = Evo.save.unpack(Evo.save.pack(w)); delete d.env.upgrades; delete d.env.achIn;
const w3 = new Evo.World(Evo.params, { mode: 'tycoon', empty: true }); Evo.save.restore(w3, d); run(w3, 3);
ok(!U.has(w3, 'vet'), 'an older save loads with no upgrades');

// scenarios use Sanctuary perks, and the visitor centre is zoo only
w = new Evo.World(Evo.params, { mode: 'sandbox' }); w.env.eventIn = 1e9;
ok(!U.has(w, 'vet') && !U.has(w, 'firebreaks'), 'scenarios have no upgrades by default');
P.earn(100); P.buy('up_vet');
ok(U.has(w, 'vet') && !U.has(w, 'firebreaks') && !U.has(w, 'visitor'), 'the Sanctuary vet clinic applies in scenarios');

// achievements
P.reset(); w = new Evo.World(Evo.params, { mode: 'sandbox' }); w.env.eventIn = 1e9;
ok(!A.done('trapper'), 'achievements start locked');
w.env.trapKills = 25; run(w, 3);
ok(A.done('trapper') && P.mauri() === 10, 'catching 25 pests pays 10 Mauri');
run(w, 5); ok(P.mauri() === 10, 'and only once');
ok(w.env.log.some(l => /Achievement: Trapper/.test(l.text || l.msg || JSON.stringify(l))), 'it is announced in the log');
w = new Evo.World(Evo.params, { mode: 'tycoon' }); E.start(w, 'brown_kiwi'); w.env.eventIn = 1e9; w.eco.money = 10000;
ok(!A.done('profit') && !A.done('upgraded'), 'zoo achievements wait');
for (const id of Object.keys(U.UPGRADES)) U.buy(w, id);
run(w, 3); ok(A.done('upgraded'), 'building every upgrade is an achievement');
P.reset(); ok(!A.done('upgraded'), 'resetting the profile clears achievements');
console.log(fails ? fails + ' FAILED' : 'ALL OK');
process.exit(fails ? 1 : 0);
