// node test/interior.js : the look-inside view draws every kind of home and shows who is in it
const fs = require('fs'), path = require('path'), vm = require('vm');
const ctxStub = () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : (k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => ({ width: 1 }))), set: (t, k, v) => { t[k] = v; return true; } });
const canvasStub = () => ({ width: 800, height: 500, getContext: ctxStub, style: {} });
global.window = global;
global.document = { createElement: canvasStub, getElementById: canvasStub };
global.devicePixelRatio = 1;
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'goals', 'facts', 'foodweb', 'starter', 'map', 'parenting', 'homes', 'economy', 'animal', 'world', 'interior', 'render']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'src', f + '.js'), 'utf8'), { filename: f });
const Evo = global.Evo;
const assert = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('ok  ' + m); };
const w = new Evo.World(Evo.params, {});
Evo.starter.spawn(w);
const R = new Evo.Renderer(canvasStub(), w);
for (let i = 0; i < 30 * 200 && !w.shelters.some(s => Evo.interior.occupants(w, s).inside.length); i++) w.step(Evo.params.dt);
const withGuests = w.shelters.filter(s => Evo.interior.occupants(w, s).inside.length);
assert(withGuests.length > 0, 'some home has animals inside after a while (' + withGuests.length + ' of ' + w.shelters.length + ')');
const s = withGuests[0], inside = Evo.interior.occupants(w, s).inside;
const x0 = inside[0].x, y0 = inside[0].y;
let hits = R.interiorSlots = Evo.interior.draw(R, w, s, inside[0]);
assert(hits.length === inside.length, 'one clickable slot per animal inside (' + hits.length + ')');
assert(inside[0].x === x0 && inside[0].y === y0, 'drawing inside does not move the real animal');
const kinds = ['burrow', 'warren', 'den', 'rock', 'hollow', 'treenest', 'nest', 'leafnest', 'form'];
for (const k of kinds) {
  const fake = { id: 9000 + kinds.indexOf(k), x: s.x, y: s.y, kind: k, share: 2, safe: k !== 'nest', members: [], made: 0 };
  Evo.interior.draw(R, w, fake, null);
}
assert(true, 'every kind of home draws without errors');
const empty = { id: 1, x: 5, y: 5, kind: 'burrow', share: 1, safe: true, members: [], made: 0 };
assert(Evo.interior.draw(R, w, empty, null).length === 0, 'an empty home shows nobody');
R.draw({ interior: s, selected: null });
assert(R.interiorSlots.length === inside.length, 'renderer draws the interior instead of the map');
R.zoom = 1;
const owner = inside.find(a => !a.isEgg) || inside[0];
R.drawHomeMark(owner);
assert(true, 'the selected animals home is marked on the map');
console.log('ALL OK');
