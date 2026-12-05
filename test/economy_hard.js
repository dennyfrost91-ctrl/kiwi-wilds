// node test/economy_hard.js : upkeep, diminishing returns, rising prices, refunds, disaster bills, debt, old saves
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'goals', 'facts', 'map', 'parenting', 'homes', 'economy', 'save', 'animal', 'world']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'), { filename: f + '.js' });
const Evo = globalThis.Evo, E = Evo.economy, S = Evo.save, dt = Evo.params.dt;
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok:', m); };
const near = (a, b, e) => Math.abs(a - b) <= (e === undefined ? 1e-6 : e);
const run = (w, s) => { for (let i = 0; i < s / dt; i++) w.step(dt); };
const mk = () => { const w = new Evo.World(Evo.params, { mode: 'tycoon' }); E.start(w, 'brown_kiwi'); return w; };
const mid = (w, idx) => { const r = E.plotRect(w, idx); return { x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 }; };
const fill = (w, id, n) => { for (let i = 0; i < n; i++) { const p = E.randomPointIn(w, w.eco.plots[0], 40); w.spawn(id, p.x, p.y, { adult: true }); } w.flush(); };

// diminishing returns
ok(E.crowdFactor(1) === 1 && E.crowdFactor(E.DIM_K) === 1, 'up to the threshold every animal earns in full');
ok(near(E.crowdFactor(40) * 40, E.DIM_K * Math.pow(4, 0.6), 1e-9) && E.crowdFactor(100) < E.crowdFactor(40), 'beyond it totals grow slowly');

// income and upkeep
let w = mk(), eco = w.eco, f = E.finance(w);
const k = w.animals.filter(a => !a.dead);
run(w, 1); f = E.finance(w);
ok(near(f.income, k.reduce((s, a) => s + E.incomeOf(a), 0) * w.fx.income), 'income of a few adults is linear: $' + f.income.toFixed(3));
ok(near(f.animals, k.length * E.feedCost('brown_kiwi')) && f.plots === 0, 'the first enclosure has no upkeep; animals eat');
ok(f.net < f.income && f.net > 0, 'starting zoo runs a small profit: net $' + f.net.toFixed(3));
const m0 = eco.money; run(w, 10);
ok(eco.money > m0 && eco.money - m0 < 10 * f.income, 'money grows by net, not gross');
fill(w, 'brown_kiwi', 90); f = E.finance(w);
const lin = 94 * E.adultRate('brown_kiwi');
ok(f.income < lin * 0.5, 'spamming one species pays under half of linear: $' + f.income.toFixed(2) + ' vs $' + lin.toFixed(2));
ok(f.animals > f.income * 0.3, 'upkeep eats a big share of that');

// wild animals outside the fences do not earn
w = mk(); const a0 = E.finance(w).income;
const out = E.plotIndexAt(w, 10, 10) === w.eco.plots[0] ? { x: w.map.w - 40, y: w.map.h - 40 } : { x: 40, y: 40 };
w.spawn('ship_rat', out.x, out.y, { adult: true }); w.flush();
ok(near(E.finance(w).income, a0), 'a pest outside the fence earns nothing');

// prices rise and refunds follow what was paid
w = mk(); eco = w.eco; eco.money = 1e6;
const cols = E.plotCols(w), home = eco.plots[0];
const spare = () => { for (let i = 0; i < cols * E.plotRows(w); i++) if (!E.owns(w, i)) return i; };
ok(E.enclosurePrice(w) === E.ENCLOSURE_PRICE, 'second enclosure is the base price');
let i1 = spare(); ok(E.buyEnclosure(w, mid(w, i1).x, mid(w, i1).y).ok && eco.paid[1] === E.ENCLOSURE_PRICE, 'bought #2');
ok(E.enclosurePrice(w) === Math.round(E.ENCLOSURE_PRICE * 1.5), 'third costs 1.5x');
let i2 = spare(); const p3 = E.enclosurePrice(w); ok(E.buyEnclosure(w, mid(w, i2).x, mid(w, i2).y).ok && eco.paid[2] === p3, 'bought #3 for $' + p3);
ok(E.enclosurePrice(w) === Math.round(E.ENCLOSURE_PRICE * 2.25), 'fourth costs 2.25x');
ok(E.expandPrice(w, i1) === E.EXPAND_PRICE, 'first expansion is the base price');
ok(E.refundFor(w, i2) === Math.round(p3 * E.REFUND_RATE), 'refund is the refund rate of what was paid');
const before = eco.money, res = E.deleteEnclosure(w, i2);
ok(res.ok && eco.money - before === res.refund && eco.paid.length === eco.plots.length, 'delete refunds and drops its paid record');
ok(E.enclosurePrice(w) === p3, 'price drops back after a delete');
ok(E.sellValue('animal', 'brown_kiwi') === Math.round(E.animalPrice('brown_kiwi') * 0.5) && E.REFUND_RATE === 0.4, 'sell-back is 50%, refunds 40%');
const f2 = E.finance(w); ok(near(f2.plots, E.finance(w).plots) && f2.plots > 0, 'extra enclosures add upkeep: $' + f2.plots.toFixed(2));

// disaster bills
w = mk(); eco = w.eco; eco.money = 1000;
let r = Evo.events.trigger(w, 'storm');
ok(r.ok && near(eco.money, 1000 - (60 + 20)), 'storm repairs cost $80: ' + eco.money);
eco.money = 1000; fill(w, 'brown_kiwi', 12);
r = Evo.events.trigger(w, 'disease');
ok(r.ok && eco.money < 1000 - 30, 'disease means a vet bill: ' + eco.money.toFixed(0));
eco.money = 1000; w.env.disease = null; w.env.fires = [];
const spent0 = eco.spent;
r = Evo.events.trigger(w, 'fire'); ok(r.ok && w.env.fires.length === 1, 'fire can start in the zoo');
const fx = w.env.fires[0]; ok(E.zoneAt(w, fx.x, fx.y) >= 0, 'zoo fires start inside an enclosure');
run(w, 60); ok(eco.spent >= spent0 + 40, 'the fire cost money: $' + (eco.spent - spent0));
ok(w.env.log.some(l => /Fire clean-up/.test(l.text)), 'the bill is in the log');

// debt: warned once, then collectors take the priciest animal
w = mk(); eco = w.eco; fill(w, 'kakapo', 2); fill(w, 'brown_kiwi', 4);
eco.money = -100; run(w, 2);
ok(eco.warned === true && w.env.log.some(l => /in debt/i.test(l.text)), 'first time in debt gives a warning');
const n0 = w.animals.length; eco.money = -E.DEBT_LIMIT - 50; eco.net = 0; eco.timer = 1e9;
run(w, 21);
ok(eco.seized >= 1 && w.animals.length < n0 && !w.animals.some(a => !a.dead && a.sp.id === 'kakapo' && false), 'collectors took an animal');
const left = w.animals.filter(a => !a.dead && a.sp.id === 'kakapo').length;
ok(left < 2, 'the priciest species went first (kakapo left ' + left + ')');

// old saves: missing fields are defaulted and the zoo runs
w = mk(); eco = w.eco; eco.money = 5000; E.buyEnclosure(w, mid(w, spare()).x, mid(w, spare()).y);
const d = S.unpack(S.pack(w));
for (const key of ['paid', 'upkeep', 'net', 'seizeIn', 'seized', 'bySp', 'warned', 'diff', 'loan', 'mood', 'hist', 'histIn']) delete d.eco[key];
const old = new Evo.World(Evo.params, { mode: 'tycoon', empty: true }); S.restore(old, d);
ok(Array.isArray(old.eco.paid) && old.eco.paid.length === old.eco.plots.length && old.eco.paid[0] === 0, 'old save: plot costs rebuilt');
ok(Number.isFinite(old.eco.net) && Number.isFinite(old.eco.upkeep) && old.eco.bySp, 'old save: running-cost fields defaulted');
const mo = old.eco.money; run(old, 30);
ok(Number.isFinite(old.eco.money) && Number.isFinite(old.eco.net), 'old save runs: $' + mo.toFixed(0) + ' -> $' + old.eco.money.toFixed(0));
w = mk(); run(w, 5); const rt = new Evo.World(Evo.params, { mode: 'tycoon', empty: true }); S.restore(rt, S.unpack(S.pack(w)));
ok(near(rt.eco.paid[0], 0) && rt.eco.paid.length === 1, 'new save round trip keeps paid');

ok(old.eco.diff === 'standard' && old.eco.loan === 0 && Array.isArray(old.eco.hist), 'old save: difficulty, loan and history defaulted');

// difficulty
const mkd = d => { const x = new Evo.World(Evo.params, { mode: 'tycoon' }); E.start(x, 'brown_kiwi', d); return x; };
const wr = mkd('relaxed'), ws = mkd('standard'), wh = mkd('hard');
for (const x of [wr, ws, wh]) { x.eco.money = 1e9; let i = 0; while (E.owns(x, i)) i++; E.buyEnclosure(x, mid(x, i).x, mid(x, i).y); }
run(wr, 2); run(ws, 2); run(wh, 2);
ok(wr.eco.diff === 'relaxed' && E.finance(wr).upkeep === 0 && E.finance(ws).upkeep > 0, 'relaxed has no running costs, standard does');
ok(E.finance(wr).income > E.finance(ws).income && E.finance(ws).income > E.finance(wh).income, 'income: relaxed > standard > hard');
ok(E.enclosurePrice(wh) > E.enclosurePrice(ws) && E.enclosurePrice(ws) > E.enclosurePrice(wr), 'enclosure prices climb faster on hard');
ok(E.charge(wh, 100, 'x') === 150 && E.charge(wr, 100, 'x') === 0, 'hard disasters cost more, relaxed ones are free');
ok(E.sellValue('animal', 'brown_kiwi', wr) > E.sellValue('animal', 'brown_kiwi', ws) && E.sellValue('animal', 'brown_kiwi', ws) > E.sellValue('animal', 'brown_kiwi', wh), 'sell-back: relaxed > standard > hard');
ok(mkd('bogus').eco.diff === 'standard', 'unknown difficulty becomes standard');

// visitors: variety helps, bare and packed enclosures hurt
w = mk(); eco = w.eco; run(w, 1);
const m1 = E.finance(w).mood[eco.enc[0]].m;
for (const id of ['kakapo', 'tuatara', 'tui', 'weka']) fill(w, id, 1);
run(w, 1);
const m2 = E.finance(w).mood[eco.enc[0]].m;
ok(m2 > m1 || m1 >= 1.4, 'more species make visitors happier: ' + m1 + ' -> ' + m2);
for (const p of w.map.plants.slice()) if (E.zoneAt(w, p.x, p.y) >= 0) p.dead = true;
const bare = E.cfg(w).visitors && E.finance(w).mood[eco.enc[0]];
ok(bare && bare.m <= 1.4 && bare.m >= 0.6, 'mood stays in 0.6-1.4: ' + bare.m);

// loans
w = mk(); eco = w.eco; const m3 = eco.money;
ok(E.borrow(w).ok && eco.loan === 500 && eco.money === m3 + 500, 'borrowing adds cash and a loan');
ok(E.loanLimit(w) === 1000, 'one enclosure allows a $1000 loan');
eco.loan = 1000; ok(!E.borrow(w).ok && /at most/.test(E.borrow(w).reason), 'cannot borrow past the cap');
eco.money = 100; ok(!E.repay(w).ok, 'cannot repay without the cash');
eco.money = 5000; ok(E.repay(w).ok && eco.loan === 500 && eco.money === 4500, 'repaying clears the loan');
run(w, 2); ok(near(E.finance(w).interest, 0.0003 * eco.loan, 1e-9) && E.finance(w).interest > 0, 'a loan costs interest');

// finance history
w = mk(); run(w, 125);
ok(w.eco.hist.length >= 10 && w.eco.hist.length <= 60 && w.eco.hist[0].length === 3, 'finance history is sampled: ' + w.eco.hist.length + ' points');
run(w, 800);
ok(w.eco.hist.length === 60, 'history keeps the last 60 samples');
const rt2 = new Evo.World(Evo.params, { mode: 'tycoon', empty: true }); S.restore(rt2, S.unpack(S.pack(w)));
ok(rt2.eco.hist.length === 60 && rt2.eco.diff === 'standard' && rt2.eco.loan === 0, 'history and loan survive a save');

console.log(fails ? fails + ' FAILED' : 'ALL OK');
process.exit(fails ? 1 : 0);
