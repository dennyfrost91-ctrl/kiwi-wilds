// node test/quests.js : quest specs, validation, share codes, my quests, compiled play, rewards, saves
const fs = require('fs'), path = require('path'), vm = require('vm');
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'traps', 'upgrades', 'profile', 'goals', 'quests', 'facts', 'foodweb', 'starter', 'map', 'parenting', 'player', 'course', 'homes', 'economy', 'save', 'animal', 'world']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'), { filename: f + '.js' });
const Evo = globalThis.Evo, Q = Evo.quests, P = Evo.profile, dt = Evo.params.dt;
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok:', m); };
const run = (w, s) => { for (let i = 0; i < s / dt; i++) w.step(dt); };
const mk = (o) => Object.assign({ name: 'Test quest', base: true, start: { animals: { kakapo: 6 }, pests: { stoat: 2 } }, goals: [{ type: 'reach', id: 'kakapo', n: 8 }], fails: [{ type: 'extinct', id: 'kakapo' }], hold: 0, drops: 2 }, o || {});
const play = spec => { const id = Q.register(spec); const w = new Evo.World(Evo.params, { mode: 'sandbox', scenario: id }); w.env.eventIn = 1e9; return w; };

// validation
ok(!Q.validate(null).ok && !Q.validate('x').ok, 'junk is not a quest');
ok(Q.validate(mk()).ok, 'a good spec validates');
ok(!Q.validate(mk({ name: '  ' })).ok && !Q.validate(mk({ goals: [] })).ok, 'a quest needs a name and a goal');
const dirty = Q.validate(mk({ name: '<b>Hi</b> & "you"', start: { animals: { kakapo: 9999, nope: 5 }, pests: { stoat: 3, kakapo: 4 } }, goals: [{ type: 'reach', id: 'kakapo', n: 1e9 }, { type: 'reach', id: 'nope', n: 5 }, { type: 'bogus' }], hold: 99, drops: 500, eventBoost: -3 }));
ok(dirty.ok && dirty.spec.name === 'bHi/b you' && dirty.spec.start.animals.kakapo === 60 && !dirty.spec.start.animals.nope, 'names are cleaned, counts clamped, unknown species dropped');
ok(!dirty.spec.start.pests.kakapo && dirty.spec.start.pests.stoat === 3, 'only pests can be start pests');
ok(dirty.spec.goals.length === 1 && dirty.spec.goals[0].n === 300 && dirty.spec.hold === 10 && dirty.spec.drops === 12 && dirty.spec.eventBoost === 0.3, 'bad goals dropped and numbers clamped');
ok(Q.validate(mk({ goals: [{ type: 'reach', id: 'g:kiwi', n: 5 }] })).ok, 'a species group can be a target');
ok(Q.validate(mk({ goals: Array.from({ length: 30 }, () => ({ type: 'noDrops' })) })).spec.goals.length === 8, 'at most 8 goals');

// share codes
const spec = Q.validate(mk()).spec, code = Q.encode(spec);
ok(/^EVQ1:/.test(code) && Q.decode(code).ok && JSON.stringify(Q.decode(code).spec) === JSON.stringify(spec), 'a code round-trips');
ok(!Q.decode(code.slice(0, -2) + 'zz').ok && !Q.decode('hello').ok && !Q.decode(code.replace(/.$/, c => (c === 'A' ? 'B' : 'A')) ).ok, 'damaged or fake codes are rejected');
const evil = 'EVQ1:' + Buffer.from(JSON.stringify({ name: 'x', goals: [{ type: 'reach', id: '__proto__', n: 5 }] })).toString('base64');
ok(!Q.decode(evil).ok, 'a code with no checksum is rejected');
ok(Q.decode(Q.encode(Q.validate(mk({ name: 'Kākāpō ngā manu' })).spec)).spec.name.indexOf('Kākāpō') === 0, 'macrons survive a code');

// my quests
ok(Q.list().length === 0, 'no quests at first');
const a1 = Q.add(spec), a2 = Q.add(spec);
ok(a1.ok && a1.id === a2.id && Q.list().length === 1 && Q.list()[0].spec.name === 'Test quest', 'a quest is saved once');
ok(!Q.add({ name: 'x' }).ok, 'an invalid quest is not saved');
Q.remove(a1.id); ok(Q.list().length === 0, 'a quest can be deleted');

// difficulty and rewards
const easy = Q.validate(mk({ start: { animals: { kakapo: 6 }, pests: {} }, drops: 5 })).spec;
const hard = Q.validate(mk({ start: { animals: { kakapo: 6 }, pests: { stoat: 20, ship_rat: 20 } }, drops: 0, hold: 2, eventBoost: 2, goals: [{ type: 'reach', id: 'kakapo', n: 30 }, { type: 'pestsBelow', n: 0 }, { type: 'noDrops' }] })).spec;
ok(Q.difficulty(easy) < Q.difficulty(hard) && Q.difficulty(hard) <= 5 && Q.difficulty(easy) >= 1, 'difficulty rises with pests, goals and limits');
ok(Q.reward(hard) <= 15 && Q.reward(easy) >= 3, 'rewards stay between 3 and 15');

// play: set-up, lines, win, reward once
P.reset();
let w = play(mk());
const g = w.goal;
ok(g.id === Q.idOf(spec) && g.spec && g.spec.name === 'Test quest' && g.status === 'active', 'a quest starts with its spec saved in the goal');
ok(w.animals.filter(a => a.sp.id === 'kakapo').length === 6 && w.animals.filter(a => a.sp.id === 'stoat').length === 2, 'it places the starting animals and pests');
run(w, 3);
ok(g.lines.length >= 2 && /reach 8/.test(g.lines[0].text) && g.progress > 0 && g.progress < 1, 'it shows goal lines and progress');
for (let i = 0; i < 4; i++) w.spawn('kakapo', 100, 100, { adult: true }); w.flush();
run(w, 3);
ok(g.status === 'won', 'reaching the target wins (no hold)');
const m1 = P.get().quests.earned; ok(m1 === Q.reward(spec) && g.mauri === m1 && P.questDone(g.id), 'a win pays the quest reward (' + m1 + ')');
let w2 = play(mk()); for (let i = 0; i < 4; i++) w2.spawn('kakapo', 100, 100, { adult: true }); w2.flush(); run(w2, 3);
ok(w2.goal.status === 'won' && P.get().quests.earned === m1 && w2.goal.mauri === 0, 'the same quest pays Mauri only once');
P.reset();
const wins = []; for (let k = 0; k < 8; k++) { const ww = play(mk({ name: 'Q' + k, goals: [{ type: 'reach', id: 'kakapo', n: 7 }] })); ww.spawn('kakapo', 100, 100, { adult: true }); ww.spawn('kakapo', 100, 100, { adult: true }); ww.flush(); run(ww, 3); wins.push(ww.goal.status); }
ok(wins.every(s => s === 'won') && P.get().quests.earned === P.QUEST_DAILY_CAP, 'many quests in a day stop at the daily cap (' + P.get().quests.earned + '/' + P.QUEST_DAILY_CAP + ')');

// hold, losing, no-drops, time limit
w = play(mk({ goals: [{ type: 'keep', id: 'kakapo', min: 5 }], hold: 0.5 }));
run(w, 10); ok(w.goal.status === 'active' && w.goal.hold > 0, 'a hold goal counts up while the goal is met');
w.removeAll('kakapo'); run(w, 8); ok(w.goal.status === 'lost' && w.env.log.some(l => /last kakapo/i.test(l.text)), 'losing every focus animal fails the quest');
w = play(mk({ goals: [{ type: 'noDrops' }, { type: 'survive', years: 0.25 }] }));
ok(Evo.goals.useDrop(w) && (w.goal.dropsUsed || 0) === 1, 'using a drop is counted');
run(w, 5); ok(w.goal.status === 'lost', 'using a drop breaks a no-drops quest');
w = play(mk({ fails: [{ type: 'timeLimit', years: 0.25 }], goals: [{ type: 'reach', id: 'kakapo', n: 200 }] }));
w.time = Evo.goals.yearLen(w) * 0.3 + 1; run(w, 3); ok(w.goal.status === 'lost', 'running out of time fails the quest');
w = play(mk({ start: { animals: { kakapo: 6 }, pests: { stoat: 3, ship_rat: 3 } }, goals: [{ type: 'pestsBelow', n: 0 }], fails: [] }));
run(w, 3); ok(w.goal.status === 'active' && w.goal.progress >= 0 && /Pests left/.test(w.goal.lines[0].text), 'a wipe-out quest tracks pests');
w.removeAll('stoat'); w.removeAll('ship_rat'); run(w, 3); ok(w.goal.status === 'won', 'wiping out the pests wins');

// limits: traps stock and no hand removal
w = play(mk({ traps: { trap: 3, bait: 1 }, noHand: ['stoat'] }));
ok(w.goal.stock.trap === 3 && w.goal.stock.bait === 1, 'the quest sets the trap stock');
ok(/traps/.test(Evo.goals.canRemove(w, w.animals.find(a => a.sp.id === 'stoat'))), 'hand removal can be forbidden');
ok(Evo.goals.canPlace(w, 'stoat') !== null, 'pests cannot be imported');

// saves
w = play(mk()); run(w, 3);
const data = Evo.save.unpack(Evo.save.pack(w)); delete Evo.goals.SCENARIOS[w.goal.id];
const wl = new Evo.World(Evo.params, { mode: 'sandbox', empty: true }); Evo.save.restore(wl, data);
ok(wl.goal.id === w.goal.id && Evo.goals.SCENARIOS[wl.goal.id] && wl.goal.spec.name === 'Test quest', 'a saved quest reloads even if it was never in this browser');
run(wl, 3); ok(wl.goal.lines.length >= 2 && wl.goal.status === 'active', 'and keeps running');
ok(!Evo.goals.list().some(s => s.id === w.goal.id), 'custom quests are not in the built-in list');
// the Quest Creator's questions
let ans = Q.defaults(); ans.name = 'Kākāpō comeback'; ans.focus = 'kakapo';
ok(Q.STEPS.length === 7 && Q.STEPS[0].id === 'name' && Q.STEPS[Q.STEPS.length - 1].id === 'review', 'the creator asks 7 questions, ending in a review');
ok(Q.checkStep('name', Q.defaults()) !== '' && Q.checkStep('name', ans) === '' && Q.checkStep('focus', Object.assign({}, ans, { focus: 'nope' })) !== '', 'a step cannot be left without a name or a real animal');
ok(Q.checkStep('goals', Object.assign({}, ans, { grow: false })) !== '' && Q.checkStep('goals', ans) === '', 'at least one goal is needed');
let built = Q.validate(Q.fromAnswers(ans));
ok(built.ok && built.spec.goals[0].type === 'reach' && built.spec.goals[0].n === 20 && built.spec.start.animals.kakapo === 8 && built.spec.start.pests.stoat === 2 && built.spec.fails[0].type === 'extinct', 'default answers make a playable quest');
ans = Object.assign(Q.defaults(), { name: 'All the things', grow: true, keep: true, keepMin: 5, keepYears: 2, wipe: true, native: true, nativePct: 50, traps: true, trapsN: 10, noDrops: true, timeLimit: 6, trapStock: 'custom', trapN: 5, baitN: 2, handBlock: true, events: 2, drops: 0, base: false });
built = Q.validate(Q.fromAnswers(ans));
ok(built.ok && built.spec.goals.length === 6 && built.spec.hold === 2 && built.spec.fails.map(f => f.type).join() === 'extinct,collapse,timeLimit', 'every question maps to a goal, hold or lose rule');
ok(built.spec.traps.trap === 5 && built.spec.noHand.indexOf('stoat') >= 0 && built.spec.eventBoost === 2 && built.spec.drops === 0 && built.spec.base === false, 'the rules questions map to limits');
ok(Q.difficulty(built.spec) >= 4 && Q.summary(built.spec).length >= 9 && Q.summary(built.spec).every(s => s.length > 5), 'the review shows difficulty and a summary');
w = play(built.spec); run(w, 3);
ok(w.goal.status === 'active' && w.goal.lines.length >= 6 && w.goal.stock.trap === 5, 'a quest made by the creator plays');
const sh = Q.decode(Q.encode(built.spec)); ok(sh.ok && Q.idOf(sh.spec) === Q.idOf(built.spec), 'and shares as a code');

// typed answers -> the free offline reader
const PT = (about, rules, name) => Q.parseText({ name: name || 'T', about, rules: rules || '' });
{
  const r = PT('Save the kākāpō from stoats and rats. I play as a kakapo and have to raise a chick.', 'No 1080 poison, traps only, three years max');
  ok(r.ok && r.spec.player.id === 'kakapo' && r.spec.start.pests.stoat && r.spec.start.pests.ship_rat, 'reader: role and named pests (macrons ok)');
  ok(r.spec.goals.some(g => g.type === 'kids') && r.spec.drops === 0 && r.spec.noHand.includes('stoat') && r.spec.fails.some(f => f.type === 'timeLimit' && f.years === 3), 'reader: goal and rules (no 1080, traps only, three years)');
  const k = PT('Grow the kea flock to 30 while 5 possums and 3 stoats try to eat them', 'calm weather, 4 years, no new invasions');
  ok(k.ok && k.spec.goals[0].type === 'reach' && k.spec.goals[0].id === 'kea' && k.spec.goals[0].n === 30 && k.spec.start.pests.brushtail_possum === 5 && k.spec.eventBoost === 0.5 && k.spec.noInvade, 'reader: numbers, calm weather, no invasions');
  const p = PT('You are a brown kiwi. Grow up, eat 10 meals and have 2 chicks', 'one life');
  ok(p.ok && p.spec.player.id === 'brown_kiwi' && p.spec.player.heir === false && p.spec.goals.map(g => g.type).join() === 'mature,meals,kids', 'reader: player goals, one life');
  ok(PT('Wipe out all the pests and keep the native species healthy').spec.goals.some(g => g.type === 'pestsBelow'), 'reader: wipe out pests');
  ok(PT('Survive 3 years as a tuatara').spec.goals[0].years === 3, 'reader: survive N years');
  ok(!PT('hello there').ok && !PT('', '').ok && !Q.parseText({ name: '', about: 'kea' }).ok, 'reader: no animal, no answer or no name is refused');
  const big = PT('save the kea '.repeat(200) + ' <script>', 'x'.repeat(5000));
  ok(big.ok && big.spec.name === 'T' && big.spec.desc.indexOf('<') < 0, 'reader: huge or hostile text is trimmed and cleaned');
  // new kinds of quest
  const rc = PT('A race as a weka against 3 rivals. Touch 5 checkpoints.', 'You have 2 minutes');
  ok(rc.ok && rc.spec.kind === 'race' && rc.spec.player.id === 'weka' && rc.spec.course.n === 5 && rc.spec.course.rivals === 3 && rc.spec.fails.some(f => f.type === 'timer' && f.secs === 120), 'reader: a race with rivals, checkpoints and a clock');
  const ra = PT('A time trial for a pukeko. Dash to the finish line.', '');
  ok(ra.ok && ra.spec.kind === 'race' && ra.spec.course.rivals === 0 && ra.spec.player.id === 'pukeko', 'reader: a time trial has no rivals');
  const mz = PT('A big maze for a weka. Find the way out.', '3 minutes');
  ok(mz.ok && mz.spec.kind === 'maze' && mz.spec.course.size === 3 && mz.spec.fails.some(f => f.type === 'timer' && f.secs === 180), 'reader: a big maze with a clock');
  ok(PT('A maze for a kiwi', '').spec.kind === 'maze', 'reader: a maze with a kiwi');
  const vv = PT('Natives vs stoats. Natives must outnumber the pests 3 times over.', 'for 2 years');
  ok(vv.ok && vv.spec.kind === 'versus' && vv.spec.goals.some(g => g.type === 'outnumber' && g.ratio === 3) && vv.spec.hold === 2 && vv.spec.start.pests.stoat, 'reader: natives versus stoats');
  const ov = PT('Play as a stoat. The pests take over and outnumber the natives 2 to 1.', '');
  ok(ov.ok && ov.spec.kind === 'versus' && ov.spec.player.id === 'stoat' && ov.spec.goals.some(g => g.type === 'overrun'), 'reader: playing the invaders');
  ok(PT('Grow the kea flock to 30 while 3 stoats try to eat them. Dash around to find food.', '').spec.kind === undefined, 'reader: ordinary quests with words like dash stay ordinary');
  ok(PT('Save the kakapo and keep them safe', 'finish by year 3').spec.kind === undefined, 'reader: finishing a rescue is not a race');
  const w2 = play(k.spec); run(w2, 3); ok(w2.goal.status === 'active', 'reader: its quest plays');
}

// typed answers -> Claude (the network is faked)
const reply = obj => async () => ({ ok: true, status: 200, json: async () => ({ content: [{ text: 'Here you go: ' + JSON.stringify(obj) }] }) });
const A = { name: 'Kakapo Comeback', about: 'Save the kakapo. I play as one.', rules: 'no 1080' };
(async () => {
  ok((await Q.fromText(A, { key: '' })).needKey, 'no key: asks for one');
  ok(!(await Q.fromText({ name: '', about: 'x' }, { key: 'k', fetch: reply({}) })).ok, 'a name is needed');
  let seen;
  const good = { name: 'ignored', start: { animals: { kakapo: 6 }, pests: { stoat: 2 } }, player: { id: 'kakapo', heir: true }, goals: [{ type: 'kids', n: 1 }, { type: 'bogus' }], drops: 0 };
  const r = await Q.fromText(A, { key: 'k', fetch: async (u, o) => { seen = { u, o }; return reply(good)(); } });
  ok(r.ok && r.spec.name === 'Kakapo Comeback' && r.spec.player.id === 'kakapo' && r.spec.goals.length === 1 && r.spec.drops === 0, 'a good reply becomes a cleaned spec with the typed name');
  const b = JSON.parse(seen.o.body);
  ok(/anthropic/.test(seen.u) && seen.o.headers['x-api-key'] === 'k' && /haiku/.test(b.model) && b.messages[0].content.includes('no 1080') && b.system.includes('kakapo'), 'the request carries the key, model, answers and species list');
  ok(!(await Q.fromText(A, { key: 'k', fetch: reply({ error: 'not a quest' }) })).ok, 'an error reply is refused');
  ok(!(await Q.fromText(A, { key: 'k', fetch: async () => ({ ok: true, status: 200, json: async () => ({ content: [{ text: 'sorry' }] }) }) })).ok, 'junk is refused');
  const bad = await Q.fromText(A, { key: 'k', fetch: async () => ({ ok: false, status: 401 }) }); ok(!bad.ok && bad.needKey, '401 asks for the key again');
  ok(!(await Q.fromText(A, { key: 'k', fetch: async () => { throw new Error('offline'); } })).ok, 'offline is handled');
  Q.setApiKey('abc'); ok(Q.apiKey() === 'abc', 'the key is kept'); Q.setApiKey(''); ok(Q.apiKey() === '', 'and can be cleared');
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  process.exit(fails ? 1 : 0);
})();
