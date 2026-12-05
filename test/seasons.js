// node test/seasons.js [seconds] [off]: starter ecosystem through the seasons; prints species alive and totals per season
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'goals', 'facts', 'foodweb', 'starter', 'map', 'parenting', 'homes', 'economy', 'animal', 'world'])
  vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'), { filename: f + '.js' });
const Evo = globalThis.Evo;
const total = Number(process.argv[2] || 1920);
Evo.params.seasonal = process.argv[3] !== 'off';
Evo.params.seasonLength = Number(process.argv[4] || 240);
const w = new Evo.World(Evo.params, {});
w.reset({ empty: true });
Evo.starter.spawn(w);
const dt = Evo.params.dt, t0 = Date.now(), L = Evo.params.seasonLength;
let next = 0;
const alive = () => { const c = w.counts(); let sp = 0, n = 0; for (const id in c) if (c[id] > 0) { sp++; n += c[id]; } return { sp, n }; };
const first = alive();
console.log('start', first, 'seasons', Evo.params.seasonal);
while (w.time < total) {
  w.step(dt);
  if (w.time >= next) {
    next += L / 2;
    const a = alive(), c = Evo.seasons.clock(w);
    console.log('t=' + Math.round(w.time), 'Y' + c.year, c.name, w.fx.weather, 'species', a.sp, 'animals', a.n, 'plants', w.map.plants.length, 'away', w.env.away.length, 'log', w.env.log.length);
  }
}
console.log('log:', w.env.log.map(l => l.text).slice(-12).join(' | '));
const dead = {};
for (const id in w.deaths) for (const k in w.deaths[id]) dead[k] = (dead[k] || 0) + w.deaths[id][k];
console.log('deaths', JSON.stringify(dead), 'ms', Date.now() - t0);
