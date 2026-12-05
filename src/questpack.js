/* The built-in quest pack: extra species rescues, new kinds of objective, the "Rescue of the Forest" campaign and the daily challenge.
   Every quest here is a plain spec (see quests.js) compiled into a normal scenario, so it saves, scores and pays Mauri like the originals. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});
  const WARY = ['stoat', 'ferret', 'weasel', 'feral_cat'];
  const ALLPESTS = { stoat: 3, ferret: 1, weasel: 2, feral_cat: 2, ship_rat: 6, house_mouse: 4 };

  // a threatened species: grow it, then keep a few alive for a year
  const rescue = (id, sp, mauri, name, desc, start, target, pests, drops) => ({
    id, group: 'rescue', mauri,
    spec: { name, desc, start: { animals: { [sp]: start }, pests }, goals: [{ type: 'reach', id: sp, n: target }, { type: 'keep', id: sp, min: 6 }], fails: [{ type: 'extinct', id: sp }], hold: 1, drops: drops || 4, noInvade: false },
  });
  const RESCUES = [
    rescue('q_kea', 'kea', 35, 'Kea Mountain Mischief', 'Kea are clever and curious, and the only alpine parrot in the world. Possums and stoats raid their nests. Grow the flock to 24, then keep at least 6 alive for a year.', 10, 24, { stoat: 2, brushtail_possum: 3, ship_rat: 4, feral_cat: 1 }),
    rescue('q_kaka', 'kaka', 35, 'Kākā in the Canopy', 'Kākā nest in hollow trees, where possums and stoats can reach the chicks. Raise 24 kākā, then keep at least 6 alive for a year.', 10, 24, { stoat: 2, brushtail_possum: 4, ship_rat: 5 }),
    rescue('q_hihi', 'hihi', 35, 'Hihi Return', 'The hihi (stitchbird) nests in holes and is easy prey for rats and stoats. Raise 24 hihi, then keep at least 6 alive for a year.', 12, 24, { ship_rat: 6, stoat: 2, feral_cat: 2, house_mouse: 3 }),
    rescue('q_falcon', 'nz_falcon', 40, 'Kārearea Takes Flight', 'The kārearea, our native falcon, is fast but rare. Cats, ferrets and hedgehogs rob nests on the ground. Grow the flock to 14 and keep at least 6 for a year.', 6, 14, { feral_cat: 2, ferret: 2, stoat: 2, european_hedgehog: 4 }),
    rescue('q_tuatara', 'tuatara', 40, 'Tuatara Survivors', 'Tuatara breed very slowly, and rats eat their eggs and young. Grow them to 18 and keep at least 6 alive for a year.', 10, 18, { ship_rat: 8, house_mouse: 4, feral_cat: 1 }),
    rescue('q_lsk', 'little_spotted_kiwi', 35, 'Little Spotted Kiwi', 'The little spotted kiwi is the smallest kiwi and was almost lost to stoats and cats. Grow them to 20 and keep at least 6 for a year.', 10, 20, { stoat: 3, feral_cat: 2, ferret: 1, ship_rat: 4 }),
    rescue('q_bat', 'long_tailed_bat', 40, 'Pekapeka Night Flight', 'Our long-tailed bats roost in old trees and hunt at night. Possums, rats and stoats take them in their roosts. Grow the colony to 24 and keep at least 6 alive for a year.', 12, 24, { brushtail_possum: 3, stoat: 2, ship_rat: 5, feral_cat: 1 }),
    rescue('q_gecko', 'jewelled_gecko', 40, 'Jewelled Gecko Rescue', 'Jewelled geckos are bright green and shy. Mice, rats and hedgehogs hunt lizards in the leaf litter. Grow them to 24 and keep at least 6 for a year.', 12, 24, { ship_rat: 6, house_mouse: 6, brushtail_possum: 2, european_hedgehog: 2 }),
  ];

  const CHALLENGES = [
    { id: 'q_play_kiwi', group: 'challenge', mauri: 30, spec: { name: 'Be a Kiwi', desc: 'You are a brown kiwi. Grow up, find food and water, call a mate and raise a chick, while stoats and cats prowl the forest floor. If you die, play on as your chick.', start: { animals: { brown_kiwi: 6 }, pests: { stoat: 2, feral_cat: 1, ship_rat: 3 } }, player: { id: 'brown_kiwi', heir: true }, goals: [{ type: 'mature' }, { type: 'meals', n: 12 }, { type: 'kids', n: 1 }], fails: [], hold: 0, drops: 0, noInvade: true } },
    { id: 'q_play_kea', group: 'challenge', mauri: 35, spec: { name: 'Be a Kea', desc: 'You are a kea in the high country. Eat 25 meals and raise two chicks of your own. There is only one of you: if you die with no young, the quest is lost.', start: { animals: { kea: 8 }, pests: { stoat: 2, brushtail_possum: 3 } }, player: { id: 'kea', heir: false }, goals: [{ type: 'meals', n: 25 }, { type: 'kids', n: 2 }], fails: [], hold: 0, drops: 0, noInvade: true } },
    { id: 'q_race_weka', group: 'challenge', mauri: 25, spec: { name: 'Weka Sprint', kind: 'race', desc: 'You are a weka, and weka are cheeky and quick. Touch all five checkpoints in order, faster than two rivals. Hold Shift to sprint, but it tires you out.', player: { id: 'weka' }, course: { n: 5, rivals: 2 }, goals: [{ type: 'course' }], fails: [{ type: 'timer', secs: 240 }] } },
    { id: 'q_race_pukeko', group: 'challenge', mauri: 35, spec: { name: 'Pūkeko Grand Prix', kind: 'race', desc: 'Six checkpoints and four rival pūkeko, all on the same wide course. Pick your line, save your sprint for the long legs, and be first home.', player: { id: 'pukeko' }, course: { n: 6, rivals: 4 }, goals: [{ type: 'course' }], fails: [{ type: 'timer', secs: 300 }] } },
    { id: 'q_maze_weka', group: 'challenge', mauri: 25, spec: { name: 'Weka Maze', kind: 'maze', desc: 'Walls of water have been dug around you and you cannot cross them. Find the way out through the maze before time runs out.', player: { id: 'weka' }, course: { size: 1 }, goals: [{ type: 'course' }], fails: [{ type: 'timer', secs: 240 }] } },
    { id: 'q_maze_kakapo', group: 'challenge', mauri: 40, spec: { name: 'Kākāpō Labyrinth', kind: 'maze', desc: 'A big maze with many dead ends, and the clock is running. A kākāpō is a slow walker, so do not waste steps.', player: { id: 'kakapo' }, course: { size: 3 }, goals: [{ type: 'course' }], fails: [{ type: 'timer', secs: 600 }] } },
    { id: 'q_vs_stoats', group: 'challenge', mauri: 40, spec: { name: 'Natives vs Stoats', kind: 'versus', base: false, desc: 'A few stoats and rats against your natives. Use your traps to get the natives to outnumber the pests 3 to 1, and keep it that way for a year.', start: { animals: { weka: 20, kakapo: 8, brown_kiwi: 8 }, pests: { stoat: 2, ship_rat: 4 } }, goals: [{ type: 'outnumber', ratio: 3 }], fails: [{ type: 'pestsAbove', n: 150 }], hold: 1, drops: 3, noInvade: true, traps: { trap: 10, bait: 4 } } },
    { id: 'q_vs_invade', group: 'challenge', mauri: 45, spec: { name: 'Stoat Takeover', kind: 'versus', base: false, desc: 'Play as a stoat. Hunt the natives until the pests outnumber them 2 to 1 and hold that for a year. If every pest is wiped out, you lose.', start: { animals: { weka: 12, kakapo: 6, pukeko: 8 }, pests: { stoat: 4, ship_rat: 6 } }, player: { id: 'stoat', heir: true }, goals: [{ type: 'overrun', ratio: 2 }], fails: [{ type: 'pestsGone' }], hold: 1, drops: 0, noInvade: true } },
    { id: 'q_trapline', group: 'challenge', mauri: 40, spec: { name: 'Trap Line', desc: 'Stoats, ferrets, weasels, cats and rats are too quick to catch by hand. Use your traps and bait stations to catch 25 pests while the natives hold on.', start: { animals: {}, pests: ALLPESTS }, goals: [{ type: 'trapKills', n: 25 }, { type: 'nativeCommon', frac: 0.4 }], fails: [{ type: 'collapse', frac: 0.25 }], hold: 0, drops: 0, noInvade: true, traps: { trap: 12, bait: 6 }, noHand: [...WARY, 'ship_rat', 'house_mouse'] } },
    { id: 'q_no1080', group: 'challenge', mauri: 45, spec: { name: 'No 1080', desc: 'Some people will not accept poison drops. Knock the pests down to 6 or fewer, with traps and your own hands only, and keep the native species common.', start: { animals: {}, pests: { stoat: 2, ship_rat: 6, brushtail_possum: 5, house_mouse: 3, european_hedgehog: 2 } }, goals: [{ type: 'pestsBelow', n: 6 }, { type: 'nativeCommon', frac: 0.4 }, { type: 'noDrops' }], fails: [{ type: 'collapse', frac: 0.25 }], hold: 0, drops: 3, noInvade: true } },
    { id: 'q_boombust', group: 'challenge', mauri: 45, spec: { name: 'Boom and Bust', desc: 'A heavy seed year means rats and stoats boom. Hold the natives at 45% common for a whole year while the pests swarm.', start: { animals: {}, pests: { ship_rat: 14, house_mouse: 10, stoat: 5, feral_cat: 2, brushtail_possum: 4 } }, goals: [{ type: 'nativeCommon', frac: 0.45 }], fails: [{ type: 'collapse', frac: 0.25 }], hold: 1, drops: 5, noInvade: false } },
    { id: 'q_stormseason', group: 'challenge', mauri: 45, spec: { name: 'Storm Season', desc: 'Storms, fires and droughts come at you three times as often. Keep kererū alive and the native species common for two years.', start: { animals: { kereru: 14 }, pests: {} }, goals: [{ type: 'keep', id: 'kereru', min: 6 }, { type: 'nativeCommon', frac: 0.4 }], fails: [{ type: 'extinct', id: 'kereru' }, { type: 'collapse', frac: 0.2 }], hold: 2, drops: 2, noInvade: true, eventBoost: 3 } },
    { id: 'q_restore', group: 'challenge', mauri: 50, spec: { name: 'Restore the Forest', desc: 'The forest is badly run down and pests are everywhere. Bring 60% of the native species back to common numbers and hold them there for two years.', start: { animals: {}, pests: { ship_rat: 8, stoat: 3, brushtail_possum: 6, feral_cat: 2, house_mouse: 4, european_hedgehog: 3 } }, goals: [{ type: 'nativeCommon', frac: 0.6 }], fails: [{ type: 'collapse', frac: 0.25 }], hold: 2, drops: 4, noInvade: false } },
    { id: 'q_speedrun', group: 'challenge', mauri: 40, spec: { name: 'Speed Run', desc: 'The funding runs out in two years. Grow kākāpō to 14 before it does, with only two 1080 drops to help.', start: { animals: { kakapo: 8 }, pests: { stoat: 2, ship_rat: 4, feral_cat: 1 } }, goals: [{ type: 'reach', id: 'kakapo', n: 14 }], fails: [{ type: 'extinct', id: 'kakapo' }, { type: 'timeLimit', years: 2 }], hold: 0, drops: 2, noInvade: false } },
  ];

  // the campaign: win each stage to unlock the next
  const CAMPAIGN_NAME = 'Rescue of the Forest';
  const camp = (n, mauri, spec, outro) => ({ id: 'camp' + n, group: 'campaign', stage: n, mauri, spec: Object.assign({ start: { animals: {}, pests: {} }, fails: [], hold: 0, noInvade: false }, spec), outro });
  const CAMPAIGN = [
    camp(1, 30, { name: 'Stage 1: First Light', desc: 'A valley goes quiet at dawn. Brown kiwi still live here, but rats and stoats have found them. Grow the kiwi to 16 and keep them safe for six months.', start: { animals: { brown_kiwi: 10 }, pests: { ship_rat: 3, stoat: 1 } }, goals: [{ type: 'reach', id: 'brown_kiwi', n: 16 }, { type: 'keep', id: 'brown_kiwi', min: 6 }], fails: [{ type: 'extinct', id: 'brown_kiwi' }], hold: 0.5, drops: 5 }, 'Kiwi call in the valley again. The community asks you to help the birds of the canopy next.'),
    camp(2, 35, { name: 'Stage 2: Song in the Canopy', desc: 'The valley kōkako have not sung for years. Possums strip their food and rats take the eggs. Grow the kōkako to 24 and keep them for a year.', start: { animals: { kokako: 10 }, pests: { ship_rat: 5, brushtail_possum: 3, stoat: 2 } }, goals: [{ type: 'reach', id: 'kokako', n: 24 }, { type: 'keep', id: 'kokako', min: 6 }], fails: [{ type: 'extinct', id: 'kokako' }], hold: 1, drops: 4 }, 'The dawn chorus is back. Neighbours want to help, but the pests are quicker than any one person.'),
    camp(3, 40, { name: 'Stage 3: The Trap Line', desc: 'Volunteers lay a trap line across the ridge. Stoats and cats are too quick to catch by hand, so use traps and bait to catch 20 pests, with no 1080.', start: { animals: {}, pests: ALLPESTS }, goals: [{ type: 'trapKills', n: 20 }, { type: 'nativeCommon', frac: 0.4 }], fails: [{ type: 'collapse', frac: 0.25 }], drops: 0, noInvade: true, traps: { trap: 12, bait: 6 }, noHand: [...WARY, 'ship_rat', 'house_mouse'] }, 'The trap line works. Then the forecast turns bad.'),
    camp(4, 45, { name: 'Stage 4: Storm Front', desc: 'A run of storms and fires is coming. Keep 45% of the native species common for a whole year while the weather does its worst.', goals: [{ type: 'nativeCommon', frac: 0.45 }], fails: [{ type: 'collapse', frac: 0.25 }], hold: 1, drops: 2, noInvade: true, eventBoost: 2.5 }, 'The forest weathered it. Now for the bird everyone is afraid to lose.'),
    camp(5, 50, { name: 'Stage 5: The Last Kākāpō', desc: 'Kākāpō are down to a handful, and the pests have not been cleared. Grow them to 16 and keep at least 6 for a year, with only two drops.', start: { animals: { kakapo: 8 }, pests: { stoat: 3, ship_rat: 6, feral_cat: 2, brushtail_possum: 3 } }, goals: [{ type: 'reach', id: 'kakapo', n: 16 }, { type: 'keep', id: 'kakapo', min: 6 }], fails: [{ type: 'extinct', id: 'kakapo' }], hold: 1, drops: 2 }, 'The kākāpō boom again. One job is left: finish what began at dawn.'),
    camp(6, 70, { name: 'Stage 6: Predator Free', desc: 'Make the valley predator free. Wipe out every pest and keep at least 40% of the native species common. No more pests will arrive.', start: { animals: {}, pests: { stoat: 4, ferret: 2, weasel: 2, feral_cat: 3, ship_rat: 8, norway_rat: 4, brushtail_possum: 6, house_mouse: 4, european_hedgehog: 3 } }, goals: [{ type: 'pestsBelow', n: 0 }, { type: 'nativeCommon', frac: 0.4 }], fails: [{ type: 'collapse', frac: 0.25 }], drops: 5, noInvade: true }, 'The valley is predator free. The kiwi, kōkako and kākāpō are yours to guard. Rescue of the Forest is complete.'),
  ];

  // ---------- the daily challenge: the same quest for everyone on a given date; Monday's is the harder weekly one ----------
  const localDate = d => { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const seeded = str => { let h = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; };
  const FOCUS = ['kakapo', 'kokako', 'takahe', 'saddleback', 'whio', 'kea', 'kaka', 'hihi', 'nz_falcon', 'tuatara', 'little_spotted_kiwi', 'long_tailed_bat', 'jewelled_gecko', 'brown_kiwi', 'hamiltons_frog', 'otago_skink', 'pateke', 'black_stilt', 'kereru', 'robin'];
  const PEST_POOL = ['stoat', 'ferret', 'weasel', 'feral_cat', 'ship_rat', 'norway_rat', 'house_mouse', 'brushtail_possum', 'european_hedgehog', 'feral_dog', 'german_wasp', 'australian_magpie'];

  function dailySpec(date) {
    const r = seeded('evo-daily-' + date), pick = a => a[Math.floor(r() * a.length)], int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
    const weekly = new Date(date + 'T12:00:00').getDay() === 1, sp = pick(FOCUS), start = int(8, 12), pests = {};
    const pool = PEST_POOL.slice();
    for (let i = 0, k = weekly ? 5 : 3; i < k; i++) pests[pool.splice(Math.floor(r() * pool.length), 1)[0]] = Math.round(int(2, 6) * (weekly ? 1.5 : 1));
    const goals = [{ type: 'reach', id: sp, n: start + int(6, 12) + (weekly ? 4 : 0) }, { type: 'keep', id: sp, min: 6 }];
    const fails = [{ type: 'extinct', id: sp }];
    if (r() < 0.35) goals.push({ type: 'trapKills', n: weekly ? 20 : 10 });
    else if (r() < 0.3) goals.push({ type: 'noDrops' });
    if (weekly) fails.push({ type: 'timeLimit', years: 4 });
    const name = (weekly ? 'Weekly Challenge: ' : 'Daily Challenge: ') + Evo.species[sp].name;
    return { name, desc: '', start: { animals: { [sp]: start }, pests }, goals, fails, hold: weekly ? 1.5 : 1, drops: weekly ? 1 : int(2, 4), noInvade: r() < 0.5, eventBoost: pick(weekly ? [2, 2.5] : [1, 1.5, 2]) };
  }
  function daily(date) {
    date = date || localDate();
    const v = Evo.quests.validate(dailySpec(date));
    const id = 'daily_' + date;
    return { id, date, spec: v.spec, weekly: /^Weekly/.test(v.spec.name), name: v.spec.name, done: Evo.profile.questDone(id), streak: Evo.profile.dailyStreak() };
  }
  function registerDaily(date) {
    const d = daily(date);
    if (!Evo.goals.SCENARIOS[d.id]) { const sc = Evo.quests.compile(d.spec); sc.daily = true; Evo.goals.SCENARIOS[d.id] = sc; }
    return d;
  }

  // ---------- registering the pack ----------
  const ALL = RESCUES.concat(CHALLENGES, CAMPAIGN), byId = {};
  for (const e of ALL) byId[e.id] = e;
  function registerAll() {
    for (const e of ALL) {
      const v = Evo.quests.validate(e.spec);
      if (!v.ok) throw new Error('questpack: bad spec ' + e.id + ' ' + v.errors.join(' '));
      const sc = Evo.quests.compile(v.spec);
      sc.custom = false; sc.pack = e.group; sc.stage = e.stage || 0;
      Evo.goals.SCENARIOS[e.id] = sc;
      if (Evo.profile) Evo.profile.BASE[e.id] = e.mauri;
    }
  }

  const wins = id => (Evo.profile ? Evo.profile.get().wins[id] || 0 : 0);
  const unlocked = n => n <= 1 || wins('camp' + (n - 1)) > 0;
  const campaignDone = () => wins('camp' + CAMPAIGN.length) > 0;
  const nextStage = () => { for (let n = 1; n <= CAMPAIGN.length; n++) if (!wins('camp' + n)) return n; return 0; };

  // called by goals.finish after a win has been paid
  function won(world, g) {
    const e = byId[g.id];
    if (e && e.outro) Evo.events.say(world, e.outro, 'good');
    if (e && e.stage && e.stage < CAMPAIGN.length) Evo.events.say(world, 'Next: ' + CAMPAIGN[e.stage].spec.name + ' is now unlocked.', 'info');
    if (/^daily_/.test(g.id) && Evo.profile) {
      const n = Evo.profile.dailyWin(g.id.slice(6));
      Evo.events.say(world, 'Daily challenge streak: ' + n + (n === 1 ? ' day' : ' days') + '.', 'good');
    }
  }

  Evo.questpack = { RESCUES, CHALLENGES, CAMPAIGN, CAMPAIGN_NAME, ALL, registerAll, unlocked, campaignDone, nextStage, daily, registerDaily, dailySpec, localDate, won };
  registerAll();
})(typeof window !== 'undefined' ? window : globalThis);
