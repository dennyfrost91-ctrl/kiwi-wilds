/* The ranger: a hired helper. Jobs (r.job): 'traps' resets and refills devices, 'catch' hunts pests by hand, 'feed' feeds hungry animals,
   'all' does them in that order. State is world.env.ranger ({x, y, tid, done, caught, fed, job, face}) or null. In the zoo you pay a hiring
   fee plus wages (through upkeep) and the ranger softens disaster bills; in scenarios and free play the ranger is free once unlocked in the Sanctuary Shop. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});

  const HIRE = 1500, WAGE = 0.5, SPEED = 45, DISCOUNT = 0.3, REACH = 3;
  const JOBS = [['all', 'All jobs'], ['traps', 'Refill traps'], ['catch', 'Catch pests'], ['feed', 'Feed hungry animals']];
  const SEE = 260, HUNGRY = 0.5, FEED_EVERY = 2, CATCH_EVERY = 1.5, BOUNTY = 12;

  const get = world => world.env.ranger || null;
  const unlocked = () => !Evo.profile || Evo.profile.owns('ranger');
  const wage = world => (get(world) && world.eco ? WAGE * Evo.economy.cfg(world).feed : 0);
  const discount = world => (get(world) ? DISCOUNT : 0);
  const pests = () => { const s = new Set(); for (const k in Evo.traps.KINDS) for (const id of Evo.traps.KINDS[k].hit) s.add(id); return s; };

  function canHire(world) {
    if (get(world)) return { ok: false, reason: 'You already have a ranger' };
    if (world.eco) {
      if (!world.eco.started) return { ok: false, reason: 'Start your zoo first' };
      if (world.eco.money < HIRE) return { ok: false, reason: 'A ranger costs $' + HIRE + ' to hire' };
      return { ok: true };
    }
    if (!unlocked()) return { ok: false, reason: 'Unlock the ranger in the Sanctuary Shop' };
    if (world.goal && world.goal.status !== 'active') return { ok: false, reason: 'The scenario is over' };
    return { ok: true };
  }

  function hire(world) {
    const c = canHire(world);
    if (!c.ok) return c;
    if (world.eco) { world.eco.money -= HIRE; world.eco.spent += HIRE; }
    const p = world.map.randomLandPoint();
    world.env.ranger = { x: p.x, y: p.y, tid: 0, done: 0, caught: 0, fed: 0, job: 'all', face: 0, wait: 0 };
    Evo.events.say(world, 'A ranger has joined you' + (world.eco ? '. Wages $' + WAGE.toFixed(2) + '/s.' : '.'), 'good');
    return { ok: true };
  }

  function dismiss(world) {
    if (!get(world)) return { ok: false, reason: 'No ranger to let go' };
    world.env.ranger = null;
    return { ok: true };
  }

  function setJob(world, job) {
    const r = get(world);
    if (!r || !JOBS.some(j => j[0] === job)) return { ok: false, reason: 'No ranger to change' };
    r.job = job; r.tid = 0;
    return { ok: true };
  }

  function walk(r, x, y, dt, speed) {
    const dx = x - r.x, dy = y - r.y, d = Math.hypot(dx, dy);
    if (d > REACH) { const s = Math.min(d, speed * dt) / d; r.x += dx * s; r.y += dy * s; r.face = Math.atan2(dy, dx); }
    return d;
  }

  function nearestAnimal(world, r, ok) {
    let best = null, bd = SEE;
    world.queryRadius(r.x, r.y, SEE, a => {
      if (a.dead || a.isEgg || a.carriedBy || !ok(a)) return;
      const d = Math.hypot(a.x - r.x, a.y - r.y);
      if (d < bd) { bd = d; best = a; }
    });
    return best;
  }

  function doTraps(world, r, dt) {
    const devs = world.env.traps || [];
    let t = devs.find(d => d.id === r.tid && d.left <= 0);
    if (!t) {
      let bd = Infinity;
      r.tid = 0;
      for (const d of devs) {
        if (d.left > 0) continue;
        const dd = Math.hypot(d.x - r.x, d.y - r.y);
        if (dd < bd) { bd = dd; t = d; }
      }
      if (t) r.tid = t.id;
    }
    if (!t) return false;
    if (walk(r, t.x, t.y, dt, SPEED) <= REACH) { t.left = Evo.traps.KINDS[t.kind].cap; r.done++; r.tid = 0; }
    return true;
  }

  function doCatch(world, r, dt) {
    const P = pests(), a = nearestAnimal(world, r, x => P.has(x.sp.id));
    if (!a) return false;
    if (walk(r, a.x, a.y, dt, SPEED * 1.3) <= REACH + 4 && r.wait <= 0) {
      r.wait = CATCH_EVERY;
      if (Math.random() < 0.7) {
        world.kill(a, 'trapped');
        r.caught++; world.env.trapKills = (world.env.trapKills || 0) + 1;
        if (world.eco && world.eco.started) { world.eco.money += BOUNTY; world.eco.earned += BOUNTY; }
      }
    }
    return true;
  }

  function doFeed(world, r, dt) {
    const P = pests(), a = nearestAnimal(world, r, x => !P.has(x.sp.id) && x.hunger > HUNGRY);
    if (!a) return false;
    if (walk(r, a.x, a.y, dt, SPEED) <= REACH + 4 && r.wait <= 0) {
      r.wait = FEED_EVERY;
      a.energy = Math.min(a.maxE, a.energy + a.maxE * 0.5);
      r.fed++;
    }
    return true;
  }

  function tick(world, dt) {
    const r = get(world);
    if (!r) return;
    if (r.wait > 0) r.wait -= dt;
    const j = r.job || 'all';
    if ((j === 'all' || j === 'traps') && doTraps(world, r, dt)) return;
    if ((j === 'all' || j === 'catch') && doCatch(world, r, dt)) return;
    if ((j === 'all' || j === 'feed') && doFeed(world, r, dt)) return;
  }

  Evo.ranger = { HIRE, WAGE, SPEED, DISCOUNT, JOBS, get, unlocked, wage, discount, canHire, hire, dismiss, setJob, tick };
})(typeof window !== 'undefined' ? window : globalThis);
