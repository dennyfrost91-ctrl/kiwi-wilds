/* Background music: original instrumental tracks written as code and played live with the Web Audio API (no audio
   files). Styles: lo-fi (warm electric piano, soft drums, vinyl crackle), chiptune (pulse leads, arpeggios, a
   retro-game feel) and ambient (slow pads and bells). Each track's melody comes from a fixed seed, so a track always
   sounds like itself. Evo.music has play / pause / next / prev; Evo.params.musicVolume is the slider. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});
  let ctx = null, master = null, noiseBuf = null, delaySend = null, timer = 0, waves = {};
  const LOOKAHEAD = 1.0, TICK = 150, LOOPS_PER_TRACK = 8;
  const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], mixolydian: [0, 2, 4, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11], phrygian: [0, 1, 3, 5, 7, 8, 10] };

  // name, style, tempo, key (midi root), mode, chord degrees (one bar each), comping rhythm, seed
  const TRACKS = [
    { name: 'Kōwhai Morning', style: 'Lo-fi', bpm: 74, root: 60, mode: 'major', prog: [1, 4, 0, 5], seed: 11 },
    { name: 'Tussock Rain', style: 'Lo-fi', bpm: 68, root: 62, mode: 'minor', prog: [0, 5, 3, 6], seed: 23 },
    { name: 'Moonlit Moa', style: 'Lo-fi', bpm: 82, root: 59, mode: 'dorian', prog: [0, 3, 1, 4], seed: 37 },
    { name: 'Pixel Pōhutukawa', style: 'Chiptune', bpm: 128, root: 62, mode: 'major', prog: [0, 4, 5, 3], seed: 41 },
    { name: 'Hearth & Home', style: 'Lo-fi', bpm: 70, root: 65, mode: 'major', prog: [0, 5, 1, 4], seed: 53 },
    { name: 'Kiwi Quest', style: 'Chiptune', bpm: 112, root: 57, mode: 'minor', prog: [0, 5, 2, 6], seed: 67 },
    { name: 'Glow-worm Cave', style: 'Ambient', bpm: 60, root: 55, mode: 'dorian', prog: [0, 3, 6, 4], seed: 71 },
    { name: 'Sunset on the Estuary', style: 'Lo-fi', bpm: 78, root: 62, mode: 'major', prog: [3, 4, 2, 5], seed: 83 },
    { name: 'Boss Weka!', style: 'Chiptune', bpm: 148, root: 64, mode: 'dorian', prog: [0, 5, 3, 4], seed: 97 },
    { name: 'Level Select', style: 'Chiptune', bpm: 118, root: 60, mode: 'major', prog: [0, 3, 4, 0], seed: 211, arp: 'pingpong', harmony: 1 },
    { name: 'Overworld Weka', style: 'Chiptune', bpm: 132, root: 62, mode: 'mixolydian', prog: [0, 4, 3, 4], seed: 223, bass: 'drive', duty: 0.5 },
    { name: 'Boss at the Waterfall', style: 'Chiptune', bpm: 156, root: 57, mode: 'minor', prog: [0, 0, 5, 6], seed: 227, arp: 'broken', bass: 'drive' },
    { name: 'Village of the Kiwi', style: 'Chiptune', bpm: 104, root: 65, mode: 'major', prog: [0, 4, 1, 5], seed: 229, arp: 'down', bass: 'walk', harmony: 1 },
    { name: 'Pixel Possum Panic', style: 'Chiptune', bpm: 144, root: 61, mode: 'phrygian', prog: [0, 1, 0, 6], seed: 233, arp: 'octave', duty: 0.125 },
    { name: 'Save Point', style: 'Chiptune', bpm: 92, root: 63, mode: 'lydian', prog: [0, 4, 1, 4], seed: 239, arp: 'up', bass: 'walk', duty: 0.5, harmony: 1 },
    { name: 'Tutorial Cave', style: 'Chiptune', bpm: 108, root: 55, mode: 'dorian', prog: [0, 3, 0, 4], seed: 241, arp: 'pingpong' },
    { name: 'Hihi Hyperdrive', style: 'Chiptune', bpm: 168, root: 64, mode: 'major', prog: [0, 4, 5, 3], seed: 251, arp: 'octave', bass: 'drive' },
    { name: 'Final Forest', style: 'Chiptune', bpm: 152, root: 59, mode: 'dorian', prog: [0, 5, 1, 4], seed: 257, arp: 'broken', harmony: 1 },
    { name: 'Credits Roll', style: 'Chiptune', bpm: 100, root: 67, mode: 'major', prog: [3, 4, 2, 5], seed: 263, arp: 'down', bass: 'walk', duty: 0.5, harmony: 1 },
    { name: 'Rātā Blossoms', style: 'Lo-fi', bpm: 72, root: 64, mode: 'mixolydian', prog: [0, 6, 3, 4], seed: 101 },
    { name: 'Late Night Ferry', style: 'Lo-fi', bpm: 66, root: 58, mode: 'minor', prog: [5, 3, 0, 4], seed: 113 },
    { name: 'Paekākāriki Drive', style: 'Lo-fi', bpm: 80, root: 60, mode: 'lydian', prog: [0, 1, 0, 1], seed: 127 },
    { name: "Fernbird's Lullaby", style: 'Lo-fi', bpm: 64, root: 67, mode: 'major', prog: [0, 2, 3, 4], seed: 131 },
    { name: 'Whānau Kitchen', style: 'Lo-fi', bpm: 76, root: 57, mode: 'dorian', prog: [1, 4, 0, 0], seed: 149 },
    { name: 'Midnight Mudfish', style: 'Lo-fi', bpm: 70, root: 61, mode: 'phrygian', prog: [0, 1, 5, 0], seed: 157 },
    { name: 'Tūī Town Theme', style: 'Chiptune', bpm: 120, root: 65, mode: 'lydian', prog: [0, 1, 4, 0], seed: 163, duty: 0.5 },
    { name: 'Kākāpō Boogie', style: 'Chiptune', bpm: 136, root: 60, mode: 'mixolydian', prog: [0, 3, 4, 3], seed: 179, duty: 0.5 },
    { name: 'Dungeon of the Moa', style: 'Chiptune', bpm: 140, root: 52, mode: 'phrygian', prog: [0, 1, 0, 5], seed: 181 },
    { name: 'Last Kiwi Standing', style: 'Chiptune', bpm: 160, root: 59, mode: 'minor', prog: [0, 5, 6, 4], seed: 191, duty: 0.125 },
    { name: 'Fiordland Fog', style: 'Ambient', bpm: 56, root: 53, mode: 'lydian', prog: [0, 4, 1, 3], seed: 193 },
    { name: 'Aurora over Tekapo', style: 'Ambient', bpm: 58, root: 60, mode: 'major', prog: [0, 2, 5, 4], seed: 197 },
    { name: "Tiritiri Matangi Run", style: 'Chiptune', bpm: 138, root: 62, mode: 'major', prog: [0, 4, 5, 3], seed: 307, arp: 'triad', bass: 'pump', beat: 'four', echo: 1 },
    { name: "Sprite Sanctuary", style: 'Chiptune', bpm: 126, root: 64, mode: 'lydian', prog: [0, 1, 4, 0], seed: 313, arp: 'cascade', bass: 'walk', harmony: 1, vib: 1 },
    { name: "Rimu Ruins", style: 'Chiptune', bpm: 110, root: 57, mode: 'phrygian', prog: [0, 1, 0, 6], seed: 319, arp: 'skip', bass: 'sync', beat: 'half' },
    { name: "Eel Pit Showdown", style: 'Chiptune', bpm: 164, root: 58, mode: 'minor', prog: [0, 5, 6, 4], seed: 325, arp: 'stutter', bass: 'drive', beat: 'break', duty: 0.125 },
    { name: "Pōwhiri Fanfare", style: 'Chiptune', bpm: 116, root: 60, mode: 'major', prog: [0, 3, 4, 0], seed: 331, arp: 'wide', bass: 'pump', harmony: 1, feel: 'busy', duty: 0.5 },
    { name: "Takahē Trot", style: 'Chiptune', bpm: 122, root: 65, mode: 'mixolydian', prog: [0, 6, 3, 4], seed: 337, arp: 'pingpong', bass: 'walk', beat: 'four', vib: 1 },
    { name: "Cave Weta Chase", style: 'Chiptune', bpm: 150, root: 55, mode: 'dorian', prog: [0, 3, 0, 4], seed: 343, arp: 'octave', bass: 'drive', beat: 'break', echo: 1 },
    { name: "Sleepy Hollow Hut", style: 'Chiptune', bpm: 84, root: 63, mode: 'major', prog: [0, 5, 1, 4], seed: 349, arp: 'down', bass: 'walk', beat: 'none', feel: 'calm', vib: 1, harmony: 1 },
    { name: "Cicada Chorus", style: 'Chiptune', bpm: 134, root: 66, mode: 'lydian', prog: [0, 4, 1, 5], seed: 355, arp: 'up', bass: 'pump', beat: 'four', feel: 'busy', duty: 0.5 },
    { name: "Glowworm Grotto 8-bit", style: 'Chiptune', bpm: 76, root: 59, mode: 'dorian', prog: [0, 3, 6, 4], seed: 361, arp: 'pingpong', bass: 'walk', beat: 'none', feel: 'calm', echo: 1, vib: 1 },
    { name: "Kererū Skyway", style: 'Chiptune', bpm: 142, root: 67, mode: 'major', prog: [0, 4, 5, 3], seed: 367, arp: 'cascade', bass: 'drive', beat: 'four', echo: 1, harmony: 1 },
    { name: "Pounamu Puzzle", style: 'Chiptune', bpm: 98, root: 61, mode: 'minor', prog: [0, 2, 5, 4], seed: 373, arp: 'broken', bass: 'sync', beat: 'half', duty: 0.5, feel: 'calm' },
    { name: "Geyser Gauntlet", style: 'Chiptune', bpm: 158, root: 56, mode: 'phrygian', prog: [0, 1, 5, 0], seed: 379, arp: 'stutter', bass: 'pump', beat: 'break', feel: 'busy' },
    { name: "Marae Market Day", style: 'Chiptune', bpm: 114, root: 62, mode: 'mixolydian', prog: [0, 4, 3, 4], seed: 385, arp: 'wide', bass: 'walk', beat: 'four', harmony: 1, vib: 1 },
    { name: "Mount Doom-ish Cone", style: 'Chiptune', bpm: 146, root: 53, mode: 'minor', prog: [0, 6, 5, 6], seed: 391, arp: 'octave', bass: 'drive', beat: 'break', duty: 0.125, echo: 1 },
    { name: "Tuatara Time Trial", style: 'Chiptune', bpm: 172, root: 63, mode: 'dorian', prog: [0, 4, 1, 3], seed: 397, arp: 'triad', bass: 'drive', beat: 'break', feel: 'busy' },
    { name: "Harbour Lights", style: 'Chiptune', bpm: 90, root: 64, mode: 'major', prog: [3, 4, 2, 5], seed: 403, arp: 'up', bass: 'walk', beat: 'half', vib: 1, harmony: 1, duty: 0.5 },
    { name: "Sandfly Skirmish", style: 'Chiptune', bpm: 152, root: 60, mode: 'mixolydian', prog: [0, 3, 4, 3], seed: 409, arp: 'skip', bass: 'sync', beat: 'break', echo: 1 },
    { name: "New Game Plus", style: 'Chiptune', bpm: 130, root: 58, mode: 'major', prog: [0, 5, 3, 4], seed: 415, arp: 'cascade', bass: 'pump', beat: 'four', harmony: 1, feel: 'busy' },
    { name: "Southern Cross Overture", style: 'Chiptune', bpm: 108, root: 65, mode: 'lydian', prog: [0, 2, 3, 4], seed: 421, arp: 'wide', bass: 'walk', beat: 'half', echo: 1, vib: 1, duty: 0.5 },
    { name: "Rātā Rush", style: 'Chiptune', bpm: 148, root: 61, mode: 'phrygian', prog: [0, 1, 0, 5], seed: 427, arp: 'broken', bass: 'drive', beat: 'break', duty: 0.125, vib: 1 },
    { name: "Waitomo Waltz Mode", style: 'Chiptune', bpm: 96, root: 57, mode: 'minor', prog: [0, 5, 2, 6], seed: 433, arp: 'triad', bass: 'walk', beat: 'none', feel: 'calm', echo: 1, harmony: 1 },
    { name: "Kiwi Kart", style: 'Chiptune', bpm: 140, root: 64, mode: 'major', prog: [0, 4, 0, 5], seed: 439, arp: 'octave', bass: 'pump', beat: 'four', echo: 1, duty: 0.5 },
    { name: "Eruption Station", style: 'Chiptune', bpm: 162, root: 54, mode: 'dorian', prog: [0, 5, 3, 6], seed: 445, arp: 'stutter', bass: 'sync', beat: 'break', feel: 'busy', echo: 1 },
    { name: "Daybreak Over the Bush", style: 'Chiptune', bpm: 102, root: 66, mode: 'mixolydian', prog: [0, 6, 3, 4], seed: 451, arp: 'down', bass: 'pump', beat: 'half', vib: 1, harmony: 1 },
    { name: "Fantail Flurry", style: 'Chiptune', bpm: 154, root: 68, mode: 'major', prog: [0, 3, 4, 3], seed: 457, arp: 'pingpong', bass: 'drive', beat: 'four', feel: 'busy', vib: 1 },
    { name: "Bonus Stage: Pūkeko", style: 'Chiptune', bpm: 136, root: 62, mode: 'lydian', prog: [0, 1, 4, 1], seed: 463, arp: 'skip', bass: 'pump', beat: 'four', echo: 1, duty: 0.5 },
    { name: "Hākari Hall", style: 'Chiptune', bpm: 118, root: 59, mode: 'minor', prog: [0, 3, 5, 4], seed: 469, arp: 'wide', bass: 'sync', beat: 'half', harmony: 1, feel: 'calm' },
    { name: "Mission Complete", style: 'Chiptune', bpm: 124, root: 60, mode: 'major', prog: [0, 4, 5, 4], seed: 475, arp: 'cascade', bass: 'walk', beat: 'four', echo: 1, harmony: 1, vib: 1 },
    { name: "Possum Plateau", style: 'Chiptune', bpm: 132, root: 55, mode: 'phrygian', prog: [0, 6, 1, 0], seed: 481, arp: 'triad', bass: 'drive', beat: 'break', duty: 0.125 },
    { name: "Opening Credits Remix", style: 'Chiptune', bpm: 144, root: 63, mode: 'dorian', prog: [0, 3, 4, 0], seed: 487, arp: 'up', bass: 'pump', beat: 'four', echo: 1, vib: 1, feel: 'busy' },
    { name: "Little Blue Penguin Dash", style: 'Chiptune', bpm: 160, root: 65, mode: 'major', prog: [0, 5, 3, 4], seed: 493, arp: 'octave', bass: 'drive', beat: 'break', echo: 1 },
    { name: "Sunset Save Slot", style: 'Chiptune', bpm: 80, root: 62, mode: 'lydian', prog: [0, 4, 1, 4], seed: 499, arp: 'pingpong', bass: 'walk', beat: 'none', feel: 'calm', vib: 1, echo: 1 },
    { name: "Boss: The Last Moa", style: 'Chiptune', bpm: 166, root: 57, mode: 'phrygian', prog: [0, 1, 6, 5], seed: 505, arp: 'stutter', bass: 'drive', beat: 'break', duty: 0.125, echo: 1, feel: 'busy' },
    { name: "Ending Theme (Kiwi)", style: 'Chiptune', bpm: 94, root: 67, mode: 'major', prog: [3, 4, 2, 5], seed: 511, arp: 'down', bass: 'walk', beat: 'half', vib: 1, echo: 1, harmony: 1, duty: 0.5 },
    { name: "Spiky Hedgehog Zone", style: 'Chiptune', bpm: 156, root: 61, mode: 'mixolydian', prog: [0, 4, 3, 4], seed: 517, arp: 'broken', bass: 'pump', beat: 'break', feel: 'busy' },
    { name: "Fernbird Fields", style: 'Chiptune', bpm: 112, root: 64, mode: 'major', prog: [0, 2, 3, 4], seed: 523, arp: 'wide', bass: 'pump', beat: 'four', vib: 1, harmony: 1 },
    { name: "Underground Moa Lab", style: 'Chiptune', bpm: 128, root: 52, mode: 'dorian', prog: [0, 5, 3, 4], seed: 529, arp: 'skip', bass: 'sync', beat: 'four', echo: 1, feel: 'calm' },
    { name: "Victory Lap", style: 'Chiptune', bpm: 150, root: 62, mode: 'lydian', prog: [0, 1, 4, 5], seed: 535, arp: 'cascade', bass: 'pump', beat: 'break', echo: 1, harmony: 1, feel: 'busy' },
  ];

  const rng = seed => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const noteOf = (tr, idx) => tr.root + SCALES[tr.mode][((idx % 7) + 7) % 7] + 12 * Math.floor(idx / 7);

  function ensure() {
    if (ctx) return ctx;
    const AC = G.AudioContext || G.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); } catch (e) { return null; }
    const comp = ctx.createDynamicsCompressor();
    master = ctx.createGain();
    master.connect(comp); comp.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // pulse waves with different widths (the classic chiptune timbres)
    for (const duty of [0.125, 0.25, 0.5]) {
      const re = new Float32Array(16), im = new Float32Array(16);
      for (let n = 1; n < 16; n++) { re[n] = 2 * Math.sin(n * Math.PI * duty) / (n * Math.PI); im[n] = 2 * (1 - Math.cos(n * Math.PI * duty)) / (n * Math.PI); }
      waves[duty] = ctx.createPeriodicWave(re, im);
    }
    return ctx;
  }

  // ---- instruments (all write into a track bus) ----
  function note(bus, t, midi, dur, o) {
    const osc = ctx.createOscillator(), g = ctx.createGain(), f = mtof(midi), v = o.vol, at = o.attack || 0.005;
    if (o.duty) osc.setPeriodicWave(waves[o.duty]); else osc.type = o.type || 'sine';
    osc.frequency.value = f;
    if (o.detune) osc.detune.value = o.detune;
    if (o.vib && dur > 0.25) {
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = 5.5; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(18, t + Math.min(0.3, dur * 0.6));
      lfo.connect(lg); lg.connect(osc.detune); lfo.start(t); lfo.stop(t + dur + 0.05);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + at);
    if (o.sustain) { g.gain.setValueAtTime(v, t + Math.max(at, dur - (o.release || 0.08))); g.gain.linearRampToValueAtTime(0.0001, t + dur); } else g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let out = osc;
    if (o.lp) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = o.lp; osc.connect(fl); out = fl; }
    out.connect(g); g.connect(bus);
    if (o.send) { const s = ctx.createGain(); s.gain.value = o.send; g.connect(s); s.connect(delaySend); }
    osc.start(t); osc.stop(t + dur + 0.05);
  }
  const epiano = (bus, t, midi, dur, vol) => { note(bus, t, midi, dur, { type: 'triangle', vol, lp: 2200, attack: 0.01 }); note(bus, t, midi, dur, { type: 'sine', vol: vol * 0.6, detune: 7, attack: 0.012 }); note(bus, t, midi + 12, dur * 0.5, { type: 'sine', vol: vol * 0.15 }); };
  function drum(bus, t, kind, vel) {
    if (kind === 'kick') {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      g.gain.setValueAtTime(0.55 * vel, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.3);
      return;
    }
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; s.loop = true;
    const snare = kind === 'snare', len = snare ? 0.16 : 0.045;
    f.type = snare ? 'bandpass' : 'highpass'; f.frequency.value = snare ? 1900 : 7000; f.Q.value = 0.7;
    g.gain.setValueAtTime((snare ? 0.3 : 0.12) * vel, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + len + 0.02);
  }

  // ---- composition ----
  const RH_LOFI = [[0, 6, 8, 12], [0, 3, 6, 10], [2, 6, 8, 14], [0, 4, 8, 11], [0, 8], [4, 10, 12], [0, 6, 10, 14]];
  const RH_CHIP = [[0, 2, 4, 6, 8, 10, 12, 14], [0, 3, 6, 8, 11, 14], [0, 2, 4, 8, 10, 12], [0, 4, 6, 8, 12, 14], [0, 2, 3, 4, 8, 10, 11, 12]];
  const RH_AMB = [[0, 6], [2, 8, 12], [0, 10], [4, 12], [0, 5, 10]];
  const ARPS = { up: [0, 2, 4, 7, 0, 2, 4, 7], down: [7, 4, 2, 0, 7, 4, 2, 0], pingpong: [0, 2, 4, 7, 4, 2, 0, 2], broken: [0, 4, 2, 7, 0, 7, 2, 4], octave: [0, 7, 0, 7, 2, 7, 4, 7],
    triad: [0, 2, 4, 2, 0, 2, 4, 2], cascade: [7, 5, 4, 2, 0, 2, 4, 5], stutter: [0, 0, 4, 4, 2, 2, 7, 7], skip: [0, 4, 7, 4, 2, 7, 4, 2], wide: [0, 4, 9, 4, 0, 4, 9, 4] };
  const RH_CHIP_CALM = [[0, 4, 8, 12], [0, 6, 8, 12], [0, 4, 6, 8, 12], [0, 8, 10, 12], [0, 6, 10, 12]];
  const RH_CHIP_BUSY = [[0, 2, 3, 4, 6, 8, 10, 11, 12, 14], [0, 1, 2, 4, 6, 8, 9, 10, 12, 14], [0, 2, 4, 5, 6, 8, 10, 12, 13, 14], [0, 2, 4, 6, 7, 8, 10, 12, 14, 15]];
  function genPhrase(tr, r) {
    const rhy = tr.style === 'Chiptune' ? (tr.feel === 'calm' ? RH_CHIP_CALM : tr.feel === 'busy' ? RH_CHIP_BUSY : RH_CHIP) : tr.style === 'Ambient' ? RH_AMB : RH_LOFI;
    const out = new Array(64).fill(null);
    let prev = 9;
    for (let b = 0; b < 4; b++) {
      const d = tr.prog[b], pat = rhy[Math.floor(r() * rhy.length)];
      pat.forEach((st, k) => {
        const end = k + 1 < pat.length ? pat[k + 1] : 16;
        let idx;
        if (k === 0 || r() < 0.5) {
          const c = [];
          for (let o = 7; o <= 14; o++) if ([0, 2, 4].includes((((o - d) % 7) + 7) % 7)) c.push([o, Math.abs(o - prev) + r() * 2.5]);
          c.sort((a, z) => a[1] - z[1]);
          idx = c[0][0];
        } else idx = Math.max(7, Math.min(14, prev + (r() < 0.5 ? -1 : 1) * (r() < 0.7 ? 1 : 2)));
        out[b * 16 + st] = { idx, len: end - st };
        prev = idx;
      });
    }
    return out;
  }

  const STYLES = ['All', 'Lo-fi', 'Chiptune', 'Ambient'];
  let filter = 'All';
  try { const sv = G.localStorage && G.localStorage.getItem('evo.musicFilter'); if (STYLES.includes(sv)) filter = sv; } catch (e) {}
  const fits = i => filter === 'All' || TRACKS[i].style === filter;
  const pick = () => { const p = TRACKS.map((t, i) => i).filter(fits); return p[Math.floor(Math.random() * p.length)]; };
  const stepTo = (from, dir) => { const n = TRACKS.length; for (let k = 1; k <= n; k++) { const j = (((from + dir * k) % n) + n) % n; if (fits(j)) return j; } return from; };
  // auto-advance shuffles through every track that fits the filter, skipping the ones played most recently
  const recent = [];
  function shuffleNext(from) {
    const all = TRACKS.map((t, i) => i).filter(fits), keep = Math.min(recent.length, Math.max(0, all.length - 2));
    const pool = all.filter(i => i !== from && recent.slice(-keep || recent.length).indexOf(i) < 0);
    const c = pool.length ? pool : all.filter(i => i !== from);
    return c.length ? c[Math.floor(Math.random() * c.length)] : from;
  }
  let S = null, userPaused = false, started = false;
  const listeners = [];
  const info = () => ({ index: S ? S.i : -1, track: S ? S.tr : null, playing: !!S && !userPaused && ctx && ctx.state !== 'suspended' });
  const emit = () => { const i = info(); for (const f of listeners) try { f(i); } catch (e) {} };

  function startTrack(i, when) {
    const tr = TRACKS[i], now = ctx.currentTime;
    recent.push(i); if (recent.length > 40) recent.shift();
    if (S) { const ob = S.bus; ob.gain.cancelScheduledValues(now); ob.gain.setValueAtTime(ob.gain.value, now); ob.gain.linearRampToValueAtTime(0.0001, now + 1.2); G.setTimeout(() => { try { ob.disconnect(); } catch (e) {} }, 3000); }
    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.0001, now); bus.gain.linearRampToValueAtTime(1, now + 1.2);
    bus.connect(master);
    const r = rng(tr.seed);
    S = { i, tr, bus, step: 0, t: when || now + 0.1, began: now, dur: 60 / tr.bpm / 4, phrases: [genPhrase(tr, r), genPhrase(tr, r)], r: rng(tr.seed * 7 + 1) };
    emit();
  }

  function playStep(S, t) {
    const tr = S.tr, bus = S.bus, sd = S.dur, r = S.r;
    const s = S.step % 16, bar = Math.floor(S.step / 16) % 4, loop = Math.floor(S.step / 64), d = tr.prog[bar];
    const m = loop % 4 !== 0 ? S.phrases[loop % 2][S.step % 64] : null;
    const chord = [0, 2, 4, 6].map(k => noteOf(tr, d + k));
    if (tr.style === 'Lo-fi') {
      const ts = s % 2 ? t + sd * 0.3 : t;
      if (s === 0) chord.forEach(n => epiano(bus, t, n, sd * 14, 0.06));
      if (s === 10 && r() < 0.6) chord.forEach(n => epiano(bus, t, n, sd * 3, 0.04));
      if (s === 0 || (s === 10 && r() < 0.5)) note(bus, t, noteOf(tr, d - 7 + (s ? 4 : 0)), sd * 6, { type: 'sine', vol: 0.24, lp: 400, attack: 0.02 });
      const soft = loop % 4 === 0 ? 0.6 : 1;
      if (s === 0 || (s === 10 && r() < 0.7)) drum(bus, t, 'kick', soft);
      if (s === 4 || s === 12) drum(bus, ts, 'snare', soft);
      if (s % 2 === 0) drum(bus, ts, 'hat', s % 4 === 2 ? 0.9 : 0.5); else if (r() < 0.2) drum(bus, ts, 'hat', 0.3);
      if (r() < 0.12) drum(bus, t + r() * sd, 'hat', 0.25);
      if (m) note(bus, ts, noteOf(tr, m.idx), Math.min(sd * m.len, 1.6), { type: 'triangle', vol: 0.1, lp: 2600, attack: 0.01, send: 0.25 });
    } else if (tr.style === 'Chiptune') {
      if (m) {
        note(bus, t, noteOf(tr, m.idx), sd * m.len * 0.9, { duty: tr.duty || 0.25, vol: 0.075, sustain: true, release: 0.03, vib: tr.vib });
        if (tr.echo) note(bus, t + sd * 3, noteOf(tr, m.idx), sd * Math.min(m.len, 3) * 0.9, { duty: tr.duty || 0.25, vol: 0.025, sustain: true, release: 0.03 });
      }
      const arp = d + ARPS[tr.arp || 'up'][s % 8] + 7;
      note(bus, t, noteOf(tr, arp), sd * 0.9, { duty: 0.125, vol: m ? 0.03 : 0.045, sustain: true, release: 0.02 });
      if (tr.bass === 'walk') { if (s % 4 === 0) note(bus, t, noteOf(tr, d - 7 + [0, 2, 4, 2][(s / 4) | 0]), sd * 3.6, { type: 'triangle', vol: 0.22, sustain: true, release: 0.04 }); }
      else if (tr.bass === 'pump') {
        if (s % 2 === 0) note(bus, t, noteOf(tr, d - 7) + (s % 4 === 2 ? 12 : 0), sd * 1.5, { type: 'triangle', vol: 0.21, sustain: true, release: 0.03 });
        else if (s % 4 === 3) note(bus, t, noteOf(tr, d - 7 + 4), sd * 0.8, { type: 'triangle', vol: 0.12, sustain: true, release: 0.02 });
      } else if (tr.bass === 'sync') {
        if ([0, 3, 6, 8, 11, 14].includes(s)) note(bus, t, noteOf(tr, d - 7) + (s === 6 || s === 14 ? 7 : 0), sd * (s === 3 || s === 11 ? 2.5 : 1.8), { type: 'triangle', vol: 0.22, sustain: true, release: 0.03 });
      } else if (tr.bass === 'drive') note(bus, t, noteOf(tr, d - 7) + (s % 4 === 2 ? 12 : 0), sd * 0.95, { type: 'triangle', vol: 0.2, sustain: true, release: 0.02 });
      else if (s % 2 === 0) note(bus, t, noteOf(tr, d - 7) + (s % 4 === 2 ? 12 : 0), sd * 1.8, { type: 'triangle', vol: 0.22, sustain: true, release: 0.04 });
      if (tr.harmony && m) note(bus, t, noteOf(tr, m.idx - 2), sd * m.len * 0.9, { duty: 0.5, vol: 0.03, sustain: true, release: 0.03 });
      const beat = tr.beat || 'std';
      if (beat === 'std') {
        if (s === 0 || s === 8 || (tr.bpm > 140 && s === 10)) drum(bus, t, 'kick', 0.8);
        if (s === 4 || s === 12) drum(bus, t, 'snare', 0.8);
        if (s % 2 === 0) drum(bus, t, 'hat', 0.6);
      } else if (beat === 'four') {
        if (s % 4 === 0) drum(bus, t, 'kick', 0.8);
        if (s === 4 || s === 12) drum(bus, t, 'snare', 0.7);
        if (s % 4 === 2) drum(bus, t, 'hat', 0.7);
      } else if (beat === 'break') {
        if (s === 0 || s === 6 || s === 10 || (s === 14 && bar % 2)) drum(bus, t, 'kick', 0.85);
        if (s === 4 || s === 12 || (s === 15 && bar === 3)) drum(bus, t, 'snare', 0.8);
        drum(bus, t, 'hat', s % 4 === 0 ? 0.7 : 0.4);
      } else if (beat === 'half') {
        if (s === 0 || (s === 10 && bar % 2)) drum(bus, t, 'kick', 0.8);
        if (s === 8) drum(bus, t, 'snare', 0.75);
        if (s % 4 === 0) drum(bus, t, 'hat', 0.5);
      }
    } else {
      if (s === 0) {
        chord.forEach(n => note(bus, t, n - 12, sd * 17, { type: 'sine', vol: 0.06, attack: 1.2, sustain: true, release: 2.4, send: 0.2 }));
        if (bar === 0) note(bus, t, tr.root - 24, sd * 66, { type: 'sine', vol: 0.12, attack: 3, sustain: true, release: 4 });
      }
      if (m) note(bus, t, noteOf(tr, m.idx + 7), sd * 6, { type: 'sine', vol: 0.06, send: 0.5, attack: 0.01 });
    }
    S.step++; S.t += sd;
  }

  function tick() {
    if (!ctx || !S) return;
    const now = ctx.currentTime, v = Math.max(0, Math.min(1, (Evo.params && Evo.params.musicVolume != null) ? Evo.params.musicVolume : 0.35));
    master.gain.setTargetAtTime(v * v * 0.9, now, 0.1);
    let guard = 400;
    while (S.t < now + LOOKAHEAD && guard-- > 0) {
      if (S.step >= LOOPS_PER_TRACK * 64) { startTrack(shuffleNext(S.i), S.t); continue; }
      playStep(S, S.t);
    }
  }

  function initFx() {
    delaySend = ctx.createGain();
    const dl = ctx.createDelay(2), fb = ctx.createGain(), lp = ctx.createBiquadFilter();
    dl.delayTime.value = 0.42; fb.gain.value = 0.38; lp.type = 'lowpass'; lp.frequency.value = 2400;
    delaySend.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(master);
  }

  // ---- controls ----
  function resume() { try { if (ctx.state === 'suspended') { const p = ctx.resume(); if (p && p.then) p.then(emit, () => {}); } } catch (e) {} }
  function play() {
    if (!ensure()) return;
    if (!master.fx) { master.fx = true; initFx(); }
    userPaused = false; started = true;
    if (!S) startTrack(pick());
    if (!timer) timer = G.setInterval(tick, TICK);
    resume(); tick(); emit();
  }
  function pause() {
    userPaused = true;
    if (ctx) { try { const p = ctx.suspend(); if (p && p.then) p.then(emit, () => {}); } catch (e) {} }
    emit();
  }
  const toggle = () => { if (userPaused || !started) play(); else pause(); };
  function go(i) { play(); startTrack(i); tick(); }
  const next = () => go(S ? stepTo(S.i, 1) : pick());
  function prev() { if (S && ctx.currentTime - S.began > 5) go(S.i); else go(S ? stepTo(S.i, -1) : pick()); }
  function setFilter(f) {
    if (!STYLES.includes(f)) return;
    filter = f;
    try { G.localStorage && G.localStorage.setItem('evo.musicFilter', f); } catch (e) {}
    if (S && !fits(S.i)) { if (userPaused) { startTrack(pick()); tick(); } else go(pick()); }
    emit();
  }
  const unlock = () => { if (!userPaused) { if (!started) play(); else resume(); } };

  Evo.music = {
    tracks: TRACKS, styles: STYLES, setFilter, getFilter: () => filter, play, pause, toggle, next, prev, unlock,
    current: info, onChange: f => listeners.push(f),
    isPlaying: () => !!ctx && !userPaused && started,
    _tick: tick, _state: () => S,
  };
})(typeof window !== 'undefined' ? window : globalThis);
