/* Zoo (tycoon) economy: prices, income, enclosures, inventory and buying. Only a world with mode === 'tycoon' has an `eco` record. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});

  const START_MONEY = 150;
  const KIWI_INCOME = 0.12;   // $/s per adult costing 120; income scales with price for every species
  const YOUNG_SHARE = 0.3;    // juveniles earn this fraction of an adult
  const STARTERS = 4;         // adult kiwi you begin with
  const STARTER_PLANTS = 16, NEW_PLANTS = 8;
  const PLOT_W = 600, PLOT_H = 380; // the map is a grid of plots; an owned plot is a fenced enclosure
  const FENCE = 4;                  // animals stay this far inside the fence line
  const ENCLOSURE_PRICE = 1000, EXPAND_PRICE = 500;  // base prices; each further enclosure / expansion costs more (see enclosurePrice, expandPrice)
  const ENCLOSURE_GROWTH = 1.5, EXPAND_GROWTH = 1.35, REFUND_RATE = 0.4;
  const DIM_K = 10, DIM_EXP = 0.6;  // a species earns in full up to DIM_K animals, then with diminishing returns
  const FEED = 0.025, PLOT_UPKEEP = 0.3, PLANT_UPKEEP = 0.001; // running costs: $/s per animal (scaled by price), per extra enclosure, per plant
  const DEBT_LIMIT = 250, SEIZE_EVERY = 20;
  const LOAN_STEP = 500, LOAN_PER_ENCLOSURE = 1000, LOAN_RATE = 0.0003; // bank loans: borrow in steps, interest is a share of the loan per second
  const HIST_EVERY = 10, HIST_MAX = 60; // the finance graph keeps the last ten minutes
  // difficulty: how hard the zoo bites. 'relaxed' is the old easy economy.
  const DIFF = {
    relaxed: { name: 'Relaxed', income: 1.25, feed: 0, plot: 0, plant: 0, crowd: false, visitors: false, disaster: 0, growth: 1, expGrowth: 1, refund: 0.5, sell: 0.75 },
    standard: { name: 'Standard', income: 1, feed: 1, plot: 1, plant: 1, crowd: true, visitors: true, disaster: 1, growth: 1.5, expGrowth: 1.35, refund: 0.4, sell: 0.5 },
    hard: { name: 'Hard', income: 0.85, feed: 1.4, plot: 1.4, plant: 1.4, crowd: true, visitors: true, disaster: 1.5, growth: 1.7, expGrowth: 1.5, refund: 0.3, sell: 0.4 },
  };
  const SELL_RATE = 0.5;            // inventory items sell for this share of their shop price
  const MIN_POND = 10;              // an enclosure with less water than this many tiles gets a small pond

  const GROUP_PRICE = {
    kiwi: 120, possum: 90, deer: 140, rabbit: 60, mustelid: 280, cat: 340, bird: 130, raptor: 300,
    rodent: 70, hedgehog: 90, wallaby: 130, caprid: 120, pig: 150, lizard: 110, weta: 60, frog: 160, bat: 200,
  };
  const SPECIES_PRICE = {
    little_spotted_kiwi: 200, great_spotted_kiwi: 240, tokoeka: 280, rowi: 320,
    golden_possum: 120, black_possum: 100, sambar_deer: 180, red_deer: 160, weasel: 200, ferret: 260,
    takahe: 180, kakapo: 400, kereru: 140, weka: 110, pukeko: 90, morepork: 280, nz_falcon: 340, tuatara: 350, haasts_eagle: 650, laughing_owl: 320, kotare: 160, matuku: 230, koekoea: 190,
    tui: 150, bellbird: 120, fantail: 100, robin: 120, kea: 220, kaka: 210, green_gecko: 120, duvaucel_gecko: 260, grand_skink: 230,
    kokako: 260, saddleback: 170, hihi: 190, whio: 240, paradise_shelduck: 110, rifleman: 150, tomtit: 130, silvereye: 90,
    inanga: 70, koaro: 80, banded_kokopu: 120, common_bully: 60, redfin_bully: 70, mudfish: 110, giant_kokopu: 210, shortjaw_kokopu: 180, upland_bully: 60, bluegill_bully: 70, giant_bully: 110, torrentfish: 90, common_smelt: 60, black_flounder: 120, lamprey: 240, dwarf_galaxias: 100, longfin_eel: 260, shortfin_eel: 190,
    banded_rail: 150, spotless_crake: 130, karoro: 120, white_faced_heron: 170, kawau_paka: 150, kotuku: 360, shining_cuckoo: 150, katipo: 150, nelson_cave_spider: 220, kawekaweau: 380,
    jewelled_gecko: 280, speckled_skink: 120, giant_weta: 130, tree_weta: 70, cave_weta: 70,
    archeys_frog: 320, hochstetter_frog: 250, long_tailed_bat: 270, short_tailed_bat: 300,
    huhu_beetle: 40, giraffe_weevil: 70, stick_insect: 60, cicada: 50, puriri_moth: 70, red_admiral: 50, native_bee: 40, dragonfly: 80,
    house_mouse: 40, kiore: 60, gecko: 130, skink: 90, kunekune: 130,
  };
  // every animal earns by price; natives pay a small admission-style bonus on top ($/s per adult)
  const NATIVE_BONUS = {
    weka: 0.05, takahe: 0.07, pukeko: 0.04, kakapo: 0.09, kereru: 0.05, swamp_harrier: 0.04,
    morepork: 0.05, nz_falcon: 0.06, haasts_eagle: 0.12, laughing_owl: 0.07, kotare: 0.05, matuku: 0.07, koekoea: 0.05, gecko: 0.04, skink: 0.03, tuatara: 0.08,
    tui: 0.06, bellbird: 0.05, fantail: 0.04, robin: 0.05, kea: 0.07, kaka: 0.07, green_gecko: 0.04, duvaucel_gecko: 0.06, grand_skink: 0.06,
    kokako: 0.08, saddleback: 0.06, hihi: 0.06, whio: 0.07, paradise_shelduck: 0.03, rifleman: 0.05, tomtit: 0.05, silvereye: 0.03,
    banded_rail: 0.05, spotless_crake: 0.05, karoro: 0.03, white_faced_heron: 0.05, kawau_paka: 0.05, kotuku: 0.1, shining_cuckoo: 0.05, katipo: 0.05, nelson_cave_spider: 0.06, kawekaweau: 0.1,
    jewelled_gecko: 0.07, speckled_skink: 0.04, giant_weta: 0.05, tree_weta: 0.03, cave_weta: 0.03,
    inanga: 0.03, koaro: 0.03, banded_kokopu: 0.05, common_bully: 0.02, redfin_bully: 0.03, mudfish: 0.05, giant_kokopu: 0.07, shortjaw_kokopu: 0.06, upland_bully: 0.02, bluegill_bully: 0.03, giant_bully: 0.04, torrentfish: 0.03, common_smelt: 0.02, black_flounder: 0.04, lamprey: 0.07, dwarf_galaxias: 0.04, longfin_eel: 0.08, shortfin_eel: 0.06,
    huhu_beetle: 0.01, giraffe_weevil: 0.03, stick_insect: 0.02, cicada: 0.02, puriri_moth: 0.03, red_admiral: 0.02, native_bee: 0.02, dragonfly: 0.03,
    archeys_frog: 0.08, hochstetter_frog: 0.07, long_tailed_bat: 0.07, short_tailed_bat: 0.08,
  };
  const PLANT_PRICE = {
    kauri: 40, totara: 30, kahikatea: 28, matai: 28, tawa: 26, pohutukawa: 26, nikau: 22, silver_beech: 22,
    kowhai: 12, ti_kouka: 12, manuka: 9, mahoe: 10, supplejack: 6, kiekie: 8, kawakawa: 9, ponga: 8, harakeke: 10, red_beech: 20, karaka: 22, rimu: 24,
    raupo: 8, purei: 6, snow_tussock: 10, mountain_daisy: 7, spaniard: 8, alpine_hebe: 9, pingao: 12, spinifex: 7, pohuehue: 6, taupata: 9, kanuka: 12, mingimingi: 7, bracken: 6 };

  function animalPrice(id) { return SPECIES_PRICE[id] || GROUP_PRICE[Evo.species[id].family] || 120; }
  function plantPrice(id) { return PLANT_PRICE[id] || 10; }

  // $/s a grown animal of this species earns
  function adultRate(id) {
    return KIWI_INCOME * Math.pow(animalPrice(id) / GROUP_PRICE.kiwi, 0.6) + (NATIVE_BONUS[id] || 0);
  }

  // $/s earned by an animal right now
  function incomeOf(a) {
    if (a.isEgg || a.dead) return 0;
    const base = adultRate(a.sp.id);
    return a.mature ? base : base * YOUNG_SHARE;
  }

  // $/s feed bill of an animal (eggs are free)
  function feedCost(id) { return FEED * Math.sqrt(animalPrice(id) / GROUP_PRICE.kiwi); }
  function upkeepOf(a) { return a.isEgg || a.dead ? 0 : feedCost(a.sp.id); }
  // total earned by n animals of one species, as a share of n full earners
  function crowdFactor(n) { return n <= DIM_K ? 1 : DIM_K * Math.pow(n / DIM_K, DIM_EXP) / n; }

  const E = {
    START_MONEY, STARTERS, animalPrice, plantPrice, adultRate, incomeOf, upkeepOf, feedCost, crowdFactor,

    PLOT_W, PLOT_H, FENCE, ENCLOSURE_PRICE, EXPAND_PRICE, REFUND_RATE, SELL_RATE, DIM_K, DEBT_LIMIT, LOAN_STEP, DIFF,

    cfg(world) { return (world && world.eco && DIFF[world.eco.diff]) || DIFF.standard; },

    init() {
      return { money: START_MONEY, started: false, startSp: null, rate: 0, upkeep: 0, net: 0, earned: 0, spent: 0, timer: 0, plots: [], enc: [], paid: [], inv: [], seizeIn: 0, seized: 0, bySp: {}, diff: 'standard', loan: 0, mood: {}, hist: [], histIn: 0, warned: false };
    },

    // what the next new enclosure / the next plot added to an enclosure costs
    enclosurePrice(world) { return Math.round(ENCLOSURE_PRICE * Math.pow(E.cfg(world).growth, Math.max(0, E.enclosureCount(world) - 1))); },
    expandPrice(world, encId) { return Math.round(EXPAND_PRICE * Math.pow(E.cfg(world).expGrowth, Math.max(0, E.plotsOf(world, encId).length - 1))); },

    // income and running costs right now, in $/s:
    // { income, animals, plots, plants, interest, upkeep, net, bySp: {id: {n, income, upkeep}}, mood: {encId: {m, note}} }
    finance(world) {
      const cfg = E.cfg(world), bySp = {}, encs = {};
      for (const a of world.animals) {
        if (a.isEgg || a.dead) continue;
        const b = E.fenceBox(world, a.x, a.y);
        if (!b) continue; // wild animals outside the fences neither earn nor eat your money
        const r = bySp[a.sp.id] || (bySp[a.sp.id] = { n: 0, income: 0, upkeep: 0 });
        r.n++; r.upkeep += upkeepOf(a) * cfg.feed;
        const e = encs[b.id] || (encs[b.id] = { n: 0, plants: 0, plots: b.plots.size, raw: {} });
        e.n++; e.raw[a.sp.id] = (e.raw[a.sp.id] || 0) + incomeOf(a);
      }
      let nPlants = 0;
      for (const v of world.map.plants) {
        const b = E.fenceBox(world, v.x, v.y);
        if (!b) continue;
        nPlants++;
        const e = encs[b.id]; if (e) e.plants++;
      }
      const mult = (world.fx ? world.fx.income : 1) * (world.env && world.env.schoolUntil > world.time ? 1.4 : 1) * cfg.income * (Evo.upgrades ? Evo.upgrades.incomeMult(world) : 1) * (Evo.profile ? Evo.profile.prestigeIncome() : 1);
      let income = 0, animals = 0;
      const mood = {};
      for (const id in encs) {
        const e = encs[id];
        let m = 1, note = '';
        if (cfg.visitors) {
          const variety = Math.min(5, Object.keys(e.raw).length - 1) * 0.06;   // visitors like variety
          const per = e.plants / e.plots, bare = per >= 8 ? 0 : (1 - per / 8) * 0.15; // and greenery
          const dens = e.n / e.plots, packed = dens > 40 ? Math.min(0.25, (dens - 40) / 160) : 0; // and room to move
          m = Math.max(0.6, Math.min(1.4, 1 + variety - bare - packed));
          note = packed > 0.01 ? 'crowded' : bare > 0.01 ? 'bare' : '';
        }
        mood[id] = { m: Math.round(m * 100) / 100, note };
        for (const sp in e.raw) bySp[sp].income += e.raw[sp] * (cfg.crowd ? crowdFactor(bySp[sp].n) : 1) * m * mult;
      }
      for (const id in bySp) { income += bySp[id].income; animals += bySp[id].upkeep; }
      const n = E.enclosureCount(world);
      const plots = PLOT_UPKEEP * cfg.plot * (n - 1) * n / 2, plants = PLANT_UPKEEP * cfg.plant * nPlants;
      const interest = LOAN_RATE * (world.eco.loan || 0);
      const ranger = Evo.ranger ? Evo.ranger.wage(world) : 0;
      const upkeep = animals + plots + plants + interest + ranger;
      return { income, animals, plots, plants, interest, ranger, upkeep, net: income - upkeep, bySp, mood };
    },

    // bank loans
    loanLimit(world) { return LOAN_PER_ENCLOSURE * E.enclosureCount(world) + (Evo.profile ? Evo.profile.loanBonus() : 0); },
    borrow(world) {
      const eco = world.eco;
      if (!eco || !eco.started) return { ok: false, reason: 'Start your zoo first' };
      if (eco.loan + LOAN_STEP > E.loanLimit(world)) return { ok: false, reason: 'The bank will lend you at most $' + E.loanLimit(world) };
      eco.loan += LOAN_STEP; eco.money += LOAN_STEP;
      return { ok: true };
    },
    repay(world) {
      const eco = world.eco, pay = Math.min(LOAN_STEP, eco.loan || 0);
      if (!pay) return { ok: false, reason: 'You owe the bank nothing' };
      if (eco.money < pay) return { ok: false, reason: 'You need $' + pay + ' to repay' };
      eco.loan -= pay; eco.money -= pay;
      return { ok: true };
    },

    // take a bill (vet, repairs): money may go negative
    charge(world, amount, reason) {
      const eco = world.eco, c = Math.max(0, Math.round(amount * E.cfg(world).disaster * (1 - (Evo.ranger ? Evo.ranger.discount(world) : 0)) * (Evo.endgame ? Evo.endgame.disasterScale(world) : 1)));
      if (!c) return 0;
      eco.money -= c; eco.spent += c;
      if (reason) Evo.events.say(world, reason + ' (-$' + c + ')', 'bad');
      return c;
    },

    // debt collectors: sell the most valuable animal at the sell rate
    seize(world) {
      let best = null;
      for (const a of world.animals) if (!a.dead && !a.isEgg && (!best || animalPrice(a.sp.id) > animalPrice(best.sp.id))) best = a;
      if (!best) return null;
      const v = E.sellValue('animal', best.sp.id, world);
      world.removeAnimal(best);
      world.eco.money += v; world.eco.seized++;
      Evo.events.say(world, 'Debt collectors took a ' + best.sp.name + ' ($' + v + ')', 'bad');
      return best.sp.name;
    },

    // ---- enclosures: plot index = row * plotCols + col ----
    plotCols(world) { return Math.floor(world.map.w / PLOT_W); },
    plotRows(world) { return Math.floor(world.map.h / PLOT_H); },
    plotIndexAt(world, x, y) {
      const cx = Math.floor(x / PLOT_W), cy = Math.floor(y / PLOT_H);
      if (x < 0 || y < 0 || cx >= E.plotCols(world) || cy >= E.plotRows(world)) return -1;
      return cy * E.plotCols(world) + cx;
    },
    plotRect(world, idx) {
      const cols = E.plotCols(world), cx = idx % cols, cy = (idx - cx) / cols;
      return { x0: cx * PLOT_W, y0: cy * PLOT_H, x1: (cx + 1) * PLOT_W, y1: (cy + 1) * PLOT_H };
    },
    owns(world, idx) { return !!world.eco && world.eco.plots.indexOf(idx) >= 0; },

    // the enclosure (merged plots) standing on the ground at (x, y), or null when that ground is not owned.
    // box.has(x, y) = inside the fence; box.x0..y1 = bounding rect of the whole enclosure, inset from the fence
    fenceBox(world, x, y) {
      const eco = world.eco;
      if (!eco || !eco.plots || !eco.plots.length) return null;
      let c = world._fence;
      if (!c || c.arr !== eco.plots || c.enc !== eco.enc || c.n !== eco.plots.length || c.rows !== E.plotRows(world)) c = world._fence = E.buildFences(world);
      const idx = E.plotIndexAt(world, x, y);
      return idx < 0 ? null : c.boxes[c.encOf[idx]] || null;
    },
    zoneAt(world, x, y) { const b = E.fenceBox(world, x, y); return b ? b.id : -1; },

    buildFences(world) {
      const eco = world.eco, c = { arr: eco.plots, enc: eco.enc, n: eco.plots.length, rows: E.plotRows(world), encOf: {}, boxes: {} };
      eco.plots.forEach((idx, i) => { c.encOf[idx] = eco.enc[i]; });
      const cols = E.plotCols(world);
      for (const idx of eco.plots) {
        const id = c.encOf[idx], r = E.plotRect(world, idx);
        let b = c.boxes[id];
        if (!b) b = c.boxes[id] = { id, plots: new Set(), x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity, inner: new Set(), has: null, center: null };
        b.plots.add(idx);
        b.x0 = Math.min(b.x0, r.x0 + FENCE); b.y0 = Math.min(b.y0, r.y0 + FENCE);
        b.x1 = Math.max(b.x1, r.x1 - FENCE); b.y1 = Math.max(b.y1, r.y1 - FENCE);
      }
      for (const id in c.boxes) {
        const b = c.boxes[id];
        for (const idx of b.plots) {
          const cx = idx % cols, cy = (idx - cx) / cols;
          let all = true;
          for (let dy = -1; dy <= 1 && all; dy++) for (let dx = -1; dx <= 1; dx++) {
            const nx = cx + dx, ny = cy + dy;
            if (nx < 0 || ny < 0 || nx >= cols || !b.plots.has(ny * cols + nx)) { all = false; break; }
          }
          if (all) b.inner.add(idx);
        }
        // inside the fence: the point and every point FENCE away from it (all 8 ways) lie in the enclosure's plots
        b.has = (x, y) => {
          const idx = E.plotIndexAt(world, x, y);
          if (idx < 0 || !b.plots.has(idx)) return false;
          if (b.inner.has(idx)) return true;
          for (let dy = -FENCE; dy <= FENCE; dy += FENCE) for (let dx = -FENCE; dx <= FENCE; dx += FENCE) {
            if ((dx || dy) && !b.plots.has(E.plotIndexAt(world, x + dx, y + dy))) return false;
          }
          return true;
        };
        // a spot that is certainly walkable: the middle of the plot at (x, y), else of the enclosure's first plot
        b.center = (x, y) => {
          let idx = E.plotIndexAt(world, x, y);
          if (!b.plots.has(idx)) idx = b.plots.values().next().value;
          const r = E.plotRect(world, idx);
          return { x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 };
        };
      }
      return c;
    },

    // enclosure id (its founding plot) of an owned plot, or -1
    encIdOf(world, idx) { const i = world.eco.plots.indexOf(idx); return i < 0 ? -1 : world.eco.enc[i]; },
    enclosureCount(world) { return new Set(world.eco.enc).size; },
    // the plots making up an enclosure
    plotsOf(world, encId) { return world.eco.plots.filter((p, i) => world.eco.enc[i] === encId); },

    waterIn(world, idx) {
      const m = world.map, r = E.plotRect(world, idx);
      let n = 0;
      for (let ty = r.y0 / m.tile; ty < r.y1 / m.tile; ty++) for (let tx = r.x0 / m.tile; tx < r.x1 / m.tile; tx++) if (m.water[ty * m.cols + tx]) n++;
      return n;
    },

    // every enclosure has drinking water: carve a small pond into a dry one
    ensurePond(world, idx) {
      if (E.waterIn(world, idx) >= MIN_POND) return;
      const m = world.map, r = E.plotRect(world, idx), t = m.tile;
      const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
      for (let dy = -3; dy <= 3; dy++) for (let dx = -4; dx <= 4; dx++) {
        if ((dx * dx) / 18 + (dy * dy) / 10 <= 1) m.addWater(cx + dx * t, cy + dy * t);
      }
    },

    // a few free fruiting plants so animals put in a fresh enclosure have something to eat
    stockPlot(world, idx, n) {
      for (let i = 0, got = 0; i < 200 && got < n; i++) {
        const p = E.randomPointIn(world, idx, 40);
        const v = world.map.seedRandom(p.x, p.y);
        if (v) { v.fruit = v.sp.maxFruit; got++; }
      }
    },

    randomPointIn(world, idx, margin) {
      const r = E.plotRect(world, idx), m = margin || 30;
      for (let i = 0; i < 60; i++) {
        const x = r.x0 + m + Math.random() * (r.x1 - r.x0 - 2 * m), y = r.y0 + m + Math.random() * (r.y1 - r.y0 - 2 * m);
        if (!world.map.isWaterAt(x, y)) return { x, y };
      }
      return { x: (r.x0 + r.x1) / 2, y: r.y0 + m };
    },

    // may something be put down at (x, y)? Before any enclosure exists (older saves) anywhere is fine
    placeCheck(world, x, y) {
      const eco = world.eco;
      if (!eco.plots.length) return { ok: true };
      const b = E.fenceBox(world, x, y);
      if (!b || !b.has(x, y)) return { ok: false, reason: 'Place it inside one of your enclosures' };
      return { ok: true };
    },

    buyEnclosure(world, x, y) {
      const eco = world.eco;
      if (!eco || !eco.started) return { ok: false, reason: 'Start your zoo first' };
      const idx = E.plotIndexAt(world, x, y);
      if (idx < 0) return { ok: false, reason: 'No plot here' };
      if (E.owns(world, idx)) return { ok: false, reason: 'You already own this enclosure' };
      const price = E.enclosurePrice(world);
      if (eco.money < price) return { ok: false, reason: 'An enclosure costs $' + price };
      eco.plots = eco.plots.concat([idx]); eco.enc = eco.enc.concat([idx]); eco.paid = eco.paid.concat([price]);
      E.ensureRoom(world);
      E.ensurePond(world, idx);
      world.map.ensureWaterDist();
      E.stockPlot(world, idx, NEW_PLANTS);
      eco.money -= price; eco.spent += price;
      return { ok: true, idx };
    },

    // add one more plot to an enclosure: it must be unowned and share an edge with that enclosure
    expandEnclosure(world, encId, x, y) {
      const eco = world.eco;
      if (!eco || !eco.started) return { ok: false, reason: 'Start your zoo first' };
      const idx = E.plotIndexAt(world, x, y);
      if (idx < 0) return { ok: false, reason: 'No plot here' };
      if (E.owns(world, idx)) return { ok: false, reason: 'You already own this plot' };
      if (!E.canExpandInto(world, encId, idx)) return { ok: false, reason: 'Pick a plot touching the selected enclosure' };
      const price = E.expandPrice(world, encId);
      if (eco.money < price) return { ok: false, reason: 'Expanding costs $' + price };
      eco.plots = eco.plots.concat([idx]); eco.enc = eco.enc.concat([encId]); eco.paid = eco.paid.concat([price]);
      E.ensureRoom(world);
      E.stockPlot(world, idx, NEW_PLANTS / 2);
      eco.money -= price; eco.spent += price;
      return { ok: true, idx };
    },

    // money back for deleting an enclosure: a share of what its plots actually cost
    refundFor(world, encId) {
      let sum = 0;
      world.eco.plots.forEach((p, i) => { if (world.eco.enc[i] === encId) sum += (world.eco.paid[i] || 0) * E.cfg(world).refund; });
      return Math.round(sum);
    },

    // delete a whole enclosure: its animals go to the inventory (eggs are lost), its plots are sold back at half price.
    // The last enclosure cannot be deleted (with none left the zoo would stop confining anything).
    deleteEnclosure(world, encId) {
      const eco = world.eco;
      if (!eco || !eco.started) return { ok: false, reason: 'Start your zoo first' };
      const plots = E.plotsOf(world, encId);
      if (!plots.length) return { ok: false, reason: 'Click one of your enclosures' };
      if (E.enclosureCount(world) <= 1) return { ok: false, reason: 'You cannot delete your only enclosure' };
      const mine = new Set(plots);
      let moved = 0;
      for (const a of world.animals.concat(world.pending)) {
        if (a.dead || !mine.has(E.plotIndexAt(world, a.x, a.y))) continue;
        if (a.isEgg) world.removeAnimal(a); else if (E.stashAnimal(world, a).ok) moved++;
      }
      world.flush();
      const refund = E.refundFor(world, encId);
      eco.paid = eco.paid.filter((p, i) => eco.enc[i] !== encId);
      const keep = eco.plots.map((p, i) => eco.enc[i] !== encId);
      eco.plots = eco.plots.filter((p, i) => keep[i]);
      eco.enc = eco.enc.filter((p, i) => keep[i]);
      eco.money += refund;
      return { ok: true, refund, moved, plots: plots.length };
    },

    // is plot idx free and edge-to-edge with enclosure encId?
    canExpandInto(world, encId, idx) {
      if (idx < 0 || E.owns(world, idx)) return false;
      const cols = E.plotCols(world), cx = idx % cols;
      for (const p of E.plotsOf(world, encId)) {
        const px = p % cols;
        if ((px === cx && Math.abs(p - idx) === cols) || (p - idx === 1 && cx < cols - 1) || (idx - p === 1 && px < cols - 1)) return true;
      }
      return false;
    },

    // the world keeps at least one whole row of unowned plots below everything you own, so you can always buy more
    ensureRoom(world) {
      const eco = world.eco, cols = E.plotCols(world);
      if (!eco || !cols) return false;
      let grew = false;
      for (let guard = 0; guard < 50; guard++) {
        let last = 0;
        for (const p of eco.plots) last = Math.max(last, Math.floor(p / cols));
        if (last < E.plotRows(world) - 1) break;
        world.growMap(0, PLOT_H / world.map.tile);
        grew = true;
      }
      return grew;
    },

    // ---- inventory: removed animals and plants wait here (unlimited room) until placed again or sold ----
    stashAnimal(world, a) {
      if (a.dead) return { ok: false, reason: '' };
      if (a.isEgg) return { ok: false, reason: 'Eggs cannot be stored' };
      world.eco.inv.push({ kind: 'animal', id: a.sp.id, genes: Object.assign({}, a.genes), sex: a.sex, age: a.age, generation: a.generation });
      world.removeAnimal(a);
      return { ok: true, name: a.sp.name };
    },

    stashPlant(world, v) {
      world.eco.inv.push({ kind: 'plant', id: v.sp.id });
      world.map.removePlant(v);
      return { ok: true, name: v.sp.name };
    },

    // take every animal of a species (not eggs) into the inventory
    stashSpecies(world, spId) {
      let n = 0;
      for (const a of world.animals.concat(world.pending)) {
        if (a.sp.id !== spId || a.dead) continue;
        if (a.isEgg) world.removeAnimal(a); else if (E.stashAnimal(world, a).ok) n++;
      }
      world.flush();
      return n;
    },

    invCount(world, kind, id) {
      let n = 0;
      for (const it of world.eco.inv) if (it.kind === kind && it.id === id) n++;
      return n;
    },

    sellValue(kind, id, world) { return Math.round((kind === 'animal' ? animalPrice(id) : plantPrice(id)) * (world ? E.cfg(world).sell : SELL_RATE)); },

    sellInventory(world, kind, id, all) {
      const eco = world.eco;
      let n = 0;
      for (let i = eco.inv.length - 1; i >= 0 && (all || n < 1); i--) {
        if (eco.inv[i].kind === kind && eco.inv[i].id === id) { eco.inv.splice(i, 1); n++; }
      }
      eco.money += n * E.sellValue(kind, id, world);
      return n;
    },

    placeFromInventory(world, kind, id, x, y) {
      const eco = world.eco;
      if (!eco || !eco.started) return { ok: false, reason: 'Start your zoo first' };
      const i = eco.inv.findIndex(it => it.kind === kind && it.id === id);
      if (i < 0) return { ok: false, reason: 'None left in your inventory' };
      const chk = E.placeCheck(world, x, y);
      if (!chk.ok) return chk;
      const it = eco.inv[i];
      if (kind === 'animal') {
        const wet = Evo.species[id].aquatic;
        if (wet ? !world.map.inLake(x, y) : world.map.isWaterAt(x, y)) return { ok: false, reason: wet ? 'Fish need water' : 'Cannot place on water' };
        if (world.animals.length + world.pending.length >= world.p.maxAnimals) return { ok: false, reason: 'The land is full' };
        const a = world.spawn(id, x, y, { adult: true });
        if (!a) return { ok: false, reason: 'Cannot place here' };
        a.genes = Object.assign({}, it.genes); a.sex = it.sex; a.age = it.age; a.generation = it.generation || 0;
        a.derive(); a.energy = a.maxE * 0.7;
      } else {
        const v = world.map.addPlant(x, y, id);
        if (!v) return { ok: false, reason: 'No room for a plant here' };
        v.fruit = v.sp.maxFruit * 0.5;
      }
      eco.inv.splice(i, 1);
      return { ok: true };
    },

    // set up the zoo: one enclosure with a small starter grove and a few adult kiwi of the chosen kind
    start(world, spId, diff) {
      const eco = world.eco;
      if (!eco || eco.started || !Evo.species[spId] || Evo.species[spId].group !== 'kiwi') return false;
      const map = world.map;
      // the starting enclosure: wet ground, near the middle of the map
      let best = 0, bs = -1e9;
      for (let idx = 0; idx < E.plotCols(world) * E.plotRows(world); idx++) {
        const r = E.plotRect(world, idx);
        const d = Math.hypot((r.x0 + r.x1) / 2 - map.w / 2, (r.y0 + r.y1) / 2 - map.h / 2);
        const sc = Math.min(E.waterIn(world, idx), 40) - d * 0.01 + Math.random() * 6;
        if (sc > bs) { bs = sc; best = idx; }
      }
      eco.plots = [best]; eco.enc = [best]; eco.paid = [0];
      E.ensureRoom(world);
      E.ensurePond(world, best);
      map.ensureWaterDist();
      E.stockPlot(world, best, STARTER_PLANTS);
      for (let i = 0; i < STARTERS; i++) {
        const p = E.randomPointIn(world, best, 60);
        world.spawn(spId, p.x, p.y, { adult: true });
      }
      world.flush();
      eco.diff = DIFF[diff] ? diff : 'standard'; if (Evo.profile) eco.money += Evo.profile.zooBonus(); eco.started = true; eco.startSp = spId; eco.rate = 0; eco.timer = 0;
      world.sample();
      return true;
    },

    // runs each step of a started tycoon world
    tick(world, dt) {
      const eco = world.eco;
      eco.timer -= dt;
      if (eco.timer <= 0) {
        eco.timer = 1;
        const f = E.finance(world);
        eco.rate = f.income; eco.upkeep = f.upkeep; eco.net = f.net; eco.bySp = f.bySp; eco.mood = f.mood;
        eco.interest = f.interest; eco.fin = [f.animals, f.plots, f.plants, f.interest];
        if ((eco.histIn -= 1) <= 0) {
          eco.histIn = HIST_EVERY;
          eco.hist.push([Math.round(world.time), +f.income.toFixed(2), +f.upkeep.toFixed(2)]);
          if (eco.hist.length > HIST_MAX) eco.hist.shift();
        }
      }
      eco.money += eco.net * dt; eco.earned += eco.rate * dt;
      if (eco.money < 0 && !eco.warned) {
        eco.warned = true;
        Evo.events.say(world, 'You are in debt! Animals cost money to feed. Sell some, or earn more, before the collectors come.', 'bad');
      }
      if (eco.money < -DEBT_LIMIT) {
        if ((eco.seizeIn -= dt) <= 0) { eco.seizeIn = SEIZE_EVERY; E.seize(world); }
      } else eco.seizeIn = SEIZE_EVERY;
    },

    // returns { ok, reason }; the cost is only charged when the thing is actually placed
    buyAnimal(world, spId, x, y) {
      const eco = world.eco, price = animalPrice(spId);
      if (!eco || !eco.started) return { ok: false, reason: 'Start your zoo first' };
      if (eco.money < price) return { ok: false, reason: 'Not enough money' };
      const chk = E.placeCheck(world, x, y);
      if (!chk.ok) return chk;
      const wet = Evo.species[spId].aquatic;
      if (wet ? !world.map.inLake(x, y) : world.map.isWaterAt(x, y)) return { ok: false, reason: wet ? 'Fish need water' : 'Cannot place on water' };
      if (world.animals.length + world.pending.length >= world.p.maxAnimals) return { ok: false, reason: 'The land is full' };
      if (!world.spawn(spId, x, y, { adult: true })) return { ok: false, reason: 'Cannot place here' };
      eco.money -= price; eco.spent += price;
      return { ok: true };
    },

    buyPlant(world, spId, x, y) {
      const eco = world.eco, price = plantPrice(spId);
      if (!eco || !eco.started) return { ok: false, reason: 'Start your zoo first' };
      if (eco.money < price) return { ok: false, reason: 'Not enough money' };
      const chk = E.placeCheck(world, x, y);
      if (!chk.ok) return chk;
      const v = world.map.addPlant(x, y, spId);
      if (!v) return { ok: false, reason: 'No room for a plant here' };
      v.fruit = v.sp.maxFruit * 0.5;
      eco.money -= price; eco.spent += price;
      return { ok: true };
    },

    // no kiwi left (not even eggs or stored ones) and no money to buy another: the zoo is finished
    gameOver(world) {
      const eco = world.eco;
      if (!eco || !eco.started) return false;
      if (eco.money >= GROUP_PRICE.kiwi) return false;
      for (const a of world.animals) if (a.sp.group === 'kiwi' && !a.dead) return false;
      for (const a of world.pending) if (a.sp.group === 'kiwi' && !a.dead) return false;
      for (const it of eco.inv) if (it.kind === 'animal' && Evo.species[it.id].group === 'kiwi') return false;
      return true;
    },
  };

  Evo.economy = E;
})(typeof window !== 'undefined' ? window : globalThis);
