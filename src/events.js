/* Weather and events. world.env holds the live state (plain JSON, so it saves): the current weather, masting years,
   wildfires, poison drops, birds that have migrated away, the event log and the timer for random events.
   Evo.events.tick(world, dt) runs every simulation step; events can also be triggered by hand (Events tool). */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});
  const R = (a, b) => a + Math.random() * (b - a);

  // weather kinds: multipliers at full strength (they fade in and out over RAMP seconds)
  const RAMP = 10;
  const WEATHER = {
    clear: { name: 'Clear', grow: 1, grass: 1, thirst: 1, burn: 1, vision: 1, chill: 1 },
    rain: { name: 'Rain', grow: 1.5, grass: 1.2, thirst: 0.5, burn: 1.05, vision: 0.85, chill: 1.3 },
    storm: { name: 'Storm', grow: 1.25, grass: 1, thirst: 0.5, burn: 1.15, vision: 0.6, chill: 2.5 },
    fog: { name: 'Fog', grow: 1, grass: 1, thirst: 0.9, burn: 1, vision: 0.5, chill: 1.2 },
    snow: { name: 'Snow', grow: 0.5, grass: 0.4, thirst: 0.8, burn: 1.25, vision: 0.75, chill: 2.5 },
    heat: { name: 'Heatwave', grow: 0.8, grass: 0.6, thirst: 1.8, burn: 1, vision: 1, chill: 1 },
    drought: { name: 'Drought', grow: 0.4, grass: 0.25, thirst: 1.35, burn: 1, vision: 1, chill: 1 },
  };
  // chance of each kind per season [spring, summer, autumn, winter]
  const WEIGHTS = {
    clear: [4, 5, 3, 2.5], rain: [3, 1.5, 3, 2.5], storm: [1, 1, 1.5, 1], fog: [1, 0.2, 2, 1],
    snow: [0, 0, 0, 3], heat: [0, 2, 0.1, 0], drought: [0, 0.8, 0.5, 0],
  };
  const DURATION = { clear: [60, 150], rain: [50, 110], storm: [40, 80], fog: [50, 100], snow: [60, 120], heat: [90, 170], drought: [200, 300] };

  function init() {
    return {
      weather: { kind: 'clear', t: 0, dur: 70 }, flash: 0, thunder: 0, mastUntil: 0, boomUntil: 0, schoolUntil: 0,
      fires: [], poison: [], traps: [], ranger: null, upgrades: {}, achIn: 0, trapId: 0, trapKills: 0, trapIn: 0, disease: null, pings: [], away: [], log: [], logId: 0, eventIn: 180, season: 0, fireIn: 0,
    };
  }

  function say(world, text, kind, at) {
    const env = world.env;
    env.log.push({ id: ++env.logId, t: world.time, text, kind: kind || 'info' });
    if (env.log.length > 40) env.log.shift();
    if (at) ping(world, at.x, at.y, kind);
  }
  function ping(world, x, y, kind) {
    world.env.pings.push({ x, y, t: 0, life: 6, kind: kind || 'info' });
    if (world.env.pings.length > 12) world.env.pings.shift();
  }

  function pickWeather(world, season) {
    let tot = 0;
    for (const k in WEIGHTS) tot += WEIGHTS[k][season];
    let x = Math.random() * tot, kind = 'clear';
    for (const k in WEIGHTS) { x -= WEIGHTS[k][season]; if (x <= 0) { kind = k; break; } }
    return kind;
  }
  function setWeather(world, kind, dur) {
    const d = DURATION[kind];
    world.env.weather = { kind, t: 0, dur: dur || R(d[0], d[1]) };
    world.env.flash = 0;
  }
  function weatherFx(world) {
    const w = world.env.weather, def = WEATHER[w.kind] || WEATHER.clear;
    const k = Math.max(0, Math.min(1, w.t / RAMP, (w.dur - w.t) / RAMP));
    const o = { kind: w.kind, k };
    for (const key in def) if (key !== 'name') o[key] = 1 + (def[key] - 1) * k;
    return o;
  }
  const weatherK = world => { const w = world.env.weather; return Math.max(0, Math.min(1, w.t / RAMP, (w.dur - w.t) / RAMP)); };

  function updateWeather(world, dt) {
    const env = world.env, w = env.weather;
    w.t += dt;
    if (w.t >= w.dur) setWeather(world, pickWeather(world, Evo.seasons.clock(world).index));
    if (env.flash > 0) env.flash = Math.max(0, env.flash - dt * 3.5);
    if (w.kind === 'storm' && weatherK(world) > 0.5 && Math.random() < 0.12 * dt) {
      env.flash = 1; env.thunder = world.time + R(0.4, 2.2);
      if (!world.eco && Evo.seasons.clock(world).index === 1 && Math.random() < 0.08) startFire(world, null, 'Lightning has started a fire!');
    }
  }

  // ---------- wildfire ----------
  function startFire(world, at, msg) {
    const m = world.map;
    if (!at) {
      let pool = m.plants;
      if (world.eco) { const inside = pool.filter(v => Evo.economy.zoneAt(world, v.x, v.y) >= 0); if (inside.length) pool = inside; }
      const v = pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
      at = v ? { x: v.x, y: v.y } : m.randomLandPoint();
    }
    const f = { x: at.x, y: at.y, r: 8, maxr: R(110, 200) * (Evo.upgrades ? Evo.upgrades.fireMult(world) : 1), t: 0, dur: 28, out: 0, acc: 0, burned: 0 };
    world.env.fires.push(f);
    say(world, msg || 'A fire has broken out!', 'bad', f);
    return f;
  }
  function snuff(world, f, announce) {
    f.out = 0.001;
    if (announce) say(world, 'The fire has burned out.', 'info');
    if (world.eco) Evo.economy.charge(world, 40 + 10 * f.burned, 'Fire clean-up and replanting');
  }
  function tickFires(world, dt) {
    const env = world.env, m = world.map, rain = world.fx && world.fx.weather !== 'clear' && (world.fx.weather === 'rain' || world.fx.weather === 'storm' || world.fx.weather === 'snow') ? world.fx.wk : 0;
    for (const f of env.fires) {
      if (f.out) { f.out += dt; continue; }
      f.t += dt * (1 + rain * 1.5);
      f.r = 8 + (f.maxr - 8) * Math.min(1, f.t / (f.dur * 0.8));
      f.acc += dt;
      if (f.acc < 0.5) { if (f.t >= f.dur) snuff(world, f, false); continue; }
      const step = f.acc; f.acc = 0;
      const r2 = f.r * f.r;
      for (const v of m.plants.slice()) {
        const dx = v.x - f.x, dy = v.y - f.y;
        if (dx * dx + dy * dy < r2) { if (world.eco && Evo.economy.zoneAt(world, v.x, v.y) >= 0) f.burned++; m.removePlant(v); }
      }
      const t = m.tile, rt = Math.ceil(f.r / t);
      const [cx, cy] = m.tileOf(f.x, f.y);
      for (let ty = cy - rt; ty <= cy + rt; ty++) for (let tx = cx - rt; tx <= cx + rt; tx++) {
        if (!m.inBounds(tx, ty)) continue;
        const dx = (tx + 0.5) * t - f.x, dy = (ty + 0.5) * t - f.y;
        if (dx * dx + dy * dy < r2) m.grass[m.idx(tx, ty)] = 0;
      }
      world.queryRadius(f.x, f.y, f.r, a => {
        if (a.dead || a.isEgg && a.chill === undefined) return;
        const dx = a.x - f.x, dy = a.y - f.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        if (d > f.r) return;
        const sp = a.sp, fast = sp.speed || 1;
        // animals run from the flames; the slow, the young and nesting ones are caught
        const nx = a.x + (dx / d) * (f.r - d + 12), ny = a.y + (dy / d) * (f.r - d + 12);
        const fb = world.eco ? Evo.economy.fenceBox(world, a.x, a.y) : null;
        if ((!fb || fb.has(nx, ny)) && !m.isWaterAt(nx, ny) && nx > 4 && ny > 4 && nx < m.w - 4 && ny < m.h - 4) { a.x = nx; a.y = ny; if (a.tgt) a.wander(); }
        let p = 0.12 * step;
        if (a.isEgg || !a.mature) p += 0.18 * step;
        if (sp.group === 'insect' || sp.group === 'weta' || sp.group === 'spider') p += 0.25 * step;
        if (fast > 1.2) p *= 0.5;
        if (Math.random() < p) world.kill(a, 'burned');
      });
      if (f.t >= f.dur) snuff(world, f, true);
    }
    env.fires = env.fires.filter(f => !f.out || f.out < 120);
  }

  // ---------- 1080 poison drop and disease ----------
  const POISON = {
    rodent: 0.92, possum: 0.92, rabbit: 0.85, mustelid: 0.6, cat: 0.35, hedgehog: 0.35, wallaby: 0.55, pig: 0.35, deer: 0.3, caprid: 0.3,
    bird: 0.06, raptor: 0.1, kiwi: 0.03,
  };
  const POISON_SP = { kea: 0.4, weka: 0.3, kaka: 0.15, kereru: 0.02, tui: 0.02 };
  const poisonP = sp => (POISON_SP[sp.id] !== undefined ? POISON_SP[sp.id] : POISON[sp.family] || 0);
  function startPoison(world, at) {
    const z = { x: at.x, y: at.y, r: R(0.17, 0.2) * Math.sqrt(world.map.w * world.map.h), t: 0, dur: 25, acc: 0, seen: [], doomed: [] };
    world.env.poison.push(z);
    say(world, 'A 1080 drop is under way.', 'warn', z);
    return z;
  }
  function tickPoison(world, dt) {
    const env = world.env;
    for (const z of env.poison) {
      z.t += dt; z.acc += dt;
      if (z.acc < 0.5) continue;
      z.acc = 0;
      if (z.t < z.dur) {
        const seen = new Set(z.seen);
        world.queryRadius(z.x, z.y, z.r, a => {
          if (a.dead || seen.has(a.id)) return;
          const dx = a.x - z.x, dy = a.y - z.y;
          if (dx * dx + dy * dy > z.r * z.r) return;
          z.seen.push(a.id);
          if (a.isEgg) return;
          if (Math.random() < poisonP(a.sp)) z.doomed.push({ id: a.id, at: z.t + R(2, z.dur + 15) });
        });
      }
      z.doomed = z.doomed.filter(d => {
        if (d.at > z.t) return true;
        const a = world.get(d.id);
        if (a) world.kill(a, 'poisoned');
        return false;
      });
    }
    env.poison = env.poison.filter(z => z.t < z.dur + 20 || z.doomed.length);
  }
  function startDisease(world, spId) {
    const env = world.env, list = world.animals.filter(a => !a.dead && !a.isEgg && a.sp.id === spId && (!world.eco || Evo.economy.zoneAt(world, a.x, a.y) >= 0));
    if (list.length < 8) return false;
    const doomed = [];
    for (const a of list) if (Math.random() < 0.35 * (Evo.upgrades ? Evo.upgrades.diseaseMult(world) : 1)) doomed.push({ id: a.id, at: R(2, 30) });
    if (world.eco) Evo.economy.charge(world, 30 + 0.04 * list.length * Evo.economy.animalPrice(spId), 'Vet bill for the ' + Evo.species[spId].name + ' outbreak');
    env.disease = { sp: spId, t: 0, doomed };
    say(world, 'An outbreak of disease is spreading through the ' + Evo.species[spId].name + ' population.', 'bad');
    return true;
  }
  function tickDisease(world, dt) {
    const d = world.env.disease;
    if (!d) return;
    d.t += dt;
    d.doomed = d.doomed.filter(x => {
      if (x.at > d.t) return true;
      const a = world.get(x.id);
      if (a) world.kill(a, 'disease');
      return false;
    });
    if (d.t > 40 && !d.doomed.length) world.env.disease = null;
  }

  // ---------- one-off events ----------
  const edgePoint = world => {
    const m = world.map, side = Math.floor(Math.random() * 4), f = Math.random();
    const x = side === 0 ? 10 : side === 1 ? m.w - 10 : f * m.w, y = side === 2 ? 10 : side === 3 ? m.h - 10 : f * m.h;
    return m.nearestLand(x, y);
  };
  function invade(world, ids, n, label) {
    const base = edgePoint(world);
    let made = 0;
    for (let i = 0; i < n; i++) {
      const id = ids[Math.floor(Math.random() * ids.length)];
      if (world.spawn(id, base.x + R(-30, 30), base.y + R(-30, 30), { adult: true })) made++;
    }
    say(world, label, 'bad', base);
    return made > 0;
  }
  const nativePlants = () => Object.keys(Evo.plants).filter(id => !Evo.facts || !Evo.facts.plant || !Evo.facts.plant(id) || Evo.facts.plant(id).status === 'native');
  // season weights [spring, summer, autumn, winter]; `random: false` = only by hand or by a scenario
  const DEFS = {
    stoats: { name: 'Stoat invasion', w: [1, 1, 1, 1], run: (w, at) => invade(w, ['stoat', 'stoat', 'weasel', 'ferret'], 5, 'Stoats have arrived on the edge of the forest!') },
    rats: { name: 'Rat plague', w: [1, 1, 1.5, 0.5], run: (w, at) => invade(w, ['ship_rat', 'ship_rat', 'norway_rat'], 14, 'A plague of rats has arrived!') },
    cats: { name: 'Feral cats', w: [0.6, 0.6, 0.6, 0.6], run: (w, at) => invade(w, ['feral_cat'], 3, 'Feral cats have come into the forest.') },
    wasps: { name: 'Wasp swarm', w: [0.2, 1.5, 1.5, 0.2], run: (w, at) => invade(w, ['german_wasp', 'german_wasp', 'common_wasp', 'asian_paper_wasp'], 10, 'Wasps have built nests in the forest!') },
    dogs: { name: 'Feral dogs', w: [0.4, 0.4, 0.4, 0.4], run: (w, at) => invade(w, ['feral_dog'], 2, 'Abandoned dogs are hunting in the forest.') },
    magpies: { name: 'Magpies and mynas', w: [0.6, 0.6, 0.6, 0.6], run: (w, at) => invade(w, ['australian_magpie', 'indian_myna', 'indian_myna'], 4, 'Introduced birds are raiding nests.') },
    mast: { name: 'Mast year', w: [0, 1, 2, 0], run: w => {
      if (w.env.mastUntil > w.time) return false;
      w.env.mastUntil = w.time + 200; w.env.boomUntil = w.time + 360;
      say(w, 'A mast year! Trees are heavy with seed. Rodents and stoats will boom next.', 'good'); return true;
    } },
    fire: { name: 'Fire', w: [0, 2, 0.6, 0], run: (w, at) => { startFire(w, at); return true; } },
    storm: { name: 'Storm', w: [1, 1, 1, 1], run: w => {
      setWeather(w, 'storm', R(50, 80)); say(w, 'A storm is rolling in.', 'warn');
      if (w.eco) {
        Evo.economy.charge(w, 60 + 20 * Evo.economy.enclosureCount(w), 'Storm damage to the fences');
        if (w.eco.money > 0 && Evo.achievements) Evo.achievements.grant(w, 'storm_black');
      }
      return true;
    } },
    drought: { name: 'Drought', w: [0, 1, 0.5, 0], run: w => { setWeather(w, 'drought', R(220, 320)); say(w, 'A drought has begun.', 'warn'); return true; } },
    heat: { name: 'Heatwave', w: [0, 1.5, 0, 0], run: w => { setWeather(w, 'heat', R(100, 160)); say(w, 'A heatwave!', 'warn'); return true; } },
    cold: { name: 'Cold snap', w: [0.2, 0, 0.4, 1], run: w => { setWeather(w, 'snow', R(70, 120)); say(w, 'A cold snap brings snow.', 'warn'); return true; } },
    poison: { name: '1080 drop', random: false, noEco: true, run: (w, at) => {
      if (Evo.goals && Evo.goals.useDrop && !Evo.goals.useDrop(w)) return false;
      startPoison(w, at || w.map.randomLandPoint()); return true;
    } },
    disease: { name: 'Disease outbreak', w: [0.3, 0.3, 0.3, 0.3], run: w => {
      let c = w.counts();
      if (w.eco) { c = {}; for (const a of w.animals) if (!a.dead && !a.isEgg && Evo.economy.zoneAt(w, a.x, a.y) >= 0) c[a.sp.id] = (c[a.sp.id] || 0) + 1; }
      const ids = Object.keys(c).filter(id => c[id] >= (w.eco ? 10 : 15) && !Evo.species[id].aquatic);
      if (!ids.length || w.env.disease) return false;
      ids.sort((a, b) => c[b] - c[a]);
      return startDisease(w, ids[Math.floor(Math.random() * Math.min(3, ids.length))]);
    } },
    planting: { name: 'Planting day', w: [1.5, 0.5, 1, 0.5], noEco: true, run: (w, at) => {
      const ids = nativePlants(), m = w.map, c = at || m.randomLandPoint();
      let n = 0;
      for (let i = 0; i < 90 && n < 30; i++) {
        const id = ids[Math.floor(Math.random() * ids.length)], sp = Evo.plants[id];
        const x = c.x + R(-70, 70), y = c.y + R(-70, 70);
        if (m.habitatOk(sp, x, y) && m.addPlant(x, y, id)) n++;
      }
      if (!n) return false;
      say(w, 'Volunteers planted ' + n + ' native trees and shrubs.', 'good', c); return true;
    } },
    school: { name: 'School trip', w: [1, 1, 1, 0.6], eco: true, run: w => { w.env.schoolUntil = w.time + 90; say(w, 'A school group is visiting. Income is up for a minute and a half!', 'good'); return true; } },
    grant: { name: 'Conservation grant', w: [0.6, 0.6, 0.6, 0.6], eco: true, run: w => {
      const n = Math.round(R(50, 150) / 10) * 10; w.eco.money += n; say(w, 'A conservation grant of $' + n + ' has arrived!', 'good'); return true;
    } },
  };
  function trigger(world, id, at) {
    const d = DEFS[id];
    if (!d) return { ok: false, msg: 'Unknown event' };
    if (d.eco && !world.eco) return { ok: false, msg: d.name + ' only happens in the zoo' };
    if (d.noEco && world.eco) return { ok: false, msg: d.name + ' is not available in the zoo' };
    let ok;
    try { ok = d.run(world, at); } catch (e) { ok = false; }
    return ok ? { ok: true, msg: d.name } : { ok: false, msg: d.name + ' could not happen right now' };
  }
  const eventGap = world => R(160, 380) / Math.max(0.1, (world.p.eventRate === undefined ? 1 : world.p.eventRate) * (world.goal && world.goal.eventBoost || 1) * (Evo.endgame ? Evo.endgame.eventScale(world) : 1));
  function randomEvent(world) {
    const s = Evo.seasons.clock(world).index, ids = Object.keys(DEFS).filter(id => {
      const d = DEFS[id];
      if (world.goal && world.goal.noInvade && (id === 'stoats' || id === 'rats' || id === 'cats')) return false;
      return d.random !== false && (!d.eco || world.eco) && (!d.noEco || !world.eco) && d.w[s] > 0;
    });
    let tot = 0;
    for (const id of ids) tot += DEFS[id].w[s];
    let x = Math.random() * tot;
    for (const id of ids) { x -= DEFS[id].w[s]; if (x <= 0) { trigger(world, id); return; } }
  }

  // ---------- migration: the cuckoos leave for the winter ----------
  const MIGRANTS = ['shining_cuckoo', 'koekoea'];
  function migrate(world, to) {
    const env = world.env;
    if (to === 3) {
      let n = 0;
      for (const a of world.animals) {
        if (a.dead || a.isEgg || a.carriedBy || MIGRANTS.indexOf(a.sp.id) < 0) continue;
        env.away.push({ sp: a.sp.id, sex: a.sex, genes: a.genes, age: a.age });
        world.removeAnimal(a); n++;
      }
      if (n) say(world, n + ' cuckoos have flown north for the winter.', 'info');
    } else if (to === 0) returnAway(world);
  }
  function returnAway(world) {
    const env = world.env;
    if (!env.away.length) return;
    for (const m of env.away) {
      const p = edgePoint(world), a = world.spawn(m.sp, p.x, p.y, { adult: true });
      if (a) { if (m.genes) { a.genes = m.genes; a.sex = m.sex; a.derive(); } a.age = Math.max(a.age, m.age); }
    }
    say(world, env.away.length + ' cuckoos are back for the spring.', 'good');
    env.away = [];
  }

  // ---------- per-step ----------
  function tick(world, dt) {
    const env = world.env, c = Evo.seasons.clock(world);
    if (world.p.seasonal) {
      updateWeather(world, dt);
      if (c.index !== env.season) { migrate(world, c.index); env.season = c.index; say(world, c.name + ' has begun.', 'info'); }
    } else {
      if (env.weather.kind !== 'clear') setWeather(world, 'clear', 70);
      env.flash = 0;
      if (env.away.length) returnAway(world);
    }
    world.fx = Evo.seasons.fx(world);
    for (const p of env.pings) p.t += dt;
    if (env.pings.length) env.pings = env.pings.filter(p => p.t < p.life);
    if (env.fires.length) tickFires(world, dt);
    if (env.poison.length) tickPoison(world, dt);
    if (env.disease) tickDisease(world, dt);
    if (env.traps && env.traps.length && Evo.traps) Evo.traps.tick(world, dt);
    if (env.ranger && Evo.ranger) Evo.ranger.tick(world, dt);
    if (Evo.achievements) Evo.achievements.tick(world, dt);
    env.eventIn -= dt;
    if (env.eventIn <= 0) {
      env.eventIn = eventGap(world);
      if (world.time > 150 && !(world.goal && world.goal.noEvents)) randomEvent(world);
    }
    if (Evo.goals && Evo.goals.tick) Evo.goals.tick(world, dt);
  }

  Evo.events = { init, tick, weatherFx, weatherK, trigger, say, ping, setWeather, DEFS, WEATHER, MIGRANTS, startFire, startPoison, startDisease };
})(typeof window !== 'undefined' ? window : globalThis);
