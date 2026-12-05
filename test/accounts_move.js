// node test/accounts_move.js : move an account (and its saved data) from one address to another (headless)
const fs = require('fs'), path = require('path'), vm = require('vm');
const makeStore = () => { const m = {}; return { m, getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; }, key: i => Object.keys(m)[i] || null, get length() { return Object.keys(m).length; } }; };
globalThis.btoa = globalThis.btoa || (s => Buffer.from(s, 'binary').toString('base64'));
globalThis.atob = globalThis.atob || (s => Buffer.from(s, 'base64').toString('binary'));
const file = path.join(__dirname, '..', 'src', 'accounts.js');
const load = store => { globalThis.localStorage = store; delete globalThis.Evo; vm.runInThisContext(fs.readFileSync(file, 'utf8'), { filename: 'accounts.js' }); return globalThis.Evo.accounts; };
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok:', m); };

const s1 = makeStore(), A1 = load(s1);
const made = A1.create(A1.draft());
s1.setItem('evo.profile:' + A1.current().num, '{"mauri":42}');
const text = A1.exportAccount();
ok(text.startsWith('KW1') && text.length > 20, 'export gives a transfer code');

const s2 = makeStore(), A2 = load(s2);
ok(!A2.importAccount('garbage').ok && !A2.importAccount('KW1!!!').ok, 'a bad transfer code is refused');
const r = A2.importAccount(text);
ok(r.ok && r.tag === made.tag && A2.current().tag === made.tag, 'the account arrives signed in with the same gamertag');
ok(s2.getItem('evo.profile:' + A2.current().num) === '{"mauri":42}', 'its saved data (Mauri) comes along');
A2.signOut();
ok(A2.signIn(made.tag, made.codes[0], made.codes[1]).ok, 'the old codes still sign in');
ok(!A2.importAccount(text).ok, 'importing twice is refused');
process.exit(fails ? 1 : 0);
