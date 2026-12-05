// node test/course.js : race, maze and native-vs-pest quests (specs, courses, scripted play, saves)
const fs = require('fs'), path = require('path'), vm = require('vm');
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'traps', 'upgrades', 'profile', 'goals', 'quests', 'facts', 'foodweb', 'starter', 'map', 'parenting', 'player', 'course', 'homes', 'economy', 'save', 'animal', 'world']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'), { filename: f + '.js' });
const Evo = globalThis.Evo, Q = Evo.quests, PL = Evo.player, C = Evo.course, dt = Evo.params.dt;
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok:', m); };
const run = (w, s) => { for (let i = 0; i < s / dt; i++) w.step(dt); };
const race = o => Object.assign({ kind: 'race', name: 'Weka Sprint', player: { id: 'weka' }, course: { n: 3, rivals: 2 }, goals: [{ type: 'course' }], fails: [{ type: 'timer', secs: 300 }] }, o || {});
const maze = o => Object.assign({ kind: 'maze', name: 'Weka Maze', player: { id: 'weka' }, course: { size: 1 }, goals: [{ type: 'course' }], fails: [{ type: 'timer', secs: 400 }] }, o || {});
const play = spec => { const id = Q.register(spec); const w = new Evo.World(Evo.params, { mode: 'sandbox', scenario: id }); w.env.eventIn = 1e9; w.flush(); return w; };

// press the movement keys that point at (x, y)
function head(me, x, y) {
  PL.keys.clear();
  const dx = x - me.x, dy = y - me.y;
  if (Math.abs(dx) >= Math.abs(dy)) { if (dx > 3) PL.keys.add('KeyD'); else if (dx < -3) PL.keys.add('KeyA'); else if (dy > 3) PL.keys.add('KeyS'); else if (dy < -3) PL.keys.add('KeyW'); }
  else if (dy > 3) PL.keys.add('KeyS'); else if (dy < -3) PL.keys.add('KeyW'); else if (dx > 3) PL.keys.add('KeyD'); else if (dx < -3) PL.keys.add('KeyA');
}
// diagonal heading for open ground
function aim(me, x, y) {
  PL.keys.clear();
  const dx = x - me.x, dy = y - me.y;
  if (dx > 6) PL.keys.add('KeyD'); else if (dx < -6) PL.keys.add('KeyA');
  if (dy > 6) PL.keys.add('KeyS'); else if (dy < -6) PL.keys.add('KeyW');
}

// ---- specs ----
let v = Q.validate(race());
ok(v.ok && v.spec.kind === 'race' && v.spec.course.n === 3 && v.spec.course.rivals === 2, 'a race validates');
ok(v.spec.base === false && !Object.keys(v.spec.start.pests).length && v.spec.start.animals.weka === 1 && v.spec.player.heir === false && v.spec.noEvents, 'a race clears the forest, pests, young and weather');
ok(!Q.validate(race({ player: null })).ok, 'a race needs an animal');
ok(Q.validate(race({ goals: [{ type: 'meals', n: 3 }], hold: 3, start: { animals: { weka: 9 }, pests: { stoat: 5 } } })).spec.goals.length === 1, 'a race has only the course goal');
ok(Q.validate(race({ course: { n: 99, rivals: 99 } })).spec.course.n === 8 && Q.validate(race({ course: { n: 99, rivals: 99 } })).spec.course.rivals === 6, 'race size is capped');
ok(Q.validate(race({ fails: [{ type: 'timer', secs: 5 }, { type: 'extinct', id: 'weka' }] })).spec.fails.length === 1 && Q.validate(race({ fails: [{ type: 'timer', secs: 5 }] })).spec.fails[0].secs === 20, 'only the clock is kept, and it has a floor');
ok(Q.validate(maze()).spec.course.size === 1 && Q.validate(maze({ course: { size: 9 } })).spec.course.size === 3, 'maze size is clamped');
const eco = Q.validate({ name: 'Plain', start: { animals: { kakapo: 8 }, pests: {} }, goals: [{ type: 'reach', id: 'kakapo', n: 12 }] });
ok(eco.ok && eco.spec.kind === undefined && !('course' in eco.spec), 'an ordinary quest has no kind, so old quests and codes are unchanged');
ok(Q.validate({ name: 'X', kind: 'bogus', start: { animals: {}, pests: {} }, goals: [{ type: 'pestsBelow', n: 0 }] }).spec.kind === undefined, 'an unknown kind is ordinary');
ok(!Q.validate({ name: 'Cheat', start: { animals: {}, pests: {} }, goals: [{ type: 'course' }] }).ok, 'a course goal outside a race is dropped');
ok(Q.validate({ name: 'Cheat', start: { animals: { weka: 3 }, pests: {} }, player: { id: 'weka' }, goals: [{ type: 'meals', n: 2 }], fails: [{ type: 'timer', secs: 30 }] }).spec.fails.length === 0, 'the race clock is dropped from ordinary quests');
const vs = Q.validate({ name: 'Natives vs Pests', kind: 'versus', start: { animals: { weka: 8 }, pests: { stoat: 4 } }, goals: [] });
ok(vs.ok && vs.spec.goals[0].type === 'outnumber' && vs.spec.hold >= 0.5, 'a versus quest gets a default goal and a hold');
ok(Q.validate({ name: 'Ratio', start: { animals: {}, pests: { stoat: 4 } }, goals: [{ type: 'outnumber', ratio: 4 }], hold: 0 }).spec.hold === 0.5, 'a ratio goal must be held');
ok(Q.validate({ name: 'Ratio', start: { animals: {}, pests: { stoat: 4 } }, goals: [{ type: 'overrun', ratio: 99 }] }).spec.goals[0].ratio === 10, 'ratio is capped');
const dec = Q.decode(Q.encode(v.spec)); ok(dec.ok && JSON.stringify(dec.spec) === JSON.stringify(v.spec), 'a race survives a share code');
ok(Q.summary(v.spec).join('|').includes('race as a weka') && Q.summary(v.spec).join('|').includes('3 checkpoints') && Q.summary(Q.validate(maze()).spec).join('|').includes('maze'), 'summaries read well');
ok(Q.difficulty(Q.validate(race({ course: { n: 6, rivals: 5 } })).spec) > Q.difficulty(Q.validate(race({ course: { n: 2, rivals: 0 }, fails: [] })).spec), 'more rivals make a race harder');

// ---- a race, driven with the keys ----
let w = play(race());
for (const a of w.animals) if (a.racer) a.skill = 0.5;
let me = PL.current(w), g = w.goal;
ok(me && me.sp.id === 'weka' && g.course.pts.length === 3 && w.animals.filter(a => a.racer).length === 2, 'the race is laid out with two rivals');
const m = 90;
ok([g.course.start].concat(g.course.pts).every(p => p.x > m && p.y > m && p.x < w.map.w - m && p.y < w.map.h - m && !w.map.isWaterAt(p.x, p.y)), 'every point is on dry land inside the map');
let prev = g.course.start, clear = true;
for (const p of g.course.pts) { for (let i = 0; i <= 150; i++) if (w.map.isWaterAt(prev.x + (p.x - prev.x) * i / 150, prev.y + (p.y - prev.y) * i / 150)) clear = false; prev = p; }
ok(clear, 'each leg crosses no water');
ok(Math.hypot(me.x - g.course.start.x, me.y - g.course.start.y) < 60, 'you start at the start line');
const x0 = me.x, y0 = me.y;
PL.keys.add('KeyD'); run(w, 3); PL.keys.clear();
ok(Math.hypot(me.x - x0, me.y - y0) < 1 && C.locked(w), 'you cannot move during the countdown');
ok(w.animals.filter(a => a.racer).every(a => Math.hypot(a.x - g.course.start.x, a.y - g.course.start.y) < 80), 'rivals wait at the start too');
run(w, 3);
ok(!C.locked(w) && C.hud(w).total === 3 && C.hud(w).next === 1, 'the race starts after the countdown');
let t = 0, steps = 0;
while (w.goal.status === 'active' && t < 600) {
  const tg = g.course.pts[Math.min(g.cp, 2)];
  aim(me, tg.x, tg.y); if (Math.hypot(tg.x - me.x, tg.y - me.y) > 150) PL.keys.add('ShiftLeft');
  run(w, 0.25); t += 0.25;
}
PL.keys.clear();
console.log('race finished in', Math.round(g.finishT), 's status', g.status, 'cp', g.cp, 'rivals', w.animals.filter(a => a.racer).map(a => a.cp).join(','));
ok(g.status === 'won' && g.cp === 3 && g.finishT > 5, 'running the checkpoints wins the race');
ok(g.score > 300 && g.mauri > 0, 'a win scores and earns Mauri (' + g.score + ', ' + g.mauri + ')');

// rivals alone finish the course, and the first one home beats you
w = play(race({ course: { n: 2, rivals: 3 }, fails: [] })); g = w.goal;
run(w, 5 + 120);
ok(g.status === 'lost' && g.rivalWon, 'a rival who finishes first beats you');
ok(w.animals.filter(a => a.racer).some(a => a.cp >= 2), 'a rival ran the whole course');

// the clock
w = play(race({ course: { n: 2, rivals: 0 }, fails: [{ type: 'timer', secs: 20 }] })); g = w.goal;
run(w, 5 + 19); ok(g.status === 'active', 'the clock gives you your time');
run(w, 4); ok(g.status === 'lost', 'the clock runs out');
w = play(race({ course: { n: 1, rivals: 0 }, fails: [{ type: 'timer', secs: 40 }] })); g = w.goal; me = PL.current(w);
run(w, 5.1); me.x = g.course.pts[0].x; me.y = g.course.pts[0].y; run(w, 1);
ok(g.status === 'won', 'touching the last checkpoint wins at once');

// an ordinary animal's needs do not matter in a race, and it cannot die of them
w = play(race({ course: { n: 1, rivals: 0 }, fails: [] })); me = PL.current(w); run(w, 400);
ok(!me.dead && me.energy > me.maxE * 0.9 && me.thirst < 0.1, 'hunger and thirst are off');

// ---- a maze ----
for (const size of [1, 2, 3]) {
  w = play(maze({ course: { size } })); g = w.goal; me = PL.current(w);
  const t = w.map.tile, S = C.MAZE_SIZES[size - 1], box = g.course.box;
  ok(box && g.course.pts.length === 1, 'maze ' + size + ' is built (' + Math.round((box.x1 - box.x0) / t) + 'x' + Math.round((box.y1 - box.y0) / t) + ' tiles)');
  // can you get from the start to the exit on foot?
  const tc = p => [Math.floor(p.x / t), Math.floor(p.y / t)];
  const [sx, sy] = tc(g.course.start), [ex, ey] = tc(g.course.pts[0]);
  const prev = new Map(), q = [[sx, sy]]; prev.set(sy * w.map.cols + sx, null);
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = ny * w.map.cols + nx;
      if (prev.has(k) || w.map.isWaterAt((nx + 0.5) * t, (ny + 0.5) * t)) continue;
      prev.set(k, [x, y]); q.push([nx, ny]);
    }
  }
  const goal = ey * w.map.cols + ex;
  ok(prev.has(goal), 'maze ' + size + ' has a way through');
  if (size === 1) {
    const path = []; for (let k = goal; k !== null && k !== undefined;) { const [px, py] = [k % w.map.cols, Math.floor(k / w.map.cols)]; path.unshift({ x: (px + 0.5) * t, y: (py + 0.5) * t }); const p = prev.get(k); k = p ? p[1] * w.map.cols + p[0] : null; }
    ok(path.length > 20, 'the way through is a real maze (' + path.length + ' tiles)');
    run(w, 2.1);
    let i = 0, guard = 0;
    while (w.goal.status === 'active' && guard++ < 6000 && i < path.length) {
      if (Math.hypot(path[i].x - me.x, path[i].y - me.y) < 7) { i++; continue; }
      head(me, path[i].x, path[i].y); run(w, dt * 2);
    }
    PL.keys.clear(); run(w, 1.2);
    console.log('maze solved in', Math.round(g.finishT), 's at step', i, '/', path.length, 'status', g.status);
    ok(g.status === 'won', 'walking the corridors solves the maze');
  }
}
// walls hold
w = play(maze({ course: { size: 1 }, fails: [] })); g = w.goal; me = PL.current(w); run(w, 2.1);
let crossed = false;
for (const k of ['KeyA', 'KeyW', 'KeyD', 'KeyS']) { for (let i = 0; i < 90; i++) { PL.keys.clear(); PL.keys.add(k); PL.keys.add('ShiftLeft'); run(w, 0.1); if (w.map.isWaterAt(me.x, me.y)) crossed = true; me.burstLeft = me.sp.burst; } }
PL.keys.clear();
const inside = me.x > g.course.box.x0 && me.x < g.course.box.x1 && me.y > g.course.box.y0 && me.y < g.course.box.y1;
ok(!crossed && inside, 'you cannot push through the walls, even sprinting');

// ---- native vs pest ----
const vsSpec = o => Object.assign({ name: 'Natives vs Stoats', kind: 'versus', base: false, start: { animals: { weka: 20, kakapo: 6 }, pests: { stoat: 2 } }, goals: [{ type: 'outnumber', ratio: 4 }], hold: 0.5, fails: [{ type: 'pestsAbove', n: 80 }], noInvade: true }, o || {});
w = play(vsSpec()); g = w.goal;
run(w, 3);
const line = g.lines.map(l => l.text).join(' | ');
console.log(line);
ok(/Natives \d+ vs pests \d+ \(need 4 to 1\)/.test(line), 'the ratio is shown');
let n = 0; for (let i = 0; i < 4000 && w.goal.status === 'active'; i++) { run(w, 1); n++; }
console.log('versus ended', g.status, 'after', n, 's');
ok(g.status !== 'active', 'a versus quest reaches a result');
w = play(vsSpec({ start: { animals: { weka: 3 }, pests: { stoat: 6, ship_rat: 6 } }, goals: [{ type: 'overrun', ratio: 2 }], fails: [{ type: 'pestsGone' }], hold: 0.5 }));
ok(Q.summary(w.goal.spec).join('|').includes('Pests outnumber natives 2 to 1') && Q.summary(w.goal.spec).join('|').includes('every pest is wiped out'), 'an invader quest reads right');
w = play(vsSpec({ start: { animals: { weka: 30 }, pests: { stoat: 2 } }, goals: [{ type: 'outnumber', ratio: 3 }], hold: 0.5 })); g = w.goal;
for (const a of w.animals) if (a.sp.id === 'stoat') w.removeAnimal(a);
w.flush();
run(w, Evo.goals.yearLen(w) * 0.6);
ok(g.status === 'won', 'with the pests gone and held, natives win');

// ---- saves ----
w = play(race({ course: { n: 3, rivals: 2 } })); g = w.goal; me = PL.current(w); run(w, 12);
const text = Evo.save.pack(w), w2 = new Evo.World(Evo.params, { mode: 'sandbox', scenario: 'sandbox' });
Evo.save.restore(w2, Evo.save.unpack(text)); w2.flush();
ok(w2.goal.course && w2.goal.course.pts.length === 3 && w2.animals.filter(a => a.racer).length === 2, 'a saved race restores its course and rivals');
const r0 = w2.animals.filter(a => a.racer).map(a => Math.round(a.x) + ',' + Math.round(a.y));
run(w2, 10);
ok(w2.animals.filter(a => a.racer).some((a, i) => Math.round(a.x) + ',' + Math.round(a.y) !== r0[i]), 'restored rivals keep running');
ok(PL.current(w2) && C.hud(w2) && C.hud(w2).total === 3, 'the course panel works after loading');
w = play(maze({ course: { size: 1 } })); const wallN = w.map.water.reduce((a, b) => a + b, 0);
const w3 = new Evo.World(Evo.params, { mode: 'sandbox', scenario: 'sandbox' });
Evo.save.restore(w3, Evo.save.unpack(Evo.save.pack(w))); w3.flush();
ok(w3.map.water.reduce((a, b) => a + b, 0) === wallN && w3.goal.course.kind === 'maze', 'a saved maze keeps its walls');

console.log(fails ? fails + ' FAILED' : 'ALL OK');
process.exit(fails ? 1 : 0);
