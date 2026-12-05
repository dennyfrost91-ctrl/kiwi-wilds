/* Homes: burrows, warrens, hollows, nests, forms, dens, leaf nests, rock crevices.
   A shelter can be shared (pairs, colonies). Animals rest in it at their sleeping time of day. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});
  const ARRIVE = 10;   // close enough to be inside
  const JOIN = 110;    // reuse a shelter this close to the animal
  const FAR = 600;     // farther than this at rest time: abandon it and dig a new one
  const WAKE_HUNGER = 0.5, WAKE_THIRST = 0.55;

  function members(world, s) {
    let w = 0;
    for (let i = 0; i < s.members.length; i++) {
      const a = world.get(s.members[i]);
      if (a && a.shelter === s) s.members[w++] = s.members[i];
    }
    s.members.length = w;
    return w;
  }

  function dist(a, s) { return Math.hypot(a.x - s.x, a.y - s.y); }

  // seconds of work to finish a new home (a little randomised; shorter on a natural feature)
  const BUILD = { burrow: 16, warren: 24, hollow: 8, nest: 10, treenest: 10, leafnest: 7, den: 14, rock: 6, form: 4 };

  const H = {
    ARRIVE, WAKE_HUNGER, WAKE_THIRST, BUILD,

    // old saves have no progress field: those homes count as finished
    built(s) { return !(s.progress < 1); },

    // body radius of the animal grown up: homes are sized to fit the biggest adult living in them
    fitOf(a) { return a.sp.radius * a.genes.size; },

    join(a, s) { s.fit = Math.max(s.fit || 0, H.fitOf(a)); a.shelter = s; if (s.members.indexOf(a.id) < 0) s.members.push(a.id); s.emptyAt = 0; },

    leave(a) {
      const s = a.shelter;
      if (!s) return;
      const i = s.members.indexOf(a.id);
      if (i >= 0) s.members.splice(i, 1);
      a.shelter = null;
    },

    create(a, cfg) {
      const world = a.world, map = world.map;
      let x = a.x, y = a.y;
      const box = a.fence();
      // a natural cave, log or boulder pile nearby is the best place to settle
      let feat = map.featureFor(a.sp, x, y, 220);
      if (feat && box && !box.has(feat.x, feat.y)) feat = null;
      if (feat) { x = feat.x; y = feat.y; }
      else if (cfg.tree) {
        const v = map.findTree(x, y, 250, box);
        if (v) { x = v.x; y = v.y; }
      }
      x += (Math.random() - 0.5) * 8; y += (Math.random() - 0.5) * 8;
      if (box && !box.has(x, y)) { x = a.x; y = a.y; feat = null; }
      if (map.isWaterAt(x, y)) { const l = map.nearestLand(x, y); x = l.x; y = l.y; }
      const s = { id: world.nextShelterId++, x, y, kind: cfg.kind, share: cfg.share, safe: !!cfg.safe, tree: !!cfg.tree, members: [], made: world.time, emptyAt: 0 };
      s.progress = 0;
      s.buildTime = (BUILD[cfg.kind] || 10) * (0.8 + Math.random() * 0.4);
      if (feat) { s.feature = feat.id; s.safe = true; s.share = cfg.share + 3; s.buildTime *= 0.4; }
      world.shelters.push(s);
      H.join(a, s);
      return s;
    },

    // a finished home straight away (restoring or seeding a world)
    createBuilt(a, cfg) {
      const s = H.create(a, cfg);
      s.progress = 1;
      return s;
    },

    // the animal starts (or resumes) building its own home; false if it has no need to
    startBuild(a) {
      const cfg = a.sp.shelter;
      if (!cfg) return false;
      let s = a.shelter;
      if (s && s.gone) { a.shelter = null; s = null; }
      if (s && H.built(s)) return false;
      if (s && dist(a, s) > FAR) { H.leave(a); s = null; }
      if (!s) {
        // neighbours pitch in on a half-built home of the same kind instead of starting another
        const world = a.world, reach = cfg.tree ? 150 : JOIN;
        let bd = reach * reach;
        for (const o of world.shelters) {
          if (o.kind !== cfg.kind || o.gone || H.built(o)) continue;
          const dx = o.x - a.x, dy = o.y - a.y, d = dx * dx + dy * dy;
          if (d < bd && a.sameZone(o.x, o.y) && members(world, o) < o.share) { bd = d; s = o; }
        }
        if (s) H.join(a, s); else s = H.create(a, cfg);
      }
      if (a.state !== 'buildHome') a.setTarget('buildHome', { kind: 'home', x: s.x, y: s.y });
      return true;
    },

    // one tick of work; returns true once the home is finished
    work(a, dt) {
      const s = a.shelter;
      if (!s || s.gone) return true;
      s.progress = Math.min(1, (s.progress || 0) + dt / s.buildTime);
      return s.progress >= 1;
    },

    // the animal's finished shelter, found on demand (null if it has none yet, or needs none)
    ensure(a, abandonFar) {
      const cfg = a.sp.shelter;
      if (!cfg) return null;
      let s = a.shelter;
      if (s && s.gone) { a.shelter = null; s = null; }
      if (s && !H.built(s)) return null; // still building it
      if (s && abandonFar && dist(a, s) > FAR) { H.leave(a); s = null; }
      if (s) return s;
      const world = a.world;
      // bonded pairs and grown-up young share the family home
      const partner = a.partnerId ? world.get(a.partnerId) : null;
      if (partner && partner.shelter && !partner.shelter.gone && H.built(partner.shelter) && dist(a, partner.shelter) < 400 && a.sameZone(partner.shelter.x, partner.shelter.y) && members(world, partner.shelter) < partner.shelter.share) {
        H.join(a, partner.shelter); return partner.shelter;
      }
      const parent = a.parentId ? world.get(a.parentId) : null;
      if (parent && parent.shelter && !parent.shelter.gone && H.built(parent.shelter) && dist(a, parent.shelter) < 200 && a.sameZone(parent.shelter.x, parent.shelter.y) && members(world, parent.shelter) < parent.shelter.share + 2) {
        H.join(a, parent.shelter); return parent.shelter;
      }
      let best = null, bd = (cfg.tree ? 150 : JOIN) * (cfg.tree ? 150 : JOIN);
      for (const o of world.shelters) {
        if (o.kind !== cfg.kind || o.gone || !H.built(o)) continue;
        const dx = o.x - a.x, dy = o.y - a.y, d = dx * dx + dy * dy;
        if (d < bd && a.sameZone(o.x, o.y) && members(world, o) < o.share) { bd = d; best = o; }
      }
      if (best) { H.join(a, best); return best; }
      return null;
    },

    // is this the time of day this animal sleeps?
    restTime(a) {
      if (a.dependent && !a.orphan) return false;
      const dl = a.world.daylight();
      const resting = a.state === 'rest' || (a.state === 'goHome' && a.tgt && a.tgt.rest);
      if (a.sp.nocturnal) return resting ? dl > 0.6 : dl > 0.7;
      return resting ? dl < 0.4 : dl < 0.3;
    },

    keepResting(a) {
      return a.hunger < WAKE_HUNGER && a.thirst < WAKE_THIRST && H.restTime(a);
    },

    // head for the shelter (or bed down on the spot) to sleep
    goRest(a) {
      const s = H.ensure(a, true);
      if (!s && a.sp.shelter && H.startBuild(a)) return;
      if (s && dist(a, s) > ARRIVE) { a.setTarget('goHome', { kind: 'home', x: s.x, y: s.y, rest: true }); return; }
      a.state = 'rest'; a.tgt = null; a.stateTime = 0;
    },

    // a sleeper tucked inside a safe home cannot be seen or hunted
    hidden(a) {
      const s = a.shelter;
      return a.state === 'rest' && !!s && s.safe && H.built(s) && dist(a, s) < ARRIVE + 8;
    },

    // the egg is laid where the pair mated, in the father's home if it is right beside it
    nestFor(male) {
      const cfg = male.sp.shelter;
      if (!cfg) return null;
      const s = male.shelter;
      if (s && !s.gone && H.built(s) && dist(male, s) <= 40) return s;
      return null;
    },

    label(s) {
      const n = s.members.length;
      if (!H.built(s)) return s.kind + ' (under construction, ' + Math.round(s.progress * 100) + '%)';
      return s.kind + (n > 1 ? ' (shared by ' + n + ')' : '');
    },

    // empty homes crumble after a while
    cleanup(world) {
      const keep = [];
      for (const s of world.shelters) {
        if (members(world, s) > 0) { s.emptyAt = 0; keep.push(s); continue; }
        if (!s.emptyAt) s.emptyAt = world.time;
        if (world.time - s.emptyAt < 60) keep.push(s); else s.gone = true;
      }
      world.shelters = keep;
    },
  };

  Evo.homes = H;
})(typeof window !== 'undefined' ? window : globalThis);
