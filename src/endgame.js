/* Endgame for the zoo: "Zoo complete", the Master Zookeeper ladder (goals that are not about money), a conservation score,
   a release programme that sends animals into the wild sandbox forest, endless mode with scaling disasters, and the
   Sanctuary prestige. State lives on the zoo goal (world.goal): complete, showDone, master[], rel, endless, endlessT0. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});

  const RARE_IDS = ['kakapo', 'takahe', 'kokako', 'saddleback', 'hihi', 'whio', 'rowi', 'little_spotted_kiwi', 'great_spotted_kiwi', 'tuatara', 'kawekaweau', 'grand_skink', 'dwarf_galaxias', 'shortjaw_kokopu', 'haasts_eagle', 'laughing_owl', 'long_tailed_bat', 'short_tailed_bat'];
  const WILD_PER_SPECIES = 3, SCALE_PER_YEAR = 0.25, SCALE_MAX = 5, EVENT_PER_YEAR = 0.15;

  const goal = world => (world.goal && world.goal.id === 'zoo' ? world.goal : null);
  const yearLen = world => 4 * Math.max(10, world.p.seasonLength || 240);
  const kept = (world, f) => { const s = new Set(); for (const a of world.animals) if (!a.dead && !a.isEgg && f(a.sp.id)) s.add(a.sp.id); return s.size; };
  const native = id => Evo.goals.isNative(id);
  const rare = id => RARE_IDS.indexOf(id) >= 0;

  // how well the zoo is doing for conservation
  function score(world) {
    const g = goal(world);
    let animals = 0;
    for (const a of world.animals) if (!a.dead && !a.isEgg && native(a.sp.id)) animals++;
    return kept(world, native) * 20 + kept(world, rare) * 40 + ((g && g.rel) || 0) * 15 + (world.env.trapKills || 0) + Math.floor(animals / 5);
  }

  const MASTER = [
    { id: 'm1', text: 'Keep 8 native species', mauri: 10, to: 8, val: w => kept(w, native) },
    { id: 'm2', text: 'Keep 3 rare species', mauri: 10, to: 3, val: w => kept(w, rare) },
    { id: 'm3', text: 'Release 5 animals into the wild', mauri: 15, to: 5, val: w => goal(w).rel || 0 },
    { id: 'm4', text: 'Keep 20 native species', mauri: 15, to: 20, val: w => kept(w, native) },
    { id: 'm5', text: 'Reach a conservation score of 500', mauri: 20, to: 500, val: score },
    { id: 'm6', text: 'Employ a ranger and keep 4 pest devices', mauri: 10, to: 1, val: w => (w.env.ranger && (w.env.traps || []).length >= 4 ? 1 : 0) },
    { id: 'm7', text: 'Reach a conservation score of 2000', mauri: 30, to: 2000, val: score },
  ];

  const say = (world, text, kind) => Evo.events.say(world, text, kind);
  const isMaster = g => !!(g && g.complete && (g.master || []).length >= MASTER.length);

  function tick(world, g) {
    if (!g.complete) {
      if (g.done.length < Evo.goals.LADDER.length) return;
      g.complete = true; g.showDone = true; g.master = g.master || [];
      say(world, 'Zoo complete! Every goal on the ladder is done.', 'good');
      if (Evo.achievements) Evo.achievements.grant(world, 'zoo_complete');
    }
    g.master = g.master || [];
    for (const m of MASTER) {
      if (g.master.indexOf(m.id) >= 0 || m.val(world) < m.to) continue;
      g.master.push(m.id);
      const paid = Evo.profile && Evo.profile.unlock('mz_' + m.id, m.mauri);
      say(world, 'Master Zookeeper: ' + m.text + (paid ? '. +' + m.mauri + ' Mauri' : '.'), 'good');
      if (isMaster(g) && Evo.achievements) Evo.achievements.grant(world, 'master');
    }
    g.cscore = score(world);
    if (g.endless) {
      g.escore = endlessScore(world);
      g.ebest = Evo.goals.best('endless', g.escore);
    }
  }

  // the next Master Zookeeper steps for the goals panel
  function lines(world, g) {
    const out = MASTER.filter(m => g.master.indexOf(m.id) < 0).slice(0, 3).map(m => ({ text: m.text + ' (' + Math.min(m.to, m.val(world)) + ' / ' + m.to + ') +' + m.mauri + ' Mauri', done: false }));
    if (!out.length) out.push({ text: 'Master Zookeeper! Found a sanctuary or keep going in endless mode.', done: true });
    return out;
  }

  // ---------- release programme ----------
  function release(world, id) {
    const eco = world.eco, g = goal(world), sp = Evo.species[id];
    if (!eco || !g) return { ok: false, reason: 'Releases happen from the zoo' };
    if (!sp || !native(id) || sp.aquatic) return { ok: false, reason: 'Only native land and air animals can be released' };
    const i = eco.inv.findIndex(it => it.kind === 'animal' && it.id === id);
    if (i < 0) return { ok: false, reason: 'None in your inventory' };
    eco.inv.splice(i, 1);
    g.rel = (g.rel || 0) + 1;
    let mauri = 0;
    if (Evo.profile) { Evo.profile.release(id); if (Evo.profile.unlock('rel_' + id, 3)) mauri = 3; }
    return { ok: true, name: sp.name, mauri };
  }
  // free play: animals you released from the zoo are waiting in the wild forest
  function seedWild(world) {
    if (!Evo.profile) return 0;
    let n = 0;
    const rel = Evo.profile.released();
    for (const id in rel) {
      const sp = Evo.species[id];
      if (!sp || sp.aquatic) continue;
      for (let i = 0; i < Math.min(WILD_PER_SPECIES, rel[id]); i++) {
        const p = world.map.randomLandPoint();
        if (world.spawn(id, p.x, p.y, { adult: true })) n++;
      }
    }
    if (n) say(world, n + ' animals released from your zoo are living wild here.', 'good');
    return n;
  }

  // ---------- endless mode ----------
  function startEndless(world) {
    const g = goal(world);
    if (!g || !g.complete) return { ok: false, reason: 'Finish the zoo first' };
    if (g.endless) return { ok: false, reason: 'Already in endless mode' };
    g.endless = true; g.endlessT0 = world.time;
    say(world, 'Endless mode: disasters grow worse every year. Beat your best score.', 'warn');
    return { ok: true };
  }
  const endlessYears = world => { const g = goal(world); return g && g.endless ? Math.max(0, (world.time - g.endlessT0) / yearLen(world)) : 0; };
  const disasterScale = world => Math.min(SCALE_MAX, 1 + SCALE_PER_YEAR * endlessYears(world));
  const eventScale = world => 1 + EVENT_PER_YEAR * Math.min(20, endlessYears(world));
  const endlessScore = world => Math.floor(score(world) + world.eco.earned / 100 + endlessYears(world) * 50);

  // ---------- sanctuary prestige ----------
  function canPrestige(world) {
    const g = goal(world);
    if (!g || !g.complete) return { ok: false, reason: 'Complete the zoo first' };
    if (!isMaster(g)) return { ok: false, reason: 'Become a Master Zookeeper first' };
    if (!Evo.profile) return { ok: false, reason: 'No profile' };
    if (Evo.profile.prestigeLevel() >= Evo.profile.PRESTIGE_MAX) return { ok: false, reason: 'Your sanctuary is already at its highest level' };
    return { ok: true };
  }
  // found a sanctuary: a permanent perk now and a Mauri gift; the caller starts a fresh zoo
  function prestige(world) {
    const c = canPrestige(world);
    if (!c.ok) return c;
    const gain = Math.max(10, Math.floor(score(world) / 50));
    Evo.profile.prestigeUp(); Evo.profile.earn(gain);
    return { ok: true, level: Evo.profile.prestigeLevel(), gain };
  }

  Evo.endgame = { RARE_IDS, MASTER, goal, score, tick, lines, isMaster, release, seedWild, startEndless, endlessYears, disasterScale, eventScale, endlessScore, canPrestige, prestige };
})(typeof window !== 'undefined' ? window : globalThis);
