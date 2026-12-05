/* Play as an animal. A quest with a player species puts you in control of one animal (world.goal.pid):
   move with WASD or the arrow keys, Shift to sprint, E to eat, Q to drink, R to call for a mate.
   When you stand still your animal looks after eggs and young by itself. If you die you can play on as one of your young. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});
  const keys = new Set();
  const LEFT = ['ArrowLeft', 'KeyA'], RIGHT = ['ArrowRight', 'KeyD'], UP = ['ArrowUp', 'KeyW'], DOWN = ['ArrowDown', 'KeyS'];
  const MOVE = [].concat(LEFT, RIGHT, UP, DOWN, ['ShiftLeft', 'ShiftRight']);
  const any = l => l.some(k => keys.has(k));
  const CALL_TIME = 20;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  const pid = w => (w.goal && w.goal.pid) || 0;
  const current = w => (pid(w) ? w.get(pid(w)) || null : null);
  const active = w => !!current(w);

  function dir() {
    const x = (any(RIGHT) ? 1 : 0) - (any(LEFT) ? 1 : 0), y = (any(DOWN) ? 1 : 0) - (any(UP) ? 1 : 0), n = Math.hypot(x, y) || 1;
    return { x: x / n, y: y / n, moving: x !== 0 || y !== 0 };
  }

  // called from Animal.update in place of the animal's own decisions
  function drive(a, dt) {
    if (Evo.course && Evo.course.locked(a.world)) return;
    const d = a.ctl ? { x: a.ctl.x, y: a.ctl.y, moving: a.ctl.x !== 0 || a.ctl.y !== 0 } : dir(), P = Evo.parenting;
    const sprint = a.ctl ? !!a.ctl.sprint : keys.has('ShiftLeft') || keys.has('ShiftRight');
    a.callT = Math.max(0, (a.callT || 0) - dt);
    a.noNest = Math.max(0, (a.noNest || 0) - dt);
    if (d.moving) {
      if (a.state === 'mate') a.endMating(5);
      if (a.state !== 'wander') { a.state = 'wander'; a.tgt = null; a.stateTime = 0; }
      a.noNest = 4;
      let sp = a.spd * Evo.consts.CRUISE;
      if (sprint && a.burstLeft > 0) { sp = a.spd * a.sp.fleeBoost; a.burstLeft -= dt * 1.5; }
      const cg = a.world.goal; if (cg && cg.course && cg.course.carry && cg.cp === 1) sp *= 0.85;
      a.applyMove(d.x * sp * dt, d.y * sp * dt, dt);
      return;
    }
    if (a.state === 'mate' || a.state === 'eat' || a.state === 'drink' || a.state === 'digest') { a.act(dt); return; }
    a.thinkTimer -= dt;
    if (a.thinkTimer <= 0) { a.thinkTimer = 0.25; P.parentThink(a, null); }
    if (a.state !== 'wander') a.act(dt);
  }

  const reply = (ok, text) => ({ ok, text });

  function eat(w, a) {
    if (a.state === 'eat') return reply(false, 'You are already eating.');
    if (a.energy >= a.maxE * 0.97) return reply(false, 'You are full.');
    const f = a.findFood(1);
    if (!f) return reply(false, 'There is nothing to eat in sight.');
    const d = Math.hypot(f.x - a.x, f.y - a.y);
    if (f.kind === 'prey') {
      const o = w.get(f.id);
      if (!o) return reply(false, 'It got away.');
      if (d > a.r + o.r + 12) return reply(false, 'Prey is near. Get closer, then press E to pounce.');
      a.kill(o);
      return reply(true, 'You caught a ' + o.sp.name.toLowerCase() + '.');
    }
    const reach = f.kind === 'grass' ? a.r + w.map.tile * 0.75 : a.r + 12;
    if (d > reach) return reply(false, 'Food is close. Move nearer, then press E.');
    a.tgt = f; a.state = 'eat'; a.stateTime = 0;
    if (w.goal) w.goal.meals = (w.goal.meals || 0) + 1;
    if (a.ctl) a.ctl.meals = (a.ctl.meals || 0) + 1;
    return reply(true, 'You eat.');
  }

  function drink(w, a) {
    if (a.sp.aquatic) return reply(false, 'You live in the water.');
    if (a.state === 'drink') return reply(false, 'You are already drinking.');
    const t = w.map.findWater(a.x, a.y, a.vis, a.fence());
    if (!t) return reply(false, 'There is no water in sight.');
    if (Math.hypot(t.x - a.x, t.y - a.y) > w.map.tile * 0.95 + a.r + 8) return reply(false, 'Water is close. Move to the edge, then press Q.');
    a.state = 'drink'; a.stateTime = 0; a.tgt = null;
    return reply(true, 'You drink.');
  }

  function whyNot(a) {
    if (!a.mature) return 'You are too young to breed.';
    if (a.pregnant) return 'You are already expecting.';
    if (a.cooldown > 0) return 'You need a rest before breeding again.';
    if (a.mateDrive < 0.6) return 'You are not ready to breed yet.';
    if (a.energy < a.maxE * a.genes.repro) return 'You are too hungry to breed. Eat first.';
    if (a.thirst >= 0.5) return 'You are too thirsty to breed. Drink first.';
    return 'You cannot breed right now.';
  }
  function call(w, a) {
    a.callT = CALL_TIME;
    if (!a.canMate()) { a.callT = 0; return reply(false, whyNot(a)); }
    const m = a.findMate(1.5);
    if (m && dist(a, m) < a.r + m.r + 36) { a.startMating(m); return reply(true, 'You and a ' + (m.sex === 'M' ? 'male' : 'female') + ' ' + a.sp.name.toLowerCase() + ' pair up.'); }
    return reply(true, m ? 'A mate is near. Go to it, or wait for it to come.' : 'You call out. Willing mates nearby will come.');
  }

  function commandFor(w, a, name) {
    if (a.state === 'mate' && name !== 'call') return reply(false, 'You are busy.');
    return (name === 'eat' ? eat : name === 'drink' ? drink : call)(w, a);
  }
  function command(w, name) {
    const a = current(w);
    if (!a) return reply(false, 'You are not playing an animal.');
    return commandFor(w, a, name);
  }

  // the nearest of your young to take over when you die, or null
  function heirOf(w, oldId) {
    let best = null;
    for (const k of w.animals) {
      if (k.dead || k.isEgg || k.parentId !== oldId) continue;
      if (!best || k.age > best.age) best = k;
    }
    return best;
  }
  function takeOver(w, k) {
    if (k.dependent) Evo.parenting.orphan(k);
    k.carriedBy = 0; k.stage = ''; k.hiding = false; k.state = 'wander'; k.tgt = null; k.stateTime = 0;
    w.goal.pid = k.id; w.goal.gen = (w.goal.gen || 0) + 1;
    return k;
  }

  // the numbers the on-screen panel shows (null when you are not playing)
  function hud(w) {
    const a = current(w);
    if (!a) return null;
    return {
      name: a.sp.name, sex: a.sex === 'M' ? 'male' : 'female', age: a.age, mature: a.mature,
      energy: Math.max(0, Math.min(1, a.energy / a.maxE)), thirst: Math.max(0, Math.min(1, a.thirst)),
      stamina: a.sp.burst ? Math.max(0, Math.min(1, a.burstLeft / a.sp.burst)) : 1, mate: Math.max(0, Math.min(1, a.mateDrive)),
      state: a.pregnant ? 'expecting' : a.state === 'incubate' ? 'sitting on eggs' : a.state === 'eat' ? 'eating' : a.state === 'drink' ? 'drinking' : a.state === 'mate' ? 'mating' : a.callT > 0 ? 'calling' : '',
      meals: w.goal.meals || 0, kids: w.goal.kids || 0, kills: w.goal.pkills || 0, gen: (w.goal.gen || 0) + 1,
    };
  }

  const CONTROLS = 'Move: WASD or arrows. Shift: sprint. E: eat. Q: drink. R: call for a mate.';
  Evo.player = { MOVE, keys, dir, drive, command, commandFor, current, active, heirOf, takeOver, hud, CONTROLS };
})(typeof window !== 'undefined' ? window : globalThis);
