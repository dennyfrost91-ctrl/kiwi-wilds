// node test/music.js : every track schedules notes with a fake Web Audio context; play/pause/next/prev/auto-advance work
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = path.join(__dirname, '..', 'src');
let created = 0, clock = 1;
const node = () => new Proxy(function () {}, {
  get: (t, k) => (k === 'connect' ? () => node() : k === 'getChannelData' ? () => new Float32Array(64) : k in t ? t[k] : (t[k] = typeof k === 'string' && /^(frequency|gain|pan|Q|delayTime|detune)$/.test(k) ? { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} } : () => {})),
  set: (t, k, v) => { t[k] = v; return true; },
});
class FakeCtx {
  get currentTime() { return clock; }
  constructor() { this.sampleRate = 8000; this.state = 'running'; this.destination = node(); }
  createGain() { created++; return node(); } createOscillator() { created++; return node(); } createBiquadFilter() { created++; return node(); }
  createBufferSource() { created++; return node(); } createDelay() { return node(); } createDynamicsCompressor() { return node(); }
  createBuffer() { return node(); } createPeriodicWave() { return {}; }
  resume() { this.state = 'running'; return Promise.resolve(); } suspend() { this.state = 'suspended'; return Promise.resolve(); }
}
globalThis.AudioContext = FakeCtx;
globalThis.setInterval = () => 1;
vm.runInThisContext(fs.readFileSync(path.join(src, 'params.js'), 'utf8'));
vm.runInThisContext(fs.readFileSync(path.join(src, 'music.js'), 'utf8'));
const Evo = globalThis.Evo, M = Evo.music;
const assert = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('ok  ' + m); };
assert(Evo.sliderDefs.some(d => d.key === 'musicVolume') && Evo.params.musicVolume > 0, 'music volume slider exists');
assert(M.tracks.length >= 70 && new Set(M.tracks.map(t => t.name)).size === M.tracks.length, '70 or more uniquely named tracks');
let changes = 0; M.onChange(() => changes++);
M.unlock();
assert(M.isPlaying() && M.current().track, 'first user gesture starts the music');
for (let i = 0; i < M.tracks.length; i++) {
  created = 0;
  while (M.current().index !== i) M.next();
  for (let k = 0; k < 400; k++) { clock += 0.5; M._tick(); }
  assert(created > 200, M.tracks[i].name + ' (' + M.tracks[i].style + ') schedules notes (' + created + ' nodes)');
}
M.setFilter('Chiptune');
assert(M.current().track.style === 'Chiptune', 'filtering to Chiptune switches away from a non-chiptune track');
for (let k = 0; k < 40; k++) { M.next(); if (M.current().track.style !== 'Chiptune') assert(false, 'next stays inside the filter'); M.prev(); if (M.current().track.style !== 'Chiptune') assert(false, 'prev stays inside the filter'); }
assert(true, 'next and prev stay inside the filter');
for (let k = 0; k < 8 * 64 * 3; k++) { clock += 0.3; M._tick(); assert(M.current().track.style === 'Chiptune', 'auto-advance stays inside the filter'); }
M.setFilter('Ambient'); assert(M.current().track.style === 'Ambient', 'switching filter changes style');
M.setFilter('All');
let idx = M.current().index;
M.next(); assert(M.current().index === (idx + 1) % M.tracks.length, 'next goes to the next track');
clock += 1; M.prev(); assert(M.current().index === idx, 'prev within 5 s goes back a track');
clock += 10; M.prev(); assert(M.current().index === idx && M._state().step < 20, 'prev after 5 s restarts the track');
M.pause(); assert(!M.isPlaying(), 'pause stops the music');
M.unlock(); assert(!M.isPlaying(), 'a later click does not override the user pausing');
M.toggle(); assert(M.isPlaying(), 'toggle resumes');
const before = M.current().index;
for (let k = 0; k < 8 * 64 * 2; k++) { clock += 0.3; M._tick(); }
assert(M.current().index !== before, 'a track auto-advances after several loops');
Evo.params.musicVolume = 0; clock += 1; M._tick();
assert(changes > 5, 'player UI is notified of changes (' + changes + ')');
console.log('music: all passed');
M.setFilter('All');
const seen = new Set();
for (let k = 0; k < 8 * 64 * 80; k++) { clock += 0.3; M._tick(); seen.add(M.current().index); }
assert([...seen].filter(i => i >= 31).length >= 15, 'the All filter shuffles through the newer chiptune tracks (' + seen.size + ' tracks heard)');
assert([...seen].some(i => M.tracks[i].style === 'Lo-fi') && [...seen].some(i => M.tracks[i].style === 'Ambient'), 'the All filter still mixes in lo-fi and ambient');
