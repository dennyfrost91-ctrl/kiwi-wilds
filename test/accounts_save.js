// node test/accounts_save.js : each account keeps its own Mauri, quest library, best scores (headless)
const fs = require('fs'), path = require('path'), vm = require('vm');
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const src = path.join(__dirname, '..', 'src');
for (const f of ['accounts', 'params', 'genes', 'plants', 'species', 'facts', 'quests', 'profile', 'goals']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'), { filename: f + '.js' });
const Evo = globalThis.Evo, A = Evo.accounts, P = Evo.profile;
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok:', m); };

ok(A.scope('evo.profile') === 'evo.profile', 'signed out uses the plain key');
const a = A.create(A.draft()); P.reload();
const keys = () => Object.keys(mem).filter(k => k.startsWith('evo.profile'));
P.earn(0);
ok(A.scope('evo.profile') === 'evo.profile:' + a.tag.replace(/\D+/g, '') && keys().includes(A.scope('evo.profile')), 'account one saves under its own key');
P.earn(77);
const b = A.create(A.draft()); P.reload();
ok(P.get().mauri === 0, 'account two starts with no Mauri');
P.earn(5);
A.signIn(a.tag, a.codes[0], a.codes[1]); P.reload();
ok(P.get().mauri === 77 , 'account one still has its Mauri and wins');
const spec = Evo.quests.fromTheme(Evo.quests.THEMES[0].id, { animal: 'kakapo', level: 1 }).spec;
ok(Evo.quests.add(spec).ok !== false && Evo.quests.list().length === 1, 'account one saved a quest');
A.signIn(b.tag, b.codes[0], b.codes[1]);
ok(Evo.quests.list().length === 0, 'account two has no saved quests');
A.signOut();
ok(Evo.quests.list().length === 0, 'signed out has its own empty library');
process.exit(fails ? 1 : 0);
