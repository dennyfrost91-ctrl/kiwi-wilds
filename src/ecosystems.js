/* Add-ecosystem tool: five ready-made pieces of New Zealand. Each paints its biome (which plants itself) and puts its animals around the click. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});
  const LIST = [
    { id: 'native', name: 'Native ecosystem', biome: 'forest', text: 'Healthy bush with kiwi, parrots, songbirds and wētā.',
      animals: { brown_kiwi: 4, kereru: 5, tui: 4, fantail: 5, robin: 3, kaka: 3, weka: 3, morepork: 2, kokako: 2, giant_weta: 4 } },
    { id: 'invasive', name: 'Invasive ecosystem', biome: 'lowland', text: 'Introduced pests and weeds: possums, rats, stoats, deer, rabbits, gorse and blackberry.',
      animals: { stoat: 3, feral_cat: 3, ship_rat: 6, brushtail_possum: 6, red_deer: 3, european_rabbit: 6, european_hedgehog: 3, feral_pig: 2, german_wasp: 4 },
      plants: { gorse: 14, blackberry: 12, old_mans_beard: 6, wilding_pine: 6 } },
    { id: 'unstable', name: 'Unstable ecosystem', biome: 'lowland', text: 'Native and invasive species mixed together: pests hunt the natives and weeds crowd out the bush.',
      animals: { brown_kiwi: 3, kereru: 4, tui: 4, weka: 3, fantail: 4, robin: 3, stoat: 3, ship_rat: 5, brushtail_possum: 4, feral_cat: 2, red_deer: 2, european_rabbit: 4 },
      plants: { rimu: 5, kawakawa: 5, harakeke: 4, manuka: 4, gorse: 8, blackberry: 8, old_mans_beard: 4 } },
    { id: 'sanctuary', name: 'Predator-free sanctuary', biome: 'forest', text: 'A safe island of rare birds and reptiles, with no predators.',
      animals: { kakapo: 3, takahe: 3, hihi: 4, saddleback: 4, kokako: 3, little_spotted_kiwi: 4, kakariki: 4, tuatara: 3 } },
    { id: 'wetland', name: 'Wetland ecosystem', biome: 'wetland', pools: true, text: 'Swamp pools with waterbirds, fish and dragonflies.',
      animals: { pukeko: 5, paradise_shelduck: 4, matuku: 2, white_faced_heron: 2, fernbird: 3, dabchick: 2, kotare: 2, nz_swan: 2, inanga: 6, common_bully: 4, longfin_eel: 2, dragonfly: 4 } }
  ];
  const RADIUS = 6; // tiles

  const get = id => LIST.find(e => e.id === id) || null;

  // paint the biome around (x, y), add its plants and animals; returns { ok, added } or { ok: false, reason }
  function place(world, id, x, y) {
    const eco = get(id), map = world.map;
    if (!eco) return { ok: false, reason: 'Unknown ecosystem' };
    const room = Math.floor(world.p.maxAnimals * 0.9 - (world.animals.length + world.pending.length));
    if (room < 5) return { ok: false, reason: 'There are too many animals already' };
    map.paintBiome(x, y, RADIUS, eco.biome, { wob: Math.random() * 6.28, pools: !!eco.pools, seed: eco.seed !== false && !world.eco });
    const reach = RADIUS * map.tile * 0.8, around = () => { const a = Math.random() * 6.283, d = Math.random() * reach; return [Math.max(20, Math.min(map.w - 20, x + Math.cos(a) * d)), Math.max(20, Math.min(map.h - 20, y + Math.sin(a) * d))]; };
    for (const pid in eco.plants || {}) if (Evo.plants[pid]) for (let i = 0; i < eco.plants[pid]; i++) { const [px, py] = around(); map.addPlant(px, py, pid); }
    let added = 0, left = room;
    for (const sid in eco.animals) {
      if (!Evo.species[sid] || (Evo.goals && Evo.goals.canPlace(world, sid))) continue;
      for (let i = 0; i < eco.animals[sid] && left > 0; i++) {
        const [px, py] = around();
        if (world.spawn(sid, px, py, { adult: true })) { added++; left--; }
      }
    }
    world.flush();
    return { ok: true, added };
  }


  Evo.ecosystems = { list: LIST, get, place };
})(typeof window !== 'undefined' ? window : globalThis);
