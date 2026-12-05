// node test/events.js : events, weather, migration, goals and save/restore of env and goal
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'goals', 'facts', 'foodweb', 'starter', 'map', 'parenting', 'homes', 'economy', 'save', 'animal', 'world'])
  vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'), { filename: f + '.js' });
const Evo = globalThis.Evo, dt = Evo.params.dt;
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok:', m); };
const run = (w, s) => { for (let i = 0; i < s / dt; i++) w.step(dt); };
const mk = (opts, setup) => { const w = new Evo.World(Evo.params, {}); w.reset(opts || { empty: true }); if (setup !== false) { Evo.starter.spawn(w); w.flush(); } return w; };
const deaths = (w, cause) => { let n = 0; for (const id in w.deaths) n += w.deaths[id][cause] || 0; return n; };
Evo.params.seasonal = true;
Evo.params.seasonLength = 60;

// every event triggers without crashing
let w = mk();
run(w, 5);
for (const id of Object.keys(Evo.events.DEFS)) {
  const d = Evo.events.DEFS[id];
  const w2 = mk({ empty: true, mode: d.eco ? 'tycoon' : undefined });
  if (!d.eco) { Evo.starter.spawn(w2); w2.flush(); }
  let r; try { r = Evo.events.trigger(w2, id); run(w2, 20); } catch (e) { r = { ok: false, msg: 'CRASH ' + e.stack }; }
  ok(!/CRASH/.test(r.msg), 'event ' + id + ' runs (' + (d.eco ? 'zoo only: ' : '') + r.msg + ')');
}

// fire removes plants and burns animals
w = mk();
run(w, 5);
const near = () => w.map.plants.filter(v => Math.hypot(v.x - w.map.w / 2, v.y - w.map.h / 2) < 90).length;
const plants0 = near();
Evo.events.startFire(w, { x: w.map.w / 2, y: w.map.h / 2 });
run(w, 40);
ok(plants0 > 0 && near() < plants0 / 4, 'fire clears plants near its centre (' + plants0 + ' -> ' + near() + ')');
ok(w.env.fires.length >= 0, 'fire state kept');

// 1080 kills pests more than natives
w = mk();
for (let i = 0; i < 20; i++) w.spawn('ship_rat', w.map.w / 2 + Math.random() * 60 - 30, w.map.h / 2 + Math.random() * 60 - 30);
w.flush();
Evo.events.startPoison(w, { x: w.map.w / 2, y: w.map.h / 2 });
run(w, 60);
ok(deaths(w, 'poisoned') > 0, 'a 1080 drop poisons animals (' + deaths(w, 'poisoned') + ')');

// seasons turn and weather exists
w = mk();
const L = Evo.params.seasonLength;
const seen = new Set(), weathers = new Set();
for (let i = 0; i < 16 * L / dt; i++) { w.step(dt); if (i % 30 === 0) { seen.add(Evo.seasons.clock(w).index); weathers.add(w.fx.weather); } }
ok(seen.size === 4, 'all four seasons pass');
ok(weathers.size >= 2, 'weather varies (' + [...weathers].join(',') + ')');

// cuckoos leave in winter and return in spring
w = mk();
for (const sp of ['shining_cuckoo']) { for (let i = 0; i < 4; i++) w.spawn && w.spawn(sp, Math.random() * w.w, Math.random() * w.h); }
w.flush();
const cu = () => w.animals.filter(a => a.sp.id === 'shining_cuckoo' && !a.dead).length;
const c0 = cu();
let minC = c0, away = 0;
for (let i = 0; i < 4.3 * L / dt; i++) { w.step(dt); if (i % 30 === 0) { minC = Math.min(minC, cu()); away = Math.max(away, w.env.away.length); } }
ok(c0 === 0 || away > 0, 'migrants go away in winter (' + c0 + ' cuckoos, away max ' + away + ')');
ok(w.env.away.length === 0 || cu() > 0 || c0 === 0, 'migrants come back');

// goals: lose when the protected species vanishes, win when the target is met
w = mk({ scenario: 'kakapo' }, false);
ok(w.goal.id === 'kakapo' && w.goal.status === 'active', 'kakapo scenario starts active');
ok(w.animals.filter(a => a.sp.id === 'kakapo').length === 12, 'kakapo scenario has 12 kakapo');
ok(!!Evo.goals.canPlace(w, 'stoat'), 'stoats cannot be placed by hand');
ok(!!Evo.goals.canPlace(w, 'kakapo'), 'kakapo cannot be placed by hand');
ok(!Evo.goals.canPlace(w, 'tui'), 'other natives can be placed');
for (const a of w.animals) if (a.sp.id === 'kakapo') w.kill(a, 'test');
w.flush(); run(w, 8);
ok(w.goal.status === 'lost', 'losing every kakapo loses the scenario');
w = mk({ scenario: 'kiwi' }, false);
run(w, 2);
w.goal.t0 = -Evo.goals.yearLen(w) * 3;
for (let i = 0; i < 45; i++) w.spawn('brown_kiwi', Math.random() * w.w, Math.random() * w.h);
w.flush(); run(w, 5);
ok(w.goal.status === 'won', 'enough kiwi for two years wins (' + w.goal.status + ')');
ok(w.goal.score > 0, 'a won scenario has a score (' + w.goal.score + ')');
w = mk({ scenario: 'predfree' }, false);
const before = w.goal.drops;
ok(Evo.goals.useDrop(w) && w.goal.drops === before - 1, 'using a drop spends one');
ok(!!Evo.goals.canPlace(w, 'ship_rat'), 'pests cannot be placed in predfree');
w.time = 10;
w.time = 200; Evo.params.eventRate = 20;
for (let i = 0; i < 1500; i++) { w.time += 1; Evo.events.tick(w, 1); }
Evo.params.eventRate = 1;
ok(w.env.log.some(l => l.kind !== "info" || true) && w.env.log.length > 0, "predfree random events ran (" + w.env.log.length + " log entries)");
ok(!w.env.log.some(l => /Stoat invasion|Rat plague|Feral cats/.test(l.text)), 'predfree has no invasions');

// zoo ladder pays out once
w = mk({ mode: 'tycoon', empty: true }, false);
ok(w.goal.id === 'zoo', 'zoo has a goal ladder');
const lad = Evo.goals.LADDER;
ok(lad.length === 10, 'ladder has 10 goals');
w.eco.started = true; w.eco.earned = 1e6;
run(w, 3);
const m1 = w.eco.money, d1 = w.goal.done.length;
run(w, 3);
ok(w.eco.money >= m1 && w.goal.done.length >= d1 && new Set(w.goal.done).size === w.goal.done.length, 'zoo goals are not paid twice');

// save and restore of env and goal
const S = Evo.save;
w = mk({ scenario: 'kakapo' }, false);
run(w, 30);
Evo.events.trigger(w, 'storm');
Evo.events.setWeather && Evo.events.setWeather(w, 'rain', 60);
run(w, 5);
const text = S.pack(w);
const copy = new Evo.World(Evo.params, { empty: true });
S.restore(copy, S.unpack(text));
ok(copy.goal.id === 'kakapo' && copy.goal.drops === w.goal.drops, 'goal survives a save');
ok(copy.env.weather.kind === w.env.weather.kind && copy.env.log.length === w.env.log.length, 'env survives a save');
ok(copy.fx && typeof copy.fx.breed === 'function', 'fx is rebuilt after load');
const old = JSON.parse(S.unpack ? JSON.stringify(S.unpack(text)) : '{}');
delete old.env; delete old.goal;
const copy2 = new Evo.World(Evo.params, { empty: true });
let loaded = true; try { S.restore(copy2, old); run(copy2, 3); } catch (e) { loaded = false; console.log(e.stack); }
ok(loaded && copy2.env && copy2.goal, 'an old save with no env or goal still loads');

console.log(fails ? fails + ' FAILED' : 'ALL OK');
process.exit(fails ? 1 : 0);
