// node test/history.js : the graph history always reaches the current time
const fs = require('fs'), path = require('path'), vm = require('vm');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'goals', 'facts', 'map', 'parenting', 'homes', 'economy', 'animal', 'world']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'src', f + '.js'), 'utf8'), { filename: f });
const Evo = globalThis.Evo;
const assert = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('ok  ' + m); };
const w = new Evo.World(Evo.params, {});
for (let i = 0; i < 30 * 5; i++) w.step(Evo.params.dt);
const stored = w.history[w.history.length - 1];
assert(w.time - stored.t < 2.1, 'stored samples are at most 2s old (' + (w.time - stored.t).toFixed(2) + 's)');
const live = w.historyLive();
assert(live[live.length - 1].t === w.time || stored.t === w.time, 'live history ends at the current time');
assert(w.history.length === live.length - (stored.t === w.time ? 0 : 1), 'live point is not stored');
const n = w.counts();
assert(Evo.speciesIds.every(id => live[live.length - 1].pops[id] === n[id] || live[live.length - 1].t === stored.t), 'live point has current counts');
console.log('ALL OK');
