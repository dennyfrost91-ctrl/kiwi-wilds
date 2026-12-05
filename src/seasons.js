/* Seasons: a year is four seasons (spring first, southern hemisphere) of Evo.params.seasonLength seconds each. Everything
   that changes with the seasons comes from fx(world): plant growth by food type, seeding, hunger, thirst, insects, breeding
   and zoo visitors. The numbers are tables read at the middle of each season and blended smoothly between seasons.
   Weather (src/events.js) and masting multiply on top. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});
  const SEASONS = [
    { id: 'spring', name: 'Spring', tint: [120, 255, 150, 0.04] },
    { id: 'summer', name: 'Summer', tint: [255, 214, 110, 0.06] },
    { id: 'autumn', name: 'Autumn', tint: [214, 118, 40, 0.09] },
    { id: 'winter', name: 'Winter', tint: [190, 215, 255, 0.13] },
  ];
  // [spring, summer, autumn, winter]
  const GROW = { foliage: [1.6, 1.2, 0.8, 0.4], fruit: [0.7, 1.6, 1.5, 0.4], seed: [0.6, 1.0, 2.0, 0.4], grass: [1.7, 1.2, 0.7, 0.4] };
  const T = {
    seed: [1.5, 1.1, 1.0, 0.3], burn: [0.98, 0.9, 1.0, 1.25], burnEcto: [1.0, 1.2, 0.9, 0.4], thirst: [1.0, 1.4, 0.95, 0.65],
    bugs: [1.1, 1.5, 0.9, 0.4], income: [1.0, 1.25, 0.95, 0.7],
  };
  const BREED = { all: [1.6, 1.4, 0.7, 0.3] };
  Object.assign(BREED, {
    rodent: [1.3, 1.4, 1.0, 0.5], rabbit: [1.3, 1.4, 1.0, 0.5], kiwi: [1.5, 0.7, 0.8, 1.2], deer: [0.5, 0.6, 2.2, 0.7],
    bat: [0.7, 2.0, 0.9, 0.1], insect: [1.5, 2.0, 0.5, 0.1], fish: [2.0, 1.2, 0.6, 0.4], frog: [1.8, 1.2, 0.5, 0.3],
    lizard: [1.4, 1.6, 0.8, 0.1], weta: [1.2, 1.6, 1.0, 0.2], spider: [1.2, 1.6, 1.0, 0.2], mustelid: [1.6, 1.2, 0.8, 0.4],
    kakapo: [0.4, 1.6, 1.8, 0.2],
  });
  const ECTO = new Set(['lizard', 'frog', 'weta', 'spider', 'insect', 'fish']);
  const smooth = x => x * x * (3 - 2 * x);
  const lerp = (a, b, f) => a + (b - a) * f;

  // blend a [spring, summer, autumn, winter] table at a point in the year (0..1)
  function interp(tbl, phase) {
    const x = phase * 4 - 0.5, i = Math.floor(x), f = smooth(x - i);
    return lerp(tbl[((i % 4) + 4) % 4], tbl[(((i + 1) % 4) + 4) % 4], f);
  }
  const on = world => !!world.p.seasonal;
  const seasonLen = world => Math.max(10, world.p.seasonLength || 240);

  function clock(world) {
    const L = seasonLen(world), year = L * 4, t = on(world) ? world.time : 0;
    const phase = (t % year) / year, idx = Math.min(3, Math.floor(phase * 4));
    const dl = world.p.dayLength || 120;
    return { phase, index: idx, season: SEASONS[idx], name: SEASONS[idx].name, frac: (t % L) / L, year: Math.floor(t / year) + 1, day: Math.floor((t % year) / dl) + 1 };
  }

  const NEUTRAL = (() => {
    const o = { grow: { foliage: 1, fruit: 1, seed: 1, grass: 1 }, seed: 1, thirst: 1, burn: 1, burnEcto: 1, vision: 1, chill: 1, bugs: 1, income: 1, weather: 'clear', wk: 0, off: true };
    o.breed = () => 1;
    return o;
  })();

  // everything the world needs this moment; recomputed every step (it is only a few numbers)
  function fx(world) {
    if (!on(world)) return NEUTRAL;
    const c = clock(world), ph = c.phase, env = world.env || {};
    const o = { grow: {}, vision: 1, chill: 1, clock: c, weather: 'clear', wk: 0, _b: {} };
    for (const k in GROW) o.grow[k] = interp(GROW[k], ph);
    for (const k in T) o[k] = interp(T[k], ph);
    const w = Evo.events && Evo.events.weatherFx ? Evo.events.weatherFx(world) : null;
    if (w) {
      o.weather = w.kind; o.wk = w.k;
      for (const k in o.grow) o.grow[k] *= w.grow;
      o.grow.grass *= w.grass;
      o.thirst *= w.thirst; o.burn *= w.burn; o.vision = w.vision; o.chill = w.chill;
    }
    if (env.mastUntil > world.time) o.grow.seed *= 3;
    const boom = env.boomUntil > world.time ? 2.4 : 1;
    o.breed = sp => {
      let v = o._b[sp.id];
      if (v === undefined) {
        const tbl = BREED[sp.id] || BREED[sp.family] || BREED.all;
        v = o._b[sp.id] = interp(tbl, ph) * (sp.family === 'rodent' && sp.isPredator !== false && boom > 1 && sp.id !== 'house_mouse' ? boom : 1);
      }
      return v;
    };
    return o;
  }

  const NAMES = ['spring', 'summer', 'autumn', 'winter'];
  // "spring and summer" style text for the seasons a table is at its best (>= 1)
  function bestText(tbl) {
    const s = NAMES.filter((n, i) => tbl[i] >= 1.0);
    return s.length === 4 ? 'all year' : s.length ? s.join(' and ') : 'rarely';
  }
  const breedText = sp => bestText(BREED[sp.id] || BREED[sp.family] || BREED.all);
  const growText = sp => bestText(GROW[sp.food] || GROW.foliage);

  Evo.seasons = { SEASONS, clock, fx, interp, breedText, growText, ecto: sp => ECTO.has(sp.family), seasonLen, BREED, GROW };
})(typeof window !== 'undefined' ? window : globalThis);
