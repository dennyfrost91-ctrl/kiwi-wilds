// node test/board.js : the 600-quest board is valid, repeatable, varied, and draws 10 different quests (headless)
const fs = require('fs'), path = require('path'), vm = require('vm');
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'traps', 'upgrades', 'profile', 'goals', 'quests', 'questpack', 'board', 'facts', 'foodweb', 'starter', 'map', 'parenting', 'player', 'course', 'homes', 'economy', 'save', 'animal', 'world']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'), { filename: f + '.js' });
const Evo = globalThis.Evo, B = Evo.board, dt = Evo.params.dt;
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok:', m); };

const all = []; let bad = 0;
for (let i = 0; i < B.COUNT; i++) { try { all.push(B.quest(i)); } catch (e) { bad++; console.log(e.message); } }
ok(B.COUNT === 600 && bad === 0, 'all 600 quests build');
ok(JSON.stringify(B.quest(77).spec) === JSON.stringify(B.quest(77).spec) && B.quest(77).id === B.quest(77).id, 'the same number gives the same quest');
ok(new Set(all.map(q => q.id)).size > 500, 'quests are mostly different (' + new Set(all.map(q => q.id)).size + ' unique)');
ok(new Set(all.map(q => q.theme)).size === 12, 'all 12 themes appear');
const d = B.draw(1), d2 = B.draw(2);
ok(d.length === 10 && new Set(d.map(q => q.i)).size === 10, 'a draw gives 10 different quests');
ok(JSON.stringify(d.map(q => q.i)) === JSON.stringify(B.draw(1).map(q => q.i)) && JSON.stringify(d.map(q => q.i)) !== JSON.stringify(d2.map(q => q.i)), 'same seed same draw, new seed new draw');
const stars = {}; for (const q of all) stars[q.stars] = (stars[q.stars] || 0) + 1;
console.log('stars:', JSON.stringify(stars), 'rewards', Math.min(...all.map(q => q.reward)), '-', Math.max(...all.map(q => q.reward)));
ok(all.every(q => q.reward >= 5 && q.reward <= 15), 'rewards are 5 to 15 Mauri');
let crash = 0;
for (let i = 0; i < B.COUNT; i += 25) { const w = new Evo.World(Evo.params, { mode: 'sandbox', scenario: B.register(i) }); w.env.eventIn = 1e9; try { for (let s = 0; s < 5 / dt; s++) w.step(dt); } catch (e) { crash++; console.log(i, e.message); } }
ok(crash === 0, 'sample quests run without crashing');
process.exit(fails ? 1 : 0);
