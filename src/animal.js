/* Shared animal behaviour: needs, search, flee/hunt, mating, juvenile growth.
   Parenting specifics live in parenting.js. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});

  const COVER2 = 0.42; // squared sight range kept against a target standing in a forest
  const FORAGE = 0.3; // hunger/thirst level at which an animal starts to look for food/water
  const FRUIT_ENERGY = 25;
  const GRASS_ENERGY = 14;
  const MATE_TIME = 15; // seconds of simulation time
  const CRUISE = 0.75; // fraction of top speed used when walking to a target
  const EGG_RADIUS = 4.5;

  class Animal {
    constructor(world, sp, genes, x, y) {
      this.world = world;
      this.sp = sp;
      this.id = 0;
      this.genes = genes;
      this.sex = Math.random() < 0.5 ? 'M' : 'F';
      this.coat = sp.coats ? sp.coats[Math.floor(Math.random() * sp.coats.length)] : null;
      this.x = x; this.y = y; this.heading = Math.random() * 6.283;
      this.age = 0;
      this.energy = 60; this.thirst = 0.1; this.mateDrive = 0; this.cooldown = 0;
      this.state = 'wander'; this.stateTime = 0;
      this.tgt = null; this.pause = 0; this.thinkTimer = Math.random() * 0.25;
      this.dead = false; this.isEgg = false;
      // family
      this.parentId = 0; this.youngIds = []; this.dependent = false; this.orphan = false;
      this.carriedBy = 0; this.stage = ''; this.partnerId = 0; this.hiding = false;
      this.pregnant = null; this.mateWith = 0; this.mateTimer = 0;
      // chase
      this.burstLeft = sp.burst; this.fleeFrom = 0; this.fleeTimer = 0; this.chaseTime = 0; this.huntPhase = 'approach'; this.huntT = 0;
      this.carryFood = 0; this.nurseTimer = 0; this.nurseLeft = 0; this.defendCd = 0;
      this.home = null; this.shelter = null; this.working = 0; this.stuck = 0; this.curSpeed = 0; this.moved = 0;
      this.incub = 0; this.chill = 0; this.incubatorId = 0; this.generation = 0; this.born = 0;
      this.derive();
    }

    get mature() { return !this.isEgg && this.age >= this.sp.matureAge; }
    get young() { return this.age < this.sp.matureAge; }
    // the animal a quest lets you play (see player.js)
    get isPlayer() { const g = this.world.goal; return !!g && g.pid === this.id && !!Evo.player; }

    derive() {
      const g = this.genes, sp = this.sp;
      this.growth = this.isEgg ? 0.3 : 0.4 + 0.6 * Math.min(1, this.age / sp.matureAge);
      this.size = g.size * this.growth;
      this.r = this.isEgg ? EGG_RADIUS : sp.radius * this.size;
      this.maxE = Math.max(25, 100 * this.size);
      const orphanPenalty = this.orphan && this.age < sp.matureAge * 0.6;
      this.spd = g.speed * (0.55 + 0.45 * this.growth) * (orphanPenalty ? 0.85 : 1);
      const light = this.world.lightFor(sp);
      this.vis = g.vision * (0.5 + 0.5 * this.growth) * light * (this.world.fx ? this.world.fx.vision : 1) * (orphanPenalty ? 0.85 : 1);
    }

    get hunger() { return 1 - this.energy / this.maxE; }

    // ---------------- main update ----------------
    update(dt) {
      const world = this.world, p = world.p, P = Evo.parenting;
      this.stateTime += dt;
      // zoo: young still grow up, but adults stop ageing and never die of old age
      if (!world.eco || this.age < this.sp.matureAge) this.age += dt * this.genes.metabolism;
      this.derive();
      if (this.age > this.sp.lifespan) return world.kill(this, 'old');

      if (this.isEgg) return P.eggUpdate(this, dt);

      if (this.dependent && !this.orphan && this.parentId && !world.get(this.parentId)) P.orphan(this);
      if (this.cooldown > 0) this.cooldown -= dt;
      if (this.defendCd > 0) this.defendCd -= dt;
      if (this.burstLeft < this.sp.burst && this.state !== 'flee' && !(this.state === 'hunt' && (!this.sp.hunt.strikeAt || this.huntPhase === 'strike'))) {
        this.burstLeft = Math.min(this.sp.burst, this.burstLeft + dt * 0.5);
      }

      if (this.sp.aquatic && !this.keepInWater()) return;

      // drives
      if (this.sp.aquatic) this.thirst = 0;
      else this.thirst += (dt / 360) * p.thirstRate * (this.world.fx ? this.world.fx.thirst : 1) * (this.curSpeed > 1 ? 1.3 : this.state === 'rest' ? 0.5 : 1);
      if (this.mature && this.cooldown <= 0 && !this.pregnant && this.mateDrive < 1) {
        this.mateDrive = Math.min(1, this.mateDrive + (dt / 60) * p.matingRate * this.genes.metabolism * (this.world.fx ? this.world.fx.breed(this.sp) : 1));
      }
      if (this.pregnant) this.updatePregnancy(dt);

      this.curSpeed = 0;
      this.moved = 0;
      if (this.carriedBy) {
        P.ride(this, dt);
      } else if (this.isPlayer || this.ctl) {
        Evo.player.drive(this, dt);
      } else if (this.racer && Evo.course) {
        Evo.course.drive(this, dt);
      } else {
        this.thinkTimer -= dt;
        if (this.thinkTimer <= 0) {
          this.thinkTimer = 0.2 + Math.random() * 0.1;
          this.think();
        }
        if (!this.dead) this.act(dt);
      }
      if (!this.dead) this.metabolise(dt);
    }

    // fish that end up on dry land (a lake was drained) are moved to the nearest water, or die
    keepInWater() {
      const map = this.world.map;
      if (map.inLake(this.x, this.y)) return true;
      const w = map.nearestWater(this.x, this.y);
      if (!w) { this.world.kill(this, 'stranded'); return false; }
      this.x = w.x; this.y = w.y; this.tgt = null; this.stuck = 0;
      return true;
    }

    metabolise(dt) {
      const p = this.world.p, g = this.genes;
      const s = Math.pow(this.size, 0.75);
      const idleStill = this.state === 'hide' || this.carriedBy || this.state === 'incubate' || this.state === 'rest';
      let burn = 0.35 * s
        + 0.12 * (g.vision / 100) * p.visionCost
        + 0.022 * (g.speed / 50) * p.speedCost * 2
        + 0.55 * Math.pow(this.curSpeed / 50, 2) * s * p.speedCost;
      burn *= g.metabolism * p.hungerRate;
      if (this.world.fx) burn *= Evo.seasons.ecto(this.sp) ? this.world.fx.burnEcto : this.world.fx.burn;
      if (idleStill) burn *= 0.6;
      if (this.dependent && !this.orphan && this.state === 'hide') burn *= 0.6;
      if (this.pregnant) burn *= 1.25;
      if (this.orphan && this.age < this.sp.matureAge * 0.6) burn *= 1.4;
      if (this.thirst > 0.9) burn *= 3;
      this.energy -= burn * dt;
      if (this.energy <= 0) this.world.kill(this, 'starved');
      else if (this.thirst >= 1) this.world.kill(this, 'dehydrated');
      else if (this.energy > this.maxE) this.energy = this.maxE;
    }

    // ---------------- decisions ----------------
    think() {
      const P = Evo.parenting, H = Evo.homes;
      if (this.state === 'hide') return P.youngThink(this); // hidden young freeze
      let threat = this.findThreat();
      // a sleeper in a safe home stays put unless the danger is right at the door
      if (threat && this.state === 'rest' && H.hidden(this) && Math.hypot(threat.x - this.x, threat.y - this.y) > this.vis * 0.35) threat = null;
      if (P.parentThink(this, threat)) return;
      if (threat) {
        if (this.state !== 'flee') this.startFlee(threat);
        else { this.fleeFrom = threat.id; this.fleeTimer = 2.5; }
        return;
      }
      if (this.state === 'flee' && this.fleeTimer > 0) return;
      if (this.dependent && !this.orphan && P.youngThink(this)) return;

      const hunger = this.hunger;
      // keep doing what we are doing while it is still needed
      switch (this.state) {
        case 'eat': if (hunger > 0.04 && this.tgtValid()) return; break;
        case 'drink': if (this.thirst > 0.03) return; break;
        case 'mate': return;
        case 'digest': if (this.stateTime < 2) return; break;
        case 'hunt': if (this.tgtValid() && this.chaseTime < this.sp.hunt.giveUp) { this.updateTgtPos(); return; } break;
        case 'goMate': case 'goFood': case 'goWater': break;
        case 'rest': if (H.keepResting(this)) return; this.state = 'wander'; this.tgt = null; this.stateTime = 0; break;
        case 'goHome': if (!this.tgt || !this.tgt.rest || H.keepResting(this)) return; break;
        case 'buildHome': if (this.hunger < 0.7 && this.thirst < 0.7 && this.stateTime < 90) return; break;
      }

      const foodUrgency = Math.max(hunger, P.kitHunger(this));
      const th = this.thirst;
      const sleepy = H.restTime(this);
      const fth = sleepy ? H.WAKE_HUNGER : FORAGE, wth = sleepy ? H.WAKE_THIRST : FORAGE;
      if (foodUrgency > fth || th > wth) {
        const order = th > foodUrgency ? ['water', 'food'] : ['food', 'water'];
        for (const what of order) {
          if (what === 'water' && th > wth) {
            const w = this.world.map.findWater(this.x, this.y, this.vis, this.fence());
            if (w) { this.setTarget('goWater', { kind: 'water', x: w.x, y: w.y }); return; }
          } else if (what === 'food' && foodUrgency > fth) {
            const f = this.findFood(foodUrgency);
            if (f) { this.setTarget(f.kind === 'prey' ? 'hunt' : 'goFood', f); if (f.kind === 'prey') { this.chaseTime = 0; this.huntPhase = 'approach'; this.huntT = 0; } return; }
          }
        }
        this.wander();
        return;
      }
      if (sleepy) { H.goRest(this); return; }
      if (!this.dependent && this.sp.shelter && !H.ensure(this) && H.startBuild(this)) return;
      if (this.canMate()) {
        const m = this.findMate();
        if (m) { this.setTarget('goMate', { kind: 'animal', id: m.id, x: m.x, y: m.y }); return; }
      }
      if (this.state !== 'wander') this.wander();
    }

    setTarget(state, tgt) {
      if (this.state !== state) this.stateTime = 0;
      this.state = state; this.tgt = tgt; this.stuck = 0;
    }

    tgtValid() {
      const t = this.tgt;
      if (!t) return false;
      switch (t.kind) {
        case 'plant': return !t.ref.dead && t.ref.fruit > 0.05;
        case 'grass': return this.world.map.grass[t.i] > 0.08;
        case 'animal': case 'prey': { const a = this.world.get(t.id); return !!a && !a.dead; }
        default: return true;
      }
    }

    updateTgtPos() {
      const t = this.tgt;
      if (t && (t.kind === 'animal' || t.kind === 'prey')) {
        const a = this.world.get(t.id);
        if (a) { t.x = a.x; t.y = a.y; }
      }
    }

    wander() {
      const map = this.world.map;
      if (this.state !== 'wander') this.stateTime = 0;
      this.state = 'wander'; this.tgt = null;
      const box = this.fence();
      let home = this.home;
      // bonded kiwi call to each other and drift together
      if (!home && this.sp.monogamous && this.partnerId) {
        const pt = this.world.get(this.partnerId);
        if (pt && this.mature && this.cooldown <= 0) home = { x: pt.x, y: pt.y, r: 90 };
      }
      // ready to breed: head toward calls of a distant mate (about twice as far as it can see)
      if (!home && this.canMate()) {
        const m = this.findMateFar(850);
        if (m) home = { x: m.x, y: m.y, r: 30 };
      }
      // stay within reach of home: half the time, drift back when far away
      const sh = this.shelter;
      if (!home && sh && !sh.gone) {
        if (this.pregnant && this.pregnant.timer <= 14) home = { x: sh.x, y: sh.y, r: 25 };
        else if (Math.hypot(sh.x - this.x, sh.y - this.y) > 500 && Math.random() < 0.5) home = { x: sh.x, y: sh.y, r: 220 };
      }
      // animals mostly stay in their home biome: drift back when outside, and rarely pick a spot beyond it
      const bm = !box && this.sp.biomeMask && this.sp.biomeIdx.some(bi => map.biomeTiles(bi).length > 0) ? this.sp.biomeMask : null;
      if (bm && !home && !bm[map.biomeAt(this.x, this.y)] && Math.random() < 0.8) {
        const p = map.nearBiomePoint(this.x, this.y, this.sp.biomeIdx);
        if (p) home = { x: p.x, y: p.y, r: 50 };
      }
      for (let tries = 0; tries < 10; tries++) {
        let tx, ty;
        if (home) {
          const a = Math.random() * 6.283, d = Math.random() * home.r;
          tx = home.x + Math.cos(a) * d; ty = home.y + Math.sin(a) * d;
        } else {
          // keep roughly going the same way so the animal actually explores
          const a = tries < 6 ? this.heading + (Math.random() - 0.5) * 1.8 : Math.random() * 6.283;
          const d = this.sp.aquatic ? 25 + Math.random() * 60 : 70 + Math.random() * 110;
          tx = this.x + Math.cos(a) * d; ty = this.y + Math.sin(a) * d;
        }
        if (this.sp.aquatic) {
          if ((!box || box.has(tx, ty)) && map.inLake(tx, ty) && map.swimLink(this.x, this.y, tx, ty)) { this.tgt = { kind: 'spot', x: tx, y: ty }; return; }
          continue;
        }
        if (box) {
          if (!box.has(tx, ty)) continue;
        } else if (tx < 12 || ty < 12 || tx > map.w - 12 || ty > map.h - 12) {
          if (home) { tx = Math.max(12, Math.min(map.w - 12, tx)); ty = Math.max(12, Math.min(map.h - 12, ty)); }
          else continue;
        }
        if (bm && !home && tries < 8 && !bm[map.biomeAt(tx, ty)] && Math.random() < 0.9) continue;
        if (!map.isWaterAt(tx, ty)) { this.tgt = { kind: 'spot', x: tx, y: ty }; return; }
      }
      if (this.sp.aquatic) { this.tgt = { kind: 'spot', x: this.x, y: this.y }; return; }
      // cornered: head back toward the middle
      const mid = box ? box.center(this.x, this.y) : null;
      const cx = mid ? mid.x : map.w / 2, cy = mid ? mid.y : map.h / 2, dd = Math.hypot(cx - this.x, cy - this.y) || 1;
      this.tgt = { kind: 'spot', x: this.x + (cx - this.x) / dd * 90, y: this.y + (cy - this.y) / dd * 90 };
    }

    // ---- enclosures (zoo): animals stay in the fenced plot they stand in ----
    fence() {
      const w = this.world;
      return w.eco && w.eco.plots.length ? Evo.economy.fenceBox(w, this.x, this.y) : null;
    }

    // is the point in the same enclosure as this animal? (always true when nothing is fenced)
    sameZone(x, y) {
      const w = this.world;
      if (this.sp.aquatic && !w.map.swimLink(this.x, this.y, x, y)) return false;
      if (!w.eco || !w.eco.plots.length) return true;
      return Evo.economy.zoneAt(w, this.x, this.y) === Evo.economy.zoneAt(w, x, y);
    }

    // ---- perception ----
    findThreat() {
      const sp = this.sp;
      if (!sp.predators.length) return null;
      const world = this.world;
      let best = null, bd = Infinity;
      const vis2 = this.vis * this.vis;
      for (const pr of sp.predators) {
        if (pr.mode === 'young' && !this.young) continue;
        const list = world.bySpecies[pr.id];
        for (let i = 0; i < list.length; i++) {
          const a = list[i];
          if (a.dead || a.isEgg) continue;
          const dx = a.x - this.x, dy = a.y - this.y, d = dx * dx + dy * dy;
          const st = a.sneaking ? a.sp.hunt.stealth * a.sp.hunt.stealth : 1;
          if (d < vis2 * st && d < bd && (d < vis2 * st * COVER2 || !world.map.forestAt(a.x, a.y)) && this.sameZone(a.x, a.y)) { bd = d; best = a; }
        }
      }
      return best;
    }

    startFlee(threat) {
      if (this.state === 'mate') this.endMating(5);
      this.state = 'flee'; this.stateTime = 0; this.tgt = null;
      this.fleeFrom = threat.id; this.fleeTimer = 2.5;
      if (Evo.sound) Evo.sound.event('alarm', this);
    }

    findFood(urgency) {
      const sp = this.sp, map = this.world.map, vis = this.vis, box = this.fence();
      let best = null, bs = Infinity;
      for (const d of sp.diet) {
        if (d.fallback && urgency < 0.6) continue;
        if (d.type === 'grass' || d.type === 'aqua') {
          const t = map.findGrass(this.x, this.y, vis, 0.5, d.gw, box, d.type === 'aqua');
          if (t) {
            const eff = d.eff * t.w;
            const sc = Math.hypot(t.x - this.x, t.y - this.y) / eff;
            if (sc < bs) { bs = sc; best = { kind: 'grass', i: t.i, x: t.x, y: t.y, eff }; }
          }
        } else {
          // fruit | foliage | seed from standing plants
          const v = map.findPlant(this.x, this.y, vis, 1, d.type, d.only, box, this.learned);
          if (v) {
            const eff = d.eff * v.sp.energy;
            const sc = Math.hypot(v.x - this.x, v.y - this.y) / eff;
            if (sc < bs) { bs = sc; best = { kind: 'plant', ref: v, x: v.x, y: v.y, eff }; }
          }
        }
      }
      if (sp.isPredator || sp.eatsBugs) {
        const prey = this.findPrey();
        if (prey) {
          const sc = Math.hypot(prey.x - this.x, prey.y - this.y) * 0.8;
          if (sc < bs) best = { kind: 'prey', id: prey.id, x: prey.x, y: prey.y };
        }
      }
      return best;
    }

    findPrey() {
      const sp = this.sp;
      let best = null, bd = Infinity;
      const vis = this.vis;
      this.world.queryRadius(this.x, this.y, vis, (a, d2) => {
        if (a === this || a.dead) return;
        const rule = sp.preyMap[a.sp.id];
        if (!rule) return;
        if (rule === 'young' && !a.young) return;
        if (a.carriedBy || !this.sameZone(a.x, a.y)) return;
        if (a.hiding || a.isEgg || Evo.homes.hidden(a)) { const f = a.isEgg ? 0.3 : 0.35; if (d2 > vis * vis * f * f) return; }
        if (d2 > vis * vis * COVER2 && this.world.map.forestAt(a.x, a.y)) return;
        if (d2 < bd) { bd = d2; best = a; }
      });
      return best;
    }

    // ---- mating ----
    canMate() {
      return this.mature && this.cooldown <= 0 && this.mateDrive >= 0.6 && !this.pregnant &&
        this.energy >= this.maxE * this.genes.repro && this.thirst < 0.5 && this.state !== 'incubate' &&
        this.state !== 'flee' && !this.carriedBy && (!(this.isPlayer || this.ctl) || this.callT > 0);
    }

    findMate(range) {
      let best = null, bd = Infinity;
      const partner = this.sp.monogamous && this.partnerId ? this.world.get(this.partnerId) : null;
      this.world.queryRadius(this.x, this.y, this.vis * (range || 1), (a, d2) => {
        if (a === this || a.sp !== this.sp || a.sex === this.sex || !a.canMate() || a.state === 'mate' || !this.sameZone(a.x, a.y)) return;
        if (partner && a !== partner) return;
        if (d2 < bd) { bd = d2; best = a; }
      });
      return best;
    }

    // calls/scent carry much further than sight: nearest willing mate of the same species within range
    findMateFar(range) {
      let best = null, bd = range * range;
      const partner = this.sp.monogamous && this.partnerId ? this.world.get(this.partnerId) : null;
      for (const a of this.world.bySpecies[this.sp.id]) {
        if (a === this || a.dead || a.sex === this.sex || a.state === 'mate' || !a.canMate()) continue;
        if (partner && a !== partner) continue;
        if (!this.sameZone(a.x, a.y)) continue;
        const dx = a.x - this.x, dy = a.y - this.y, d2 = dx * dx + dy * dy;
        if (d2 < bd) { bd = d2; best = a; }
      }
      return best;
    }

    startMating(other) {
      this.state = other.state = 'mate';
      this.stateTime = other.stateTime = 0;
      this.mateWith = other.id; other.mateWith = this.id;
      this.mateTimer = other.mateTimer = MATE_TIME;
      this.tgt = other.tgt = null;
      if (Evo.sound) Evo.sound.event('mate', this);
    }

    endMating(retryCooldown) {
      const other = this.world.get(this.mateWith);
      this.mateWith = 0; this.mateTimer = 0;
      if (this.state === 'mate') { this.state = 'wander'; this.tgt = null; }
      this.cooldown = Math.max(this.cooldown, retryCooldown || 0);
      if (other && other.state === 'mate' && other.mateWith === this.id) other.endMating(retryCooldown);
    }

    completeMating(other) {
      const world = this.world;
      const female = this.sex === 'F' ? this : other, male = this.sex === 'F' ? other : this;
      for (const a of [female, male]) {
        a.state = 'wander'; a.tgt = null; a.mateWith = 0; a.mateTimer = 0;
        a.mateDrive = 0; a.cooldown = a.sp.mateCooldown;
      }
      if (this.sp.monogamous) { female.partnerId = male.id; male.partnerId = female.id; }
      if (!world.canBirth(female.sp.id)) return;
      if (female.sp.parenting.mode === 'incubate') Evo.parenting.layEgg(female, male);
      else female.pregnant = { timer: female.sp.gestation, father: Object.assign({}, male.genes), fatherId: male.id, nest: null };
    }

    updatePregnancy(dt) {
      const pr = this.pregnant;
      if (pr.timer > 0) pr.timer -= dt;
      Evo.parenting.pregnantThink(this);
      if (pr.timer <= 0) {
        // wait (a little) until she reaches her nest or den
        if (Evo.parenting.holdBirth(this, pr, dt)) return;
        this.pregnant = null;
        this.cooldown = this.sp.mateCooldown;
        this.giveBirth(pr);
      }
    }

    giveBirth(pr) {
      const world = this.world, sp = this.sp;
      if (!world.canBirth(sp.id)) return;
      let n = sp.litter[0] + Math.floor(Math.random() * (sp.litter[1] - sp.litter[0] + 1));
      if (this.energy < this.maxE * 0.5) n = Math.max(1, n - 1);
      if (sp.group === 'insect') n = Math.min(n, Math.floor(world.bugTarget() - world.bugCount())); // never past the land's carrying capacity
      if (n <= 0) return;
      const kids = [];
      for (let i = 0; i < n; i++) {
        if (world.animals.length + world.pending.length >= world.p.maxAnimals) break;
        const genes = Evo.genes.inherit(sp, this.genes, pr.father, world.p.mutationRate);
        const k = new Animal(world, sp, genes, this.x + (Math.random() - 0.5) * 12, this.y + (Math.random() - 0.5) * 12);
        if (sp.aquatic && !world.map.inLake(k.x, k.y)) { k.x = this.x; k.y = this.y; }
        k.energy = k.maxE * 0.7; k.thirst = sp.aquatic ? 0 : 0.1; k.age = 0;
        k.parentId = this.id; k.dependent = sp.parenting.mode !== 'none'; k.generation = this.generation + 1;
        k.born = world.time;
        k.derive();
        world.addAnimal(k);
        this.youngIds.push(k.id);
        kids.push(k);
      }
      this.energy -= Math.min(this.energy * 0.3, 4 * kids.length);
      if (kids.length && this.isPlayer) world.goal.kids = (world.goal.kids || 0) + kids.length;
      if (kids.length && this.ctl) this.ctl.kids = (this.ctl.kids || 0) + kids.length;
      if (kids.length) { Evo.parenting.birth(this, kids, pr); if (Evo.sound) Evo.sound.event('young', kids[0]); }
    }

    // ---------------- acting ----------------
    act(dt) {
      const P = Evo.parenting;
      if (P.act(this, dt)) return;
      const world = this.world, map = world.map;
      switch (this.state) {
        case 'wander': {
          if (this.pause > 0) { this.pause -= dt; break; }
          const t = this.tgt;
          if (!t) { this.wander(); break; }
          const d = this.moveToward(t.x, t.y, this.spd * 0.7, dt);
          if (d < 6 || this.stuck > 1.2) { this.pause = 0.3 + Math.random() * 1.4; this.wander(); }
          break;
        }
        case 'goFood': {
          const t = this.tgt;
          if (!this.tgtValid()) { this.thinkTimer = 0; this.state = 'wander'; this.tgt = null; break; }
          const d = this.moveToward(t.x, t.y, this.spd * CRUISE, dt);
          if (d < this.r + 7) { this.state = 'eat'; this.stateTime = 0; }
          else if (this.stuck > 1.2 || this.stateTime > 30) { this.wander(); }
          break;
        }
        case 'eat': {
          const t = this.tgt;
          if (!t || !this.tgtValid() || this.energy >= this.maxE * 0.97) { this.thinkTimer = 0; this.state = 'wander'; this.tgt = null; break; }
          const rate = 0.6 * Math.max(0.5, this.size) * dt;
          if (t.kind === 'plant' && Evo.poisonsAnimal(t.ref.sp, this.sp)) { // poisoned: one bite, then it remembers to avoid that plant
            this.energy -= 10 + this.maxE * 0.25;
            (this.learned = this.learned || {})[t.ref.sp.id] = 1;
            if (this.energy <= 0) { this.world.kill(this, 'poisoned'); break; }
            this.thinkTimer = 0; this.state = 'wander'; this.tgt = null;
          } else if (t.kind === 'plant') {
            if (t.ref.sp.mushroom) { // a mushroom is a one-bite snack
              this.energy += t.ref.fruit * FRUIT_ENERGY * t.eff;
              map.removePlant(t.ref);
            } else {
              const a = Math.min(rate, t.ref.fruit);
              t.ref.fruit -= a;
              this.energy += a * FRUIT_ENERGY * t.eff;
            }
          } else if (t.kind === 'grass') {
            const a = Math.min(rate * 0.8, map.grass[t.i]);
            map.grass[t.i] -= a;
            this.energy += a * GRASS_ENERGY * t.eff;
          }
          if (this.energy > this.maxE) this.energy = this.maxE;
          break;
        }
        case 'goWater': {
          const t = this.tgt;
          const d = this.moveToward(t.x, t.y, this.spd * CRUISE, dt);
          if (d < map.tile * 0.95 + this.r) { this.state = 'drink'; this.stateTime = 0; }
          else if (this.stuck > 1.2 || this.stateTime > 40) this.wander();
          break;
        }
        case 'drink': {
          this.thirst -= 0.25 * dt;
          if (this.thirst <= 0.02) { this.thirst = 0; this.thinkTimer = 0; this.wander(); }
          break;
        }
        case 'goMate': {
          const t = this.tgt;
          const o = world.get(t.id);
          if (!o || o.dead || !o.canMate()) { this.wander(); break; }
          t.x = o.x; t.y = o.y;
          const d = this.moveToward(o.x, o.y, this.spd * CRUISE, dt);
          if (d < this.r + o.r + 6) {
            if (o.state !== 'mate' && o.canMate()) this.startMating(o);
            else this.wander();
          } else if (this.stuck > 1.5 || this.stateTime > 40) this.wander();
          break;
        }
        case 'mate': {
          const o = world.get(this.mateWith);
          if (!o || o.dead || o.state !== 'mate') { this.endMating(5); break; }
          this.mateTimer -= dt;
          if (this.sex === 'F' && this.mateTimer <= 0) this.completeMating(o);
          break;
        }
        case 'flee': {
          this.fleeTimer -= dt;
          const th = world.get(this.fleeFrom);
          if (this.fleeTimer <= 0 || !th || th.dead) { this.thinkTimer = 0; this.wander(); break; }
          const f = this.burstLeft > 0 ? this.sp.fleeBoost : 0.8;
          this.burstLeft -= dt;
          this.moveDir(Math.atan2(this.y - th.y, this.x - th.x), this.spd * f, dt);
          break;
        }
        case 'hunt': {
          const o = world.get(this.tgt && this.tgt.id);
          if (!o || o.dead) { this.thinkTimer = 0; this.wander(); break; }
          this.chaseTime += dt;
          const d0 = Math.hypot(o.x - this.x, o.y - this.y);
          const hs = this.sp.hunt;
          if (d0 > this.vis * 1.4 || this.chaseTime > hs.giveUp) { this.wander(); break; }
          if (hs.strikeAt) { this.huntStyle(o, d0, hs, dt); break; }
          const f = this.burstLeft > 0 ? this.sp.fleeBoost : 0.8;
          this.burstLeft -= dt;
          this.moveToward(o.x, o.y, this.spd * f, dt);
          if (d0 < this.r + o.r + 3) this.kill(o);
          break;
        }
        case 'digest': {
          if (this.stateTime > 2) { this.thinkTimer = 0; this.wander(); }
          break;
        }
        case 'goHome': {
          const t = this.tgt;
          if (!t) { this.wander(); break; }
          const d = this.moveToward(t.x, t.y, this.spd * CRUISE, dt);
          if (d < Evo.homes.ARRIVE) {
            this.thinkTimer = 0;
            if (t.rest) { this.state = 'rest'; this.tgt = null; this.stateTime = 0; } else this.wander();
          } else if (this.stuck > 1.5 || this.stateTime > 60) {
            if (t.rest) { this.state = 'rest'; this.tgt = null; this.stateTime = 0; } else this.wander();
          }
          break;
        }
        case 'buildHome': {
          const sh = this.shelter, t = this.tgt;
          if (!sh || sh.gone || !t) { this.thinkTimer = 0; this.wander(); break; }
          const d = Math.hypot(t.x - this.x, t.y - this.y);
          if (d > Evo.homes.ARRIVE) {
            this.working = 0;
            this.moveToward(t.x, t.y, this.spd * CRUISE, dt);
            if (this.stuck > 1.5 || this.stateTime > 60) { Evo.homes.leave(this); this.wander(); }
          } else {
            this.curSpeed = 0; this.working = (this.working || 0) + dt;
            if (Evo.homes.work(this, dt)) { this.thinkTimer = 0; this.working = 0; this.wander(); }
          }
          break;
        }
        case 'rest': break;
      }
    }

    // sneak -> freeze -> lunge -> recover, shaped by the species' hunt style
    huntStyle(o, d0, hs, dt) {
      const was = this.huntPhase;
      this.huntT += dt;
      const hit = d0 < this.r + o.r + 3;
      switch (this.huntPhase) {
        case 'approach':
          this.moveToward(o.x, o.y, this.spd * hs.sneak, dt);
          if (hit) this.kill(o);
          else if (d0 <= hs.strikeAt) { this.huntPhase = hs.freeze > 0 ? 'freeze' : 'strike'; this.huntT = 0; }
          break;
        case 'freeze': {
          this.faceToward(o.x, o.y);
          if (d0 > hs.strikeAt * 1.8) { this.huntPhase = 'approach'; this.huntT = 0; }
          else if (this.huntT >= hs.freeze) { this.huntPhase = 'strike'; this.huntT = 0; }
          break;
        }
        case 'strike':
          this.burstLeft -= dt;
          this.moveToward(o.x, o.y, this.spd * hs.lunge, dt);
          if (hit) this.kill(o);
          else if (this.huntT > hs.lungeTime || this.burstLeft <= 0) { this.huntPhase = 'recover'; this.huntT = 0; }
          break;
        case 'recover':
          this.faceToward(o.x, o.y);
          if (this.huntT >= hs.recover) { this.huntPhase = 'approach'; this.huntT = 0; this.chaseTime += 2; }
          break;
      }
      if (was !== 'strike' && this.huntPhase === 'strike' && Evo.sound) Evo.sound.event('strike', this);
    }

    faceToward(x, y) {
      let da = Math.atan2(y - this.y, x - this.x) - this.heading;
      while (da > Math.PI) da -= 6.283;
      while (da < -Math.PI) da += 6.283;
      this.heading += da * 0.25;
    }

    huntLabel() {
      if (this.state !== 'hunt') return this.state;
      const hs = this.sp.hunt;
      if (!hs || !hs.strikeAt) return 'hunt · chasing';
      return 'hunt · ' + ({ approach: 'stalking', freeze: 'poised', strike: 'striking', recover: 'regrouping' })[this.huntPhase];
    }

    // true while a hunter is creeping up, so prey notice it later
    get sneaking() { return this.state === 'hunt' && this.huntPhase !== 'strike' && this.sp.hunt.stealth < 1; }

    kill(prey) {
      if (this.isPlayer) this.world.goal.pkills = (this.world.goal.pkills || 0) + 1;
      if (this.ctl) this.ctl.kills = (this.ctl.kills || 0) + 1;
      const value = prey.sp.meatValue * Math.max(0.3, prey.size);
      if (Evo.sound) Evo.sound.event('squeal', prey);
      this.world.kill(prey, 'eaten', this);
      const feeding = this.sp.parenting.mode === 'bringFood' && this.youngIds.length > 0;
      const room = Math.max(0, this.maxE * (feeding ? 0.6 : 1) - this.energy);
      const eat = Math.min(room, value);
      this.energy += eat;
      this.state = 'digest'; this.stateTime = 0; this.tgt = null;
      Evo.parenting.onKill(this, value - eat);
    }

    // ---- movement ----
    moveToward(tx, ty, speed, dt) {
      const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy);
      if (d < 1e-3) return 0;
      const s = Math.min(speed * dt, d);
      this.applyMove(dx / d * s, dy / d * s, dt);
      return d;
    }

    // fliers cross lakes, fish stay in them; everyone else treats water as a wall
    blockedAt(x, y) {
      const map = this.world.map;
      const box = this.fence();
      if (box && !box.has(x, y) && box.has(this.x, this.y)) return true;
      if (this.sp.aquatic) return !map.inLake(x, y);
      if (this.sp.fly) return x < 2 || y < 2 || x > map.w - 2 || y > map.h - 2;
      return map.isWaterAt(x, y);
    }

    moveDir(ang, speed, dt) {
      const s = speed * dt;
      for (const da of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9]) {
        const a = ang + da;
        const cx = Math.cos(a), cy = Math.sin(a);
        if (!this.blockedAt(this.x + cx * 14, this.y + cy * 14)) {
          this.applyMove(cx * s, cy * s, dt);
          return;
        }
      }
      this.stuck += dt;
    }

    applyMove(mx, my, dt) {
      let nx = this.x + mx, ny = this.y + my;
      let ok = true;
      if (this.blockedAt(nx, ny)) {
        ok = false;
        if (!this.blockedAt(nx, this.y)) { ny = this.y; ok = true; }
        else if (!this.blockedAt(this.x, ny)) { nx = this.x; ok = true; }
      }
      if (!ok) { this.stuck += dt; return; }
      this.stuck = Math.max(0, this.stuck - dt * 0.5);
      const moved = Math.hypot(nx - this.x, ny - this.y);
      if (moved > 1e-4) {
        const a = Math.atan2(ny - this.y, nx - this.x);
        let da = a - this.heading;
        while (da > Math.PI) da -= 6.283;
        while (da < -Math.PI) da += 6.283;
        this.heading += da * 0.25;
      }
      this.x = nx; this.y = ny;
      this.moved += moved;
      this.curSpeed = this.moved / dt;
    }
  }

  Evo.Animal = Animal;
  Evo.consts = { FORAGE, MATE_TIME, CRUISE, FRUIT_ENERGY, GRASS_ENERGY };
})(typeof window !== 'undefined' ? window : globalThis);
