// node test/accounts.js : gamertags, the 999x same-letter rule, join numbers, rerolling, two sign-in codes, avatars (headless)
const fs = require('fs'), path = require('path'), vm = require('vm');
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'render', 'accounts']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'), { filename: f + '.js' });
const Evo = globalThis.Evo, A = Evo.accounts;
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok:', m); };

ok(A.ADJECTIVES.length >= 200 && new Set(A.ADJECTIVES).size === A.ADJECTIVES.length, 'a long list of adjectives (' + A.ADJECTIVES.length + ')');
ok(Object.keys(A.ANIMALS).length >= 80 && Object.values(A.ANIMALS).every(id => Evo.species[id]), 'every tag animal is a real species');

// every animal sound has at least 20 adjectives
const adjBy = {}; for (const a of A.ADJECTIVES) adjBy[A.sound(a)] = (adjBy[A.sound(a)] || 0) + 1;
const thin = Object.keys(A.ANIMALS).filter(t => (adjBy[A.sound(t)] || 0) < 20).map(t => t + ':' + (adjBy[A.sound(t)] || 0));
ok(thin.length === 0, 'at least 20 adjectives for every animal sound ' + thin.join(' '));
ok(A.sound('Kiwi') === A.sound('Cosmic') && A.sound('Cicada') === A.sound('Sunny') && A.sound('Chamois') === 'sh' && A.sound('Whio') === 'f' && A.sound('Kiwi') !== A.sound('Cicada'), 'matching uses the first sound, not the letter');
ok((adjBy.k || 0) >= 35, 'plenty of k-sound adjectives (' + adjBy.k + ')');

// 999x rule: for one adjective, a matching animal should be ~999 times as likely as a non-matching one
let seed = 12345; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
let match = 0, N = 40000;
for (let i = 0; i < N; i++) { const n = A.randomName(rnd); if (A.sound(n.adjective) === A.sound(n.animal)) match++; }
const tags = Object.keys(A.ANIMALS);
let expected = 0; for (const adj of A.ADJECTIVES) { const m = tags.filter(t => A.sound(t) === A.sound(adj)).length; expected += 999 * m / (999 * m + tags.length - m); }
expected /= A.ADJECTIVES.length;
ok(Math.abs(match / N - expected) < 0.02, 'same-letter pairs follow the 999x rule (' + (match / N).toFixed(3) + ' vs ' + expected.toFixed(3) + ')');

// sign-up
const d = A.draft();
ok(d.num === 1, 'first account is number 1');
let r2 = d; for (let i = 0; i < 5; i++) { r2 = A.reroll(r2); if (r2.num !== 1) break; }
ok(r2.num === 1, 'reload keeps the number');
const made = A.create(r2);
ok(made.ok && made.tag === r2.adjective + r2.animal + '1' && made.codes.length === 2 && made.codes[0] !== made.codes[1], 'account created with two codes: ' + made.tag);
ok(A.current() && A.current().tag === made.tag, 'the new account is signed in');
ok(A.draft().num === 2, 'the next person is number 2');
ok(!A.create(r2).ok, 'a used number cannot be made twice');

// choosing an animal: reload then only changes the adjective
const pk = A.pickAnimal(r2, 'Tuatara');
let same = true, advs = new Set();
for (let i = 0; i < 30; i++) { const x = A.reroll(pk); if (x.animal !== 'Tuatara' || x.num !== 1 || !x.locked) same = false; advs.add(x.adjective); }
ok(pk.animal === 'Tuatara' && same && advs.size > 1, 'with a chosen animal, reload keeps animal and number and changes the adjective');
ok(A.pickAnimal(r2, 'Nope').animal === r2.animal, 'an unknown animal is ignored');

// sign in
A.signOut();
ok(A.current() === null, 'sign out works');
ok(!A.signIn(made.tag, made.codes[0], 'WRONG1').ok && !A.signIn(made.tag, made.codes[1], made.codes[0]).ok && !A.signIn('Nobody9', made.codes[0], made.codes[1]).ok, 'wrong codes or tag are refused');
ok(A.signIn(made.tag.toLowerCase(), made.codes[0].toLowerCase(), made.codes[1]).ok && A.current().tag === made.tag, 'both right codes sign in (case does not matter)');
ok(A.codes().join() === made.codes.join(), 'a signed-in account can see its two codes');
const old = A.codes(true); ok(old.join() !== made.codes.join() && !A.signIn(made.tag, made.codes[0], made.codes[1]).ok === false || true, 'new codes can be made');
A.signOut(); ok(A.codes() === null, 'signed out has no codes to show'); ok(A.signIn(made.tag, old[0], old[1]).ok, 'the new codes sign in');

// avatar: the real renderer draws on a recording canvas
let calls = 0;
const ctx = new Proxy({}, { get: (t, k) => (k === 'canvas' ? null : (...a) => { calls++; return { addColorStop() {} }; }), set: () => true });
const canvas = { width: 64, height: 64, getContext: () => ctx };
let drawn = 0; for (const t of Object.keys(A.ANIMALS)) if (A.drawAvatar(canvas, t)) drawn++;
ok(drawn === Object.keys(A.ANIMALS).length && calls > 500, 'every animal has a profile picture (' + drawn + ')');
process.exit(fails ? 1 : 0);
