// node test/search.js : forgiving animal search + search history
const fs = require('fs'), path = require('path'), vm = require('vm');
const store = {};
globalThis.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
for (const f of ['params', 'genes', 'plants', 'species', 'search']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'src', f + '.js'), 'utf8'), { filename: f });
const Evo = globalThis.Evo, S = Evo.search;
const assert = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('ok  ' + m); };
const top = (q, h) => { const r = S.match(q, h); return r.length ? r[0].entry.key : null; };
const keys = (q, h) => S.match(q, h).map(r => r.entry.key);

assert(top('kiwi') === 'group:kiwi', '"kiwi" offers the whole kiwi group first');
assert(keys('kiwi').filter(k => k.startsWith('species:')).length >= 5, '...followed by the kiwi species');
assert(top('rowi') === 'species:rowi', 'exact name');
assert(top('ROWI ') === 'species:rowi', 'case and spaces ignored');
assert(top('stoa') === 'species:stoat', 'partial word: stoa -> stoat');
assert(top('stoat') === 'species:stoat' && top('stoet') === 'species:stoat', 'typo: stoet -> stoat');
assert(top('possm') !== null && keys('possm').some(k => k.includes('possum')), 'typo: possm -> possums');
assert(top('hasts eagle') === 'species:haasts_eagle' || keys('hasts eagle').includes('species:haasts_eagle'), 'typo in two-word name: hasts eagle');
assert(keys('eagle')[0] === 'species:haasts_eagle', 'word from the middle of a name');
assert(keys('brown kiwi')[0] === 'species:brown_kiwi', 'two words in any order of relevance');
assert(keys('kiwi brown')[0] === 'species:brown_kiwi', 'word order does not matter');
assert(S.match('zzzzqq').length === 0, 'nonsense matches nothing');
assert(keys('mouse').includes('species:house_mouse'), 'mouse -> house mouse');
assert(keys('tui')[0] === 'species:tui', 'short exact name');
assert(S.match('k', []).length === 0 || S.match('k', []).length <= 8, 'one letter is fine');
assert(S.match('ki', []).length > 0 && S.match('ki', [])[0].entry.key.includes('kiwi') || keys('ki').some(k => k.includes('kiwi')), 'two letters give kiwi');
assert(S.match('a', []).length <= 8, 'never more than 8 suggestions');

// history
assert(S.match('', []).length === 0, 'nothing typed and no history: no suggestions');
S.record('species:tui'); S.record('species:stoat'); S.record('species:stoat');
const h = S.loadHistory();
assert(h[0].k === 'species:stoat' && h[0].n === 2 && h[1].k === 'species:tui', 'history kept most recent first with counts');
const empty = S.match('', h);
assert(empty.length === 2 && empty[0].entry.key === 'species:stoat' && empty[0].recent, 'empty box shows recent searches');
// history lifts a past search above an equally good one
const before = keys('t')[0], withHist = keys('t', [{ k: 'species:tui', n: 3 }]);
assert(withHist[0] === 'species:tui', 'past search ranked first for the letter t (was ' + before + ')');
const sp = S.match('sika', [{ k: 'species:fallow_deer', n: 9 }]);
assert(sp[0].entry.key === 'species:sika_deer', 'history does not beat a clearly better match');
for (let i = 0; i < 60; i++) S.record('species:' + Evo.speciesIds[i]);
assert(S.loadHistory().length <= 40, 'history is capped');
S.clearHistory();
assert(S.loadHistory().length === 0, 'history can be cleared');
store['evo.searchHistory'] = '{broken';
assert(S.loadHistory().length === 0, 'corrupt history is ignored');
assert(S.dist('kitten', 'sitting', 5) === 3 && S.norm('Māori Pūkeko') === 'maori pukeko', 'distance and accent folding');
console.log('ALL OK');
