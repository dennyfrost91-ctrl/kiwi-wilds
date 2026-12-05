/* Tunable parameters and spawn flags. All files share the global `Evo` namespace
   (classic scripts, so index.html works from file:// without a server). */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});

  Evo.params = {
    // fixed simulation timestep (seconds)
    dt: 1 / 30,
    // world geometry
    size: 'normal', // key of Evo.sizes
    worldW: 2400,
    worldH: 1520,
    areaScale: 4, // world area relative to the original 1200x760 (scales lakes, groves, forests, founders)
    startSpecies: 'brown_kiwi',
    tile: 20,
    dayLength: 120, // seconds per day/night cycle

    // ---- sliders ----
    fruitGrowTime: 38, // seconds for a plant to regrow one unit of food (scaled per species)
    plantSpread: 1.0, // how readily plants seed new plants
    maxPlants: 2200,
    grassRegrow: 1.0, // grass regrowth multiplier
    mutationRate: 0.09, // std-dev of gene mutation (fraction)
    hungerRate: 1.0, // energy burn multiplier
    thirstRate: 1.0,
    matingRate: 1.0, // how fast the mating drive rises
    visionCost: 1.0, // energy cost of long vision
    speedCost: 1.0, // energy cost of fast movement
    maxAnimals: 1000,
    nightDarkness: 0.55,
    musicVolume: 0.35, // background music loudness (0 = off)
    volume: 0.5, // animal sound loudness (0 = off)
    seasonLength: 240, // seconds per season (a year is four)
    eventRate: 1, // how often random events (storms, fires, invasions...) happen

    // ---- display toggles ----
    showVision: false,
    seasonal: true, // seasons and weather on/off

    // ---- spawn toggles: off = no natural births / new plants, manual placement still works ----
    spawn: {
      global: true,
      species: {}, // species id -> false disables natural births (default on)
      plants: { grass: true }, // plant species id -> false disables seeding of new plants of that species
    },
  };

  // map size presets; picking one also scales the plant and animal caps
  Evo.sizes = {
    normal: { label: 'Normal (2400 x 1520)', w: 2400, h: 1520, k: 4, maxPlants: 2200, maxAnimals: 1000 },
    large: { label: 'Large (3600 x 2280)', w: 3600, h: 2280, k: 9, maxPlants: 4500, maxAnimals: 1400 },
    huge: { label: 'Huge (4800 x 3040)', w: 4800, h: 3040, k: 16, maxPlants: 7500, maxAnimals: 1800 },
    mega: { label: 'Mega (12800 x 8000)', w: 12800, h: 8000, k: 112, maxPlants: 48000, maxAnimals: 6000, hidden: true }, // only the Multi-Ecosystem server uses this
    giant: { label: 'Giant (6400 x 4000)', w: 6400, h: 4000, k: 28, maxPlants: 12000, maxAnimals: 2400 },
  };
  Evo.setSize = function (id) {
    const s = Evo.sizes[id];
    if (!s) return false;
    const p = Evo.params;
    p.size = id; p.worldW = s.w; p.worldH = s.h; p.areaScale = s.k; p.maxPlants = s.maxPlants; p.maxAnimals = s.maxAnimals;
    return true;
  };

  Evo.sliderDefs = [
    { key: 'mutationRate', label: 'Mutation rate', min: 0, max: 0.3, step: 0.005 },
    { key: 'visionCost', label: 'Vision energy cost', min: 0, max: 4, step: 0.1 },
    { key: 'speedCost', label: 'Speed energy cost', min: 0, max: 4, step: 0.1 },
    { key: 'hungerRate', label: 'Hunger rate', min: 0.2, max: 3, step: 0.05 },
    { key: 'thirstRate', label: 'Thirst rate', min: 0.2, max: 3, step: 0.05 },
    { key: 'matingRate', label: 'Mating drive rate', min: 0.2, max: 4, step: 0.05 },
    { key: 'fruitGrowTime', label: 'Food regrow time (s)', min: 5, max: 90, step: 1 },
    { key: 'plantSpread', label: 'Plant spread', min: 0, max: 4, step: 0.1 },
    { key: 'maxPlants', label: 'Max plants', min: 20, max: 14000, step: 50 },
    { key: 'grassRegrow', label: 'Grass regrowth', min: 0, max: 4, step: 0.1 },
    { key: 'maxAnimals', label: 'Animal cap', min: 20, max: 3000, step: 10 },
    { key: 'seasonLength', label: 'Season length (s)', min: 30, max: 600, step: 10 },
    { key: 'eventRate', label: 'Random events', min: 0, max: 4, step: 0.1 },
    { key: 'musicVolume', label: 'Music volume', min: 0, max: 1, step: 0.05 },
    { key: 'volume', label: 'Animal sound volume', min: 0, max: 1, step: 0.05 },
    { key: 'nightDarkness', label: 'Night darkness', min: 0, max: 0.9, step: 0.05 },
  ];
})(typeof window !== 'undefined' ? window : globalThis);
