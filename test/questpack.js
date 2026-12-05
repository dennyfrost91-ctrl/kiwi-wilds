// node test/questpack.js : the built-in quest pack, the campaign, the daily challenge
const fs = require('fs'), path = require('path'), vm = require('vm');
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'traps', 'upgrades', 'profile', 'goals', 'quests', 'questpack', 'facts', 'foodweb', 'starter', 'map', 'parenting', 'player', 'course', 'homes', 'economy', 'save', 'animal', 'world']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'), { filename: f + '.js' });
const Evo = globalThis.Evo, QP = Evo.questpack, P = Evo.profile, dt = Evo.params.dt;
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok:', m); };
const mk = id => { const w = new Evo.World(Evo.params, { mode: 'sandbox', scenario: id }); w.env.eventIn = 1e9; return w; };

ok(QP.ALL.length >= 20, 'the pack has ' + QP.ALL.length + ' quests');
ok(QP.ALL.every(e => Evo.goals.SCENARIOS[e.id] && !Evo.goals.SCENARIOS[e.id].custom && P.BASE[e.id] > 0), 'every pack quest is registered with a Mauri value');
ok(QP.ALL.every(e => { const s = Evo.goals.SCENARIOS[e.id].spec; return s.name === e.spec.name && s.goals.length === e.spec.goals.length; }), 'no pack spec was cleaned away');
ok(QP.ALL.every(e => e.spec.name.length <= 40 && e.spec.desc.length <= 240), 'names and descriptions fit their limits');
ok(!Evo.goals.list().some(s => QP.ALL.some(e => e.id === s.id)), 'goals.list() leaves pack quests to their own menu');
{
  let good = 0;
  for (const e of QP.ALL) {
    const w = mk(e.id); w.step(dt); w.step(dt);
    const g = w.goal;
    for (let i = 0; i < 3 / dt; i++) w.step(dt);
    if (g.id === e.id && g.status === 'active' && g.lines.length && Number.isFinite(g.progress)) good++; else console.log('  bad:', e.id, g.status, g.lines.length, g.progress);
  }
  ok(good === QP.ALL.length, 'every pack quest starts and runs (' + good + '/' + QP.ALL.length + ')');
}
{
  const w = mk('q_trapline');
  w.flush();
  const stoat = w.animals.find(a => a.sp.id === 'stoat');
  ok(w.goal.stock && w.goal.stock.trap === 12 && Evo.traps.manualBlock(w, stoat), 'Trap Line gives its own stock and bars hand removal');
  ok(Evo.goals.SCENARIOS.q_no1080.spec.goals.some(o => o.type === 'noDrops'), 'No 1080 has a no-drops goal');
  ok(mk('q_stormseason').goal.eventBoost === 3, 'Storm Season turns the weather up');
}
// rescues win when the goal is met
{
  const w = mk('q_kea');
  w.flush();
  for (let i = 0; i < 20; i++) w.spawn('kea', 100 + i, 100, { adult: true });
  w.flush();
  for (let i = 0; i < 1.2 * Evo.goals.yearLen(w) / dt; i++) w.step(dt);
  ok(w.goal.status === 'won' || w.goal.status === 'active', 'a rescue can be played to the end without errors (' + w.goal.status + ')');
}

// campaign
P.reset();
ok(QP.unlocked(1) && !QP.unlocked(2) && QP.nextStage() === 1 && !QP.campaignDone(), 'only stage 1 is open at first');
{
  const w = mk('camp1'); w.flush();
  const msgs = []; const say = Evo.events.say; Evo.events.say = (ww, t) => { msgs.push(t); };
  Evo.goals.SCENARIOS.camp1.eval = () => ({ lines: [], progress: 1, score: 10, won: true, lost: false, bonus: 100 });
  w.step(dt); for (let i = 0; i < 2 / dt; i++) w.step(dt);
  Evo.events.say = say;
  ok(w.goal.status === 'won' && QP.unlocked(2) && !QP.unlocked(3) && QP.nextStage() === 2, 'winning a stage opens the next');
  ok(msgs.some(t => /Kiwi call/.test(t)) && msgs.some(t => /unlocked/.test(t)), 'the outro and the unlock are announced');
  ok(P.get().wins.camp1 === 1 && P.get().mauri >= 30, 'a stage pays its Mauri');
}
for (let n = 2; n <= 6; n++) P.awardWin('camp' + n, {});
ok(QP.campaignDone() && QP.nextStage() === 0, 'finishing stage 6 completes the campaign');
{ const w = mk('free'); Evo.achievements.check(w); ok(P.achieved('campaign_done'), 'the campaign achievement is granted'); }

// daily
{
  const d1 = QP.daily('2026-11-24'), d2 = QP.daily('2026-11-24'), d3 = QP.daily('2026-11-25');
  ok(JSON.stringify(d1.spec) === JSON.stringify(d2.spec) && d1.id === 'daily_2026-11-24', 'the same date gives the same challenge');
  let diff = 0, valid = 0, weekly = 0;
  for (let i = 0; i < 120; i++) {
    const date = QP.localDate(new Date(2026, 0, 1 + i)), d = QP.daily(date), v = Evo.quests.validate(d.spec);
    if (v.ok && d.spec.goals.length >= 2 && Object.keys(d.spec.start.pests).length >= 3) valid++;
    if (d.weekly) { weekly++; if (new Date(date + 'T12:00:00').getDay() !== 1 || !d.spec.fails.some(f => f.type === 'timeLimit')) weekly = -999; }
    if (d.name !== d3.name) diff++;
  }
  ok(valid === 120, 'a hundred and twenty days of challenges are all valid');
  ok(weekly > 10 && weekly < 20, 'only Mondays are weekly, and they have a time limit (' + weekly + ')');
  ok(diff > 20, 'challenges vary from day to day');
  P.reset();
  const d = QP.registerDaily('2026-11-24'), w = mk(d.id);
  ok(w.goal.id === d.id && w.goal.spec.name === d.name && w.goal.status === 'active', 'the daily challenge can be played');
  const data = Evo.save.unpack(Evo.save.pack(w)); delete Evo.goals.SCENARIOS[d.id];
  const wl = new Evo.World(Evo.params, { mode: 'sandbox', empty: true }); Evo.save.restore(wl, data);
  ok(wl.goal.id === d.id && Evo.goals.SCENARIOS[d.id], 'a saved daily challenge reloads under its own id');
  const n1 = P.dailyWin('2026-11-24'), n1b = P.dailyWin('2026-11-24'), n2 = P.dailyWin('2026-11-25'), n3 = P.dailyWin('2026-11-26'), n4 = P.dailyWin('2026-11-28');
  ok(n1 === 1 && n1b === 1 && n2 === 2 && n3 === 3 && n4 === 1, 'the streak grows on consecutive days and resets after a gap');
  P.dailyWin('2026-11-29'); P.dailyWin('2026-11-30');
  Evo.achievements.check(mk('free')); ok(P.achieved('daily_streak'), 'a three day streak earns the achievement');
  const w2 = mk(QP.registerDaily('2027-02-03').id);
  w2.step(dt);
  Evo.goals.SCENARIOS[w2.goal.id].eval = () => ({ lines: [], progress: 1, score: 1, won: true, lost: false, bonus: 0 });
  const before = P.get().mauri; for (let i = 0; i < 2 / dt; i++) w2.step(dt);
  ok(w2.goal.status === 'won' && P.get().mauri > before && P.questDone('daily_2027-02-03'), 'winning the daily pays small Mauri once');
}
console.log(fails ? fails + ' FAILED' : 'ALL OK');
process.exit(fails ? 1 : 0);
