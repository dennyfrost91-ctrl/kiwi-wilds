/* Animal sounds, synthesised with the Web Audio API (no sound files). Animals on screen call now and then, and
   react with alarm calls, strike sounds, squeals, mating calls and chick cheeps. Loudness fades towards the
   screen edge and with zoom, and sounds pan left/right with where the animal is. Evo.params.volume is the slider. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});
  let ctx = null, master = null, noiseBuf = null, busy = [], tickAcc = 0, lastEv = {};
  const view = { x: 0, y: 0, zoom: 1, w: 800, h: 500 };
  const MAX_VOICES = 10;
  const R = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function ensure() {
    if (ctx) return ctx;
    const AC = G.AudioContext || G.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); } catch (e) { return null; }
    master = ctx.createGain();
    master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }
  function unlock() { if (ensure() && ctx.state === 'suspended') ctx.resume(); }

  // ---- building blocks ----
  function tone(out, t, f0, f1, dur, o) {
    o = o || {};
    const osc = ctx.createOscillator(), g = ctx.createGain(), v = o.vol || 0.25, at = Math.min(o.attack || 0.01, dur * 0.4);
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    if (o.vib) {
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = o.vib; lg.gain.value = o.depth || f0 * 0.05;
      lfo.connect(lg); lg.connect(osc.frequency); lfo.start(t); lfo.stop(t + dur + 0.05);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + at);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; osc.connect(f); f.connect(g); } else osc.connect(g);
    g.connect(out);
    osc.start(t); osc.stop(t + dur + 0.05);
  }
  function hiss(out, t, dur, freq, q, vol) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; s.loop = true;
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.02, dur * 0.4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(out);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  const chirps = (out, t, P, n, f, o) => {
    for (let i = 0; i < n; i++) { const f0 = f * P * R(0.9, 1.15); tone(out, t + i * R(0.09, 0.14), f0, f0 * R(0.8, 1.35), R(0.05, 0.09), Object.assign({ vol: 0.2 }, o)); }
  };
  const squeak = (out, t, P, vol) => tone(out, t, 3600 * P, 2600 * P, 0.08, { vol: vol || 0.15 });
  const pulses = (out, t, n, gap, f0, f1, dur, o) => { for (let i = 0; i < n; i++) tone(out, t + i * gap, f0, f1, dur, o); };

  // ---- voices: each has call (idle) and optionally alarm / mate / strike / squeal / young ----
  const bird = {
    call: (o, t, P) => chirps(o, t, P, 2 + (Math.random() * 3 | 0), 2300),
    alarm: (o, t, P) => chirps(o, t, P, 5, 3200, { type: 'triangle' }),
    mate: (o, t, P) => tone(o, t, 2500 * P, 3100 * P, 0.55, { vib: 28, depth: 380 * P, vol: 0.2 }),
    strike: (o, t, P) => tone(o, t, 1300 * P, 700 * P, 0.15, { type: 'sawtooth', vol: 0.15, lp: 2500 }),
    squeal: (o, t, P) => tone(o, t, 3000 * P, 1500 * P, 0.25, { vol: 0.2 }),
    young: (o, t, P) => chirps(o, t, P, 3, 3800, { vol: 0.1 }),
  };
  const raptor = {
    call: (o, t, P) => pulses(o, t, 4, 0.12, 1700 * P, 1200 * P, 0.09, { type: 'sawtooth', vol: 0.14, lp: 3500 }),
    strike: (o, t, P) => { tone(o, t, 1500 * P, 2200 * P, 0.5, { type: 'sawtooth', vol: 0.16, lp: 3000 }); hiss(o, t, 0.4, 2500, 1, 0.12); },
  };
  const VOICES = {
    bird, raptor,
    kiwi: {
      call: (o, t, P, a) => { const f = (a.sex === 'M' ? 1250 : 950) * P; pulses(o, t, 4, 0.34, f, f * 1.45, 0.28, { vol: 0.2, vib: 14, depth: 40 }); },
      strike: (o, t) => hiss(o, t, 0.15, 800, 1, 0.1),
    },
    possum: {
      call: (o, t, P) => { tone(o, t, 95 * P, 70 * P, 0.5, { type: 'sawtooth', vib: 24, depth: 20, vol: 0.14, lp: 600 }); hiss(o, t, 0.5, 900, 0.8, 0.05); },
      alarm: (o, t) => hiss(o, t, 0.5, 1800, 0.6, 0.18),
    },
    deer: {
      call: (o, t, P) => tone(o, t, 170 * P, 115 * P, 0.28, { type: 'sawtooth', vol: 0.2, lp: 700 }),
      mate: (o, t, P) => tone(o, t, 110 * P, 70 * P, 1.1, { type: 'sawtooth', vib: 7, depth: 6, vol: 0.28, lp: 500 }),
      alarm: (o, t, P) => pulses(o, t, 3, 0.2, 230 * P, 160 * P, 0.14, { type: 'sawtooth', vol: 0.22, lp: 900 }),
    },
    rabbit: {
      call: (o, t, P) => squeak(o, t, P, 0.08),
      alarm: (o, t) => tone(o, t, 85, 45, 0.12, { vol: 0.5 }),
    },
    mustelid: {
      call: (o, t, P) => pulses(o, t, 5, 0.06, 1000 * P, 1150 * P, 0.04, { type: 'square', vol: 0.1, lp: 3000 }),
      strike: (o, t) => { hiss(o, t, 0.4, 2200, 0.7, 0.2); tone(o, t, 600, 800, 0.3, { type: 'sawtooth', vol: 0.1, lp: 1200 }); },
    },
    cat: {
      call: (o, t, P) => { tone(o, t, 520 * P, 820 * P, 0.25, { type: 'sawtooth', vol: 0.2, lp: 1400 }); tone(o, t + 0.25, 820 * P, 430 * P, 0.4, { type: 'sawtooth', vol: 0.2, lp: 1100 }); },
      mate: (o, t, P) => tone(o, t, 420 * P, 950 * P, 1, { type: 'sawtooth', vib: 5, depth: 40, vol: 0.25, lp: 1300 }),
      strike: (o, t) => { hiss(o, t, 0.45, 3000, 0.6, 0.22); tone(o, t, 380, 300, 0.4, { type: 'sawtooth', vol: 0.1, lp: 800 }); },
      alarm: (o, t) => hiss(o, t, 0.5, 3000, 0.6, 0.2),
    },
    rodent: { call: (o, t, P) => { squeak(o, t, P * 1.1, 0.1); squeak(o, t + 0.12, P * 1.2, 0.1); } },
    hedgehog: {
      call: (o, t) => { for (let i = 0; i < 3; i++) hiss(o, t + i * 0.18, 0.12, 1200, 0.9, 0.09); },
      alarm: (o, t) => hiss(o, t, 0.4, 700, 0.8, 0.2),
    },
    wallaby: { call: (o, t, P) => tone(o, t, 130 * P, 90 * P, 0.12, { type: 'triangle', vol: 0.25, lp: 500 }), alarm: (o, t) => tone(o, t, 80, 40, 0.15, { vol: 0.5 }) },
    caprid: { call: (o, t, P) => tone(o, t, 380 * P, 330 * P, 0.7, { type: 'sawtooth', vib: 38, depth: 45, vol: 0.18, lp: 1400 }) },
    pig: {
      call: (o, t, P) => pulses(o, t, 2, 0.24, 115 * P, 80 * P, 0.18, { type: 'sawtooth', vol: 0.24, lp: 500 }),
      alarm: (o, t, P) => tone(o, t, 1100 * P, 700 * P, 0.6, { type: 'sawtooth', vib: 12, depth: 80, vol: 0.2, lp: 2500 }),
    },
    lizard: { call: (o, t) => pulses(o, t, 2, 0.12, 3000, 2600, 0.04, { type: 'square', vol: 0.07, lp: 4000 }), strike: (o, t) => hiss(o, t, 0.15, 2500, 1, 0.1) },
    weta: { call: (o, t) => { for (let i = 0; i < 8; i++) hiss(o, t + i * 0.045, 0.03, 3600, 3, 0.06); } },
    spider: { call: () => {} },
    insect: { call: (o, t, P) => tone(o, t, 250 * P, 250 * P, 0.4, { type: 'sawtooth', vol: 0.05, lp: 700, vib: 40, depth: 25 }) },
    frog: {
      call: (o, t, P) => pulses(o, t, 4 + (Math.random() * 3 | 0), 0.09, 650 * P, 520 * P, 0.06, { type: 'square', vol: 0.12, lp: 2200 }),
      alarm: (o, t, P) => tone(o, t, 1400 * P, 800 * P, 0.15, { vol: 0.2 }),
    },
    fish: { call: () => {} },
    bat: { call: (o, t) => pulses(o, t, 3, 0.07, 6500, 3500, 0.04, { vol: 0.08 }) },
  };
  // a few species that sound unlike the rest of their group
  const SP_VOICES = {
    morepork: { call: (o, t, P) => { tone(o, t, 560 * P, 500 * P, 0.22, { vol: 0.3, lp: 900 }); tone(o, t + 0.42, 430 * P, 400 * P, 0.4, { vol: 0.3, lp: 800 }); }, strike: (o, t) => hiss(o, t, 0.3, 1500, 0.8, 0.12) },
    laughing_owl: { call: (o, t, P) => pulses(o, t, 6, 0.13, 900 * P, 700 * P, 0.1, { type: 'sawtooth', vol: 0.16, lp: 1400 }) },
    kea: { call: (o, t, P) => tone(o, t, 1900 * P, 800 * P, 0.5, { type: 'sawtooth', vol: 0.2, lp: 2600, vib: 18, depth: 120 }) },
    tui: { call: (o, t, P) => { for (let i = 0; i < 4; i++) tone(o, t + i * 0.09, R(900, 2800) * P, R(900, 2800) * P, 0.08, { vol: 0.2, vib: 60, depth: 120 }); hiss(o, t + 0.4, 0.05, 3500, 2, 0.12); } },
    bellbird: { call: (o, t, P) => [1400, 1900, 1650].forEach((f, i) => tone(o, t + i * 0.17, f * P, f * P * 0.98, 0.25, { vol: 0.2, attack: 0.005 })) },
    kakapo: { call: (o, t) => pulses(o, t, 5, 0.38, 100, 90, 0.3, { vol: 0.4, lp: 300 }) },
    weka: { call: (o, t, P) => pulses(o, t, 2, 0.2, 900 * P, 1500 * P, 0.12, { type: 'triangle', vol: 0.25, lp: 2800 }) },
    karoro: { call: (o, t, P) => tone(o, t, 1800 * P, 1000 * P, 0.7, { type: 'triangle', vib: 9, depth: 150, vol: 0.22 }) },
    haasts_eagle: { call: (o, t) => { tone(o, t, 1100, 1700, 0.8, { type: 'sawtooth', vol: 0.22, lp: 2500 }); hiss(o, t, 0.7, 2000, 1, 0.08); } },
    cicada: { call: (o, t) => { tone(o, t, 4200, 4300, 1.2, { type: 'sawtooth', vib: 45, depth: 800, vol: 0.06, lp: 6000 }); } },
    white_faced_heron: { call: (o, t) => tone(o, t, 260, 180, 0.3, { type: 'sawtooth', vol: 0.18, lp: 700 }) },
    kotuku: { call: (o, t) => tone(o, t, 240, 170, 0.35, { type: 'sawtooth', vol: 0.18, lp: 600 }) },
    matuku: { call: (o, t) => pulses(o, t, 3, 0.45, 90, 75, 0.4, { vol: 0.35, lp: 300 }) },
    tuatara: { call: (o, t) => tone(o, t, 200, 150, 0.4, { type: 'sawtooth', vol: 0.1, lp: 500 }) },
  };

  // idle calls per minute for one animal that is awake at the right time of day (0 = silent)
  const CHAT = { bird: 3, raptor: 1.2, kiwi: 2, possum: 1, deer: 0.6, rabbit: 0.1, mustelid: 0.5, cat: 0.8, rodent: 1, hedgehog: 0.5, wallaby: 0.3, caprid: 1,
    pig: 1, lizard: 0.3, weta: 1.5, spider: 0, insect: 1, frog: 3, fish: 0, bat: 2 };
  const chatOf = sp => (sp.id === 'cicada' ? 4 : sp.id === 'kakapo' ? 1 : CHAT[sp.family] || 0);

  function voiceOf(sp) {
    const g = VOICES[sp.family] || bird, s = SP_VOICES[sp.id];
    return s ? Object.assign({}, g, s) : g;
  }

  // where a sound sits on screen: null when it is off-screen, otherwise loudness and left/right pan
  function place(a) {
    const sx = (a.x - view.x) * view.zoom, sy = (a.y - view.y) * view.zoom, hw = view.w / 2, hh = view.h / 2;
    if (Math.abs(sx) > hw + 40 || Math.abs(sy) > hh + 40) return null;
    const d = Math.min(1.2, Math.hypot(sx / hw, sy / hh));
    const loud = (1 - 0.65 * d / 1.2) * clamp(0.45 + view.zoom * 0.55, 0.45, 1);
    return { loud, pan: clamp(sx / hw, -1, 1) * 0.85 };
  }

  function volume() { const v = Evo.params ? +Evo.params.volume || 0 : 0; return clamp(v, 0, 1); }

  function play(kind, a) {
    if (volume() <= 0 || !ensure() || ctx.state !== 'running') return false;
    const sp = a.sp;
    if (sp.aquatic || a.isEgg || a.carriedBy) return false;
    const pl = place(a);
    if (!pl || pl.loud < 0.05) return false;
    const now = ctx.currentTime;
    busy = busy.filter(e => e > now);
    if (busy.length >= MAX_VOICES) return false;
    const v = voiceOf(sp), P = clamp(Math.pow(7 / Math.max(2.5, sp.radius * Math.max(0.5, a.genes.size)), 0.6), 0.5, 2.4) * R(0.94, 1.06) * (a.young ? 1.3 : 1);
    const out = ctx.createGain();
    out.gain.value = pl.loud;
    let tail = out;
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pl.pan; out.connect(p); p.connect(master); tail = p; } else out.connect(master);
    const t = now + 0.02;
    const fn = v[kind] || (kind === 'young' ? (o, tt, PP) => squeak(o, tt, PP * 1.2, 0.1) : kind === 'squeal' ? (o, tt, PP) => { squeak(o, tt, PP, 0.2); squeak(o, tt + 0.1, PP * 0.9, 0.2); } :
      kind === 'strike' ? (o, tt) => hiss(o, tt, 0.25, 2200, 0.8, 0.12) : kind === 'alarm' ? (o, tt, PP) => squeak(o, tt, PP, 0.18) : v.call);
    try { fn(out, t, P, a); } catch (e) { return false; }
    busy.push(now + 1.2);
    return true;
  }

  // a reaction to something that just happened (alarm | strike | squeal | mate | young); rate-limited so a stampede is not a wall of noise
  function event(kind, a) {
    if (!ctx || volume() <= 0 || !a) return;
    const k = kind + a.sp.id, now = ctx.currentTime;
    if (lastEv[k] && now - lastEv[k] < 0.8) return;
    if (kind !== 'strike' && kind !== 'squeal' && a.sndAt && now - a.sndAt < 2.5) return;
    if (!play(kind, a)) return;
    lastEv[k] = now; a.sndAt = now;
  }

  // called every frame with the seconds that passed; makes idle calls for what is on screen
  function update(world, delta, cam) {
    if (!ctx) return;
    if (master) master.gain.value = Math.pow(volume(), 2) * 0.7;
    if (!world || volume() <= 0) return;
    Object.assign(view, cam);
    const env = world.env;
    if (env && env.thunder && world.time >= env.thunder) {
      env.thunder = 0;
      const t = ctx.currentTime;
      hiss(master, t, 2.6, 140, 0.5, 0.5); hiss(master, t + 0.3, 1.8, 300, 0.4, 0.25);
      tone(master, t, 60, 32, 2, { type: 'sawtooth', vol: 0.3, lp: 160 });
    }
    tickAcc += delta;
    if (tickAcc < 0.25) return;
    const dt = tickAcc; tickAcc = 0;
    const fxw = world.fx;
    if (fxw && (fxw.weather === 'rain' || fxw.weather === 'storm') && fxw.wk > 0.05) {
      const t = ctx.currentTime, k = fxw.wk * (fxw.weather === 'storm' ? 1.4 : 1);
      hiss(master, t, 0.32, 6500, 0.3, 0.05 * k); hiss(master, t, 0.32, 2500, 0.3, 0.025 * k);
    }
    const day = world.daylight(), cand = [];
    let W = 0;
    for (const a of world.animals) {
      if (a.dead || a.isEgg || a.carriedBy || a.state === 'rest' || a.state === 'hide') continue;
      const c = chatOf(a.sp);
      if (!c || !place(a)) continue;
      const act = a.sp.nocturnal ? 1.3 - day : 0.3 + 0.9 * day;
      const r = c * act * (a.young ? 0.5 : 1) / 60;
      cand.push([a, r]); W += r;
    }
    if (!cand.length) return;
    const lambda = 3 * (1 - Math.exp(-W / 3)), n = Math.floor(lambda * dt + Math.random());
    for (let i = 0; i < n; i++) {
      let x = Math.random() * W, pick = cand[0][0];
      for (const [a, r] of cand) { x -= r; if (x <= 0) { pick = a; break; } }
      play('call', pick);
    }
  }

  Evo.sound = { unlock, update, event, play, view, chatOf, voiceOf, CHAT };
})(typeof window !== 'undefined' ? window : globalThis);
