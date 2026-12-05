// node test/foodweb.js : food chain graph matches the species data, layout is sane, drawing works
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'goals', 'facts', 'foodweb', 'map', 'parenting', 'homes', 'economy', 'animal', 'world']) {
  vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'), { filename: f + '.js' });
}
const Evo = globalThis.Evo, F = Evo.foodweb;
const assert = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('ok  ' + m); };
const w = new Evo.World(Evo.params, {});
const hasEdge = (g, a, b) => g.edges.some(e => e.from === a && e.to === b);

// species view: every prey link and every diet becomes an edge
const gs = F.build(w, { by: 'species' });
assert(gs.nodes.length === Evo.speciesIds.length + Evo.plantIds.length + 2, 'one node per animal species and plant species, plus grass and pond life');
let missing = 0, total = 0;
for (const id of Evo.speciesIds) {
  const sp = Evo.species[id];
  for (const pid in sp.preyMap) if (pid !== id) { total++; if (!hasEdge(gs, 's:' + pid, 's:' + id)) missing++; }
  for (const d of sp.diet) {
    if (d.type === 'grass' || d.type === 'aqua') { total++; if (!hasEdge(gs, 'r:' + d.type, 's:' + id)) missing++; continue; }
    for (const pid of Evo.plantIds) if (Evo.plants[pid].food === d.type && (!d.only || d.only.includes(pid))) { total++; if (!hasEdge(gs, 'p:' + pid, 's:' + id)) missing++; }
  }
}
assert(total > 100 && missing === 0, 'all ' + total + ' feeding links are drawn');
const young = gs.edges.find(e => e.from === 's:red_deer' && e.to === 's:haasts_eagle');
assert(young && young.young, "Haast's eagle takes deer young only (dashed)");
assert(gs.byKey['s:haasts_eagle'].eats.some(k => k.startsWith('s:')), 'Haast eagle has prey edges');

// the new native predators are all in the chain with something to eat
for (const id of ['haasts_eagle', 'laughing_owl', 'kotare', 'matuku', 'koekoea']) {
  const n = gs.byKey['s:' + id];
  assert(n && n.eats.length > 0 && n.status === 'native', id + ' is a native node with food');
}

// tiers
const t = F.tiers();
assert(t.haasts_eagle >= 3 && t.haasts_eagle <= 4, "Haast's eagle is near the top");
assert(Evo.speciesIds.every(id => t[id] >= 2 && t[id] <= 4), 'all animals on rows 2-4');
assert(gs.nodes.filter(n => n.kind === 'res' || n.kind === 'plant').every(n => n.tier === 1), 'food and plants on the bottom row');
assert(gs.byKey['p:rimu'] && gs.byKey['p:rimu'].eatenBy.length > 0 && gs.byKey['p:rimu'].eats.length === 0, 'plant species appear in the food row with eaters');
assert(!gs.byKey['r:fruit'] && gg0().byKey['r:fruit'], 'species view lists plants; group view keeps the fruit node');
function gg0() { return F.build(w, { by: 'group' }); }

// layout
for (const by of ['group', 'species']) for (const living of [false, true]) for (const W of [640, 1000, 1180]) {
  const g = F.build(w, { by, living });
  const H = F.layout(g, W);
  assert(H > 100 && isFinite(H) && g.nodes.every(n => isFinite(n.x) && isFinite(n.y) && isFinite(n.r) && n.x > 0 && n.x < W), by + (living ? ' living' : ' all') + ' @' + W + ': layout in bounds, H=' + H);
  const band = {}; for (const b of g.bands) band[b.tier] = b;
  assert(g.nodes.every(n => n.y >= band[n.tier].y0 && n.y <= band[n.tier].y1), '  nodes sit in their row');
  // no overlapping circles
  let overlap = 0;
  for (let i = 0; i < g.nodes.length; i++) for (let j = i + 1; j < g.nodes.length; j++) {
    const a = g.nodes[i], b = g.nodes[j];
    if (Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r) overlap++;
  }
  assert(overlap === 0, '  no overlapping circles');
}

// group view + hit test + describe
const gg = F.build(w, { by: 'group' });
F.layout(gg, 1000);
assert(gg.nodes.length === Evo.groups.length + 5, 'group view has a node per group');
const raptor = gg.byKey['g:raptor'];
assert(raptor && raptor.eats.length > 0, 'raptors eat something');
const hit = F.nodeAt(gg, raptor.x, raptor.y);
assert(hit && hit.key === 'g:raptor', 'nodeAt finds the node under the cursor');
assert(F.nodeAt(gg, -50, -50) === null, 'nodeAt misses empty space');
const d = F.describe(gg, 'g:raptor');
assert(d.eats.length && d.members.includes("Haast's eagle (pouakai)"), 'describe lists diet and members');

// a live refresh changes counts and sizes only: nodes never move or appear/disappear
for (const living of [false, true]) {
  const g = F.build(w, { by: 'species', living }); F.layout(g, 1000);
  const before = g.nodes.map(n => [n.key, n.x, n.y]), deer = g.byKey['s:red_deer'], n0 = deer ? deer.pop : 0;
  for (let i = 0; i < 5; i++) w.spawn('red_deer', 600 + i * 10, 600, { adult: true });
  w.flush();
  F.updateCounts(g, w);
  assert(g.nodes.every((n, i) => n.key === before[i][0] && n.x === before[i][1] && n.y === before[i][2]), 'live refresh keeps node positions (living=' + living + ')');
  if (deer) assert(deer.pop === n0 + 5, 'counts updated in place');
  w.removeAll('red_deer'); w.flush();
}

// 'only living' hides empty species
w.animals.length = 0; for (const id in w.bySpecies) w.bySpecies[id].length = 0;
const live = F.build(w, { by: 'species', living: true });
assert(live.nodes.every(n => n.kind === 'res' || n.pop > 0), 'living filter keeps only species that are alive');

// drawing against a recording context
let calls = 0;
const ctx = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 10 }) : () => { calls++; }), set: () => true });
F.draw(ctx, gg, {}); F.draw(ctx, gg, { hover: 'g:raptor', selected: 'g:cat' });
assert(calls > 200, 'draw issues canvas calls (' + calls + ')');
console.log('ALL OK');
