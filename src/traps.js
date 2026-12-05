/* Pest traps and bait stations. State lives in world.env.traps (plain JSON, so it saves):
   { id, kind: 'trap'|'bait', x, y, left, kills }.  A trap kills the mustelids, cats, rats and hedgehogs that pass by and then
   needs servicing; a bait station poisons rats, mice and possums nearby. In scenarios you work from a small stock (it grows
   each year); in free play they are unlimited; in the zoo they cost money, and every pest caught earns a bounty. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});

  const KINDS = {
    trap: { name: 'Pest trap', cost: 150, service: 40, range: 26, p: 0.35, cap: 2, hit: new Set(['stoat', 'ferret', 'weasel', 'feral_cat', 'ship_rat', 'norway_rat', 'european_hedgehog']), cause: 'trapped' },
    bait: { name: 'Bait station', cost: 250, service: 40, range: 36, p: 0.2, cap: 10, hit: new Set(['ship_rat', 'norway_rat', 'house_mouse', 'brushtail_possum', 'black_possum', 'golden_possum']), cause: 'poisoned' },
  };
  // Stoats and cats are far too quick to be picked up by hand; rats and mice slip away into cover. Only devices get them.
  const WARY = new Set(['stoat', 'ferret', 'weasel', 'feral_cat']);
  const HIDERS = new Set(['ship_rat', 'norway_rat', 'house_mouse']);
  const MAURI_EVERY = 5, MAURI_CAP = 20;
  const BOUNTY = 12, MAX_TRAPS = 80, SCAN = 0.5;
  const STOCK = { trap: 8, bait: 4 }, YEARLY = { trap: 2, bait: 1 };

  const list = world => (world.env.traps || (world.env.traps = []));
  const stockOf = world => (world.goal && world.goal.stock) || null;
  const scenarioStock = (world, id) => {
    if (!world.eco && id !== 'free') return { trap: STOCK.trap + (Evo.profile ? Evo.profile.trapBonus().trap : 0), bait: STOCK.bait + (Evo.profile ? Evo.profile.trapBonus().bait : 0) };
    return null;
  };
  const say = (world, text, kind) => Evo.events.say(world, text, kind);

  // why this animal cannot be removed by hand (null = it can)
  function manualBlock(world, a) {
    if (!a || !a.sp) return null;
    if (WARY.has(a.sp.id)) return 'The ' + a.sp.name.toLowerCase() + ' is too quick to catch by hand. Use a trap.';
    if (HIDERS.has(a.sp.id) && world.map.plantNear(a.x, a.y, 12)) return 'The ' + a.sp.name.toLowerCase() + ' has slipped into cover. Use a trap or bait station.';
    return null;
  }

  function place(world, kind, x, y) {
    const k = KINDS[kind], env = world.env;
    if (!k) return { ok: false, reason: 'Unknown device' };
    const st = stockOf(world);
    if (st) {
      if (world.goal.status !== 'active') return { ok: false, reason: 'The scenario is over' };
      if (st[kind] <= 0) return { ok: false, reason: 'No ' + k.name.toLowerCase() + 's left in stock. You get more each year.' };
    }
    if (list(world).length >= MAX_TRAPS) return { ok: false, reason: 'That is plenty of traps already' };
    if (world.map.isWaterAt(x, y)) return { ok: false, reason: 'Put it on dry land' };
    for (const t of list(world)) if (Math.hypot(t.x - x, t.y - y) < 14) return { ok: false, reason: 'Too close to another device' };
    if (world.eco) {
      if (world.eco.money < k.cost) return { ok: false, reason: 'You need $' + k.cost };
      world.eco.money -= k.cost; world.eco.spent += k.cost;
    }
    if (st) st[kind]--;
    const t = { id: ++env.trapId, kind, x, y, left: k.cap, kills: 0 };
    list(world).push(t);
    return { ok: true, trap: t };
  }

  function nearest(world, x, y, r) {
    let best = null, bd = r;
    for (const t of list(world)) { const d = Math.hypot(t.x - x, t.y - y); if (d < bd) { bd = d; best = t; } }
    return best;
  }

  // picking one up gives back the stock (scenario) or part of the price (zoo)
  function remove(world, id) {
    const l = list(world), i = l.findIndex(t => t.id === id);
    if (i < 0) return { ok: false, reason: 'No device there' };
    const t = l[i], k = KINDS[t.kind], st = stockOf(world);
    l.splice(i, 1);
    let back = 0;
    if (st) st[t.kind]++;
    if (world.eco) { back = Math.round(k.cost * Evo.economy.cfg(world).sell); world.eco.money += back; }
    return { ok: true, back };
  }

  function serviceCost(world, t) {
    return world.eco ? Math.round(KINDS[t.kind].service * (t.left <= 0 ? 1 : 0.5)) : 0;
  }
  // reset a trap / refill the bait: back to full
  function service(world, id) {
    const t = list(world).find(x => x.id === id), k = t && KINDS[t.kind];
    if (!t) return { ok: false, reason: 'No device there' };
    if (t.left >= k.cap) return { ok: false, reason: 'Already ready' };
    const c = serviceCost(world, t);
    if (world.eco) {
      if (world.eco.money < c) return { ok: false, reason: 'You need $' + c };
      world.eco.money -= c; world.eco.spent += c;
    }
    t.left = k.cap;
    return { ok: true, cost: c };
  }

  function tick(world, dt) {
    const env = world.env, l = env.traps;
    if (!l || !l.length) return;
    env.trapIn = (env.trapIn || 0) - dt;
    if (env.trapIn > 0) return;
    env.trapIn = SCAN;
    for (const t of l) {
      if (t.left <= 0) continue;
      const k = KINDS[t.kind];
      let victim = null;
      world.queryRadius(t.x, t.y, k.range, a => {
        if (victim || a.dead || a.isEgg || !k.hit.has(a.sp.id) || a.carriedBy) return;
        if (Math.random() < k.p) victim = a;
      });
      if (!victim) continue;
      world.kill(victim, k.cause);
      t.left--; t.kills++; env.trapKills = (env.trapKills || 0) + 1;
      if (world.eco && world.eco.started) { world.eco.money += BOUNTY; world.eco.earned += BOUNTY; }
      else if (!world.eco && Evo.profile && env.trapKills % MAURI_EVERY === 0 && (env.trapMauri || 0) < MAURI_CAP) {
        env.trapMauri = (env.trapMauri || 0) + 1; Evo.profile.earn(1);
        say(world, 'Pest control reward: +1 Mauri (' + env.trapMauri + '/' + MAURI_CAP + ' this game).', 'good');
      }
      if (env.trapKills % 5 === 1) say(world, (t.kind === 'trap' ? 'A trap has caught a ' : 'A bait station has taken a ') + victim.sp.name.toLowerCase() + (world.eco ? '. Bounty +$' + BOUNTY : '.'), 'good');
      if (t.left <= 0) say(world, (t.kind === 'trap' ? 'A trap is full and needs resetting.' : 'A bait station is empty and needs refilling.'), 'warn');
    }
  }

  // a year passes in a scenario: the stock grows
  function yearly(world) {
    const st = stockOf(world);
    if (!st) return;
    st.trap += YEARLY.trap; st.bait += YEARLY.bait;
    say(world, 'You have earned ' + YEARLY.trap + ' more traps and ' + YEARLY.bait + ' bait station.', 'info');
  }

  Evo.traps = { WARY, HIDERS, MAURI_EVERY, MAURI_CAP, manualBlock, KINDS, BOUNTY, MAX_TRAPS, STOCK, scenarioStock, place, remove, service, serviceCost, nearest, tick, yearly, list };
})(typeof window !== 'undefined' ? window : globalThis);
