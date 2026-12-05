// node test/tycoon.js [seconds] [startKiwi] [bot: idle|buyer] : Zoo economy + a simple bot buyer
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'goals', 'map', 'parenting', 'homes', 'economy', 'animal', 'world']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'), { filename: f + '.js' });
const Evo = globalThis.Evo, E = Evo.economy;
const total = +(process.argv[2] || 1800), startSp = process.argv[3] || 'brown_kiwi', bot = process.argv[4] || 'buyer';
const assert = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };

const w = new Evo.World(Evo.params, { mode: 'tycoon' });
const eco = w.eco;
assert(w.mode === 'tycoon' && eco && !eco.started, 'tycoon world starts unstarted');
assert(w.map.plants.length === 0 && w.animals.length === 0, 'tycoon map starts bare');
for (let i = 0; i < 100; i++) w.step(Evo.params.dt);
assert(w.time === 0, 'unstarted world does not advance');
assert(!E.buyAnimal(w, 'brown_kiwi', 100, 100).ok, 'cannot buy before starting');
assert(!E.start(w, 'stoat'), 'must start with a kiwi');
assert(E.start(w, startSp), 'start');
assert(w.animals.filter(a => a.sp.id === startSp).length === E.STARTERS, 'starter kiwi');
assert(w.map.plants.length > 0, 'starter grove');
assert(eco.money === E.START_MONEY, 'start money');
const m0 = eco.money;
let spot, r;
for (let i = 0; i < 30; i++) { spot = E.randomPointIn(w, eco.plots[0], 60); r = E.buyPlant(w, 'karaka', spot.x, spot.y); if (r.ok) break; }
assert(r.ok && Math.abs(eco.money - (m0 - E.plantPrice('karaka'))) < 1e-9, 'buy plant charges: ' + JSON.stringify(r));
r = E.buyPlant(w, 'karaka', spot.x, spot.y);
assert(!r.ok && Math.abs(eco.money - (m0 - E.plantPrice('karaka'))) < 1e-9, 'occupied tile is not charged');
eco.money = 5;
assert(!E.buyAnimal(w, 'rowi', spot.x, spot.y).ok && eco.money === 5, 'cannot afford');
eco.money = E.START_MONEY;

const dt = Evo.params.dt, kiwiN = () => w.animals.filter(a => a.sp.group === 'kiwi' && !a.dead && !a.isEgg).length;
let next = 0, botT = 0, firstEnc = 0;
const LIST = ['kereru', 'tui', 'bellbird', 'fantail', 'robin', 'weka', 'pukeko', 'takahe', 'kokako', 'saddleback', 'kakapo', 'green_gecko', 'whio', 'kaka'];
const countSp = id => w.animals.filter(a => a.sp.id === id && !a.dead).length;
const randEnc = () => { const i = Math.floor(Math.random() * eco.plots.length); return E.randomPointIn(w, eco.plots[i], 40); };
while (w.time < total) {
  w.step(dt);
  if (bot === 'buyer' && (botT += dt) > 20) {
    botT = 0;
    const k = w.animals.find(a => a.sp.group === 'kiwi' && !a.dead);
    if (k) {
      const p = E.randomPointIn(w, eco.plots[0], 40);
      if (w.map.plants.length < 30 && eco.money > 30) E.buyPlant(w, 'supplejack', p.x, p.y);
      const want = ['brown_kiwi', 'little_spotted_kiwi', 'great_spotted_kiwi'][Math.floor(Math.random() * 3)];
      if (kiwiN() < 25 && eco.money > E.animalPrice(want) + 30) E.buyAnimal(w, want, p.x, p.y);
    }
  }
  if ((bot === 'spam' || bot === 'diversify') && (botT += dt) > 15) {
    botT = 0;
    const p = randEnc();
    if (w.map.plants.length < 18 * eco.plots.length && eco.money > 40) E.buyPlant(w, 'supplejack', p.x, p.y);
    if (bot === 'spam') {
      if (eco.money > 150) E.buyAnimal(w, 'brown_kiwi', p.x, p.y);
    } else {
      const price = E.enclosurePrice(w);
      if (E.enclosureCount(w) < 6 && eco.money > price + 150) {
        const cols = E.plotCols(w), occ = new Set(eco.plots);
        let idx = -1;
        for (let i = 0; i < cols * E.plotRows(w) && idx < 0; i++) if (!occ.has(i)) idx = i;
        const r = E.plotRect(w, idx);
        if (E.buyEnclosure(w, (r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2).ok && !firstEnc) firstEnc = w.time;
      } else if (w.animals.length < 20) {
        const id = LIST.find(x => countSp(x) < 6 && E.animalPrice(x) + 60 < eco.money);
        if (id) E.buyAnimal(w, id, p.x, p.y);
      }
    }
  }
  if (w.time >= next) {
    next += 300;
    assert(Number.isFinite(eco.money), 'money finite');
    console.log(`t=${w.time.toFixed(0).padStart(5)} money=$${eco.money.toFixed(0).padStart(5)} rate=$${eco.rate.toFixed(2)}/s upkeep=$${eco.upkeep.toFixed(2)}/s earned=$${eco.earned.toFixed(0)} spent=$${eco.spent.toFixed(0)} kiwi=${kiwiN()} animals=${w.animals.length} enc=${E.enclosureCount(w)} plants=${w.map.plants.length} shelters=${w.shelters.length} over=${E.gameOver(w)}`);
  }
}
console.log('first extra enclosure at t=' + firstEnc);
console.log('deaths', JSON.stringify(Object.fromEntries(Object.entries(w.deaths).filter(([, v]) => Object.keys(v).length))));
