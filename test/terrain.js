// node test/terrain.js : paints the terrain layer for every map size with a mock canvas, checks pixels and timing
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = path.join(__dirname, '..', 'src');
const mkCanvas = () => { const c = { width: 0, height: 0, style: {}, getContext: () => ({ createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), putImageData(img) { c.img = img; } }) }; return c; };
global.window = globalThis; globalThis.devicePixelRatio = 1;
global.document = { createElement: mkCanvas };
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'goals', 'facts', 'map', 'parenting', 'homes', 'economy', 'animal', 'world', 'render']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'));
const Evo = globalThis.Evo;
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok: ' : 'FAIL: ') + m); if (!c) bad++; };
for (const id in Evo.sizes) {
  Evo.setSize(id);
  const w = new Evo.World(Evo.params), cv = mkCanvas();
  const r = new Evo.Renderer(Object.assign(cv, { getContext: () => ({}) }), w);
  const m = w.map;
  let t0 = Date.now(); r.paintTerrain(true); const full = Date.now() - t0;
  t0 = Date.now(); r.paintTerrain(false); const grassOnly = Date.now() - t0;
  const img = r.terrain.img, d = img.data;
  console.log(id, 'TS', r.TS, img.width + 'x' + img.height, 'full ' + full + 'ms', 'grass-only ' + grassOnly + 'ms');
  let water = 0, opaque = 0, nan = 0;
  for (let i = 0; i < d.length; i += 4) { if (d[i + 3] === 255) opaque++; if (d[i + 2] > d[i]) water++; }
  ok(opaque === img.width * img.height, id + ': every pixel painted');
  ok(water > 0, id + ': has water pixels');
}
console.log(bad ? 'FAILED' : 'ALL OK');
process.exit(bad ? 1 : 0);
