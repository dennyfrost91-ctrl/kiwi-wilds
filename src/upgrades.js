/* Upgrades and achievements.
   Upgrades: in the zoo they are bought with money (world.env.upgrades {id: true}); in scenarios and free play the vet clinic
   and fire breaks are Sanctuary Shop perks. Achievements are permanent (kept in the Mauri profile) and each pays a little Mauri. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});

  const UPGRADES = {
    vet: { name: 'Vet clinic', cost: 2000, perk: 'up_vet', desc: 'Disease outbreaks kill far fewer animals.' },
    firebreaks: { name: 'Fire breaks', cost: 1200, perk: 'up_fire', desc: 'Fires burn out much smaller.' },
    visitor: { name: 'Visitor centre', cost: 3000, zooOnly: true, desc: 'Visitors spend 15% more.' },
  };
  const DISEASE_MULT = 0.4, FIRE_MULT = 0.6, VISITOR_MULT = 1.15;

  const owned = world => (world.env.upgrades || (world.env.upgrades = {}));
  function has(world, id) {
    const u = UPGRADES[id];
    if (!u) return false;
    if (world.eco) return !!owned(world)[id];
    return !u.zooOnly && !!(Evo.profile && Evo.profile.owns(u.perk));
  }
  function buy(world, id) {
    const u = UPGRADES[id], eco = world.eco;
    if (!u) return { ok: false, reason: 'Unknown upgrade' };
    if (!eco || !eco.started) return { ok: false, reason: 'Upgrades are bought in the zoo' };
    if (has(world, id)) return { ok: false, reason: 'You already have the ' + u.name.toLowerCase() };
    if (eco.money < u.cost) return { ok: false, reason: 'The ' + u.name.toLowerCase() + ' costs $' + u.cost };
    eco.money -= u.cost; eco.spent += u.cost; owned(world)[id] = true;
    Evo.events.say(world, 'Built: ' + u.name + '.', 'good');
    return { ok: true };
  }
  const diseaseMult = world => (has(world, 'vet') ? DISEASE_MULT : 1);
  const fireMult = world => (has(world, 'firebreaks') ? FIRE_MULT : 1);
  const incomeMult = world => (has(world, 'visitor') ? VISITOR_MULT : 1);

  // ---------- achievements ----------
  const yearLen = world => 4 * Math.max(10, world.p.seasonLength || 240);
  const zoo = world => !!(world.eco && world.eco.started);
  const ACH = [
    { id: 'first_win', name: 'Kaitiaki', desc: 'Win a scenario.', mauri: 10, check: () => Object.keys(Evo.profile.get().wins).length > 0 },
    { id: 'ten_species', name: 'Full bush', desc: 'Have 10 different species alive at once.', mauri: 10, check: w => new Set(w.animals.filter(a => !a.dead && !a.isEgg).map(a => a.sp.id)).size >= 10 },
    { id: 'trap_master', name: 'Pest Controller', desc: 'Catch 100 pests with traps and bait.', mauri: 15, check: w => (w.env.trapKills || 0) >= 100 },
    { id: 'quest_maker', name: 'Quest Maker', desc: 'Play a quest you made in the Quest Creator.', mauri: 5, check: w => !!(w.goal && w.goal.spec && /^c_/.test(w.goal.id)) },
    { id: 'campaign_done', name: 'Rescue of the Forest', desc: 'Finish every stage of the campaign.', mauri: 25, check: () => !!(Evo.questpack && Evo.questpack.campaignDone()) },
    { id: 'daily_streak', name: 'Daily Kaitiaki', desc: 'Win the daily challenge three days in a row.', mauri: 15, check: () => Evo.profile.dailyStreak() >= 3 },
    { id: 'trapper', name: 'Trapper', desc: 'Catch 25 pests with traps and bait.', mauri: 10, check: w => (w.env.trapKills || 0) >= 25 },
    { id: 'ranger', name: 'Ranger on the team', desc: 'Hire a ranger.', mauri: 5, check: w => !!w.env.ranger },
    { id: 'profit', name: 'In the black', desc: 'Run your zoo for a year and earn back everything you spent.', mauri: 15, check: w => zoo(w) && w.time >= yearLen(w) && w.eco.earned > w.eco.spent },
    { id: 'big_zoo', name: 'Sprawling zoo', desc: 'Own four enclosures.', mauri: 10, check: w => zoo(w) && Evo.economy.enclosureCount(w) >= 4 },
    { id: 'upgraded', name: 'Fully fitted', desc: 'Build every zoo upgrade.', mauri: 15, check: w => zoo(w) && Object.keys(UPGRADES).every(id => has(w, id)) },
    { id: 'no_seize', name: 'Clean books', desc: 'Run a zoo for three years without the debt collectors taking an animal.', mauri: 15, check: w => zoo(w) && w.time >= 3 * yearLen(w) && !w.eco.seized && w.eco.money >= 0 },
    { id: 'zoo_complete', name: 'Zoo complete', desc: 'Finish every goal on the zoo ladder.', mauri: 25, event: true },
    { id: 'master', name: 'Master Zookeeper', desc: 'Finish the Master Zookeeper ladder.', mauri: 30, event: true },
    { id: 'rainbow', name: 'Rainbow Kiwis', desc: 'Wear a special skin on every kind of kiwi at once.', mauri: 20, check: () => Evo.profile.rainbow() },
    { id: 'storm_black', name: 'Weathered it', desc: 'Pay for a storm and still be in the black.', mauri: 10, event: true },
  ];
  const achById = {};
  for (const a of ACH) achById[a.id] = a;

  const done = id => !!(Evo.profile && Evo.profile.achieved(id));
  function grant(world, id) {
    const a = achById[id];
    if (!a || !Evo.profile || !Evo.profile.unlock(id, a.mauri)) return false;
    if (world && Evo.events) Evo.events.say(world, 'Achievement: ' + a.name + ' (+' + a.mauri + ' Mauri)', 'good');
    return true;
  }
  function check(world) {
    if (!Evo.profile) return;
    for (const a of ACH) if (a.check && !done(a.id) && a.check(world)) grant(world, a.id);
  }
  function tick(world, dt) {
    const env = world.env;
    env.achIn = (env.achIn || 0) - dt;
    if (env.achIn > 0) return;
    env.achIn = 2;
    check(world);
  }

  Evo.upgrades = { UPGRADES, DISEASE_MULT, FIRE_MULT, VISITOR_MULT, has, buy, diseaseMult, fireMult, incomeMult };
  Evo.achievements = { LIST: ACH, done, grant, check, tick };
})(typeof window !== 'undefined' ? window : globalThis);
