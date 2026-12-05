// node test/sound.js : every species can make every sound with a fake Web Audio context, volume 0 is silent, off-screen is silent
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = path.join(__dirname, '..', 'src');
let created = 0, clock = 1;
const node = () => new Proxy(function () {}, {
  get: (t, k) => (k === 'connect' ? () => node() : k === 'getChannelData' ? () => new Float32Array(64) : k in t ? t[k] : (t[k] = typeof k === 'string' && /^(frequency|gain|pan|Q)$/.test(k) ? { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} } : () => {})),
  set: (t, k, v) => { t[k] = v; return true; },
});
class FakeCtx {
  get currentTime() { return clock; }
  constructor() { this.sampleRate = 8000; this.state = 'running'; this.destination = node(); }
  createGain() { created++; return node(); } createOscillator() { created++; return node(); } createBiquadFilter() { created++; return node(); }
  createBufferSource() { created++; return node(); } createStereoPanner() { return node(); } createBuffer() { return node(); } resume() {}
}
globalThis.AudioContext = FakeCtx;
for (const f of ['params', 'genes', 'plants', 'species', 'seasons', 'events', 'goals', 'map', 'parenting', 'homes', 'economy', 'animal', 'world', 'sound']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'));
const Evo = globalThis.Evo, S = Evo.sound;
const assert = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('ok  ' + m); };
const w = new Evo.World(Evo.params);
S.unlock();
Object.assign(S.view, { x: 100, y: 100, zoom: 1, w: 800, h: 500 });
assert(Evo.sliderDefs.some(d => d.key === 'volume') && Evo.params.volume > 0, 'volume slider exists');

let played = 0, silent = 0;
for (const id of Evo.speciesIds) {
  const sp = Evo.species[id];
  const a = w.spawn(id, 100, 100);
  if (!a) continue;
  for (const kind of ['call', 'alarm', 'mate', 'strike', 'squeal', 'young']) {
    Evo.params.volume = 0.5;
    created = 0;
    const ok = S.play(kind, a);
    if (ok) played++; else silent++;
    if (sp.aquatic && ok) throw new Error(id + ' should be silent');
    if (ok) assert(created > 0, id + ' ' + kind + ' makes sound nodes');
    clock += 3;
  }
}
assert(played > 100, 'many species/kinds produce sound (' + played + ' played, ' + silent + ' silent)');

Evo.params.volume = 0;
created = 0;
const a0 = w.spawn('tui', 100, 100);
assert(!S.play('call', a0) && created === 0, 'volume 0 is silent');
Evo.params.volume = 0.5;
a0.x = 100000;
assert(!S.play('call', a0), 'off-screen animal is silent');
a0.x = 100;
// idle calls: a world full of birds in view calls now and then, none when volume is 0
w.flush();
for (let i = 0; i < 40; i++) w.spawn('tui', 100 + i * 3, 100);
w.flush();
const cam = { x: 100, y: 100, zoom: 1, w: 800, h: 500 };
clock += 10; created = 0;
for (let i = 0; i < 40; i++) { clock += 2; S.update(w, 0.3, cam); }
assert(created > 20, 'animals on screen make idle calls (' + created + ' nodes)');
Evo.params.volume = 0; created = 0;
for (let i = 0; i < 40; i++) { clock += 2; S.update(w, 0.3, cam); }
assert(created === 0, 'no idle calls at volume 0');
Evo.params.volume = 0.5;
// fleeing makes an alarm call
const prey = w.spawn('european_rabbit', 100, 100), st = w.spawn('stoat', 110, 100);
w.flush(); clock += 5; created = 0; prey.sndAt = 0;
prey.startFlee(st);
assert(created > 0, 'startFlee triggers an alarm sound');
console.log('ALL OK');
