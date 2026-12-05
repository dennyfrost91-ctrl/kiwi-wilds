/* World state: animals, spatial grid, spawning/removal, day cycle, history for graphs. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});
  const CELL = 80;
  const HISTORY_EVERY = 2; // sim seconds between graph samples
  const HISTORY_MAX = 1350;
  const BUG_CHECK = 3;        // sim seconds between insect top-ups
  const BUGS_PER_EATER = 2.5; // insects supported by each insect-eating animal
  const BUG_SHARE = 0.12;     // insects may never be more than this share of the animal cap

  class World {
    // opts.mode: 'sandbox' (default) or 'tycoon' (empty farm that waits for economy.start)
    constructor(params, opts) {
      this.p = params;
      this.reset(opts);
    }

    reset(opts) {
      opts = opts || {};
      this.mode = opts.mode || this.mode || 'sandbox';
      this.eco = this.mode === 'tycoon' ? Evo.economy.init() : null;
      this.sizeId = this.p.size;
      this.map = new Evo.TileMap(this.p, { sparse: this.mode === 'tycoon' });
      this.animals = [];
      this.pending = [];
      this.byId = new Map();
      this.nextId = 1;
      this.time = 0;
      this.nests = [];
      this.shelters = [];
      this.nextShelterId = 1;
      this.bySpecies = {};
      for (const id of Evo.speciesIds) this.bySpecies[id] = [];
      this.gc = Math.ceil(this.map.w / CELL);
      this.gr = Math.ceil(this.map.h / CELL);
      this.grid = Array.from({ length: this.gc * this.gr }, () => []);
      this.history = [];
      this.histTimer = 0;
      this.deaths = {};
      this.births = {};
      for (const id of Evo.speciesIds) { this.deaths[id] = {}; this.births[id] = 0; }
      this.nestTimer = 0;
      this.bugTimer = 0;
      this.env = Evo.events.init();
      this.fx = Evo.seasons.fx(this);
      this.goal = Evo.goals.init(this, opts.scenario);
      if (opts.empty || this.mode === 'tycoon') { this.sample(); return; }
      if (this.goal.id !== 'free') { Evo.goals.setup(this); this.sample(); return; }
      // founding kiwi near the middle of the forest
      const shore = this.map.getShore(), fsp = Evo.species[this.p.startSpecies];
      let c = null;
      if (fsp && fsp.biomeMask) for (let t = 0; t < 60 && shore.length && !c; t++) { const s = shore[Math.floor(Math.random() * shore.length)]; if (fsp.biomeMask[this.map.biomeAt(s.x, s.y)]) c = s; }
      if (!c && fsp && fsp.biomeIdx) c = this.map.randomBiomePoint(fsp.biomeIdx);
      if (!c) c = shore.length ? shore[Math.floor(Math.random() * shore.length)] : this.map.randomLandPoint();
      for (let i = 0; i < 18; i++) {
        let x, y, tries = 0;
        do {
          const a = Math.random() * 6.283, d = 15 + Math.random() * 60;
          x = Math.max(20, Math.min(this.map.w - 20, c.x + Math.cos(a) * d));
          y = Math.max(20, Math.min(this.map.h - 20, c.y + Math.sin(a) * d));
        } while (this.map.isWaterAt(x, y) && ++tries < 30);
        if (this.map.isWaterAt(x, y)) ({ x, y } = this.map.randomLandPoint());
        this.spawn(this.p.startSpecies, x, y, { adult: true });
      }
      if (Evo.endgame) Evo.endgame.seedWild(this);
      this.sample();
    }

    get(id) { const a = this.byId.get(id); return a && !a.dead ? a : undefined; }

    // how many insects the land can carry: scales with the animals that eat them, and is zero without any
    bugTarget() {
      let eaters = 0;
      for (const a of this.animals) if (!a.dead && !a.isEgg && a.sp.eatsBugs) eaters++;
      for (const a of this.pending) if (!a.dead && !a.isEgg && a.sp.eatsBugs) eaters++;
      if (!eaters) return 0;
      return Math.min(this.p.maxAnimals * BUG_SHARE, (4 + eaters * BUGS_PER_EATER) * (this.fx ? this.fx.bugs : 1));
    }

    bugCount() {
      let n = 0;
      for (const id of Evo.insectIds) n += this.bySpecies[id].length;
      for (const a of this.pending) if (!a.dead && a.sp.group === 'insect') n++;
      return n;
    }

    // keep the insects topped up (sandbox only; the zoo keeps only what you place)
    topUpBugs() {
      const target = this.bugTarget(), have = this.bugCount();
      if (have > target + 1) { // fewer eaters than before: the land carries fewer insects
        let big = null;
        for (const id of Evo.insectIds) if (!big || this.bySpecies[id].length > this.bySpecies[big].length) big = id;
        const l = this.bySpecies[big];
        if (l.length) this.kill(l[Math.floor(Math.random() * l.length)], 'starved');
      }
      if (have >= target * 0.5 || this.animals.length + this.pending.length >= this.p.maxAnimals) return;
      const ids = Evo.insectIds.filter(id => this.p.spawn.species[id] !== false);
      if (!this.p.spawn.global || !ids.length) return;
      const counts = ids.map(id => this.bySpecies[id].length), per = Math.max(2, target / ids.length);
      let pick = null, low = Infinity;
      ids.forEach((id, i) => { if (counts[i] < per && counts[i] + Math.random() < low) { low = counts[i] + Math.random(); pick = id; } });
      if (!pick) return;
      const n = Math.min(Math.ceil(target * 0.5 - have), 1 + Math.floor(Math.random() * 3));
      const at = this.spawnPoint(Evo.species[pick]) || (pick === 'dragonfly' ? this.map.randomWaterPoint() : null) || this.map.randomLandPoint();
      for (let i = 0; i < n; i++) {
        this.spawn(pick, at.x + (Math.random() - 0.5) * 30, at.y + (Math.random() - 0.5) * 30);
      }
    }

    canBirth(spId) {
      if (!this.p.spawn.global || this.p.spawn.species[spId] === false) return false;
      const cap = this.p.maxAnimals, total = this.animals.length + this.pending.length;
      const sp = Evo.species[spId];
      if (sp.group === 'insect') { // no species of insect may outgrow what the land can carry
        const target = this.bugTarget();
        return this.bugCount() < target && this.bySpecies[spId].length < Math.max(2, target / 3);
      }
      if (this.bySpecies[spId].length >= cap * 0.35) return false; // no species may crowd out the rest
      if (sp.aquatic) { // all the fish together may not crowd out the land animals either
        let fish = 0;
        for (const id of Evo.speciesIds) if (Evo.species[id].aquatic) fish += this.bySpecies[id].length;
        if (fish >= cap * 0.25) return false;
      }
      return total < (sp.isPredator ? cap * 1.15 : cap);
    }

    // light level for a species: nocturnal ones see best at night
    daylight() {
      const ph = (this.time % this.p.dayLength) / this.p.dayLength;
      return 0.5 + 0.5 * Math.cos(ph * 6.283); // 1 at noon (t=0), 0 at midnight
    }

    lightFor(sp) {
      const day = this.daylight();
      return sp.nocturnal ? 1.0 - 0.45 * day : 0.55 + 0.45 * day;
    }

    // a good place to put a new animal of this species: inside its home biome when the map has one
    spawnPoint(sp) {
      if (sp.aquatic) return this.map.randomWaterPoint();
      if (this.map.features.length && Math.random() < 0.6) {
        const fits = this.map.features.filter(f => Evo.featureFits(sp, f.kind));
        if (fits.length) {
          const f = fits[Math.floor(Math.random() * fits.length)];
          return { x: f.x + (Math.random() - 0.5) * 24, y: f.y + (Math.random() - 0.5) * 24 };
        }
      }
      return sp.biomeIdx ? this.map.randomBiomePoint(sp.biomeIdx) : null;
    }

    // manual or founder spawn
    spawn(spId, x, y, opts) {
      opts = opts || {};
      const sp = Evo.species[spId];
      if (!sp) return null;
      if (sp.aquatic) {
        const w = this.map.nearestWater(x, y);
        if (!w) return null;
        x = w.x; y = w.y;
      } else if (this.map.isWaterAt(x, y)) { const l = this.map.nearestLand(x, y); x = l.x; y = l.y; }
      const a = new Evo.Animal(this, sp, Evo.genes.founder(sp), x, y);
      if (opts.adult !== false) {
        let m = 0, f = 0;
        for (const o of this.animals) if (o.sp === sp && !o.dead && o.mature) { if (o.sex === 'M') m++; else f++; }
        for (const o of this.pending) if (o.sp === sp && !o.dead && o.mature) { if (o.sex === 'M') m++; else f++; }
        if (m !== f) a.sex = m < f ? 'M' : 'F';
        a.age = sp.matureAge * (1.05 + Math.random() * 0.8);
        a.mateDrive = Math.random() * 0.6;
      }
      a.derive();
      a.energy = a.maxE * (0.65 + Math.random() * 0.3);
      a.thirst = Math.random() * 0.3;
      a.born = this.time;
      this.addAnimal(a);
      return a;
    }

    addAnimal(a) {
      a.id = this.nextId++;
      this.byId.set(a.id, a);
      this.pending.push(a);
      this.births[a.sp.id]++;
    }

    // carnivorous plants snap shut on passing insects and take a while to digest them
    tickTraps(dt) {
      let bugs = null;
      for (const v of this.map.plants) {
        if (!v.sp.carnivore) continue;
        if (v.digest > 0) { v.digest -= dt; if (v.digest <= 0) { v.digest = 0; v.fruit = Math.min(v.sp.maxFruit, v.fruit + 1.5); } continue; }
        if (!bugs) bugs = this.animals.filter(a => !a.dead && !a.isEgg && (a.sp.group === 'insect' || a.sp.family === 'insect'));
        const r2 = (v.sp.radius + 3) * (v.sp.radius + 3);
        for (const a of bugs) {
          if (a.dead) continue;
          const dx = a.x - v.x, dy = a.y - v.y;
          if (dx * dx + dy * dy < r2) { this.kill(a, 'trapped'); v.digest = 20; break; }
        }
      }
    }

    kill(a, cause, killer) {
      if (a.dead) return;
      a.dead = true;
      if (this.goal && this.goal.pid === a.id) this.goal.diedOf = cause || 'died';
      if (cause) this.deaths[a.sp.id][cause] = (this.deaths[a.sp.id][cause] || 0) + 1;
      this.decompose(a);
    }

    // a dead body feeds the soil: sometimes a decomposer fungus sprouts nearby and fruits quickly
    decompose(a) {
      const m = this.map;
      if (a.isEgg || !a.sp.meatValue || Math.random() > 0.35 || m.plants.length >= this.p.maxPlants) return;
      const id = Evo.decomposers[Math.floor(Math.random() * Evo.decomposers.length)];
      if (m.plantCount[id] > 25) return;
      const v = m.addPlant(a.x + (Math.random() - 0.5) * 10, a.y + (Math.random() - 0.5) * 10, id);
      if (v) v.fruit = v.sp.maxFruit * 0.5;
    }

    // removal by the user: no ecological effect, just vanishes
    removeAnimal(a) {
      if (a.dead) return;
      a.dead = true;
    }

    removeAll(spId) {
      for (const a of this.animals) if (a.sp.id === spId) this.removeAnimal(a);
      for (const a of this.pending) if (a.sp.id === spId) this.removeAnimal(a);
      this.flush();
    }

    nearestAnimal(x, y, r) {
      let best = null, bd = Infinity;
      for (const a of this.animals) {
        if (a.dead || (a.carriedBy && a.stage === 'pouch')) continue;
        const dx = a.x - x, dy = a.y - y, d = Math.sqrt(dx * dx + dy * dy);
        if (d < Math.max(r, a.r + 4) && d < bd) { bd = d; best = a; }
      }
      return best;
    }

    queryRadius(x, y, r, cb) {
      const gc = this.gc, gr = this.gr;
      const cx0 = Math.max(0, Math.floor((x - r) / CELL)), cx1 = Math.min(gc - 1, Math.floor((x + r) / CELL));
      const cy0 = Math.max(0, Math.floor((y - r) / CELL)), cy1 = Math.min(gr - 1, Math.floor((y + r) / CELL));
      const r2 = r * r;
      for (let cy = cy0; cy <= cy1; cy++) {
        for (let cx = cx0; cx <= cx1; cx++) {
          const cell = this.grid[cy * gc + cx];
          for (let i = 0; i < cell.length; i++) {
            const a = cell[i];
            if (a.dead) continue;
            const dx = a.x - x, dy = a.y - y, d2 = dx * dx + dy * dy;
            if (d2 <= r2) cb(a, d2);
          }
        }
      }
    }

    // add land to the right / bottom of the map (the zoo does this as you buy enclosures)
    growMap(addCols, addRows) {
      this.map.grow(addCols, addRows);
      this.gc = Math.ceil(this.map.w / CELL);
      this.gr = Math.ceil(this.map.h / CELL);
      this.grid = Array.from({ length: this.gc * this.gr }, () => []);
    }

    rebuildGrid() {
      for (const c of this.grid) c.length = 0;
      for (const l of Object.values(this.bySpecies)) l.length = 0;
      const gc = this.gc, gr = this.gr;
      for (const a of this.animals) {
        if (a.dead) continue;
        this.bySpecies[a.sp.id].push(a);
        const cx = Math.max(0, Math.min(gc - 1, Math.floor(a.x / CELL)));
        const cy = Math.max(0, Math.min(gr - 1, Math.floor(a.y / CELL)));
        this.grid[cy * gc + cx].push(a);
      }
    }

    flush() {
      if (this.pending.length) {
        for (const a of this.pending) this.animals.push(a);
        this.pending.length = 0;
      }
      let w = 0;
      for (let i = 0; i < this.animals.length; i++) {
        const a = this.animals[i];
        if (a.dead) this.byId.delete(a.id);
        else this.animals[w++] = a;
      }
      this.animals.length = w;
    }

    step(dt) {
      if (this.eco) {
        if (!this.eco.started) return;
        Evo.economy.tick(this, dt);
      }
      this.time += dt;
      Evo.events.tick(this, dt);
      if (this.goal && this.goal.course && Evo.course) Evo.course.step(this, dt);
      this.map.fx = this.fx;
      this.map.update(dt);
      this.tickTraps(dt);
      this.rebuildGrid();
      const list = this.animals;
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        if (!a.dead) a.update(dt);
      }
      this.flush();
      // drop nests whose owner is gone or whose young have left
      this.nestTimer += dt;
      if (this.nestTimer > 2) {
        this.nestTimer = 0;
        Evo.homes.cleanup(this);
        this.nests = this.nests.filter(n => {
          const o = this.get(n.ownerId);
          if (!o) return false;
          return !!o.pregnant || o.youngIds.some(id => { const k = this.get(id); return k && k.state === 'hide'; });
        });
      }
      if (!this.eco) {
        this.bugTimer += dt;
        if (this.bugTimer >= BUG_CHECK) { this.bugTimer = 0; this.topUpBugs(); }
      }
      this.histTimer += dt;
      if (this.histTimer >= HISTORY_EVERY) { this.histTimer = 0; this.sample(); }
    }

    counts() {
      const c = {};
      for (const id of Evo.speciesIds) c[id] = 0;
      for (const a of this.animals) if (!a.dead) c[a.sp.id]++;
      return c;
    }

    // per-species means over living animals (eggs excluded)
    traitStats() {
      const out = {};
      for (const id of Evo.speciesIds) out[id] = { n: 0, vision: 0, speed: 0, size: 0, metabolism: 0, repro: 0 };
      for (const a of this.animals) {
        if (a.dead || a.isEgg) continue;
        const s = out[a.sp.id];
        s.n++;
        s.vision += a.genes.vision; s.speed += a.genes.speed; s.size += a.genes.size;
        s.metabolism += a.genes.metabolism; s.repro += a.genes.repro;
      }
      for (const id in out) {
        const s = out[id];
        if (s.n) for (const k of ['vision', 'speed', 'size', 'metabolism', 'repro']) s[k] /= s.n;
      }
      return out;
    }

    // a graph point for right now (stats optional: pass traitStats() if you already have it)
    snapshot(stats) {
      stats = stats || this.traitStats();
      const pops = {}, traits = {};
      for (const id of Evo.speciesIds) { pops[id] = stats[id].n; traits[id] = { vision: stats[id].vision, speed: stats[id].speed }; }
      return { t: this.time, pops, traits };
    }

    sample() {
      this.history.push(this.snapshot());
      if (this.history.length > HISTORY_MAX) this.history.shift();
    }

    // history plus a live point at the current time, so graphs never lag behind the last stored sample
    historyLive(stats) {
      const h = this.history, last = h[h.length - 1];
      return last && last.t >= this.time ? h : h.concat([this.snapshot(stats)]);
    }
  }

  Evo.World = World;
})(typeof window !== 'undefined' ? window : globalThis);
