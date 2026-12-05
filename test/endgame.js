// node test/endgame.js : zoo complete, Master Zookeeper, releases, endless mode, prestige
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'traps', 'ranger', 'upgrades', 'endgame', 'profile', 'goals', 'facts', 'map', 'starter', 'parenting', 'homes', 'economy', 'save', 'animal', 'world']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'), { filename: f + '.js' });
const Evo = globalThis.Evo, D = Evo.endgame, P = Evo.profile, E = Evo.economy, dt = Evo.params.dt;
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok:', m); };
const run = (w, s) => { for (let i = 0; i < s / dt; i++) w.step(dt); };
const zoo = () => { const w = new Evo.World(Evo.params, { mode: 'tycoon' }); E.start(w, 'brown_kiwi'); w.env.eventIn = 1e9; w.eco.money = 5000; return w; };
const give = (w, id, n) => { for (let i = 0; i < n; i++) w.eco.inv.push({ kind: 'animal', id, genes: {}, sex: 'f', age: 99, generation: 0 }); };

P.reset();
let w = zoo(), g = w.goal;
run(w, 3);
ok(!g.complete && !g.showDone, 'a new zoo is not complete');
g.done = Evo.goals.LADDER.map(l => l.id); run(w, 3);
ok(g.complete && g.showDone && Array.isArray(g.master), 'finishing the ladder completes the zoo');
ok(P.achieved('zoo_complete') && P.mauri() === 25, 'it is an achievement worth 25 Mauri');
ok(g.lines.length > 0 && /native species|rare|Release/.test(g.lines[0].text), 'the goals panel now shows Master Zookeeper steps');
ok(!D.isMaster(g) && !D.canPrestige(w).ok, 'not a master yet, so no prestige');

// release programme
give(w, 'kakapo', 2); give(w, 'stoat', 1); give(w, 'inanga', 1);
ok(!D.release(w, 'stoat').ok && !D.release(w, 'inanga').ok, 'pests and fish cannot be released');
const m0 = P.mauri(), r1 = D.release(w, 'kakapo');
ok(r1.ok && r1.mauri === 3 && P.mauri() === m0 + 3 && g.rel === 1 && P.released().kakapo === 1 && E.invCount(w, 'animal', 'kakapo') === 1, 'releasing takes one from the inventory and counts it');
D.release(w, 'kakapo'); ok(P.mauri() === m0 + 3 && g.rel === 2, 'only the first release of a species pays Mauri');
ok(!D.release(w, 'kakapo').ok, 'cannot release what you do not have');
const sw = new Evo.World(Evo.params, { mode: 'sandbox' }); sw.flush();
ok(sw.animals.some(a => a.sp.id === 'kakapo' && !a.dead), 'released animals turn up in the wild forest');
const sw2 = new Evo.World(Evo.params, { mode: 'sandbox', scenario: 'kakapo' });
ok(!sw2.env.log.some(l => /living wild/.test(l.text)) && sw.env.log.some(l => /living wild/.test(l.text)), 'scenarios are left alone');

// master ladder and score
w.env.trapKills = 10;
const sc = D.score(w); ok(sc >= 20 && sc === D.score(w), 'there is a conservation score (' + sc + ')');
for (const m of D.MASTER) if (m.id === 'm5') ok(m.val(w) === sc, 'one step is a conservation score target');
g.master = D.MASTER.map(m => m.id);
ok(D.isMaster(g) && D.canPrestige(w).ok && /Master Zookeeper/.test(D.lines(w, g)[0].text), 'all steps make a Master Zookeeper');

// endless mode
w = zoo(); g = w.goal; g.done = Evo.goals.LADDER.map(l => l.id); run(w, 3);
ok(D.disasterScale(w) === 1 && D.eventScale(w) === 1, 'normal mode has no scaling');
ok(D.startEndless(w).ok && g.endless && !D.startEndless(w).ok, 'endless mode starts once');
w.time += Evo.goals.yearLen(w) * 4;
ok(Math.abs(D.disasterScale(w) - 2) < 0.01, 'disasters double after four years (' + D.disasterScale(w).toFixed(2) + ')');
w.eco.money = 1000; const c = E.charge(w, 100);
ok(c >= 195 && c <= 205, 'bills are scaled up (' + c + ')');
w.time += Evo.goals.yearLen(w) * 100;
ok(D.disasterScale(w) === 5, 'the scale is capped');
const w4 = zoo(); w4.goal.done = Evo.goals.LADDER.map(l => l.id); run(w4, 3);
ok(!D.startEndless(zoo()).ok, 'endless needs a finished zoo');
run(w, 3); ok(g.escore > 0 && g.ebest >= 0, 'endless keeps a score');

// prestige
P.reset();
w = zoo(); g = w.goal; g.done = Evo.goals.LADDER.map(l => l.id); run(w, 3); g.master = D.MASTER.map(m => m.id);
const f0 = E.finance(w).income;
const pr = D.prestige(w);
ok(pr.ok && pr.level === 1 && P.prestigeLevel() === 1 && pr.gain >= 10, 'founding a sanctuary raises your level');
ok(Math.abs(P.prestigeIncome() - 1.08) < 1e-9 && P.zooBonus() === 100, 'with a permanent income and cash bonus');
const w5 = new Evo.World(Evo.params, { mode: 'tycoon' }); E.start(w5, 'brown_kiwi');
ok(w5.eco.money === E.START_MONEY + 100, 'a new zoo starts with the extra cash');
ok(E.finance(w).income >= 0 && Math.abs(E.finance(w).income - f0 * 1.08) < 1e-9, 'and earns 8% more');
P.get().prestige = P.PRESTIGE_MAX - 1; P.prestigeUp();
ok(!P.prestigeUp() && !D.canPrestige(w).ok, 'there is a top level');

// saves
P.reset(); w = zoo(); g = w.goal; g.done = Evo.goals.LADDER.map(l => l.id); run(w, 3); g.rel = 4; D.startEndless(w);
const w2 = new Evo.World(Evo.params, { mode: 'tycoon', empty: true }); Evo.save.restore(w2, Evo.save.unpack(Evo.save.pack(w)));
ok(w2.goal.complete && w2.goal.rel === 4 && w2.goal.endless, 'the endgame survives a save');
run(w2, 3);
console.log(fails ? fails + ' FAILED' : 'ALL OK');
process.exit(fails ? 1 : 0);
