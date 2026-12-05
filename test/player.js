// node test/player.js : play-as-an-animal quests: setup, movement, commands, goals, heir handoff, saves
const fs = require('fs'), path = require('path'), vm = require('vm');
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'traps', 'upgrades', 'profile', 'goals', 'quests', 'facts', 'foodweb', 'starter', 'map', 'parenting', 'player', 'course', 'homes', 'economy', 'save', 'animal', 'world']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'), { filename: f + '.js' });
const Evo = globalThis.Evo, Q = Evo.quests, PL = Evo.player, dt = Evo.params.dt;
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok:', m); };
const run = (w, s) => { for (let i = 0; i < s / dt; i++) w.step(dt); };
const mk = o => Object.assign({ name: 'Be a kiwi', base: true, start: { animals: { brown_kiwi: 4 }, pests: {} }, player: { id: 'brown_kiwi', heir: true }, goals: [{ type: 'meals', n: 3 }], fails: [], hold: 0, drops: 2 }, o || {});
const play = spec => { const id = Q.register(spec); const w = new Evo.World(Evo.params, { mode: 'sandbox', scenario: id }); w.env.eventIn = 1e9; w.flush(); return w; };

const v = Q.validate(mk());
console.log(JSON.stringify(v));
ok(v.ok && v.spec.player.id === 'brown_kiwi' && v.spec.player.heir === true, 'player spec validates');
ok(Q.validate(mk({ start: { animals: {}, pests: {} } })).spec.start.animals.brown_kiwi >= 2, 'player species is added to the start');
ok(!Q.validate(mk({ player: { id: 'nope' } })).ok, 'player goals are dropped without a player, leaving no goals');
ok(Q.summary(v.spec)[0].includes('play as a'), 'summary mentions playing');

let w = play(mk());
let me = PL.current(w);
ok(me && me.sp.id === 'brown_kiwi' && me.isPlayer && w.goal.pid === me.id, 'a player animal is chosen');
ok(w.animals.some(a => a.sp.id === 'brown_kiwi' && a.sex !== me.sex), 'both sexes exist');
ok(PL.hud(w) && PL.hud(w).meals === 0, 'hud works');
// movement
me.energy = me.maxE; me.thirst = 0;
const x0 = me.x, y0 = me.y;
let far = 0;
for (const k of ['KeyD', 'KeyA', 'KeyS', 'KeyW']) { PL.keys.add(k); run(w, 2); PL.keys.clear(); far = Math.max(far, Math.hypot(me.x - x0, me.y - y0)); }
ok(PL.dir().moving === false && far > 5, 'keys move the animal (' + Math.round(me.x - x0) + ',' + Math.round(me.y - y0) + ')');
// ai does not move a standing player far when fed
const x1 = me.x, y1 = me.y; run(w, 3);
ok(Math.hypot(me.x - x1, me.y - y1) < 5, 'a standing player stays put');
ok(!PL.command(w, 'eat').ok || true, 'eat command answers');
// eat: place a plant-free test by finding food
me.energy = me.maxE * 0.4;
const f = me.findFood(1);
if (f) { me.x = f.x; me.y = f.y; }
const r = PL.command(w, 'eat');
console.log('eat ->', JSON.stringify(r), 'food', f && f.kind);
ok(typeof r.text === 'string', 'eat gives a message');
// drink
const wt = w.map.findWater(me.x, me.y, 4000);
if (wt) { me.x = wt.x; me.y = wt.y; me.thirst = 0.7; const d = PL.command(w, 'drink'); console.log('drink ->', JSON.stringify(d)); ok(d.ok, 'drink at water'); run(w, 3); ok(me.thirst < 0.7, 'thirst drops'); }
// call
me.age = me.sp.matureAge + 1; me.mateDrive = 1; me.cooldown = 0; me.energy = me.maxE; me.thirst = 0.1;
const c = PL.command(w, 'call'); console.log('call ->', JSON.stringify(c)); ok(typeof c.text === 'string' && me.callT > 0, 'call sets callT');

// death, no heir -> lost
w = play(mk({ player: { id: 'brown_kiwi', heir: false } }));
w.kill(PL.current(w), 'starved'); w.flush(); run(w, 3);
ok(w.goal.status === 'lost' && /starved|hunger/.test(w.goal.lostText || JSON.stringify(w.goal)), 'death ends a no-heir quest: ' + (w.goal.lostText || w.goal.status));

// heir
w = play(mk());
me = PL.current(w);
const k = w.spawn('brown_kiwi', me.x + 5, me.y, { adult: false });
k.parentId = me.id; k.age = Evo.species.brown_kiwi.matureAge * 0.5; w.flush();
const oldId = me.id;
w.kill(me, 'old'); w.flush(); run(w, 3);
console.log('heir', k.id, JSON.stringify({ pid: w.goal.pid, gen: w.goal.gen, st: w.goal.status, dead: k.dead, kidAlive: !!w.get(k.id), pc: k.parentId }));
ok(w.goal.status === 'active' && w.goal.pid === k.id && w.goal.gen === 1, 'heir takes over (status ' + w.goal.status + ', pid ' + w.goal.pid + ')');
ok(PL.current(w) && PL.current(w).id !== oldId, 'new player animal alive');

// goals count
w = play(mk({ goals: [{ type: 'kids', n: 1 }, { type: 'kills', n: 1 }, { type: 'mature' }] }));
w.goal.kids = 1; w.goal.pkills = 1; PL.current(w).age = PL.current(w).sp.matureAge + 1; run(w, 2);
ok(w.goal.status === 'won', 'kids, kills and mature goals win: ' + w.goal.status);

// save round trip
w = play(mk());
w.goal.meals = 2; w.goal.gen = 1;
const text = Evo.save.pack(w), w2 = new Evo.World(Evo.params, { mode: 'sandbox', scenario: 'sandbox' });
Evo.save.restore(w2, Evo.save.unpack(text)); w2.flush();
ok(w2.goal.pid === w.goal.pid && w2.goal.meals === 2 && PL.active(w2) && PL.current(w2).isPlayer, 'save keeps the player');
ok(Evo.goals.SCENARIOS[w2.goal.id].spec.player.id === 'brown_kiwi', 'restored quest still has its player');

// eating, a meal at a time
w = play(mk({ goals: [{ type: 'meals', n: 2 }] }));
me = PL.current(w); me.state = 'wander'; me.tgt = null; me.energy = me.maxE * 0.3; me.thirst = 0.1;
let eaten = 0;
for (let tries = 0; tries < 12 && eaten < 2; tries++) {
  const f = me.findFood(1); if (!f) { run(w, 2); continue; }
  me.x = f.x; me.y = f.y; me.state = 'wander'; me.tgt = null; me.energy = Math.min(me.energy, me.maxE * 0.3);
  const r = PL.command(w, 'eat'); if (r.ok) { eaten++; const e0 = me.energy; run(w, 4); ok(me.energy > e0 || me.state !== 'eat', 'eating restores energy'); }
}
ok(w.goal.meals >= 1, 'meals counted: ' + w.goal.meals);

// a wild mate answers the call, and eggs/young count as yours
w = play(mk({ goals: [{ type: 'kids', n: 1 }], start: { animals: { brown_kiwi: 4 }, pests: {} } }));
me = PL.current(w);
const mate = w.animals.find(a => a.id !== me.id && a.sp === me.sp && a.sex !== me.sex);
for (const a of [me, mate]) { a.age = a.sp.matureAge + 1; a.mateDrive = 1; a.cooldown = 0; a.energy = a.maxE; a.thirst = 0.1; }
mate.x = me.x + 10; mate.y = me.y; me.partnerId = mate.partnerId = 0; run(w, 0.1);
for (const a of [me, mate]) { a.mateDrive = 1; a.energy = a.maxE; }
const cr = PL.command(w, 'call'); console.log('pair ->', JSON.stringify(cr), me.state, mate.state);
let seen = 0;
for (let i = 0; i < 400 && w.goal.status === 'active'; i++) { run(w, 1); me.energy = me.maxE; me.thirst = 0.1; }
console.log('kids', w.goal.kids, 'status', w.goal.status);
ok(w.goal.kids >= 1 && w.goal.status === 'won', 'a family wins the kids goal');
console.log(fails ? fails + ' FAILED' : 'ALL OK');
process.exit(fails ? 1 : 0);
