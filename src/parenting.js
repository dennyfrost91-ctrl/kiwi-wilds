/* Parenting behaviours, picked per species via species.parenting.mode:
   incubate (kiwi), carry (possum), nurseHide (deer), nest (rabbit), bringFood (stoat/ferret/cat).
   Shared pieces: feed(), stay-then-follow young, nursing visits, orphans. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});

  function cfgOf(a) { return a.sp.parenting; }
  function modeOf(a) { return a.sp.parenting.mode; }

  function kidsOf(a) {
    const world = a.world, out = [];
    for (const id of a.youngIds) {
      const k = world.get(id);
      if (k && !k.dead) out.push(k);
    }
    // forget the dead
    if (out.length !== a.youngIds.length) a.youngIds = out.map(k => k.id);
    return out;
  }

  function stayKids(a) {
    return kidsOf(a).filter(k => k.dependent && !k.orphan && k.state === 'hide');
  }

  function feed(parent, kid, amt) {
    const room = kid.maxE - kid.energy;
    const spare = Math.max(0, parent.energy - parent.maxE * 0.2);
    const give = Math.min(amt, room, spare);
    if (give <= 0) return 0;
    parent.energy -= give;
    kid.energy += give;
    return give;
  }

  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

  function releaseState(a) {
    a.state = 'wander'; a.tgt = null; a.thinkTimer = 0;
  }

  const P = {
    feed, kidsOf,

    // ---------- births ----------
    layEgg(female, male) {
      const world = female.world, sp = female.sp, cfg = cfgOf(female);
      const genes = Evo.genes.inherit(sp, female.genes, male.genes, world.p.mutationRate);
      const home = Evo.homes.nestFor(male);
      const egg = new Evo.Animal(world, sp, genes, home ? home.x : male.x, home ? home.y : male.y);
      egg.isEgg = true; egg.derive();
      egg.parentId = female.id; egg.incubatorId = male.id;
      egg.generation = Math.max(female.generation, male.generation) + 1;
      egg.born = world.time;
      egg.energy = egg.maxE;
      world.addAnimal(egg);
      if (female.isPlayer || male.isPlayer) world.goal.kids = (world.goal.kids || 0) + 1;
      male.state = 'incubate'; male.stateTime = 0; male.tgt = { kind: 'animal', id: egg.id };
      male.youngIds.push(egg.id); female.youngIds.push(egg.id);
      female.energy = Math.max(female.energy * 0.5, female.energy - cfg.eggCost);
    },

    birth(mother, kids, pr) {
      const cfg = cfgOf(mother), mode = cfg.mode, world = mother.world;
      if (mode === 'none') return; // live-born young fend for themselves (lizards)
      if (mode === 'carry') {
        for (const k of kids) { k.carriedBy = mother.id; k.stage = 'pouch'; k.x = mother.x; k.y = mother.y; }
      } else {
        // young stay put at a nest / den / hiding place
        const sh = (mode === 'nest' || mode === 'bringFood') ? Evo.homes.ensure(mother) : null;
        let spot = sh || pr.nest || { x: mother.x, y: mother.y };
        if (mode !== 'nurseHide' && !pr.nest && !sh) {
          world.nests.push({ x: spot.x, y: spot.y, kind: cfg.nestKind || (mode === 'nest' ? 'nest' : 'den'), ownerId: mother.id });
        }
        for (const k of kids) {
          k.x = spot.x + (Math.random() - 0.5) * 14; k.y = spot.y + (Math.random() - 0.5) * 14;
          if (world.map.isWaterAt(k.x, k.y)) { k.x = spot.x; k.y = spot.y; }
          k.state = 'hide'; k.hiding = true; k.stateTime = 0;
        }
        mother.nurseTimer = (cfg.nurseInterval || 12) * 0.6;
        if (mode === 'nurseHide') mother.home = { x: spot.x, y: spot.y, r: 240 };
      }
    },

    pregnantThink(m) {
      const cfg = cfgOf(m), pr = m.pregnant;
      if (cfg.mode !== 'nest' && cfg.mode !== 'bringFood') return;
      const sh = Evo.homes.ensure(m);
      if (sh) {
        // go home to give birth
        if (pr.timer <= 14 && m.state === 'wander' && dist(m, sh) > 30) m.setTarget('goHome', { kind: 'home', x: sh.x, y: sh.y, rest: false });
        return;
      }
      if (cfg.mode !== 'nest' || pr.nest || pr.built) return;
      if (pr.timer <= cfg.nestBuild + 1 && m.state !== 'build' && m.state !== 'mate' && m.state !== 'flee' && !m.carriedBy) {
        m.state = 'build'; m.nurseLeft = cfg.nestBuild; m.tgt = null; m.stateTime = 0;
      }
    },

    // give a mother up to ~28s to reach her home before the young arrive
    holdBirth(m, pr, dt) {
      const mode = cfgOf(m).mode, sh = m.shelter;
      if ((mode !== 'nest' && mode !== 'bringFood') || !sh || sh.gone) return false;
      pr.hold = (pr.hold || 0) + dt;
      return pr.hold < 28 && dist(m, sh) > 45;
    },

    orphan(y) {
      y.orphan = true; y.dependent = false; y.carriedBy = 0; y.hiding = false; y.stage = '';
      if (y.state === 'hide' || y.state === 'follow') releaseState(y);
    },

    // ---------- eggs ----------
    eggUpdate(egg, dt) {
      const world = egg.world, cfg = cfgOf(egg);
      egg.age = 0;
      const inc = world.get(egg.incubatorId);
      const ok = inc && !inc.dead && inc.state === 'incubate' && dist(inc, egg) < 30;
      if (ok) { egg.incub += dt; egg.chill = 0; }
      else {
        egg.chill += dt * (world.fx ? world.fx.chill : 1);
        const mom = world.get(egg.parentId);
        if (mom && !mom.dead && mom !== inc && mom.state !== 'incubate' && !(mom.noNest > 0) && mom.hunger < 0.7 && mom.thirst < 0.7) {
          mom.state = 'incubate'; mom.tgt = { kind: 'animal', id: egg.id }; mom.stateTime = 0;
          egg.incubatorId = mom.id;
        }
        if (egg.chill > 25) return world.kill(egg, 'chilled');
      }
      if (egg.incub >= cfg.incubation) {
        egg.isEgg = false; egg.age = 0; egg.dependent = false;
        egg.state = 'wander'; egg.tgt = null; egg.born = world.time;
        egg.derive();
        egg.energy = egg.maxE * 0.7; egg.thirst = 0.1;
      }
    },

    // ---------- carried young ----------
    ride(y, dt) {
      const world = y.world, cfg = cfgOf(y);
      const mom = world.get(y.carriedBy);
      if (!mom || mom.dead) { y.carriedBy = 0; return P.orphan(y); }
      y.x = mom.x; y.y = mom.y; y.heading = mom.heading;
      if (y.stage === 'pouch' && y.age >= cfg.pouchTime) y.stage = 'back';
      if (y.age >= cfg.carryTime) {
        y.carriedBy = 0; y.stage = ''; y.state = 'follow'; y.tgt = null;
        y.x = mom.x + (Math.random() - 0.5) * 10; y.y = mom.y + (Math.random() - 0.5) * 10;
        return;
      }
      if (y.energy < y.maxE * 0.95) feed(mom, y, 1.6 * dt);
    },

    // ---------- young decision ----------
    youngThink(y) {
      const cfg = cfgOf(y), mode = cfg.mode;
      if (mode === 'incubate' || mode === 'none' || !y.dependent || y.orphan) return false;
      if (y.age >= cfg.weanAge) {
        y.dependent = false; y.hiding = false;
        if (y.state === 'hide' || y.state === 'follow') releaseState(y);
        return false;
      }
      const stayAge = cfg.hideAge != null ? cfg.hideAge : cfg.denAge != null ? cfg.denAge : mode === 'nest' ? cfg.weanAge : 0;
      if (y.age < stayAge) {
        if (y.state !== 'hide') { y.state = 'hide'; y.stateTime = 0; y.tgt = null; }
        y.hiding = true;
        return true;
      }
      y.hiding = false;
      if (y.hunger > 0.6 || y.thirst > 0.5) { if (y.state === 'follow') releaseState(y); return false; }
      if (y.state !== 'follow') { y.state = 'follow'; y.tgt = null; y.stateTime = 0; }
      return true;
    },

    kitHunger(a) {
      if (modeOf(a) !== 'bringFood' || !a.youngIds.length) return 0;
      const kids = stayKids(a);
      if (!kids.length) return 0;
      let h = 0;
      for (const k of kids) h += k.hunger;
      return (h / kids.length) * 0.9;
    },

    // ---------- parent decision (returns true when it took over) ----------
    parentThink(a, threat) {
      const cfg = cfgOf(a), mode = cfg.mode, world = a.world;
      const st = a.state;

      if (st === 'incubate') {
        const egg = a.tgt && world.get(a.tgt.id);
        if (!egg || egg.dead || !egg.isEgg) { releaseState(a); return false; }
        if (a.hunger > 0.85 || a.thirst > 0.85 || (threat && dist(threat, a) < 50)) {
          if (egg.incubatorId === a.id) egg.incubatorId = 0;
          releaseState(a);
          return false;
        }
        return true;
      }

      if (st === 'toYoung' || st === 'nurse' || st === 'build' || st === 'returnFood' || st === 'defend') {
        const critical = a.hunger > 0.8 || a.thirst > 0.8;
        if (st !== 'defend' && (threat || critical)) { releaseState(a); return false; }
        if (st === 'defend' && critical) { releaseState(a); return false; }
        return true;
      }

      if (mode === 'nurseHide' || mode === 'nest' || mode === 'bringFood') {
        const stay = stayKids(a);
        if (stay.length) {
          if (mode === 'nurseHide') a.home = { x: stay[0].x, y: stay[0].y, r: 240 };
          else if (mode === 'nest') a.home = { x: stay[0].x, y: stay[0].y, r: 200 };
          else a.home = null;
        } else if (a.home && (mode === 'nurseHide' || mode === 'nest')) a.home = null;

        if (cfg.defend || mode === 'nurseHide') {
          const kids = kidsOf(a).filter(k => k.dependent && !k.orphan);
          if (kids.length && a.defendCd <= 0 && !(a.hunger > 0.8 || a.thirst > 0.8)) {
            let found = null, bd = Infinity;
            for (const pr of a.sp.predators) {
              for (const p of world.bySpecies[pr.id]) {
                if (p.dead || p.isEgg) continue;
                for (const k of kids) {
                  const d = dist(p, k);
                  if (d < 170 && d < bd && dist(p, a) < 450 && a.sameZone(p.x, p.y)) { bd = d; found = p; }
                }
              }
            }
            if (found) {
              a.state = 'defend'; a.stateTime = 0; a.tgt = { kind: 'animal', id: found.id };
              return true;
            }
          }
        }

        if (mode !== 'bringFood' && stay.length && a.nurseTimer <= 0 && !threat && a.hunger < 0.8 && a.thirst < 0.8 && a.energy > a.maxE * 0.25) {
          const k = stay[0];
          a.state = 'toYoung'; a.stateTime = 0; a.tgt = { kind: 'animal', id: k.id };
          return true;
        }
      }
      return false;
    },

    // ---------- per-step parenting states (true = handled movement/behaviour) ----------
    act(a, dt) {
      const world = a.world, cfg = cfgOf(a);
      if (a.nurseTimer > 0) a.nurseTimer -= dt;
      switch (a.state) {
        case 'hide': return true;
        case 'follow': {
          const mom = world.get(a.parentId);
          if (!mom || mom.dead) { releaseState(a); return true; }
          const d = dist(a, mom);
          if (d > 38) a.moveToward(mom.x, mom.y, Math.max(a.spd * 0.8, mom.curSpeed * 1.1 + 6, 12), dt);
          if (d < 70 && a.hunger > 0.25 && mom.energy > mom.maxE * 0.35) feed(mom, a, 1.5 * dt);
          return true;
        }
        case 'incubate': {
          const egg = a.tgt && world.get(a.tgt.id);
          if (!egg) { releaseState(a); return true; }
          if (dist(a, egg) > 10) a.moveToward(egg.x, egg.y, a.spd * 0.6, dt);
          return true;
        }
        case 'toYoung': {
          const k = a.tgt && world.get(a.tgt.id);
          if (!k || k.dead) { releaseState(a); return true; }
          const d = a.moveToward(k.x, k.y, a.spd * 0.9, dt);
          if (d < 20) { a.state = 'nurse'; a.nurseLeft = cfg.nurseTime || 3; a.stateTime = 0; }
          else if (a.stuck > 1.5 || a.stateTime > 30) { a.nurseTimer = 5; releaseState(a); }
          return true;
        }
        case 'nurse': {
          a.nurseLeft -= dt;
          for (const k of stayKids(a)) if (dist(a, k) < 40) feed(a, k, 9 * dt);
          if (a.nurseLeft <= 0) { a.nurseTimer = (cfg.nurseInterval || 12) * (0.8 + Math.random() * 0.4); releaseState(a); }
          return true;
        }
        case 'build': {
          a.nurseLeft -= dt;
          if (a.nurseLeft <= 0) {
            if (a.pregnant) {
              a.pregnant.nest = { x: a.x, y: a.y }; a.pregnant.built = true;
              world.nests.push({ x: a.x, y: a.y, kind: 'nest', ownerId: a.id, building: false });
            }
            releaseState(a);
          }
          return true;
        }
        case 'returnFood': {
          const t = a.tgt;
          const d = a.moveToward(t.x, t.y, a.spd * 0.9, dt);
          if (d < 16 || a.stuck > 1.5 || a.stateTime > 30) {
            const kids = stayKids(a);
            let left = a.carryFood;
            for (const k of kids) {
              const give = Math.min(k.maxE - k.energy, left / Math.max(1, kids.length));
              k.energy += give; left -= give;
            }
            a.energy = Math.min(a.maxE, a.energy + Math.max(0, left) * 0.5);
            a.carryFood = 0;
            releaseState(a);
          }
          return true;
        }
        case 'defend': {
          const p = a.tgt && world.get(a.tgt.id);
          let far = true;
          if (p && !p.dead) for (const k of kidsOf(a)) if (dist(p, k) < 260) far = false;
          if (!p || p.dead || far || a.stateTime > 15) { a.defendCd = Math.max(a.defendCd, 2); releaseState(a); return true; }
          const d = a.moveToward(p.x, p.y, a.spd * 1.25, dt);
          if (d < a.r + p.r + 5 && a.defendCd <= 0) {
            p.energy -= 12 * Math.max(0.6, a.size);
            p.startFlee(a); p.fleeTimer = 4;
            a.defendCd = 3;
          }
          return true;
        }
      }
      return false;
    },

    // a predator mother brings leftover meat home to the den
    onKill(pred, leftover) {
      if (modeOf(pred) !== 'bringFood' || leftover < 4 || !pred.youngIds.length) return;
      const world = pred.world;
      let left = leftover;
      for (const k of kidsOf(pred)) {
        if (k.dependent && !k.orphan && k.state === 'follow' && dist(k, pred) < 90) {
          const give = Math.min(k.maxE - k.energy, left);
          k.energy += give; left -= give;
        }
      }
      const stay = stayKids(pred);
      if (stay.length && left > 4) {
        pred.carryFood = left;
        pred.state = 'returnFood'; pred.stateTime = 0;
        pred.tgt = { kind: 'spot', x: stay[0].x, y: stay[0].y };
      }
    },
  };

  Evo.parenting = P;
})(typeof window !== 'undefined' ? window : globalThis);
