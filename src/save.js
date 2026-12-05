/* Save / load: turns a World into plain JSON and back. Object links (animal, plant, shelter, species)
   are stored as ids, so the whole web of parents, partners, targets and homes survives the round trip. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});
  const VERSION = 1;

  function toB64(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return G.btoa ? G.btoa(s) : Buffer.from(s, 'binary').toString('base64');
  }
  function fromB64(str, n) {
    const s = G.atob ? G.atob(str) : Buffer.from(str, 'base64').toString('binary');
    if (s.length !== n) throw new Error('Save does not match this map size');
    const out = new Uint8Array(n);
    for (let i = 0; i < n; i++) out[i] = s.charCodeAt(i);
    return out;
  }

  // view = {x0,y0,x1,y1} in pixels: only that part of a huge map (terrain, plants, animals) is written
  function serialize(world, view) {
    world.flush();
    const map = world.map, shelters = new Set(world.shelters), plants = new Set(map.plants);
    const enc = v => {
      if (v === null || typeof v !== 'object') return v;
      if (Array.isArray(v)) return v.map(enc);
      if (v instanceof Evo.Animal) return { $a: v.id };
      if (shelters.has(v)) return { $s: v.id };
      if (plants.has(v)) return { $p: v.id };
      if (v.id !== undefined && Evo.species[v.id] === v) return { $sp: v.id };
      if (v.id !== undefined && Evo.plants[v.id] === v) return { $ps: v.id };
      return fields(v);
    };
    const fields = o => {
      const out = {};
      for (const k in o) if (k !== 'world') out[k] = enc(o[k]);
      return out;
    };
    const ids = Evo.speciesIds.slice();
    const grass = new Uint8Array(map.grass.length);
    for (let i = 0; i < grass.length; i++) grass[i] = Math.round(Math.max(0, Math.min(1, map.grass[i])) * 255);
    const inV = o => !view || (o.x >= view.x0 && o.x <= view.x1 && o.y >= view.y0 && o.y <= view.y1);
    const cut = arr => {
      if (!view) return arr;
      const out = new Uint8Array(arr.length), t = map.tile, a = Math.max(0, Math.floor(view.x0 / t)), b = Math.min(map.cols - 1, Math.ceil(view.x1 / t));
      for (let y = Math.max(0, Math.floor(view.y0 / t)); y <= Math.min(map.rows - 1, Math.ceil(view.y1 / t)); y++) for (let x = a; x <= b; x++) out[y * map.cols + x] = arr[y * map.cols + x];
      return out;
    };
    return {
      v: VERSION, mode: world.mode, savedAt: Date.now(),
      time: world.time, nextId: world.nextId, nextShelterId: world.nextShelterId,
      nestTimer: world.nestTimer, histTimer: world.histTimer,
      env: fields(world.env), goal: fields(world.goal),
      deaths: world.deaths, births: world.births, eco: world.eco ? fields(world.eco) : null,
      map: {
        cols: map.cols, rows: map.rows, time: map.time, grassTick: map.grassTick, nextPlantId: map.nextPlantId,
        water: toB64(cut(map.water)), grass: toB64(cut(grass)), grassType: toB64(cut(map.grassType)), forest: toB64(cut(map.forest)),
        biome: toB64(cut(map.biome)), features: map.features.map(f => ({ id: f.id, x: f.x, y: f.y, kind: f.kind })), nextFeatureId: map.nextFeatureId,
      },
      plants: map.plants.filter(inV).map(v => ({ id: v.id, sp: v.sp.id, x: v.x, y: v.y, fruit: v.fruit, age: v.age, life: v.life })),
      shelters: world.shelters.map(fields),
      nests: world.nests.map(fields),
      animals: world.animals.filter(a => !a.dead && inV(a)).map(fields),
      ids,
      history: world.history.map(h => [h.t, ids.map(id => h.pops[id] || 0),
        ids.map(id => Math.round((h.traits[id] ? h.traits[id].vision : 0) * 10) / 10),
        ids.map(id => Math.round((h.traits[id] ? h.traits[id].speed : 0) * 10) / 10)]),
    };
  }

  function pack(world, view) {
    return JSON.stringify(serialize(world, view), (k, v) =>
      typeof v === 'number' ? (Number.isFinite(v) ? Math.round(v * 1000) / 1000 : 0) : v);
  }

  function restore(world, d) {
    if (!d || d.v !== VERSION) throw new Error('This save is from an incompatible version');
    // a zoo map may have grown downwards (extra enclosure rows): match the base size by width, then regrow
    const tile = Evo.params.tile;
    let found = false;
    for (const id in Evo.sizes) {
      const sz = Evo.sizes[id];
      if (Math.floor(sz.w / tile) === d.map.cols && Math.floor(sz.h / tile) === d.map.rows) { if (Evo.params.size !== id) Evo.setSize(id); found = true; break; }
    }
    if (!found && d.mode === 'tycoon') {
      let best = null;
      for (const id in Evo.sizes) {
        const sz = Evo.sizes[id], r = Math.floor(sz.h / tile);
        if (Math.floor(sz.w / tile) === d.map.cols && r < d.map.rows && (!best || r > best.r)) best = { id, r };
      }
      if (best && Evo.params.size !== best.id) Evo.setSize(best.id);
    }
    world.reset({ mode: d.mode, empty: true });
    if (d.mode === 'tycoon' && world.map.cols === d.map.cols && world.map.rows < d.map.rows) world.growMap(0, d.map.rows - world.map.rows);
    const map = world.map, n = map.cols * map.rows;
    if (d.map.cols !== map.cols || d.map.rows !== map.rows) throw new Error('Save does not match this map size');
    map.water.set(fromB64(d.map.water, n));
    map.grassType.set(fromB64(d.map.grassType, n));
    if (d.map.forest) map.forest.set(fromB64(d.map.forest, n)); else map.forest.fill(0);
    if (d.map.biome) map.biome.set(fromB64(d.map.biome, n));
    else for (let i = 0; i < n; i++) map.biome[i] = map.forest[i] ? 1 : 0;
    map.features = (d.map.features || []).filter(f => Evo.featureKinds[f.kind]).map(f => ({ id: f.id, x: f.x, y: f.y, kind: f.kind }));
    map.nextFeatureId = d.map.nextFeatureId || (map.features.reduce((m, f) => Math.max(m, f.id), 0) + 1);
    const g = fromB64(d.map.grass, n);
    for (let i = 0; i < n; i++) map.grass[i] = g[i] / 255;
    for (const v of map.plants.slice()) map.removePlant(v);
    map.time = d.map.time; map.grassTick = d.map.grassTick;
    map.waterDirty = true; map.distDirty = true; map.ensureWaterDist();
    const plantById = new Map();
    for (const p of d.plants) {
      const v = map.addPlant(p.x, p.y, p.sp);
      if (!v) continue;
      v.id = p.id; v.x = p.x; v.y = p.y; v.fruit = p.fruit; v.age = p.age; v.life = p.life;
      plantById.set(p.id, v);
    }
    map.nextPlantId = d.map.nextPlantId;
    map.terrainVersion++; map.grassVersion++;

    const shelterById = new Map(), animalById = new Map(), animalPairs = [];
    const shelterPairs = d.shelters.map(s => { const o = {}; shelterById.set(s.id, o); return [s, o]; });
    for (const a of d.animals) {
      if (!Evo.species[a.sp.$sp]) continue;
      const o = Object.create(Evo.Animal.prototype);
      animalById.set(a.id, o);
      animalPairs.push([a, o]);
    }
    const dec = v => {
      if (v === null || typeof v !== 'object') return v;
      if (Array.isArray(v)) return v.map(dec);
      if ('$a' in v) return animalById.get(v.$a) || null;
      if ('$s' in v) return shelterById.get(v.$s) || null;
      if ('$p' in v) return plantById.get(v.$p) || null;
      if ('$sp' in v) return Evo.species[v.$sp] || null;
      if ('$ps' in v) return Evo.plants[v.$ps] || null;
      return fill({}, v);
    };
    const fill = (o, src) => { for (const k in src) o[k] = dec(src[k]); return o; };
    for (const [s, o] of shelterPairs) fill(o, s);
    for (const [a, o] of animalPairs) { o.world = world; fill(o, a); }

    world.shelters = shelterPairs.map(p => p[1]);
    world.animals = animalPairs.map(p => p[1]);
    world.pending = [];
    world.byId = animalById;
    world.nests = d.nests.map(n => fill({}, n));
    world.time = d.time; world.nextId = d.nextId; world.nextShelterId = d.nextShelterId;
    world.nestTimer = d.nestTimer; world.histTimer = d.histTimer;
    for (const id in d.births) if (id in world.births) world.births[id] = d.births[id];
    for (const id in d.deaths) if (id in world.deaths) world.deaths[id] = d.deaths[id];
    world.eco = d.eco ? fill({}, d.eco) : null;
    if (world.eco) {
      if (!Array.isArray(world.eco.plots)) world.eco.plots = [];
      if (!Array.isArray(world.eco.inv)) world.eco.inv = [];
      if (!Array.isArray(world.eco.enc) || world.eco.enc.length !== world.eco.plots.length) world.eco.enc = world.eco.plots.slice();
      const eco = world.eco;
      // older zoo saves: rebuild what each plot cost (the first is free) and default the running-cost fields
      if (!Array.isArray(eco.paid) || eco.paid.length !== eco.plots.length) eco.paid = eco.plots.map((p, i) => (i === 0 ? 0 : eco.enc[i] === p ? 1000 : 500));
      for (const k of ['upkeep', 'net', 'seizeIn', 'seized']) if (!Number.isFinite(eco[k])) eco[k] = 0;
      if (!eco.bySp || typeof eco.bySp !== 'object') eco.bySp = {};
      if (!Evo.economy.DIFF[eco.diff]) eco.diff = 'standard';
      if (!Number.isFinite(eco.loan)) eco.loan = 0;
      if (!eco.mood || typeof eco.mood !== 'object') eco.mood = {};
      if (!Array.isArray(eco.hist)) eco.hist = [];
      if (!Number.isFinite(eco.histIn)) eco.histIn = 0;
    }
    world.history = d.history.map(h => {
      const pops = {}, traits = {};
      for (const id of Evo.speciesIds) {
        const i = d.ids.indexOf(id);
        pops[id] = i < 0 ? 0 : h[1][i];
        traits[id] = { vision: i < 0 ? 0 : h[2][i], speed: i < 0 ? 0 : h[3][i] };
      }
      return { t: h[0], pops, traits };
    });
    if (d.env) world.env = fill({}, d.env);
    else world.env.season = Evo.seasons.clock(world).index;
    for (const k of ['fires', 'poison', 'pings', 'away', 'log', 'traps']) if (!Array.isArray(world.env[k])) world.env[k] = [];
    for (const k of ['trapId', 'trapKills', 'trapIn']) if (!Number.isFinite(world.env[k])) world.env[k] = 0;
    if (d.goal && d.goal.spec && Evo.quests) {
      const rid = Evo.quests.register(d.goal.spec);
      if (rid && !Evo.goals.SCENARIOS[d.goal.id]) Evo.goals.SCENARIOS[d.goal.id] = Evo.goals.SCENARIOS[rid];
    }
    if (d.goal && (d.goal.id === 'zoo') === !!world.eco) world.goal = fill({}, d.goal);
    else if (world.eco && world.eco.started) Evo.goals.markDone(world);
    world.fx = Evo.seasons.fx(world);
    world.rebuildGrid();
    return world;
  }

  Evo.save = { VERSION, serialize, pack, restore, unpack: str => JSON.parse(str) };
})(typeof window !== 'undefined' ? window : globalThis);
