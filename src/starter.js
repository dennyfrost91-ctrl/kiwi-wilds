/* Starter ecosystem: how many of every native animal to put down.
   An animal does better with more kinds of food (plants it can eat, or prey) and worse with more predators hunting it,
   so plan() works that out per species and spawn() places them in small family groups. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});
  const BASE = 11;         // an average animal on a normal map with a few food kinds and no predators
  const FILL = 0.7;        // never fill more than this share of the animal cap
  const WATERSIDE = new Set(['whio', 'paradise_shelduck', 'pukeko', 'matuku', 'kotare', 'banded_rail', 'spotless_crake', 'karoro', 'white_faced_heron', 'kawau_paka', 'kotuku', 'archeys_frog', 'hochstetter_frog']);

  const isNative = id => Evo.species[id].group !== 'insect' && (() => { const f = Evo.facts && Evo.facts.animal(id); return !f || f.status === 'native'; })();
  const sizeScale = sp => (sp.radius <= 5 ? 1.5 : sp.radius <= 8 ? 1.15 : sp.radius <= 12 ? 0.85 : 0.65);

  // plant kinds alive in this world: how many different plant species give each food type (grass is everywhere)
  function foodVariety(world) {
    const seen = { fruit: new Set(), seed: new Set(), foliage: new Set() };
    for (const v of world.map.plants) if (seen[v.sp.food]) seen[v.sp.food].add(v.sp.id);
    return { fruit: seen.fruit.size, seed: seen.seed.size, foliage: seen.foliage.size, grass: 3, aqua: 3 };
  }

  // predators that can eat this animal: natives count fully, invasive ones half (they are not spawned here), young-only hunters half
  function pressure(id) {
    let p = 0;
    for (const pr of Evo.species[id].predators) p += (isNative(pr.id) ? 1 : 0.4) * (pr.mode === 'young' ? 0.5 : 1);
    return p;
  }

  // returns { id: count } for every native species, given the plants in this world
  function plan(world) {
    const p = world.p, scale = Math.max(0.5, (p.areaScale || 4) / 4), variety = foodVariety(world), target = {};
    const tiers = Evo.foodweb ? Evo.foodweb.tiers() : {};
    const ids = Evo.speciesIds.filter(isNative).sort((a, b) => (tiers[a] || 2) - (tiers[b] || 2));
    for (const id of ids) {
      const sp = Evo.species[id];
      let foods = 0;
      for (const d of sp.diet) foods += Math.min(1, (variety[d.type] || 0) / 3) * (d.eff >= 0.5 ? 1 : 0.6);
      const eatsPlants = foods > 0 ? BASE * sizeScale(sp) * (0.4 + 0.6 * foods) : 0;
      // hunters: a share of the prey animals already planned, split between everything that hunts them
      let prey = 0;
      for (const pid in sp.preyMap) {
        if (pid === id || !target[pid]) continue;
        const share = pressure(pid) || 1;
        prey += target[pid] * (sp.preyMap[pid] === 'young' ? 0.3 : 1) / Math.max(1, share);
      }
      const hunts = prey / 25;
      let n = sp.isPredator ? eatsPlants * 0.1 + hunts : eatsPlants * (1 + 0.25 * pressure(id));
      n *= scale;
      target[id] = n < 0.5 ? 0 : Math.max(4, Math.round(n));
    }
    return target;
  }

  // put the planned animals into the world (topping up what is already there); returns { added, species, plan }
  function spawn(world, opts) {
    opts = opts || {};
    const want = plan(world), have = world.counts(), map = world.map;
    for (const a of world.pending) if (!a.dead && !a.isEgg) have[a.sp.id]++;
    const need = {};
    let total = 0;
    for (const id in want) { need[id] = Math.max(0, want[id] - have[id]); total += need[id]; }
    const room = Math.max(0, world.p.maxAnimals * FILL - (world.animals.length + world.pending.length));
    const k = total > room ? room / total : 1;
    const shore = map.getShore();
    let added = 0, species = 0, left = room;
    for (const id in need) {
      const n = need[id] > 0 ? Math.min(need[id], Math.max(Evo.species[id].isPredator ? 3 : 4, Math.floor(need[id] * k + 0.5))) : 0;
      if (n <= 0 || (have[id] > 0 && left <= 0)) continue;
      species++;
      const centres = Math.max(1, Math.min(5, Math.round(n / 6)));
      const pts = [];
      if (Evo.species[id].aquatic && !map.randomWaterPoint()) continue;
      for (let c = 0; c < centres; c++) pts.push(world.spawnPoint(Evo.species[id]) || (WATERSIDE.has(id) && shore.length ? shore[Math.floor(Math.random() * shore.length)] : map.randomLandPoint()));
      for (let i = 0; i < n; i++) {
        const c = pts[i % centres], a = Math.random() * 6.283, d = 10 + Math.random() * 70;
        let x = Math.max(20, Math.min(map.w - 20, c.x + Math.cos(a) * d)), y = Math.max(20, Math.min(map.h - 20, c.y + Math.sin(a) * d));
        const sp = Evo.species[id];
        if (sp.biomeMask && !sp.aquatic) { // each animal starts inside its own biome
          for (let t = 0; t < 8 && !sp.biomeMask[map.biomeAt(x, y)]; t++) {
            const a2 = Math.random() * 6.283, d2 = 10 + Math.random() * 70;
            x = Math.max(20, Math.min(map.w - 20, c.x + Math.cos(a2) * d2)); y = Math.max(20, Math.min(map.h - 20, c.y + Math.sin(a2) * d2));
          }
          if (!sp.biomeMask[map.biomeAt(x, y)]) { const p = world.spawnPoint(sp); if (p) { x = p.x; y = p.y; } }
        }
        if (world.spawn(id, x, y, { adult: true })) { added++; left--; }
      }
    }
    world.flush();
    return { added, species, plan: want };
  }

  Evo.starter = { plan, spawn, pressure };
})(typeof window !== 'undefined' ? window : globalThis);
