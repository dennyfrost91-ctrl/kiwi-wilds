/* Heritable traits and mutation. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});

  const KEYS = ['vision', 'speed', 'size', 'metabolism', 'repro'];

  function gauss() {
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  // [min, max] allowed for a gene of a species
  function limits(sp, key) {
    const b = sp.genes[key];
    switch (key) {
      case 'vision': return [b * 0.4, b * 3.5];
      case 'speed': return [b * 0.4, b * 3.5];
      case 'size': return [b * 0.6, b * 1.6];
      case 'metabolism': return [0.6, 1.6];
      case 'repro': return [0.3, 0.95];
    }
  }

  function clamp(sp, key, v) {
    const [lo, hi] = limits(sp, key);
    return v < lo ? lo : v > hi ? hi : v;
  }

  function base(sp) {
    const g = {};
    for (const k of KEYS) g[k] = sp.genes[k];
    return g;
  }

  // small per-individual variation for the founding population
  function founder(sp) {
    const g = base(sp);
    for (const k of KEYS) g[k] = clamp(sp, k, g[k] * (1 + gauss() * 0.05));
    return g;
  }

  // blend two parents and mutate
  function inherit(sp, a, b, mutationRate) {
    const g = {};
    for (const k of KEYS) {
      const pick = Math.random() < 0.5 ? a[k] : b[k];
      const mean = (a[k] + b[k]) / 2;
      const v = (pick + mean) / 2;
      g[k] = clamp(sp, k, v * (1 + gauss() * mutationRate));
    }
    return g;
  }

  Evo.genes = { KEYS, limits, clamp, base, founder, inherit, gauss };
})(typeof window !== 'undefined' ? window : globalThis);
