// node test/profile.js : Mauri profile, Sanctuary Shop perks, scenario rewards
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = path.join(__dirname, '..', 'src');
const store = {};
globalThis.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'profile', 'goals', 'facts', 'map', 'parenting', 'homes', 'economy', 'save', 'animal', 'world']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'), { filename: f + '.js' });
const Evo = globalThis.Evo, P = Evo.profile, E = Evo.economy;
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok:', m); };

ok(P.mauri() === 0 && Object.keys(P.get().owned).length === 0, 'a new profile is empty');
let v = P.winValue('kiwi', { drops: 0 });
ok(v.first && v.total === Math.round(P.BASE.kiwi * 1.5), 'first win pays the base plus a bonus: ' + v.total);
v = P.winValue('kiwi', { drops: 2 });
ok(v.total === Math.round(P.BASE.kiwi * 1.5) + 4, 'unused 1080 drops add a skill bonus');
ok(P.winValue('kiwi', { drops: 99 }).total === Math.round(P.BASE.kiwi * 1.5) + 10, 'the skill bonus is capped');
P.awardWin('kiwi', { drops: 0 });
const first = P.mauri();
ok(first === 45 && !P.winValue('kiwi', { drops: 0 }).first, 'award adds Mauri and marks the scenario won');
ok(P.winValue('kiwi', { drops: 0 }).total === Math.round(P.BASE.kiwi * 0.3), 'a repeat win pays much less');

// persistence and garbage
ok(JSON.parse(store[P.KEY]).mauri === first, 'saved to its own storage entry');
store[P.KEY] = '{"mauri":"lots","owned":{"nope":true,"drops1":true},"theme":"dusk","skins":{"rowi":true},"wins":{"kiwi":2}}';
P.reload();
ok(P.mauri() === 0 && P.owns('drops1') && !P.owns('nope') && P.get().theme === '' && Object.keys(P.get().skins).length === 0, 'bad stored data is sanitised (unowned themes are dropped)');
store[P.KEY] = 'not json'; P.reload();
ok(P.mauri() === 0, 'unreadable storage gives a fresh profile');

// buying
P.reset(); P.earn(100);
ok(!P.buy('nothing').ok && !P.buy('drops2').ok && /first/.test(P.buy('drops2').reason), 'a perk needing another cannot be bought first');
ok(P.buy('drops1').ok && P.mauri() === 70 && P.owns('drops1'), 'buying spends Mauri');
ok(!P.buy('drops1').ok && P.mauri() === 70, 'cannot buy twice');
ok(P.buy('drops2').ok && P.extraDrops() === 2 && P.mauri() === 0, 'second drop perk stacks');
ok(!P.buy('rowi').ok && !P.buy('start_rowi').ok && /need/.test(P.buy('start_rowi').reason), 'cannot buy without enough Mauri');

// perks
const w0 = new Evo.World(Evo.params, { mode: 'sandbox' });
const base = Evo.goals.SCENARIOS.kiwi.drops;
ok(Evo.goals.init(w0, 'kiwi').drops === base + 2, 'scenarios start with the extra 1080 drops');
ok(Evo.goals.init(w0, 'free').drops === -1, 'free play keeps unlimited drops');
P.reset(); P.earn(500);
ok(!P.startUnlocked('rowi') && P.startUnlocked('brown_kiwi') && P.startUnlocked('weka'), 'only brown kiwi starts unlocked among kiwi');
P.buy('start_rowi'); ok(P.startUnlocked('rowi'), 'buying a starter unlocks it');
let w = new Evo.World(Evo.params, { mode: 'tycoon' }); E.start(w, 'brown_kiwi');
ok(w.eco.money === E.START_MONEY, 'no head-start without the perk');
const lim0 = E.loanLimit(w);
P.buy('zoo_cash1'); P.buy('zoo_cash2'); P.buy('zoo_credit');
w = new Evo.World(Evo.params, { mode: 'tycoon' }); E.start(w, 'brown_kiwi');
ok(w.eco.money === E.START_MONEY + 450, 'zoo head-start perks add $450');
ok(E.loanLimit(w) === lim0 + 1000, 'the bank trusts you with $1000 more');

// cosmetics
const kiwiColour = Evo.species.brown_kiwi.color;
ok(!P.equip('skin', 'little_spotted_kiwi') && !P.equip('theme', 'dusk'), 'cosmetics must be bought first');
const lsColour = Evo.species.little_spotted_kiwi.color;
P.earn(500); P.buy('skin_little_spotted_kiwi'); P.buy('theme_mist'); P.buy('start_tokoeka');
ok(P.startUnlocked('tokoeka'), 'tokoeka can be bought in the shop');
ok(P.equip('skin', 'little_spotted_kiwi') && Evo.species.little_spotted_kiwi.color === P.SKINS.little_spotted_kiwi.color && Evo.species.little_spotted_kiwi.spotColor === P.SKINS.little_spotted_kiwi.spots, 'the golden skin makes little spotted kiwi gold with silver spots');
ok(Evo.species.brown_kiwi.color === kiwiColour && Evo.species.rowi.color !== P.SKINS.little_spotted_kiwi.color && Evo.species.weka.color !== P.SKINS.little_spotted_kiwi.color, 'other kiwi and animals keep their colours');
P.equip('skin', 'little_spotted_kiwi', true); ok(Evo.species.little_spotted_kiwi.color === lsColour && !Evo.species.little_spotted_kiwi.spotColor, 'removing the skin restores the colour');
ok(!P.equip('skin', 'rowi'), 'a skin must be bought before it can be worn');
ok(P.equip('theme', 'mist') && P.get().theme === 'mist', 'a bought theme can be used');
P.reload(); ok(P.get().theme === 'mist', 'the chosen theme persists');

// a scenario win pays out once
P.reset();
w = new Evo.World(Evo.params, { mode: 'sandbox' });
w.goal = Evo.goals.init(w, 'kiwi');
const sc = Evo.goals.SCENARIOS.kiwi, ev = sc.eval;
sc.eval = () => ({ won: true, lines: [], progress: 1, score: 100, bonus: 0 });
for (let i = 0; i < 60; i++) w.step(Evo.params.dt);
sc.eval = ev;
ok(w.goal.status === 'won' && w.goal.mauri > 0 && P.mauri() === w.goal.mauri, 'winning a scenario earns Mauri (' + P.mauri() + ')');
ok(w.env.log.some(l => /Mauri/.test(l.text)), 'the win says how much Mauri was earned');
const after = P.mauri();
for (let i = 0; i < 90; i++) w.step(Evo.params.dt);
ok(P.mauri() === after, 'a finished scenario does not pay twice');
store[P.KEY] = ''; P.reload();

// more skins: 3 per kiwi type, one worn at a time, and the Rainbow Kiwis achievement
const kiwiSkins = k => Object.keys(P.SKINS).filter(s => P.SKINS[s].sp === k);
ok(P.KIWIS.every(k => kiwiSkins(k).length === 3) && Object.keys(P.SKINS).length >= 23, 'every kiwi type has 3 skins, and other animals have some too');
P.earn(5000);
for (const s of Object.keys(P.SKINS)) P.buy('skin_' + s);
P.equip('skin', 'ls_rose'); P.equip('skin', 'ls_frost');
ok(P.get().skins.little_spotted_kiwi === 'ls_frost' && Evo.species.little_spotted_kiwi.color === P.SKINS.ls_frost.color, 'a kiwi type wears one skin at a time');
ok(!P.rainbow(), 'no rainbow yet');
for (const k of P.KIWIS) P.equip('skin', kiwiSkins(k)[0]);
ok(P.rainbow(), 'a skin on every kiwi type is a rainbow');
vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'upgrades.js'), 'utf8'), { filename: 'upgrades.js' });
Evo.achievements.check(new Evo.World(Evo.params, { mode: 'sandbox' }));
ok(Evo.achievements.done('rainbow'), 'Rainbow Kiwis achievement unlocks');
P.equip('skin', 'kea_ruby'); ok(Evo.species.kea.color === P.SKINS.kea_ruby.color, 'other animals can wear skins');
P.buy('traps_plus'); P.buy('traps_plus2'); P.buy('zoo_credit'); P.buy('zoo_credit2'); ok(P.trapBonus().trap === 8 && P.loanBonus() === 2000, 'new trap and bank upgrades work');
console.log(fails ? fails + ' FAILED' : 'ALL OK');
process.exit(fails ? 1 : 0);
