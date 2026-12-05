/* Goals: sandbox scenarios (rescues of kakapo, kiwi, takahe, kokako, saddleback and whio; thriving forest, predator free, survive the seasons) and the zoo's rating ladder.
   world.goal = { id, status: 'active'|'won'|'lost', t0, drops, score, lines, progress, ... } (plain JSON, so it saves). */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});
  const R = (a, b) => a + Math.random() * (b - a);
  const PESTS = new Set(['stoat', 'ferret', 'weasel', 'feral_cat', 'ship_rat', 'norway_rat', 'house_mouse', 'brushtail_possum', 'golden_possum', 'black_possum', 'european_hedgehog', 'feral_dog', 'plague_skink', 'little_owl', 'australian_magpie', 'indian_myna', 'redfin_perch', 'koi_carp', 'mosquitofish', 'catfish', 'german_wasp', 'common_wasp', 'asian_paper_wasp', 'argentine_ant', 'white_tailed_spider', 'redback_spider']);
  const isNative = id => { const sp = Evo.species[id]; if (sp.group === 'insect') return false; const f = Evo.facts && Evo.facts.animal(id); return !f || f.status === 'native'; };
  const yearLen = world => 4 * Math.max(10, world.p.seasonLength || 240);
  const sum = (c, ids) => ids.reduce((n, id) => n + (c[id] || 0), 0);
  const group = g => Evo.speciesIds.filter(id => Evo.species[id].group === g || Evo.species[id].family === g);

  function scatter(world, id, n) {
    const m = world.map;
    const c = world.spawnPoint(Evo.species[id]) || m.randomLandPoint();
    for (let i = 0; i < n; i++) world.spawn(id, c.x + R(-60, 60), c.y + R(-60, 60), { adult: true });
  }
  // the starter forest without the giant eagle (it hunts kiwi and kakapo; it has been extinct for 600 years)
  function baseForest(world) {
    Evo.starter.spawn(world);
    world.removeAll('haasts_eagle');
  }
  function pests(world, list) { for (const id in list) scatter(world, id, list[id]); }
  function nativeSpeciesAlive(world, c, min) {
    let n = 0;
    for (const id of Evo.speciesIds) if (isNative(id) && !Evo.species[id].aquatic && (c[id] || 0) >= min) n++;
    return n;
  }
  const line = (text, ok) => ({ text, ok: !!ok });

  // a threatened species starts small; pests hunt it; grow it to a target and keep it for 2 years
  function rescue(o) {
    return {
      name: o.name, protect: o.id, drops: o.drops, noInvade: !!o.noInvade, desc: o.desc,
      setup(world) {
        baseForest(world);
        world.removeAll(o.id);
        scatter(world, o.id, o.start);
        pests(world, o.pests);
        if (o.extra) o.extra(world);
      },
      eval(world, g, c) {
        const n = c[o.id] || 0, y = (world.time - g.t0) / yearLen(world), keep = o.keep || 6, yrs = o.years || 1;
        if (n >= o.target) g.reached = true;
        return {
          lines: [line(o.label + ': ' + n + ' (reach ' + o.target + (g.reached ? ', done' : '') + ')', g.reached), line('Years survived: ' + Math.min(yrs, y).toFixed(1) + ' / ' + yrs + ' (keep at least ' + keep + ')', y >= yrs && n >= keep), line('Pests: ' + sum(c, [...PESTS]))],
          progress: 0.5 * (g.reached ? 1 : Math.min(1, n / o.target)) + 0.5 * Math.min(1, y / yrs), score: n * o.pts + Math.floor(y * 100),
          won: g.reached && y >= yrs && n >= keep, lost: n === 0 && world.time > 5, lostText: 'The last ' + o.label.toLowerCase() + ' is gone.', bonus: 500,
        };
      },
    };
  }

  const SCENARIOS = {
    free: { name: 'Free play', desc: 'No goal. Build whatever you like.' },
    kakapo: {
      name: 'Save the Kākāpō', protect: 'kakapo', drops: 4, noInvade: false,
      desc: 'Only a few kākāpō are left, and stoats, cats and rats are hunting them. Grow the flock to 20 and keep them alive for 2 years. Use 1080 drops and traps wisely.',
      setup(world) {
        baseForest(world);
        world.removeAll('kakapo');
        scatter(world, 'kakapo', 12);
        pests(world, { stoat: 2, feral_cat: 1, ship_rat: 5, brushtail_possum: 3, house_mouse: 3 });
      },
      eval(world, g, c) {
        const n = c.kakapo || 0, y = (world.time - g.t0) / yearLen(world);
        return {
          lines: [line('Kākāpō: ' + n + ' / 20', n >= 20), line('Years survived: ' + Math.min(2, y).toFixed(1) + ' / 2', y >= 2), line('Pests: ' + sum(c, [...PESTS]))],
          progress: 0.5 * Math.min(1, n / 20) + 0.5 * Math.min(1, y / 2), score: n * 25 + Math.floor(y * 100),
          won: n >= 20 && y >= 2, lost: n === 0 && world.time > 5, lostText: 'The last kākāpō is gone.', bonus: 500,
        };
      },
    },
    kiwi: {
      name: 'Kiwi Comeback', protect: 'kiwi', drops: 3,
      desc: 'A small kiwi population is under attack from pests. Raise it to 40 and keep it there for 2 years.',
      setup(world) {
        baseForest(world);
        for (const id of group('kiwi')) world.removeAll(id);
        scatter(world, 'brown_kiwi', 12);
        pests(world, { stoat: 3, feral_cat: 2, ship_rat: 8, brushtail_possum: 4, house_mouse: 4 });
      },
      eval(world, g, c) {
        const n = sum(c, group('kiwi')), y = (world.time - g.t0) / yearLen(world);
        return {
          lines: [line('Kiwi: ' + n + ' / 40', n >= 40), line('Years survived: ' + Math.min(2, y).toFixed(1) + ' / 2', y >= 2), line('Pests: ' + sum(c, [...PESTS]))],
          progress: 0.5 * Math.min(1, n / 40) + 0.5 * Math.min(1, y / 2), score: n * 12 + Math.floor(y * 100),
          won: n >= 40 && y >= 2, lost: n === 0 && world.time > 5, lostText: 'The last kiwi is gone.', bonus: 500,
        };
      },
    },
    balance: {
      name: 'Thriving Forest', drops: 3,
      desc: 'Keep a rich forest going despite pests: at least 45% of the native species must stay common (3 or more each) for a whole year.',
      setup(world, g) {
        baseForest(world);
        pests(world, { stoat: 3, feral_cat: 2, ship_rat: 6, brushtail_possum: 4, house_mouse: 3 });
        g.s0 = nativeSpeciesAlive(world, world.counts(), 3);
      },
      eval(world, g, c, dt) {
        const n = nativeSpeciesAlive(world, c, 3), need = Math.ceil(g.s0 * 0.45), ok = n >= need;
        g.hold = ok ? (g.hold || 0) + dt : 0;
        const y = g.hold / yearLen(world);
        return {
          lines: [line('Common native species: ' + n + ' / ' + need + ' needed (of ' + g.s0 + ')', ok), line('Held for: ' + Math.min(1, y).toFixed(2) + ' / 1 year', y >= 1)],
          progress: Math.min(1, y), score: n * 10 + Math.floor((world.time - g.t0) / yearLen(world) * 50),
          won: y >= 1, lost: n < g.s0 * 0.25 && world.time > 60, lostText: 'Too many native species have collapsed.', bonus: 500,
        };
      },
    },
    predfree: {
      name: 'Predator Free', drops: 5, noInvade: true,
      desc: 'Wipe out every pest (rats, mice, stoats, cats, possums, hedgehogs) while keeping at least 40% of the native species. If three quarters of the natives collapse, you lose.',
      setup(world, g) {
        baseForest(world);
        g.s0 = nativeSpeciesAlive(world, world.counts(), 3);
        pests(world, { stoat: 4, ferret: 2, weasel: 2, feral_cat: 3, ship_rat: 8, norway_rat: 4, brushtail_possum: 6, house_mouse: 4, european_hedgehog: 3 });
        g.p0 = sum(world.counts(), [...PESTS]);
      },
      eval(world, g, c) {
        const left = sum(c, [...PESTS]), n = nativeSpeciesAlive(world, c, 3), need = Math.ceil(g.s0 * 0.4), ok = n >= need;
        return {
          lines: [line('Pests left: ' + left, left === 0), line('Common native species: ' + n + ' / ' + need + ' needed', ok)],
          progress: 1 - left / Math.max(1, g.p0), score: Math.round((g.p0 - left) * 8) + n * 10,
          won: left === 0 && ok, lost: n < g.s0 * 0.25 && world.time > 60, lostText: 'Too many native species have collapsed.', bonus: 600,
        };
      },
    },
    takahe: rescue({
      id: 'takahe', name: 'Takahē Recovery', label: 'Takahē', start: 8, target: 16, pts: 30, drops: 3,
      desc: 'Takahē were thought extinct until 1948. A few remain, with stoats and cats after them and deer eating their grass. Grow them to 16, then keep at least 6 alive for a whole year.',
      pests: { stoat: 3, feral_cat: 1, ship_rat: 4, house_mouse: 3 },
      extra: world => scatter(world, 'red_deer', 6),
    }),
    kokako: rescue({
      id: 'kokako', name: 'Kōkako Comeback', label: 'Kōkako', start: 12, target: 28, pts: 20, drops: 4,
      desc: 'The blue-wattled kōkako nests low and is easy prey for rats, possums and stoats. Raise 28 kōkako, then keep at least 6 alive for a whole year.',
      pests: { ship_rat: 5, brushtail_possum: 3, stoat: 2, feral_cat: 1 },
    }),
    saddleback: rescue({
      id: 'saddleback', name: 'Tīeke Return', label: 'Saddleback', start: 12, target: 18, pts: 20, drops: 4,
      desc: 'Saddleback (tīeke) forage low in the leaf litter, where rats and stoats find them. Grow the flock to 18, then keep at least 6 alive for a whole year.',
      pests: { ship_rat: 6, stoat: 2, feral_cat: 1, house_mouse: 3 },
    }),
    whio: rescue({
      id: 'whio', name: 'Whio on the River', label: 'Whio', start: 12, target: 16, pts: 25, drops: 4,
      desc: 'Blue ducks live on fast rivers, and stoats take their ducklings and nesting females. Grow the whio to 16, then keep at least 6 alive for a whole year.',
      pests: { stoat: 3, feral_cat: 1, ship_rat: 4, brushtail_possum: 2 },
    }),
    storms: {
      name: 'Survive the Seasons', drops: 2, noInvade: true, eventBoost: 2.5,
      desc: 'Storms, fires, droughts, disease and cold snaps come thick and fast. Keep at least 45% of the native species common (3 or more each) for a whole year.',
      setup(world, g) {
        baseForest(world);
        g.s0 = nativeSpeciesAlive(world, world.counts(), 3);
      },
      eval(world, g, c, dt) {
        const n = nativeSpeciesAlive(world, c, 3), need = Math.ceil(g.s0 * 0.45), ok = n >= need;
        g.hold = ok ? (g.hold || 0) + dt : 0;
        const y = g.hold / yearLen(world);
        return {
          lines: [line('Common native species: ' + n + ' / ' + need + ' needed (of ' + g.s0 + ')', ok), line('Held for: ' + Math.min(1, y).toFixed(2) + ' / 1 year', y >= 1)],
          progress: Math.min(1, y), score: n * 10 + Math.floor((world.time - g.t0) / yearLen(world) * 50),
          won: y >= 1, lost: n < g.s0 * 0.25 && world.time > 60, lostText: 'The storms were too much for the forest.', bonus: 500,
        };
      },
    },
  };

  // zoo ladder: reward money for each step, shown as a zoo rating
  const nSpecies = w => { const s = new Set(); for (const a of w.animals) if (!a.dead && !a.isEgg) s.add(a.sp.id); return s.size; };
  const nNative = w => { const s = new Set(); for (const a of w.animals) if (!a.dead && !a.isEgg && isNative(a.sp.id)) s.add(a.sp.id); return s.size; };
  const LADDER = [
    { id: 'z1', text: 'Earn $300', reward: 50, val: w => w.eco.earned, to: 300 },
    { id: 'z2', text: 'Keep 5 species', reward: 100, val: nSpecies, to: 5 },
    { id: 'z3', text: 'Own 2 enclosures', reward: 100, val: w => Evo.economy.enclosureCount(w), to: 2 },
    { id: 'z4', text: 'Reach +$1/s net income', reward: 150, val: w => w.eco.net, to: 1 },
    { id: 'z5', text: 'Keep 5 native species', reward: 150, val: nNative, to: 5 },
    { id: 'z6', text: 'Earn $3,000', reward: 400, val: w => w.eco.earned, to: 3000 },
    { id: 'z7', text: 'Keep 12 species', reward: 400, val: nSpecies, to: 12 },
    { id: 'z8', text: 'Own 4 enclosures', reward: 500, val: w => Evo.economy.enclosureCount(w), to: 4 },
    { id: 'z9', text: 'Reach +$5/s net income', reward: 600, val: w => w.eco.net, to: 5 },
    { id: 'z10', text: 'Earn $25,000', reward: 2000, val: w => w.eco.earned, to: 25000 },
  ];
  const RATINGS = ['Roadside stop', 'Small zoo', 'Local favourite', 'Regional attraction', 'National treasure', 'World-class sanctuary'];

  const best = (id, set) => {
    const k = (Evo.accounts ? Evo.accounts.scope('evo.best.' + id) : 'evo.best.' + id);
    try { if (set !== undefined) { if (set > best(id)) localStorage.setItem(k, String(set)); return set; } return Number(localStorage.getItem(k)) || 0; } catch (e) { return 0; }
  };

  function init(world, scenario) {
    if (world.eco) return { id: 'zoo', status: 'active', t0: 0, done: [], acc: 0, lines: [], progress: 0, score: 0, rating: RATINGS[0] };
    const id = SCENARIOS[scenario] ? scenario : 'free', d = SCENARIOS[id];
    return {
      id, status: 'active', t0: 0, acc: 0, yr: 0, lines: [], progress: 0, score: 0,
      stock: id !== 'free' && Evo.traps ? (d.traps ? { trap: d.traps.trap, bait: d.traps.bait } : Evo.traps.scenarioStock(world, id)) : null,
      drops: d.drops === undefined || d.drops < 0 ? -1 : d.drops + (id !== 'free' && Evo.profile ? Evo.profile.extraDrops() : 0), noInvade: !!d.noInvade, noEvents: !!d.noEvents, eventBoost: d.eventBoost || 1,
      ...(d.spec ? { spec: d.spec, dropsUsed: 0 } : {}),
    };
  }
  function setup(world) {
    const g = world.goal, d = SCENARIOS[g.id];
    if (d && d.setup) { d.setup(world, g); world.flush(); }
  }
  // saves from before goals existed: steps the zoo already meets count as done, with no reward
  function markDone(world) {
    const g = world.goal;
    if (g && g.id === 'zoo') for (const it of LADDER) if (g.done.indexOf(it.id) < 0 && it.val(world) >= it.to) g.done.push(it.id);
  }
  function useDrop(world) {
    const g = world.goal;
    if (!g || g.drops < 0) return true;
    if (g.status !== 'active') { Evo.events.say(world, 'The scenario is over.', 'info'); return false; }
    if (g.drops === 0) { Evo.events.say(world, 'No 1080 drops left. You earn another each year.', 'warn'); return false; }
    g.drops--;
    g.dropsUsed = (g.dropsUsed || 0) + 1;
    return true;
  }
  const scenarioActive = world => !!world.goal && world.goal.id !== 'free' && world.goal.id !== 'zoo' && world.goal.status === 'active';
  // reasons the player may not hand-place or remove an animal in a scenario (null = allowed)
  function canPlace(world, spId) {
    if (!scenarioActive(world)) return null;
    const sp = Evo.species[spId], d = SCENARIOS[world.goal.id];
    if (PESTS.has(spId)) return 'No importing pests in a scenario';
    if (d.protect && ((sp.group === d.protect || sp.family === d.protect) || sp.id === d.protect)) return 'In this scenario the ' + sp.name.toLowerCase() + ' has to recover on its own';
    return null;
  }
  function canRemove(world, a) {
    if (!scenarioActive(world)) return null;
    const d = SCENARIOS[world.goal.id];
    if (d.protect && ((a.sp.group === d.protect || a.sp.family === d.protect) || a.sp.id === d.protect)) return 'Protected: you cannot remove it by hand';
    if (d.noHand && d.noHand.has(a.sp.id)) return 'This quest says: use traps, not your hands';
    return null;
  }

  function finish(world, g, res, won) {
    g.status = won ? 'won' : 'lost';
    g.trapKills = (world.env && world.env.trapKills) || 0;
    if (won) {
      g.score += (res.bonus || 0) + Math.max(0, g.drops) * 50;
      Evo.events.say(world, 'You did it! ' + SCENARIOS[g.id].name + ' complete. Score ' + g.score + '.', 'good');
      if (SCENARIOS[g.id].custom && Evo.quests) {
        const v = Evo.quests.award(g.id, SCENARIOS[g.id].spec);
        g.mauri = v.total;
        Evo.events.say(world, v.total ? '+' + v.total + ' Mauri (' + v.parts.map(p => p[0] + ' ' + p[1]).join(', ') + ')' : 'Quest complete. No more Mauri from this quest today.', 'good');
      } else if (Evo.profile) {
        const v = Evo.profile.awardWin(g.id, g);
        g.mauri = v.total;
        Evo.events.say(world, '+' + v.total + ' Mauri (' + v.parts.map(p => p[0] + ' ' + p[1]).join(', ') + ')', 'good');
      }
      if (Evo.questpack) Evo.questpack.won(world, g);
    } else Evo.events.say(world, res.lostText || 'Scenario failed.', 'bad');
    g.best = Math.max(g.score, best(g.id));
    best(g.id, g.score);
  }

  function tick(world, dt) {
    const g = world.goal;
    if (!g) return;
    g.acc = (g.acc || 0) + dt;
    if (g.acc < 1) return;
    const step = g.acc; g.acc = 0;
    if (g.id === 'zoo') {
      const eco = world.eco;
      if (!eco || !eco.started) return;
      for (const it of LADDER) {
        if (g.done.indexOf(it.id) >= 0 || it.val(world) < it.to) continue;
        g.done.push(it.id); eco.money += it.reward;
        Evo.events.say(world, 'Goal complete: ' + it.text + '. +$' + it.reward, 'good');
      }
      if (Evo.endgame) Evo.endgame.tick(world, g);
      g.rating = RATINGS[Math.min(RATINGS.length - 1, Math.floor(g.done.length / 2))];
      g.score = g.done.length * 100 + Math.floor(eco.earned / 10);
      g.lines = g.complete && Evo.endgame ? Evo.endgame.lines(world, g).map(l => line(l.text, l.done)) : LADDER.filter(it => g.done.indexOf(it.id) < 0).slice(0, 3).map(it => line(it.text + ' (' + (it.to < 10 ? Math.floor(Math.min(it.to, it.val(world)) * 10) / 10 : Math.floor(Math.min(it.to, it.val(world)))) + ' / ' + it.to + ') +$' + it.reward, false));
      g.progress = g.done.length / LADDER.length;
      return;
    }
    const d = SCENARIOS[g.id];
    if (g.drops >= 0 && g.status === 'active') {
      const y = Math.floor((world.time - g.t0) / yearLen(world));
      if (y > g.yr) { g.drops += y - g.yr; g.yr = y; Evo.events.say(world, 'You have earned another 1080 drop.', 'info'); if (Evo.traps) Evo.traps.yearly(world); }
    }
    if (!d || !d.eval || g.status !== 'active') return;
    const res = d.eval(world, g, world.counts(), step);
    g.lines = res.lines; g.progress = res.progress; g.score = Math.max(0, Math.round(res.score));
    if (res.won) finish(world, g, res, true);
    else if (res.lost) finish(world, g, res, false);
  }

  Evo.goals = {
    SCENARIOS, LADDER, PESTS, init, setup, tick, markDone, useDrop, canPlace, canRemove, best, isNative, yearLen,
    scatter, pests, group, sum, line, baseForest, nativeSpeciesAlive,
    list: () => Object.keys(SCENARIOS).filter(id => !SCENARIOS[id].custom && !SCENARIOS[id].pack).map(id => ({ id, name: SCENARIOS[id].name, desc: SCENARIOS[id].desc })),
  };
})(typeof window !== 'undefined' ? window : globalThis);
