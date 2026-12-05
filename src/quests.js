/* Quests as data. A quest "spec" is plain JSON (so it saves, shares and validates); compile() turns it into a normal scenario for Evo.goals.
   spec = { v:1, name, desc, base, start:{animals:{id:n}, pests:{id:n}}, goals:[{type,...}], fails:[{type,...}], hold, drops, noInvade, eventBoost, traps, noHand:[ids] }
   Custom quests live in localStorage (evo.quests) and are shared as copy-paste codes (EVQ1:...). */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});
  const KEY = 'evo.quests', CODE = 'EVQ1:', MAX_LIB = 30, MAX_CODE = 8000;
  const L = { name: 40, desc: 240, count: 60, years: 10, goals: 8, fails: 6 };

  const clampInt = (v, lo, hi, d) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
  const clampNum = (v, lo, hi, d) => { v = Number(v); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
  const text = (v, n) => String(v == null ? '' : v).replace(/[<>&"]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }

  // 'kakapo' = one species; 'g:kiwi' = every species of that group
  function ids(t) {
    if (typeof t !== 'string') return [];
    if (t.slice(0, 2) === 'g:') return Evo.speciesIds.filter(id => (Evo.species[id].group === t.slice(2) || Evo.species[id].family === t.slice(2)));
    return Evo.species[t] ? [t] : [];
  }
  function nameOf(t) {
    if (typeof t === 'string' && t.slice(0, 2) === 'g:') { const g = Evo.groups && Evo.groups.find(x => x.id === t.slice(2)); return g ? g.name : t.slice(2); }
    return Evo.species[t] ? Evo.species[t].name : String(t);
  }
  const countOf = (c, t) => ids(t).reduce((n, id) => n + (c[id] || 0), 0);

  // each type: sp = needs a species/group, num = { param: [min, max, default] }
  const GOAL_TYPES = {
    reach: { sp: true, num: { n: [1, 300, 10] }, label: 'Grow a species to a target number' },
    keep: { sp: true, num: { min: [1, 300, 5] }, label: 'Keep at least this many alive' },
    pestsBelow: { num: { n: [0, 200, 0] }, label: 'Get pests down to a number (0 = wipe them out)' },
    nativeCommon: { num: { frac: [0.1, 0.9, 0.45] }, label: 'Keep a share of native species common' },
    trapKills: { num: { n: [1, 500, 20] }, label: 'Catch pests with traps and bait' },
    noDrops: { num: {}, label: 'Win without using a 1080 drop' },
    survive: { num: { years: [0.25, L.years, 2] }, label: 'Survive for a number of years' },
    meals: { player: true, num: { n: [1, 300, 5] }, label: 'You eat a number of meals' },
    kids: { player: true, num: { n: [1, 60, 2] }, label: 'You have young of your own' },
    kills: { player: true, num: { n: [1, 100, 3] }, label: 'You catch prey' },
    mature: { player: true, num: {}, label: 'You grow up to an adult' },
    course: { player: true, num: {}, label: 'You reach every checkpoint, or the maze exit' },
    outnumber: { num: { ratio: [1, 10, 2] }, label: 'Natives outnumber pests by a number of times' },
    overrun: { num: { ratio: [1, 10, 2] }, label: 'Pests outnumber natives by a number of times' },
    diversity: { num: { n: [1, 100, 10] }, label: 'Have a number of native species alive and common' },
    refuge: { num: { n: [1, 40, 3] }, label: 'Have a number of finished homes standing' },
  };
  const FAIL_TYPES = {
    extinct: { sp: true, num: {}, label: 'Lose if a species dies out' },
    collapse: { num: { frac: [0.1, 0.9, 0.25] }, label: 'Lose if native species collapse' },
    timeLimit: { num: { years: [0.25, L.years, 5] }, label: 'Lose if time runs out' },
    pestsAbove: { num: { n: [1, 400, 80] }, label: 'Lose if pests overrun the forest' },
    pestsGone: { num: {}, label: 'Lose if every pest is wiped out' },
    timer: { num: { secs: [20, 1800, 120] }, label: 'Lose if the race clock runs out (seconds)' },
  };
  const KINDS = ['eco', 'race', 'maze', 'versus'], COURSE = k => k === 'race' || k === 'maze';

  // quest themes: each builds a raw spec from { animal, pests:[ids], level 1-5 }; harder level = bigger numbers
  const pestMap = (p, n) => { const o = {}; p.forEach((id, i) => { o[id] = Math.max(1, Math.round(n / p.length) + (i ? 0 : n % p.length)); }); return o; };
  const THEMES = [
    { id: 'hide', name: 'Hide and seek', make: (s, p, L) => ({ player: { id: s, heir: false }, base: false, start: { animals: { [s]: 2 }, pests: pestMap(p, 1 + L * 2) }, goals: [{ type: 'survive', years: 0.5 + L * 0.5 }], fails: [{ type: 'pestsAbove', n: 25 + L * 15 }], noInvade: true }) },
    { id: 'chase', name: 'Predator chase', make: (s, p, L) => ({ player: { id: s, heir: L < 4 }, base: true, start: { animals: { [s]: 4 }, pests: pestMap(p, 2 + L * 2) }, goals: [{ type: 'kills', n: 1 + L * 2 }], fails: [] }) },
    { id: 'egg', name: 'Egg run', make: (s, p, L) => ({ kind: 'race', player: { id: s }, course: { n: 2, rivals: 0, carry: true, hunters: 1 + L }, goals: [{ type: 'course' }], fails: [{ type: 'timer', secs: Math.max(90, 240 - L * 25) }] }) },
    { id: 'collect', name: 'Native comeback', make: (s, p, L) => ({ base: true, start: { animals: { [s]: 4 }, pests: pestMap(p, 2 + L * 2) }, goals: [{ type: 'nativeCommon', frac: Math.min(0.9, 0.3 + L * 0.08) }], hold: 1, fails: [{ type: 'pestsAbove', n: 40 + L * 20 }] }) },
    { id: 'rescue', name: 'Rescue mission', make: (s, p, L) => ({ base: true, start: { animals: { [s]: 3 }, pests: pestMap(p, 3 + L * 3) }, goals: [{ type: 'reach', id: s, n: 6 + L * 3 }], fails: [{ type: 'extinct', id: s }, { type: 'pestsAbove', n: 30 + L * 25 }] }) },
    { id: 'storm', name: 'Survive the storm', make: (s, p, L) => ({ base: true, start: { animals: { [s]: 8 }, pests: pestMap(p, 2 + L) }, goals: [{ type: 'outnumber', ratio: 1 + L * 0.5 }], hold: 1 + L * 0.25, fails: [{ type: 'extinct', id: s }], eventBoost: Math.min(4, 1 + L * 0.6), noInvade: true }) },
    { id: 'purge', name: 'Pest purge', make: (s, p, L) => ({ base: true, start: { animals: { [s]: 6 }, pests: pestMap(p, 4 + L * 5) }, goals: [{ type: 'trapKills', n: 3 + L * 4 }, { type: 'noDrops' }], fails: [{ type: 'extinct', id: s }, { type: 'timeLimit', years: 7 - Math.floor(L / 2) }], noInvade: true }) },
    { id: 'migration', name: 'Migration', make: (s, p, L) => ({ kind: 'race', player: { id: s }, course: { n: 2 + L, rivals: 0 }, goals: [{ type: 'course' }], fails: [{ type: 'timer', secs: Math.max(60, 210 - L * 25) }] }) },
    { id: 'refuge', name: 'Build a refuge', make: (s, p, L) => ({ base: false, start: { animals: { [s]: 8 }, pests: pestMap(p, 1 + L) }, goals: [{ type: 'refuge', n: 1 + L }, { type: 'survive', years: 1 + L * 0.5 }], fails: [{ type: 'pestsAbove', n: 30 + L * 20 }], noInvade: true }) },
    { id: 'boom', name: 'Breeding boom', make: (s, p, L) => ({ base: true, start: { animals: { [s]: 2 }, pests: {} }, goals: [{ type: 'reach', id: s, n: 12 + L * 10 }], fails: [{ type: 'timeLimit', years: 5 - Math.floor(L / 2) }] }) },
    { id: 'biodiversity', name: 'Biodiversity', make: (s, p, L) => ({ base: true, start: { animals: { [s]: 6 }, pests: pestMap(p, 2 + L * 3) }, goals: [{ type: 'diversity', n: 4 + L * 2 }, { type: 'trapKills', n: 2 + L * 3 }], hold: 1, fails: [{ type: 'timeLimit', years: 9 - L }] }) },
    { id: 'escort', name: 'Escort', make: (s, p, L) => ({ player: { id: s, heir: false }, base: true, start: { animals: { [s]: 2 + L }, pests: pestMap(p, 2 + L * 2) }, goals: [{ type: 'kids', n: 1 }, { type: 'keep', id: s, min: 2 + L }], hold: 0.5, fails: [] }) },
  ];
  // returns { ok, spec, errors }
  function fromTheme(id, o) {
    const t = THEMES.find(x => x.id === id);
    if (!t) return { ok: false, spec: null, errors: ['Unknown quest type.'] };
    o = o || {};
    const lvl = clampInt(o.level, 1, 5, 1), pe = (o.pests && o.pests.length ? o.pests : ['stoat', 'ship_rat']).filter(x => Evo.goals.PESTS.has(x));
    const raw = t.make(o.animal || 'kakapo', pe.length ? pe : ['stoat'], lvl);
    raw.name = o.name || t.name + ': ' + nameOf(o.animal || 'kakapo'); raw.theme = id; raw.level = lvl;
    raw.desc = o.desc;
    return validate(raw);
  }

  function cleanCond(o, table) {
    const T = o && table[o.type];
    if (!T) return null;
    const r = { type: o.type };
    if (T.sp) { if (!ids(o.id).length) return null; r.id = o.id; }
    for (const k in T.num) {
      const [lo, hi, d] = T.num[k];
      r[k] = k === 'frac' || k === 'years' ? clampNum(o[k], lo, hi, d) : clampInt(o[k], lo, hi, d);
      if (k === 'frac') r[k] = Math.round(r[k] * 100) / 100;
      if (k === 'years') r[k] = Math.round(r[k] * 4) / 4;
    }
    return r;
  }
  function cleanCounts(o, pestsOnly) {
    const r = {};
    if (!o || typeof o !== 'object') return r;
    for (const id of Object.keys(o).slice(0, 40)) {
      if (!Evo.species[id]) continue;
      if (pestsOnly && !Evo.goals.PESTS.has(id)) continue;
      const n = clampInt(o[id], 0, L.count, 0);
      if (n > 0) r[id] = n;
    }
    return r;
  }

  // returns { ok, spec, errors }
  function validate(raw) {
    if (!raw || typeof raw !== 'object') return { ok: false, spec: null, errors: ['That is not a quest.'] };
    const errors = [];
    const spec = {
      v: 1, name: text(raw.name, L.name), theme: THEMES.some(t => t.id === raw.theme) ? raw.theme : undefined, level: raw.level ? clampInt(raw.level, 1, 5, 1) : undefined, desc: text(raw.desc, L.desc), base: raw.base !== false,
      start: { animals: cleanCounts(raw.start && raw.start.animals), pests: cleanCounts(raw.start && raw.start.pests, true) },
      goals: [], fails: [],
      hold: Math.round(clampNum(raw.hold, 0, L.years, 0) * 4) / 4, drops: clampInt(raw.drops, -1, 12, 3),
      noInvade: !!raw.noInvade, eventBoost: Math.round(clampNum(raw.eventBoost, 0.3, 4, 1) * 10) / 10,
    };
    if (raw.traps && typeof raw.traps === 'object') spec.traps = { trap: clampInt(raw.traps.trap, 0, 40, 8), bait: clampInt(raw.traps.bait, 0, 40, 4) };
    if (Array.isArray(raw.noHand)) spec.noHand = raw.noHand.filter(id => Evo.species[id]).slice(0, 30);
    for (const g of (Array.isArray(raw.goals) ? raw.goals : []).slice(0, L.goals)) { const c = cleanCond(g, GOAL_TYPES); if (c) spec.goals.push(c); }
    for (const f of (Array.isArray(raw.fails) ? raw.fails : []).slice(0, L.fails)) { const c = cleanCond(f, FAIL_TYPES); if (c) spec.fails.push(c); }
    const pl = raw.player && typeof raw.player === 'object' && Evo.species[raw.player.id] ? raw.player : null;
    if (pl) {
      spec.player = { id: pl.id, heir: pl.heir !== false };
      if ((spec.start.animals[pl.id] || 0) < 2) spec.start.animals[pl.id] = 2;
    } else spec.goals = spec.goals.filter(g => !GOAL_TYPES[g.type].player);
    const kind = KINDS.indexOf(raw.kind) > 0 ? raw.kind : 'eco';
    if (kind !== 'eco') spec.kind = kind;
    if (COURSE(kind)) {
      // a race or a maze is just you and the course: no forest, pests, young or weather to get in the way
      if (!spec.player) errors.push('A ' + kind + ' needs an animal to ' + (kind === 'race' ? 'race' : 'run it') + ' as.');
      else { spec.player.heir = false; spec.start.animals = { [spec.player.id]: 1 }; }
      const c = raw.course && typeof raw.course === 'object' ? raw.course : {};
      const carry = kind === 'race' && !!c.carry;
      spec.course = carry ? { n: 2, rivals: 0, carry: true, hunters: clampInt(c.hunters, 1, 8, 3) } : kind === 'race' ? { n: clampInt(c.n, 1, 8, 4), rivals: clampInt(c.rivals, 0, 6, 2) } : { size: clampInt(c.size, 1, 3, 2) };
      spec.base = false; spec.start.pests = {}; spec.noInvade = true; spec.noEvents = true; spec.hold = 0; spec.drops = 0; spec.eventBoost = 1;
      delete spec.traps; delete spec.noHand;
      spec.goals = [{ type: 'course' }];
      spec.fails = spec.fails.filter(f => f.type === 'timer').slice(0, 1);
    } else {
      spec.goals = spec.goals.filter(g => g.type !== 'course');
      spec.fails = spec.fails.filter(f => f.type !== 'timer');
      if (kind === 'versus' && !spec.goals.some(g => g.type === 'outnumber' || g.type === 'overrun')) spec.goals.push({ type: 'outnumber', ratio: 2 });
      // a ratio that is already true at the start must be held, or the quest would be won on the first tick
      if (spec.goals.some(g => g.type === 'outnumber' || g.type === 'overrun') && spec.hold < 0.5) spec.hold = 0.5;
    }
    if (!spec.name) errors.push('Give your quest a name.');
    if (!spec.goals.length) errors.push('A quest needs at least one goal.');
    return { ok: !errors.length, spec, errors };
  }
  const idOf = spec => 'c_' + hash(JSON.stringify(spec));

  const b64 = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64 = s => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
  function encode(spec) { const j = JSON.stringify(spec); return CODE + b64(j) + '.' + hash(j); }
  function decode(code) {
    code = String(code || '').trim();
    if (code.indexOf(CODE) !== 0 || code.length > MAX_CODE) return { ok: false, errors: ['That is not a quest code.'] };
    const dot = code.lastIndexOf('.');
    if (dot < 0) return { ok: false, errors: ['That quest code is damaged.'] };
    let j, raw;
    try { j = unb64(code.slice(CODE.length, dot)); raw = JSON.parse(j); } catch (e) { return { ok: false, errors: ['That quest code is damaged.'] }; }
    if (hash(j) !== code.slice(dot + 1)) return { ok: false, errors: ['That quest code is damaged.'] };
    return validate(raw);
  }

  // my quests: kept in this browser
  const store = () => { try { return G.localStorage || null; } catch (e) { return null; } };
  const libKey = () => (Evo.accounts ? Evo.accounts.scope(KEY) : KEY);
  function readLib() {
    const s = store(); let d = null;
    if (s) try { d = JSON.parse(s.getItem(libKey())); } catch (e) { d = null; }
    const out = [];
    if (Array.isArray(d)) for (const q of d) { const v = validate(q && q.spec); if (v.ok) out.push({ id: idOf(v.spec), spec: v.spec }); }
    return out.slice(0, MAX_LIB);
  }
  function writeLib(l) { const s = store(); if (s) try { s.setItem(libKey(), JSON.stringify(l)); } catch (e) { /* storage full or blocked */ } }
  function add(spec) {
    const v = validate(spec);
    if (!v.ok) return { ok: false, errors: v.errors };
    const id = idOf(v.spec), l = readLib();
    if (!l.some(q => q.id === id)) {
      if (l.length >= MAX_LIB) return { ok: false, errors: ['You can keep up to ' + MAX_LIB + ' quests. Delete one first.'] };
      l.push({ id, spec: v.spec }); writeLib(l);
    }
    return { ok: true, id, spec: v.spec };
  }
  function remove(id) { writeLib(readLib().filter(q => q.id !== id)); }

  // how hard a quest is (1 to 5): drives the Mauri reward
  function difficulty(spec) {
    if (spec.level) return spec.level;
    if (COURSE(spec.kind)) {
      const c = spec.course || {}, tl = spec.fails.find(f => f.type === 'timer');
      let d = spec.kind === 'maze' ? 1 + (c.size || 2) * 0.8 : (c.carry ? 1 + c.hunters * 0.3 : 0) + 1 + (c.n >= 6 ? 0.7 : c.n >= 4 ? 0.3 : 0) + (c.rivals >= 4 ? 1.5 : c.rivals >= 2 ? 1 : c.rivals >= 1 ? 0.5 : 0);
      if (tl) d += 0.7;
      return Math.max(1, Math.min(5, Math.round(d)));
    }
    const pests = Object.values(spec.start.pests).reduce((a, b) => a + b, 0);
    let d = 1;
    d += spec.goals.some(g => (g.type === 'outnumber' || g.type === 'overrun') && g.ratio >= 4) ? 0.7 : 0;
    d += pests >= 30 ? 2 : pests >= 12 ? 1.5 : pests >= 1 ? 0.5 : 0;
    d += (spec.goals.length - 1) * 0.3;
    d += spec.hold >= 2 ? 0.7 : spec.hold >= 1 ? 0.3 : 0;
    d += spec.drops === 0 ? 1 : spec.drops >= 0 && spec.drops <= 1 ? 0.5 : 0;
    d += spec.eventBoost >= 2 ? 0.7 : spec.eventBoost >= 1.5 ? 0.3 : 0;
    if (spec.fails.some(f => f.type === 'timeLimit' && f.years <= 3)) d += 0.5;
    if (spec.goals.some(g => g.type === 'noDrops')) d += 0.5;
    if (!spec.base) d += 0.3;
    if (spec.player) d += spec.player.heir ? 0.5 : 1.5;
    return Math.max(1, Math.min(5, Math.round(d)));
  }
  const reward = spec => Math.min(15, 3 + 2 * difficulty(spec));
  function award(id, spec) {
    const n = Evo.profile ? Evo.profile.questReward(id, reward(spec)) : 0;
    return { total: n, parts: n ? [['Quest reward', n]] : [] };
  }

  const pct = f => Math.round(f * 100) + '%';
  const clock = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  function goalText(o, spec) {
    const n = nameOf(o.id).toLowerCase();
    switch (o.type) {
      case 'course': {
        if (spec && spec.kind === 'maze') return 'Find your way out of the maze';
        const c = (spec && spec.course) || {};
        if (c.carry) return 'Pick up the egg and carry it to the nest while ' + c.hunters + ' hunters chase you'; return 'Touch all ' + (c.n || 4) + ' checkpoints in order' + (c.rivals ? ' and beat ' + c.rivals + (c.rivals === 1 ? ' rival' : ' rivals') + ' to the finish' : '');
      }
      case 'outnumber': return 'Natives outnumber pests ' + o.ratio + ' to 1';
      case 'overrun': return 'Pests outnumber natives ' + o.ratio + ' to 1';
      case 'reach': return 'Grow ' + n + ' to ' + o.n;
      case 'keep': return 'Keep at least ' + o.min + ' ' + n + ' alive';
      case 'pestsBelow': return o.n === 0 ? 'Wipe out every pest' : 'Get pests down to ' + o.n + ' or fewer';
      case 'nativeCommon': return 'Keep ' + pct(o.frac) + ' of the native species common';
      case 'trapKills': return 'Catch ' + o.n + ' pests with traps and bait';
      case 'noDrops': return 'Use no 1080 drops';
      case 'survive': return 'Survive ' + o.years + ' years';
      case 'meals': return 'Eat ' + o.n + ' meals';
      case 'kids': return 'Have ' + o.n + ' young of your own';
      case 'kills': return 'Catch ' + o.n + ' prey';
      case 'mature': return 'Grow up to an adult';
      case 'diversity': return 'Have ' + o.n + ' native species alive and common';
      case 'refuge': return 'Have ' + o.n + ' finished homes standing';
      default: return '';
    }
  }
  function failText(o) {
    switch (o.type) {
      case 'extinct': return 'Lose if every ' + nameOf(o.id).toLowerCase() + ' dies';
      case 'collapse': return 'Lose if native species fall below ' + pct(o.frac);
      case 'timeLimit': return 'Lose after ' + o.years + ' years';
      case 'pestsAbove': return 'Lose if pests pass ' + o.n;
      case 'pestsGone': return 'Lose if every pest is wiped out';
      case 'timer': return 'Lose if you take longer than ' + clock(o.secs);
      default: return '';
    }
  }
  function summary(spec) {
    const out = spec.player ? ['You ' + (spec.kind === 'maze' ? 'run the maze' : spec.kind === 'race' ? 'race' : 'play') + ' as a ' + nameOf(spec.player.id).toLowerCase() + (spec.player.heir ? ' and play on as your young if you die' : '')] : [];
    for (const o of spec.goals) out.push(goalText(o, spec));
    if (spec.hold > 0) out.push('Hold it for ' + spec.hold + ' years');
    for (const f of spec.fails) out.push(failText(f));
    return out;
  }

  const pestCount = c => Evo.goals.sum(c, [...Evo.goals.PESTS]);
  const nativeCount = c => { let n = 0; for (const id of Evo.speciesIds) if (Evo.goals.isNative(id) && !Evo.species[id].aquatic && Evo.species[id].group !== 'insect') n += c[id] || 0; return n; };
  function evalGoal(o, world, g, c, i, y) {
    switch (o.type) {
      case 'course': {
        const cs = g.course, n = cs ? cs.pts.length : 1, v = Math.min(n, g.cp || 0), ok = v >= n, maze = cs && cs.kind === 'maze';
        return { text: (maze ? 'Maze exit' : 'Checkpoints') + ': ' + v + ' / ' + n, ok, frac: v / n, n: v };
      }
      case 'outnumber': case 'overrun': {
        const nat = nativeCount(c), pe = pestCount(c), inv = o.type === 'overrun';
        const a = inv ? pe : nat, b = inv ? nat : pe, ok = a > 0 && a >= o.ratio * b;
        return { text: (inv ? 'Pests ' : 'Natives ') + a + ' vs ' + (inv ? 'natives ' : 'pests ') + b + ' (need ' + o.ratio + ' to 1)', ok, frac: ok ? 1 : Math.min(1, a / Math.max(1, o.ratio * b)), n: a };
      }
      case 'reach': {
        const v = countOf(c, o.id);
        g.reach = g.reach || {};
        if (v >= o.n) g.reach[i] = 1;
        const ok = !!g.reach[i];
        return { text: nameOf(o.id) + ': ' + v + ' (reach ' + o.n + (ok ? ', done' : '') + ')', ok, frac: ok ? 1 : Math.min(1, v / o.n), n: v };
      }
      case 'keep': {
        const v = countOf(c, o.id), ok = v >= o.min;
        return { text: nameOf(o.id) + ' alive: ' + v + ' (keep at least ' + o.min + ')', ok, frac: ok ? 1 : v / o.min, n: v };
      }
      case 'pestsBelow': {
        const v = pestCount(c), ok = v <= o.n;
        return { text: o.n === 0 ? 'Pests left: ' + v : 'Pests: ' + v + ' (get to ' + o.n + ' or fewer)', ok, frac: ok ? 1 : Math.max(0, Math.min(1, (g.p0 - v) / Math.max(1, g.p0 - o.n))) };
      }
      case 'nativeCommon': {
        const need = Math.ceil(g.s0 * o.frac), v = Evo.goals.nativeSpeciesAlive(world, c, 3), ok = v >= need;
        return { text: 'Common native species: ' + v + ' / ' + need + ' needed', ok, frac: ok || !need ? 1 : v / need };
      }
      case 'trapKills': {
        const v = world.env.trapKills || 0, ok = v >= o.n;
        return { text: 'Caught with traps and bait: ' + v + ' / ' + o.n, ok, frac: Math.min(1, v / o.n) };
      }
      case 'noDrops': {
        const used = (g.dropsUsed || 0) > 0;
        return { text: 'Use no 1080 drops' + (used ? ' (you used one)' : ''), ok: !used, frac: used ? 0 : 1, fatal: used ? 'You used a 1080 drop.' : '' };
      }
      case 'survive': {
        const ok = y >= o.years;
        return { text: 'Years survived: ' + Math.min(o.years, y).toFixed(1) + ' / ' + o.years, ok, frac: Math.min(1, y / o.years) };
      }
      case 'meals': case 'kids': case 'kills': {
        const v = g[o.type === 'meals' ? 'meals' : o.type === 'kids' ? 'kids' : 'pkills'] || 0;
        g.reach = g.reach || {};
        if (v >= o.n) g.reach[i] = 1;
        const ok = !!g.reach[i], what = o.type === 'meals' ? 'Meals eaten' : o.type === 'kids' ? 'Young of your own' : 'Prey caught';
        return { text: what + ': ' + v + ' / ' + o.n, ok, frac: ok ? 1 : Math.min(1, v / o.n) };
      }
      case 'diversity': {
        const v = Evo.goals.nativeSpeciesAlive(world, c, 3), ok = v >= o.n;
        return { text: 'Common native species: ' + v + ' / ' + o.n, ok, frac: ok ? 1 : v / o.n };
      }
      case 'refuge': {
        const v = world.shelters.filter(s => !s.gone && Evo.homes.built(s)).length, ok = v >= o.n;
        return { text: 'Finished homes: ' + v + ' / ' + o.n, ok, frac: ok ? 1 : v / o.n };
      }
      case 'mature': {
        const a = Evo.player && Evo.player.current(world);
        g.reach = g.reach || {};
        if (a && a.mature) g.reach[i] = 1;
        const ok = !!g.reach[i];
        return { text: ok ? 'You are an adult' : 'Grow up to an adult', ok, frac: ok ? 1 : a ? Math.min(1, a.age / a.sp.matureAge) : 0 };
      }
      default: return { text: '', ok: true, frac: 1 };
    }
  }
  const DEATH = { starved: 'of hunger', dehydrated: 'of thirst', eaten: 'to a predator', old: 'of old age', burned: 'in a fire', disease: 'of disease', poisoned: 'from poison', trapped: 'in a trap', chilled: 'of cold', stranded: 'stranded' };
  // the player died: play on as one of your young, or the quest is lost (returns the loss text, or '')
  function playerCheck(spec, world, g) {
    if (!spec.player || !Evo.player || !g.pid || Evo.player.active(world)) return '';
    const cause = DEATH[g.diedOf] || 'unexpectedly', h = spec.player.heir ? Evo.player.heirOf(world, g.pid) : null;
    if (h) {
      Evo.player.takeOver(world, h);
      Evo.events.say(world, 'You died ' + cause + '. You play on as one of your young.', 'warn');
      return '';
    }
    return 'You died ' + cause + '.' + (spec.player.heir ? ' You had no young to carry on.' : '');
  }
  function failed(o, world, g, c, y) {
    switch (o.type) {
      case 'extinct': return countOf(c, o.id) === 0 && world.time > 5 ? 'The last ' + nameOf(o.id).toLowerCase() + ' is gone.' : '';
      case 'collapse': return world.time > 60 && Evo.goals.nativeSpeciesAlive(world, c, 3) < g.s0 * o.frac ? 'Too many native species have collapsed.' : '';
      case 'timeLimit': return y > o.years ? 'Time ran out.' : '';
      case 'pestsAbove': return world.time > 30 && pestCount(c) > o.n ? 'Pests have overrun the forest.' : '';
      case 'pestsGone': return world.time > 30 && g.p0 > 0 && pestCount(c) === 0 ? 'Every pest is gone.' : '';
      case 'timer': return g.go !== undefined && !g.finishT && world.time - g.go > o.secs ? 'The clock ran out.' : '';
      default: return '';
    }
  }

  function compile(spec) {
    const G2 = Evo.goals, tl = spec.fails.find(f => f.type === 'timeLimit');
    return {
      name: spec.name, desc: spec.desc || summary(spec).join('. ') + '.', custom: true, spec,
      drops: spec.drops, noInvade: spec.noInvade, noEvents: !!spec.noEvents, eventBoost: spec.eventBoost, traps: spec.traps || null,
      noHand: spec.noHand && spec.noHand.length ? new Set(spec.noHand) : null,
      setup(world, g) {
        if (spec.base) G2.baseForest(world);
        for (const id in spec.start.animals) { world.removeAll(id); G2.scatter(world, id, spec.start.animals[id]); }
        G2.pests(world, spec.start.pests);
        world.flush();
        if (spec.player && Evo.player) {
          const me = world.animals.filter(a => a.sp.id === spec.player.id && !a.isEgg && !a.dead);
          if (me.length > 1 && me.every(a => a.sex === me[0].sex)) me[0].sex = me[0].sex === 'M' ? 'F' : 'M';
          g.pid = me[0].id; g.meals = 0; g.kids = 0; g.pkills = 0; g.gen = 0;
        }
        if (COURSE(spec.kind) && Evo.course) Evo.course.build(world, g, spec);
        g.s0 = G2.nativeSpeciesAlive(world, world.counts(), 3);
        g.p0 = pestCount(world.counts());
      },
      eval(world, g, c, dt) {
        const yl = G2.yearLen(world), y = (world.time - g.t0) / yl, lines = [];
        let okAll = true, fsum = 0, focus = 0, fatal = playerCheck(spec, world, g);
        if (spec.player) lines.push(G2.line('You: ' + nameOf(spec.player.id) + (g.gen ? ', generation ' + (g.gen + 1) : '')));
        spec.goals.forEach((o, i) => {
          const r = evalGoal(o, world, g, c, i, y);
          lines.push(G2.line(r.text, r.ok));
          okAll = okAll && r.ok; fsum += r.frac;
          if (r.n !== undefined && !focus) focus = r.n;
          if (r.fatal) fatal = r.fatal;
        });
        if (g.course) {
          lines.push(G2.line(world.time < g.go ? 'Get ready: ' + Math.ceil(g.go - world.time) : 'Time: ' + clock(g.finishT || world.time - g.go), !!g.finishT));
          if (g.rivalWon) fatal = 'A rival got to the finish first.';
        }
        let holdFrac = 1;
        if (spec.hold > 0) {
          g.hold = okAll ? (g.hold || 0) + dt : 0;
          holdFrac = Math.min(1, g.hold / yl / spec.hold);
          lines.push(G2.line('Held for: ' + Math.min(spec.hold, g.hold / yl).toFixed(2) + ' / ' + spec.hold + ' years', holdFrac >= 1));
        }
        if (g.p0 > 0 && !spec.goals.some(o => o.type === 'pestsBelow')) lines.push(G2.line('Pests: ' + pestCount(c)));
        if (tl) lines.push(G2.line('Time left: ' + Math.max(0, tl.years - y).toFixed(1) + ' years'));
        const tm = spec.fails.find(f => f.type === 'timer');
        if (tm && g.go !== undefined && !g.finishT) lines.push(G2.line('Time left: ' + clock(Math.max(0, tm.secs - Math.max(0, world.time - g.go)))));
        const mean = fsum / spec.goals.length;
        let lost = fatal;
        for (const f of spec.fails) if (!lost) lost = failed(f, world, g, c, y);
        const score = g.course ? (g.cp || 0) * 100 + (g.finishT ? Math.max(0, 600 - Math.round(g.finishT)) : 0) : focus * 15 + Math.floor(y * 100) + Math.max(0, g.p0 - pestCount(c)) * 5;
        return {
          lines, progress: spec.hold > 0 ? 0.5 * mean + 0.5 * holdFrac : mean, score,
          won: !lost && okAll && holdFrac >= 1, lost: !!lost, lostText: lost || 'Quest failed.', bonus: 500,
        };
      },
    };
  }

  // make a spec playable: returns its scenario id (also saved inside the goal, so saves and shared quests load anywhere)
  function register(raw) {
    const v = validate(raw);
    if (!v.ok) return null;
    const id = idOf(v.spec);
    Evo.goals.SCENARIOS[id] = compile(v.spec);
    return id;
  }

  // ---------- the Quest Creator: a short list of questions whose answers become a spec ----------
  const STEPS = [
    { id: 'name', title: 'What will you call your quest?' },
    { id: 'focus', title: 'Which animal is your quest about?' },
    { id: 'goals', title: 'What do you want to achieve?' },
    { id: 'pests', title: 'What threatens it?' },
    { id: 'world', title: 'What is the forest like?' },
    { id: 'rules', title: 'How strict are the rules?' },
    { id: 'review', title: 'Ready to create your quest?' },
  ];
  const PEST_CHOICES = ['stoat', 'ferret', 'weasel', 'feral_cat', 'ship_rat', 'norway_rat', 'house_mouse', 'brushtail_possum', 'european_hedgehog'];
  const EVENT_LEVELS = [['Calm', 0.5], ['Normal', 1], ['Stormy', 2], ['Brutal', 3]];
  const defaults = () => ({
    name: '', desc: '', focus: 'kakapo', startN: 8,
    grow: true, growN: 20, keep: false, keepMin: 6, keepYears: 1, wipe: false, native: false, nativePct: 45, traps: false, trapsN: 20, noDrops: false,
    play: false, heir: true, pMeals: false, pMealsN: 15, pKids: false, pKidsN: 2, pKills: false, pKillsN: 5, pMature: false,
    pests: { stoat: 2, ship_rat: 4 }, base: true, events: 1, noInvade: false, drops: 3, trapStock: 'normal', trapN: 8, baitN: 4, timeLimit: 0, handBlock: false,
  });
  function fromAnswers(a) {
    const goals = [], fails = [];
    if (a.play) {
      if (a.pMature) goals.push({ type: 'mature' });
      if (a.pMeals) goals.push({ type: 'meals', n: a.pMealsN });
      if (a.pKids) goals.push({ type: 'kids', n: a.pKidsN });
      if (a.pKills) goals.push({ type: 'kills', n: a.pKillsN });
    }
    if (a.grow) goals.push({ type: 'reach', id: a.focus, n: a.growN });
    if (a.keep) goals.push({ type: 'keep', id: a.focus, min: a.keepMin });
    if (a.wipe) goals.push({ type: 'pestsBelow', n: 0 });
    if (a.native) goals.push({ type: 'nativeCommon', frac: a.nativePct / 100 });
    if (a.traps) goals.push({ type: 'trapKills', n: a.trapsN });
    if (a.noDrops) goals.push({ type: 'noDrops' });
    if (a.focus && !a.play) fails.push({ type: 'extinct', id: a.focus });
    if (a.native) fails.push({ type: 'collapse', frac: 0.25 });
    if (a.timeLimit > 0) fails.push({ type: 'timeLimit', years: a.timeLimit });
    const pests = {}; for (const id in a.pests || {}) if (a.pests[id] > 0) pests[id] = a.pests[id];
    return {
      v: 1, name: a.name, desc: a.desc, base: !!a.base, start: { animals: a.focus ? { [a.focus]: a.startN } : {}, pests },
      player: a.play ? { id: a.focus, heir: !!a.heir } : undefined,
      goals, fails, hold: a.keep ? a.keepYears : 0, drops: a.drops, noInvade: !!a.noInvade, eventBoost: a.events,
      traps: a.trapStock === 'custom' ? { trap: a.trapN, bait: a.baitN } : undefined,
      noHand: a.handBlock ? Object.keys(pests) : undefined,
    };
  }
  // an error for a step that cannot be left yet ('' = fine)
  function checkStep(step, a) {
    if (step === 'name' && !text(a.name, L.name)) return 'Give your quest a name.';
    if (step === 'focus' && !Evo.species[a.focus]) return 'Pick an animal.';
    if (step === 'goals' && !(a.grow || a.keep || a.wipe || a.native || a.traps || a.noDrops || (a.play && (a.pMature || a.pMeals || a.pKids || a.pKills)))) return 'Pick at least one goal.';
    return '';
  }


  // ---------- typed questions, read offline: free, no key ----------
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['\u2019]/g, '').replace(/[-_]/g, ' ').replace(/[^a-z0-9 .,]/g, ' ').replace(/\s+/g, ' ').trim();
  const GENERIC = { kiwi: 'brown_kiwi', possum: 'brushtail_possum', rat: 'ship_rat', mouse: 'house_mouse', mice: 'house_mouse', cat: 'feral_cat', deer: 'red_deer', hedgehog: 'european_hedgehog', weta: 'tree_weta', bat: 'long_tailed_bat', pig: 'feral_pig', goat: 'feral_goat', owl: 'morepork', duck: 'whio', 'blue duck': 'whio', falcon: 'nz_falcon', wallaby: 'dama_wallaby', wallabies: 'dama_wallaby', frog: 'archeys_frog', rabbit: 'european_rabbit', hare: 'brown_hare', lizard: 'skink', parrot: 'kea', gull: 'karoro', heron: 'kotuku', eagle: 'haasts_eagle', kingfisher: 'kotare', shelduck: 'paradise_shelduck', bittern: 'matuku', stitchbird: 'hihi' };
  let nameIdx = null;
  function nameIndex() {
    if (nameIdx) return nameIdx;
    const strong = new Map(), weak = new Map(), bad = new Set(), put = (m, k, id) => { if (k && k.length > 2) m.set(k, id); };
    for (const id of Evo.speciesIds) {
      const full = String(Evo.species[id].name), m = full.match(/^(.*?)\s*\((.*)\)\s*$/), main = norm(m ? m[1] : full), w = main.split(' ');
      put(strong, main, id); put(strong, norm(id), id); if (m) put(strong, norm(m[2]), id);
      if (w.length > 1) for (const k of [w.slice(1).join(' '), w[w.length - 1]]) { if (weak.has(k) && weak.get(k) !== id) bad.add(k); put(weak, k, id); }
    }
    const all = new Map();
    for (const [k, id] of weak) if (!bad.has(k)) all.set(k, id);
    for (const [k, id] of strong) all.set(k, id);
    for (const k in GENERIC) if (Evo.species[GENERIC[k]]) all.set(k, GENERIC[k]);
    nameIdx = [...all].sort((a, b) => b[0].length - a[0].length).map(([k, id]) => [new RegExp('\\b' + k + '(?:s|es)?\\b', 'g'), id]);
    return nameIdx;
  }
  function mentions(t) {
    const used = new Array(t.length).fill(false), out = [];
    for (const [re, id] of nameIndex()) {
      re.lastIndex = 0; let m;
      while ((m = re.exec(t))) {
        const a = m.index, b = a + m[0].length;
        if (used.slice(a, b).some(Boolean)) continue;
        for (let i = a; i < b; i++) used[i] = true;
        out.push({ id, a, b });
      }
    }
    return out.sort((x, y) => x.a - y.a);
  }
  const WORDNUM = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, fifty: 50 };
  const digits = s => String(s || '').replace(/\b(two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|thirty|fifty)\b/g, w => WORDNUM[w]);
  const numBefore = (t, a) => { const m = t.slice(Math.max(0, a - 14), a).match(/(\d+)\s+(?:\w+\s+)?$/); return m ? Number(m[1]) : 0; };
  const numAfter = (t, b) => { const m = t.slice(b, b + 30).match(/^\s*(?:population\s+|numbers\s+|flock\s+)?(?:to|up to|reaching|at least)\s+(\d+)/); return m ? Number(m[1]) : 0; };
  const first = (t, re) => { const m = t.match(re); return m ? Number(m[1]) : 0; };

  // answers = { name, about, rules } -> { ok, spec, errors, notes }
  function parseText(ans) {
    const name = text(ans.name, L.name), about = digits(norm(ans.about).slice(0, 600)), rules = digits(norm(ans.rules).slice(0, 600)), all = about + ' ' + rules;
    const has = re => re.test(all), inAbout = re => re.test(about);
    if (!name) return { ok: false, errors: ['Give your quest a name.'] };
    if (!about) return { ok: false, errors: ['Say what your quest is about.'] };
    const notes = [], ms = mentions(about), PE = Evo.goals.PESTS;
    let player = null;
    for (const m of ms) if (!player && /(?:play(?:ing)?(?: as)?|i am|im|you are|be|become|control)\s+(?:an?\s+|the\s+|one\s+)?$/.test(about.slice(Math.max(0, m.a - 24), m.a))) player = m.id;
    const noPests = has(/\b(?:no|without)\s+(?:any\s+)?(?:pests|predators|invaders)\b/), pests = {};
    for (const m of ms) if (PE.has(m.id) && m.id !== player && !noPests) pests[m.id] = Math.max(pests[m.id] || 0, numBefore(about, m.a) || 3);
    const target = (ms.find(m => !PE.has(m.id) && m.id !== player) || { id: player }).id || null;
    const kindText = norm(name) + ' ' + about;
    const kindIn = /\b(?:maze|mazes|labyrinth)\b/.test(kindText) ? 'maze'
      : /\b(?:race|races|racing|sprint|checkpoints?|finish line|time trial)\b/.test(kindText) ? 'race'
      : /\b(?:versus|vs|outnumber\w*|overrun|take over|takeover|natives? (?:against|and invasive)|invasive \w+ (?:against|versus))\b/.test(kindText) ? 'versus' : 'eco';
    if (kindIn === 'maze' || kindIn === 'race') {
      const who = player || (ms[0] || {}).id;
      if (!who) return { ok: false, errors: ['Name the animal that will ' + (kindIn === 'race' ? 'race' : 'run the maze') + ', like weka or kiwi.'] };
      const clk = first(all, /(\d+(?:\.\d+)?)\s*(?:minutes?|mins?)\b/) * 60 + (first(all, /(\d+(?:\.\d+)?)\s*(?:seconds?|secs?)\b/) || 0) || (/\b(?:one|a) minute\b/.test(all) ? 60 : 0);
      const course = kindIn === 'race'
        ? { n: first(about, /(\d+)\s+(?:checkpoints?|gates?|flags?|markers?|stops?)/) || 4, rivals: first(all, /(\d+)\s+(?:rivals?|racers?|opponents?|competitors?)/) || first(all, /against\s+(\d+)/) || (/\b(?:alone|solo|time trial|against the clock|on my own|no rivals|no opponents)\b/.test(all) ? 0 : 2) }
        : { size: /\b(?:small|tiny|short|easy|little|mini)\b/.test(all) ? 1 : /\b(?:big|huge|giant|large|hard|long|massive|enormous|difficult)\b/.test(all) ? 3 : 2 };
      const v = validate({ v: 1, name, desc: text(ans.about, L.desc), kind: kindIn, player: { id: who }, course, goals: [{ type: 'course' }], fails: clk ? [{ type: 'timer', secs: clk }] : [], start: { animals: { [who]: 1 }, pests: {} } });
      return { ok: v.ok, spec: v.spec, errors: v.errors, notes: player ? [] : ['You will play as the ' + nameOf(who).toLowerCase() + '.'] };
    }
    const wipe = inAbout(/\b(?:wipe out|wipe|eradicate|exterminate|get rid of|eliminate|remove all|clear out|kill all)\b/);
    if (!noPests && !Object.keys(pests).length && (wipe || inAbout(/\b(?:pests?|predators?|invaders?|vermin)\b/))) { Object.assign(pests, { stoat: 2, ship_rat: 4 }); notes.push('You did not name any pests, so I added a few stoats and rats.'); }
    const startN = first(about, /\b(?:start|starting|begin|beginning)\s+with\s+(\d+)/) || (player ? 6 : 8);
    const goals = [], fails = [];
    let hold = 0;
    const tm = ms.find(m => m.id === target), tn = tm ? numBefore(about, tm.a) || numAfter(about, tm.b) : 0, aY = first(about, /(\d+(?:\.\d+)?)\s+years?/);
    if (target && target !== player && (inAbout(/\b(?:grow|reach|increase|build up|boost|multiply|recover|bring back|population)\b/) || tn)) goals.push({ type: 'reach', id: target, n: tn || 20 });
    if (inAbout(/\bsurviv\w*/) && aY) goals.push({ type: 'survive', years: aY });
    else if (target && target !== player && inAbout(/\b(?:keep|protect|save|rescue|safe|survive|stay alive|alive|defend|guard|conserve)\b/)) {
      goals.push({ type: 'keep', id: target, min: first(about, /at least (\d+)/) || 5 });
      hold = first(about, /for (?:at least )?(\d+(?:\.\d+)?) years?/) || 1;
    }
    if (wipe) goals.push({ type: 'pestsBelow', n: 0 });
    if (inAbout(/\b(?:native species|ecosystem|biodiversity|healthy forest|forest healthy|whole forest|all native|native animals)\b/)) { goals.push({ type: 'nativeCommon', frac: 0.45 }); fails.push({ type: 'collapse', frac: 0.25 }); }
    if (player) {
      if (inAbout(/\b(?:grow up|adult|adulthood|mature|become an adult)\b/)) goals.push({ type: 'mature' });
      const eat = first(about, /\b(?:eat|find|gather)\s+(\d+)/) || (inAbout(/\b(?:eat|feed|find food)\b/) ? 8 : 0);
      if (eat) goals.push({ type: 'meals', n: eat });
      const kids = first(about, /(\d+)\s+(?:chicks?|young|babies|baby|kids?|offspring|pups?|children|eggs?)/) || (inAbout(/\b(?:raise|breed|mate|chick|chicks|family|offspring|baby|babies|young|nest)\b/) ? 1 : 0);
      if (kids) goals.push({ type: 'kids', n: kids });
      const kills = first(about, /(?:catch|hunt|kill|capture)\w*\s+(\d+)/) || (inAbout(/\b(?:hunt|prey)\b/) ? 3 : 0);
      if (kills) goals.push({ type: 'kills', n: kills });
    } else {
      const tk = first(about, /(?:catch|trap|capture)\w*\s+(\d+)/);
      if (tk) goals.push({ type: 'trapKills', n: tk });
    }
    if (!goals.length) {
      if (player) { goals.push({ type: 'mature' }, { type: 'meals', n: 5 }); notes.push('I could not see a goal, so you win by growing up and eating 5 meals.'); }
      else if (target) { goals.push({ type: 'keep', id: target, min: 5 }); hold = 1; notes.push('I could not see a goal, so you win by keeping at least 5 alive for a year.'); }
      else if (Object.keys(pests).length) { goals.push({ type: 'pestsBelow', n: 0 }); notes.push('I could not see a goal, so you win by wiping out the pests.'); }
      else return { ok: false, errors: ['I could not find an animal in your answer. Name one, like kakapo or kiwi.'] };
    }
    if (target && target !== player && kindIn !== 'versus') fails.push({ type: 'extinct', id: target });
    const limit = first(rules, /(\d+(?:\.\d+)?)\s+(?:years?|yrs?)/) || first(about, /(?:within|in|by|before)\s+(\d+(?:\.\d+)?)\s+years?/);
    if (limit) fails.push({ type: 'timeLimit', years: limit });
    let drops = 3;
    const dm = all.match(/(\d+)\s+(?:1080\s+)?drops/);
    if (has(/\b(?:no|without|zero|ban)\s+(?:any\s+)?(?:1080|poison|drops|aerial)|\bdont use (?:1080|poison)/)) drops = 0;
    else if (has(/\bunlimited (?:1080|drops|poison)/)) drops = -1;
    else if (dm) drops = Number(dm[1]);
    let events = 1;
    if (has(/\bno (?:events|disasters|storms|fires|weather)\b/)) events = 0.3;
    else if (has(/\b(?:brutal|extreme|deadly|hardcore)\b/)) events = 3;
    else if (has(/\b(?:stormy|storms|harsh|rough|wild weather)\b/)) events = 2;
    else if (has(/\b(?:calm|peaceful|gentle|quiet)\b/)) events = 0.5;
    if (kindIn === 'versus') {
      const ratio = first(about, /(\d+)\s*(?:times|x|to 1|to one)\b/) || 2;
      const inv = /\b(?:overrun|take over|takeover|invaders? win|pests? win)\b/.test(about) || /\b(?:pests?|invaders?|predators?)\s+(?:\w+\s+){0,2}outnumber/.test(about) || !!(player && PE.has(player));
      if (!Object.keys(pests).length && !noPests) { Object.assign(pests, { stoat: 5, ship_rat: 8 }); notes.push('You did not name any pests, so I added stoats and rats.'); }
      for (let i = notes.length - 1; i >= 0; i--) if (/could not see a goal/.test(notes[i])) notes.splice(i, 1);
      goals.length = 0; fails.length = 0;
      goals.push({ type: inv ? 'overrun' : 'outnumber', ratio });
      fails.push(inv ? { type: 'pestsGone' } : { type: 'pestsAbove', n: 80 });
      if (target && !inv) fails.push({ type: 'extinct', id: target });
      hold = first(about + ' ' + rules, /for (?:at least )?(\d+(?:\.\d+)?) years?/) || 1;
    }
    const raw = {
      v: 1, name, desc: text(ans.about, L.desc), kind: kindIn === 'versus' ? 'versus' : undefined, base: kindIn === 'versus' && target ? false : !has(/\b(?:empty forest|only my animals|only the animals|no other animals|bare forest|nothing else)\b/),
      start: { animals: target ? { [target]: startN } : {}, pests }, goals, fails, hold, drops, eventBoost: events,
      noInvade: has(/\b(?:no|without)\s+(?:new\s+)?(?:invasions?|invaders?|new pests|new predators|reinforcements)\b/),
    };
    if (player) raw.player = { id: player, heir: !has(/\b(?:one life|no heir|no respawn|permadeath|only life)\b/) };
    if (has(/\b(?:traps only|only traps|only use traps|by traps only|use traps only|no hands|not by hand)\b/)) {
      if (!Object.keys(pests).length) Object.assign(pests, { stoat: 2, ship_rat: 4 });
      raw.noHand = Object.keys(pests);
    }
    const tr = first(rules, /(\d+)\s+traps?\b/);
    if (tr) raw.traps = { trap: tr, bait: first(rules, /(\d+)\s+(?:bait|baits|bait stations?)/) || 4 };
    const v = validate(raw);
    return { ok: v.ok, spec: v.spec, errors: v.errors, notes };
  }

  // ---------- typed questions: Claude turns three free-text answers into a spec ----------
  const AI_KEY = 'evo.apikey', AI_MODEL = 'claude-haiku-4-5-20251001', AI_MAX = 400;
  const apiKey = () => { const s = store(); return s ? s.getItem(AI_KEY) || '' : ''; };
  const setApiKey = k => { const s = store(); if (s) try { if (k) s.setItem(AI_KEY, String(k).trim()); else s.removeItem(AI_KEY); } catch (e) { /* blocked */ } };
  function aiSystem() {
    const goalTypes = Object.keys(GOAL_TYPES).map(k => k + '{' + (GOAL_TYPES[k].sp ? 'id,' : '') + Object.keys(GOAL_TYPES[k].num).join(',') + '}').join(' ');
    const failTypes = Object.keys(FAIL_TYPES).map(k => k + '{' + (FAIL_TYPES[k].sp ? 'id,' : '') + Object.keys(FAIL_TYPES[k].num).join(',') + '}').join(' ');
    return 'You turn a description of a quest in a New Zealand forest ecosystem game into one JSON object, with no other text. ' +
      'Schema: {"name":str,"desc":str(max 200 chars),"base":bool(true = full forest of animals, false = empty forest),' +
      '"start":{"animals":{speciesId:count 1-60},"pests":{pestId:count 0-60}},' +
      '"player":{"id":speciesId,"heir":bool}(only if the player controls an animal; heir true = play on as your young after dying),' +
      '"kind":"race"|"maze"|"versus"(optional; leave out for an ordinary ecosystem quest),"course":{"n":checkpoints 1-8,"rivals":0-6}(race) or {"size":1-3}(maze),"goals":[{"type":..}],"fails":[{"type":..}],"hold":years the goals must be held 0-10,"drops":1080 poison drops 0-12 (-1 = unlimited),' +
      '"noInvade":bool,"eventBoost":0.3-4 (1 normal, 0.5 calm, 2 stormy),"traps":{"trap":0-40,"bait":0-40}(optional),"noHand":[pestIds that may only be removed by traps](optional)}. ' +
      'Goal types: ' + goalTypes + '. Fail types: ' + failTypes + '. Goals meals/kids/kills/mature need "player". A race or maze needs "player", goals [{"type":"course"}] and may have one timer fail. A versus quest uses an outnumber (natives win) or overrun (player is a pest) goal. ' +
      'A goal or fail id is a species id or a group id like g:kiwi. Always give at least one goal. If the player controls an animal, put that animal in start.animals. ' +
      'Pest ids: ' + [...Evo.goals.PESTS].join(',') + '. Species ids: ' + Evo.speciesIds.filter(id => !Evo.goals.PESTS.has(id)).join(',') + '. Group ids: ' + (Evo.groups || []).map(g => 'g:' + g.id).join(',') + '. ' +
      'Use only these ids. If the description cannot be a quest, return {"error":"short reason"}.';
  }
  function parseReply(t) {
    const a = String(t || ''), i = a.indexOf('{'), j = a.lastIndexOf('}');
    if (i < 0 || j <= i) return null;
    try { return JSON.parse(a.slice(i, j + 1)); } catch (e) { return null; }
  }
  // answers = { name, about, rules }; opts.fetch lets tests stand in for the network
  async function fromText(answers, opts) {
    opts = opts || {};
    const key = opts.key || apiKey(), f = opts.fetch || (typeof fetch !== 'undefined' ? fetch : null);
    if (!key) return { ok: false, errors: ['Add your Claude API key first.'], needKey: true };
    if (!f) return { ok: false, errors: ['This browser cannot reach the Claude API.'] };
    const name = text(answers.name, L.name), about = text(answers.about, AI_MAX), rules = text(answers.rules, AI_MAX);
    if (!name) return { ok: false, errors: ['Give your quest a name.'] };
    if (!about) return { ok: false, errors: ['Say what your quest is about.'] };
    let raw;
    try {
      const res = await f('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
        body: JSON.stringify({ model: AI_MODEL, max_tokens: 700, system: aiSystem(), messages: [{ role: 'user', content: ['Quest name: ' + name, 'What it is about: ' + about, 'Rules: ' + (rules || 'none')].join(String.fromCharCode(10))}] }),
      });
      if (res.status === 401) return { ok: false, errors: ['That API key was not accepted.'], needKey: true };
      if (!res.ok) return { ok: false, errors: ['The Claude API said no (error ' + res.status + '). Try again in a moment.'] };
      const data = await res.json();
      raw = parseReply(data && data.content && data.content[0] && data.content[0].text);
    } catch (e) { return { ok: false, errors: ['Could not reach the Claude API. Check your connection.'] }; }
    if (!raw) return { ok: false, errors: ['I could not turn that into a quest. Try describing it differently.'] };
    if (raw.error) return { ok: false, errors: [text(raw.error, 120) || 'That does not sound like a quest.'] };
    raw.name = name;
    return validate(raw);
  }

  Evo.quests = { THEMES, fromTheme, GOAL_TYPES, FAIL_TYPES, LIMITS: L, validate, idOf, encode, decode, list: readLib, add, remove, register, compile, difficulty, reward, award, summary, goalText, failText, ids, nameOf, STEPS, PEST_CHOICES, EVENT_LEVELS, defaults, fromAnswers, checkStep, apiKey, setApiKey, fromText, parseReply, parseText };
})(typeof window !== 'undefined' ? window : globalThis);
