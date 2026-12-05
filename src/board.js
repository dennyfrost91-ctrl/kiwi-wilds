/* The Quest Board: 600 quests made on the spot from the 12 quest themes. The same number always gives the same quest, so wins and Mauri carry over.
   The board shows 10 at a time; Reload draws a fresh 10. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});
  const COUNT = 600, SHOWN = 10;
  const FOCUS = ['kakapo', 'kokako', 'takahe', 'saddleback', 'whio', 'kea', 'kaka', 'hihi', 'nz_falcon', 'tuatara', 'little_spotted_kiwi', 'long_tailed_bat', 'jewelled_gecko', 'brown_kiwi', 'hamiltons_frog', 'otago_skink', 'pateke', 'black_stilt', 'kereru', 'robin'];
  const PESTS = ['stoat', 'ferret', 'weasel', 'feral_cat', 'ship_rat', 'norway_rat', 'house_mouse', 'brushtail_possum', 'european_hedgehog'];

  const seeded = str => { let h = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; };

  const cache = {};
  // quest number i (0 to 599) -> { i, id, spec, theme, level, name, stars, reward }
  function quest(i) {
    i = ((Math.floor(i) % COUNT) + COUNT) % COUNT;
    if (cache[i]) return cache[i];
    const Q = Evo.quests, r = seeded('board-' + i);
    const theme = Q.THEMES[i % Q.THEMES.length], level = 1 + Math.floor(i / Q.THEMES.length) % 5;
    const animal = FOCUS[Math.floor(r() * FOCUS.length)], pool = PESTS.slice(), pests = [];
    for (let k = 1 + Math.floor(r() * 3); k > 0; k--) pests.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
    const v = Q.fromTheme(theme.id, { animal, pests, level });
    if (!v.ok) throw new Error('board quest ' + i + ': ' + v.errors.join(' '));
    return (cache[i] = { i, id: Q.idOf(v.spec), spec: v.spec, theme: theme.id, themeName: theme.name, level, name: v.spec.name, stars: Q.difficulty(v.spec), reward: Q.reward(v.spec) });
  }

  // a fresh 10 for a seed: all different, and as many different themes as possible
  function draw(seed) {
    const r = seeded('draw-' + seed), out = [], themes = new Set(), n = Evo.quests.THEMES.length;
    const order = Array.from({ length: COUNT }, (_, i) => i);
    for (let i = COUNT - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    for (const i of order) { if (out.length >= SHOWN) break; if (!themes.has(i % n)) { themes.add(i % n); out.push(i); } }
    return out.map(quest);
  }

  // make a board quest playable and return its scenario id
  function register(i) { return Evo.quests.register(quest(i).spec); }

  Evo.board = { COUNT, SHOWN, quest, draw, register };
})(typeof window !== 'undefined' ? window : globalThis);
