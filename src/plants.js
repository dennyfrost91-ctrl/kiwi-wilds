/* Plant species (standing plants whose `fruit` is a stock of food: fruit, foliage or seed) and
   ground-cover grass types (one type per map tile).
   wet plants only seed near water, dry plants only away from it; `mast` = boom/bust seeding years. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});

  // dry -> lush colour; nutr scales energy per bite; regrow scales regrowth speed
  const grassTypes = [
    { id: 'meadow', name: 'Meadow grass', dry: [98, 106, 60], lush: [56, 150, 48], nutr: 1.0, regrow: 1.0, weight: 3 },
    { id: 'tussock', name: 'Tussock', dry: [128, 112, 64], lush: [176, 156, 74], nutr: 0.75, regrow: 0.6, weight: 2 },
    { id: 'herbfield', name: 'Clover & herbs', dry: [86, 100, 80], lush: [70, 172, 118], nutr: 1.3, regrow: 0.8, weight: 1.5 },
    { id: 'litter', name: 'Forest floor', dry: [72, 62, 48], lush: [58, 92, 54], nutr: 0.55, regrow: 0.7, weight: 2.5 },
    // biome grounds (weight 0: only painted by biomes, never by the random patches)
    { id: 'sedge', name: 'Sedges & rushes', dry: [86, 98, 52], lush: [80, 150, 96], nutr: 0.9, regrow: 1.1, weight: 0 },
    { id: 'alpine', name: 'Alpine herbfield', dry: [118, 116, 100], lush: [150, 160, 128], nutr: 0.6, regrow: 0.45, weight: 0 },
    { id: 'sand', name: 'Dune sand', dry: [196, 180, 130], lush: [214, 200, 150], nutr: 0.3, regrow: 0.3, weight: 0 },
    { id: 'scrub', name: 'Scrubland', dry: [92, 86, 52], lush: [96, 126, 60], nutr: 0.7, regrow: 0.7, weight: 0 },
    { id: 'thermal', name: 'Geothermal ground', dry: [140, 120, 96], lush: [168, 150, 112], nutr: 0.2, regrow: 0.2, weight: 0 },
  ];

  // Biomes: a land type per map tile. Plants only grow in the biomes they list; animals have preferred biomes.
  // grass = ground type painted; plants = what gets seeded when the biome is painted or generated (null: any plant that suits).
  const biomes = [
    { id: 'lowland', name: 'Lowland', color: '#8fc063', grass: null, plants: null, density: 0.03, text: 'Open grass with a few scattered plants. The default land.' },
    { id: 'forest', name: 'Forest', color: '#2f6b3a', grass: 'litter', plants: null, density: 0.5, text: 'Dense native forest: cover for animals and fruit trees.' },
    { id: 'wetland', name: 'Wetland', color: '#4f9a8a', grass: 'sedge', density: 0.35, pools: true, text: 'Swampy ground with raupo, sedges and shallow pools.',
      plants: [['raupo', 3], ['purei', 2], ['harakeke', 2], ['ti_kouka', 1], ['kahikatea', 0.5]] },
    { id: 'alpine', name: 'Alpine', color: '#aab4c0', grass: 'alpine', density: 0.2, text: 'High, cold herbfield and tussock. Only hardy plants and animals live here.',
      plants: [['snow_tussock', 3], ['mountain_daisy', 2], ['spaniard', 1.5], ['alpine_hebe', 2]] },
    { id: 'dunes', name: 'Coastal dunes', color: '#e0cf96', grass: 'sand', density: 0.16, text: 'Sandy ground held together by pingao and spinifex.',
      plants: [['pingao', 2], ['spinifex', 3], ['pohuehue', 2], ['taupata', 1.5]] },
    { id: 'scrub', name: 'Scrub', color: '#8a8a45', grass: 'scrub', density: 0.3, text: 'Low manuka and kanuka scrub with bracken.',
      plants: [['manuka', 3], ['kanuka', 3], ['mingimingi', 2], ['bracken', 2]] },
    { id: 'thermal', name: 'Geothermal', color: '#c9a77a', grass: 'thermal', density: 0.03, steam: true, text: 'Barren, steaming ground. Almost nothing grows.',
      plants: [['manuka', 1], ['kanuka', 1]] },
  ];
  // Special places. Users (animal groups or species) build their homes at one when it is near, and are placed at one when spawned.
  const featureKinds = {
    cave: { name: 'Cave', users: { groups: ['bat', 'spider', 'weta'], species: ['tuatara', 'kawekaweau'] }, biomes: ['alpine', 'forest', 'scrub'], per: 40,
      text: 'A dark cave: bats, cave weta and spiders shelter here, safe from hunters.' },
    log: { name: 'Rotting log', users: { groups: ['frog', 'lizard'], species: ['tree_weta', 'giant_weta', 'european_hedgehog'] }, biomes: ['forest'], per: 70,
      text: 'A fallen, rotting log: weta, frogs, lizards and hedgehogs shelter in it.' },
    boulders: { name: 'Boulder field', users: { groups: ['lizard', 'frog'], species: ['kea', 'katipo'] }, biomes: ['alpine', 'scrub', 'dunes'], per: 45,
      text: 'A heap of boulders: lizards, frogs, kea and katipo find crevices to shelter in.' },
  };
  const featureFits = (sp, kind) => {
    const u = featureKinds[kind].users;
    return u.species.indexOf(sp.id) >= 0 || (u.groups.indexOf(sp.group) >= 0 || u.groups.indexOf(sp.family) >= 0);
  };

  const biomeIndex = {};
  biomes.forEach((b, i) => { b.index = i; biomeIndex[b.id] = i; });
  const BASIC = ['lowland', 'forest', 'scrub', 'wetland'];

  const defaults = {
    food: 'fruit', energy: 1, maxFruit: 4, grow: 1, spread: 1, life: 3000,
    seedDist: [40, 130], weight: 1, radius: 7, shape: 'shrub', habitat: 'any', biomes: BASIC,
  };

  const defs = {
    supplejack: {
      name: 'Supplejack', color: '#2f6b2a', fruitColor: '#d6322e', shape: 'vine', weight: 3, life: 2600,
    },
    karaka: {
      name: 'Karaka', color: '#1f5a30', fruitColor: '#f08a24', shape: 'tree', radius: 11,
      toxic: ['possum', 'rabbit', 'deer', 'caprid'],
      energy: 1.5, maxFruit: 5, grow: 0.55, spread: 0.8, life: 5000, seedDist: [60, 170],
    },
    rimu: {
      name: 'Rimu', color: '#27493a', fruitColor: '#c8352c', shape: 'tree', radius: 12,
      energy: 1.3, maxFruit: 4, grow: 0.5, spread: 1.0, life: 6000, seedDist: [70, 190], habitat: 'dry',
    },
    kiekie: {
      name: 'Kiekie', color: '#7b9a2e', fruitColor: '#f2ead0', shape: 'flax', radius: 7, weight: 1.2,
      energy: 1.1, maxFruit: 3, grow: 0.9, spread: 1.1, life: 2800, habitat: 'wet',
    },
    kawakawa: {
      name: 'Kawakawa', color: '#4a8f3a', fruitColor: '#bfe08a', shape: 'shrub', radius: 7.5, weight: 1.5,
      food: 'foliage', energy: 0.6, maxFruit: 5, grow: 1.4, spread: 0.6, life: 3200,
    },
    ponga: {
      name: 'Ponga tree fern', color: '#3f9a5a', fruitColor: '#a8d890', shape: 'fern', radius: 9, weight: 2,
      food: 'foliage', energy: 0.45, maxFruit: 6, grow: 1.8, spread: 0.6, life: 3800,
    },
    harakeke: {
      name: 'Harakeke (flax)', color: '#6aa04a', fruitColor: '#5b3b1c', shape: 'flax', radius: 8.5,
      food: 'seed', energy: 0.9, maxFruit: 3, grow: 0.8, spread: 1.0, life: 3000, habitat: 'wet',
    },
    red_beech: {
      name: 'Red beech', color: '#3b6a2c', fruitColor: '#c9993f', shape: 'tree', radius: 11,
      food: 'seed', energy: 1.1, maxFruit: 4, grow: 0.3, spread: 1.2, life: 6000, seedDist: [60, 170],
      habitat: 'dry', mast: { every: 1000, length: 240, boost: 4.5, off: 0.45 },
    },
    kauri: {
      name: 'Kauri', color: '#2f5a3a', fruitColor: '#b89a5a', shape: 'conifer', radius: 15, weight: 0.4,
      food: 'seed', energy: 1.0, maxFruit: 4, grow: 0.25, spread: 0.5, life: 12000, seedDist: [60, 160], habitat: 'dry',
    },
    totara: {
      name: 'Totara', color: '#3a5a40', fruitColor: '#d8503a', shape: 'conifer', radius: 12.5, weight: 0.6,
      energy: 1.2, maxFruit: 4, grow: 0.45, spread: 0.9, life: 8000, seedDist: [60, 170], habitat: 'dry',
    },
    kahikatea: {
      name: 'Kahikatea', color: '#2f5a3a', fruitColor: '#e0603a', shape: 'conifer', radius: 13, weight: 0.6,
      energy: 1.2, maxFruit: 4, grow: 0.5, spread: 0.9, life: 7000, seedDist: [60, 170], habitat: 'wet',
    },
    matai: {
      name: 'Matai', color: '#3a5036', fruitColor: '#4a3a8a', shape: 'conifer', radius: 11.5, weight: 0.6,
      energy: 1.2, maxFruit: 4, grow: 0.45, spread: 0.9, life: 7000, seedDist: [60, 170], habitat: 'dry',
    },
    tawa: {
      name: 'Tawa', color: '#4f8a4a', fruitColor: '#6a2a5a', shape: 'tree', radius: 11.5, weight: 0.8,
      energy: 1.4, maxFruit: 5, grow: 0.6, spread: 1.0, life: 5000, seedDist: [60, 170], habitat: 'dry',
    },
    pohutukawa: {
      name: 'Pohutukawa', color: '#3f7a4a', fruitColor: '#d8283a', shape: 'tree', radius: 12.5, weight: 0.5,
      energy: 0.7, maxFruit: 5, grow: 0.9, spread: 0.9, life: 6000, seedDist: [60, 170], habitat: 'wet',
    },
    nikau: {
      name: 'Nikau palm', color: '#4f9a4a', fruitColor: '#d8402a', shape: 'palm', radius: 11, weight: 0.7,
      energy: 1.0, maxFruit: 4, grow: 0.5, spread: 0.7, life: 5000,
    },
    silver_beech: {
      name: 'Silver beech', color: '#3f7a5a', fruitColor: '#c9993f', shape: 'tree', radius: 10.5, weight: 0.5,
      food: 'seed', energy: 1.0, maxFruit: 4, grow: 0.3, spread: 1.2, life: 6000, seedDist: [60, 170],
      habitat: 'dry', mast: { every: 1000, length: 240, boost: 4.5, off: 0.45 },
    },
    kowhai: {
      name: 'Kowhai', color: '#5a8a3a', fruitColor: '#f2c82a', shape: 'shrub', radius: 8.5, weight: 1,
      toxic: ['possum', 'rabbit', 'deer', 'pig', 'wallaby'],
      food: 'seed', energy: 0.8, maxFruit: 4, grow: 0.8, spread: 0.9, life: 3500,
    },
    ti_kouka: {
      name: 'Cabbage tree (ti kouka)', color: '#6a9a3a', fruitColor: '#f2f2e0', shape: 'palm', radius: 9, weight: 0.8,
      energy: 0.9, maxFruit: 4, grow: 0.7, spread: 0.8, life: 4500, habitat: 'wet',
    },
    manuka: {
      name: 'Manuka', color: '#4a7a3a', fruitColor: '#f2f2f2', shape: 'shrub', radius: 7, weight: 2, biomes: BASIC.concat('thermal'),
      food: 'foliage', energy: 0.5, maxFruit: 5, grow: 1.3, spread: 1.2, life: 3000,
    },
    mahoe: {
      name: 'Mahoe', color: '#5a9a4a', fruitColor: '#7a3a8a', shape: 'shrub', radius: 8, weight: 1,
      energy: 0.9, maxFruit: 4, grow: 0.9, spread: 0.9, life: 3200,
    },
    raupo: {
      name: 'Raupo (bulrush)', color: '#6a8a2e', fruitColor: '#8a5a2a', shape: 'flax', radius: 7, weight: 0, biomes: ['wetland'],
      food: 'foliage', energy: 0.5, maxFruit: 5, grow: 1.4, spread: 1.3, life: 2500,
    },
    purei: {
      name: 'Purei (sedge)', color: '#7a9a4a', fruitColor: '#c8b86a', shape: 'flax', radius: 6, weight: 0.4, biomes: ['wetland', 'lowland'],
      food: 'seed', energy: 0.7, maxFruit: 3, grow: 1.1, spread: 1.3, life: 2500,
    },
    snow_tussock: {
      name: 'Snow tussock', color: '#b8a860', fruitColor: '#d8d0a0', shape: 'flax', radius: 7, weight: 0, biomes: ['alpine'],
      food: 'foliage', energy: 0.45, maxFruit: 5, grow: 0.7, spread: 1, life: 3500,
    },
    mountain_daisy: {
      name: 'Mountain daisy', color: '#8aa070', fruitColor: '#f4f4f4', shape: 'flower', radius: 5.5, weight: 0, biomes: ['alpine'],
      food: 'seed', energy: 0.8, maxFruit: 4, grow: 0.8, spread: 1, life: 2500,
    },
    spaniard: {
      name: 'Spaniard (speargrass)', color: '#8aa860', fruitColor: '#e8d890', shape: 'flax', radius: 7, weight: 0, biomes: ['alpine'],
      food: 'seed', energy: 0.7, maxFruit: 3, grow: 0.7, spread: 0.8, life: 3500,
    },
    alpine_hebe: {
      name: 'Alpine hebe', color: '#5a8a70', fruitColor: '#8a4a8a', shape: 'shrub', radius: 6, weight: 0, biomes: ['alpine', 'scrub'],
      energy: 0.9, maxFruit: 4, grow: 0.7, spread: 0.9, life: 3000,
    },
    pingao: {
      name: 'Pingao (golden sand sedge)', color: '#d8a850', fruitColor: '#f0d890', shape: 'flax', radius: 6.5, weight: 0, biomes: ['dunes'],
      food: 'seed', energy: 0.7, maxFruit: 3, grow: 0.8, spread: 1.1, life: 3000,
    },
    spinifex: {
      name: 'Spinifex', color: '#a8b890', fruitColor: '#e8e8d0', shape: 'shrub', radius: 5, weight: 0, biomes: ['dunes'],
      food: 'foliage', energy: 0.4, maxFruit: 5, grow: 1.2, spread: 1.4, life: 2500,
    },
    pohuehue: {
      name: 'Pohuehue (wire vine)', color: '#6a8a4a', fruitColor: '#f2f2f2', shape: 'vine', radius: 6.5, weight: 0.3, biomes: ['dunes', 'scrub', 'lowland'],
      energy: 1, maxFruit: 4, grow: 1, spread: 1.1, life: 3000,
    },
    taupata: {
      name: 'Taupata', color: '#5a9a5a', fruitColor: '#d8402a', shape: 'shrub', radius: 7, weight: 0, biomes: ['dunes', 'scrub'],
      energy: 0.8, maxFruit: 4, grow: 0.9, spread: 1, life: 3500,
    },
    kanuka: {
      name: 'Kanuka', color: '#5a8a4a', fruitColor: '#f2f2f2', shape: 'shrub', radius: 7.5, weight: 0.8, biomes: ['lowland', 'forest', 'scrub', 'wetland', 'thermal'],
      food: 'foliage', energy: 0.5, maxFruit: 5, grow: 1.2, spread: 1.2, life: 3200,
    },
    mingimingi: {
      name: 'Mingimingi', color: '#6a8a50', fruitColor: '#e8e0f0', shape: 'shrub', radius: 6, weight: 0.6, biomes: ['scrub', 'forest', 'lowland'],
      energy: 0.9, maxFruit: 4, grow: 1, spread: 1, life: 3000,
    },
    bracken: {
      name: 'Bracken fern', color: '#8aa040', fruitColor: '#a8c860', shape: 'fern', radius: 7, weight: 0.5, biomes: ['scrub', 'lowland', 'forest'],
      food: 'foliage', energy: 0.35, maxFruit: 6, grow: 1.8, spread: 1.2, life: 2500,
    },
    sundew: {
      name: 'Sundew', color: '#b84a3a', fruitColor: '#e8c0b0', shape: 'sundew', carnivore: true, radius: 5, weight: 0.4, biomes: ['wetland', 'scrub'],
      food: 'trap', energy: 0, maxFruit: 3, grow: 0.12, spread: 0.8, life: 2500, seedDist: [30, 90], habitat: 'wet',
    },
    alpine_sundew: {
      name: 'Alpine sundew', color: '#c8603a', fruitColor: '#f0d0b8', shape: 'sundew', carnivore: true, radius: 4.5, weight: 0.4, biomes: ['alpine'],
      food: 'trap', energy: 0, maxFruit: 3, grow: 0.1, spread: 0.7, life: 2500, seedDist: [30, 90],
    },
    pitcher_plant: {
      name: 'Pitcher plant', color: '#4a8a3a', fruitColor: '#a83a4a', shape: 'pitcher', carnivore: true, radius: 5.5, weight: 0.25, biomes: ['wetland', 'forest'],
      food: 'trap', energy: 0, maxFruit: 3, grow: 0.1, spread: 0.6, life: 3000, seedDist: [30, 90], habitat: 'wet',
    },
    venus_flytrap: {
      name: 'Venus flytrap', color: '#5a9a3a', fruitColor: '#c04a4a', shape: 'flytrap', carnivore: true, radius: 5, weight: 0.25, biomes: ['wetland'],
      food: 'trap', energy: 0, maxFruit: 3, grow: 0.1, spread: 0.6, life: 2800, seedDist: [30, 90], habitat: 'wet',
    },
    forked_sundew: {
      name: 'Forked sundew', color: '#a83a2a', fruitColor: '#e8b8a8', shape: 'sundew', carnivore: true, radius: 5.5, weight: 0.3, biomes: ['wetland', 'scrub'],
      food: 'trap', energy: 0, maxFruit: 3, grow: 0.12, spread: 0.7, life: 2500, seedDist: [30, 90], habitat: 'wet',
    },
    bladderwort: {
      name: 'Bladderwort', color: '#7a9a3a', fruitColor: '#f0e060', shape: 'sundew', carnivore: true, radius: 4, weight: 0.3, biomes: ['wetland'],
      food: 'trap', energy: 0, maxFruit: 3, grow: 0.14, spread: 0.8, life: 2200, seedDist: [30, 90], habitat: 'wet',
    },
    cobra_lily: {
      name: 'Cobra lily', color: '#6a9a3a', fruitColor: '#8a3a5a', shape: 'pitcher', carnivore: true, radius: 6, weight: 0, biomes: ['wetland', 'forest'],
      food: 'trap', energy: 0, maxFruit: 3, grow: 0.1, spread: 0.6, life: 3000, seedDist: [30, 90], habitat: 'wet',
    },
    gorse: {
      name: 'Gorse', color: '#3a5a2a', fruitColor: '#6a5a2a', shape: 'shrub', radius: 6, weight: 0, biomes: ['lowland', 'scrub', 'dunes'],
      food: 'seed', energy: 0.6, maxFruit: 4, grow: 1.4, spread: 2.2, life: 3500, seedDist: [40, 120],
    },
    scotch_broom: {
      name: 'Scotch broom', color: '#4a7a2a', fruitColor: '#4a4a2a', shape: 'shrub', radius: 6, weight: 0, biomes: ['lowland', 'scrub', 'dunes'],
      food: 'seed', energy: 0.6, maxFruit: 4, grow: 1.3, spread: 2.0, life: 3000, seedDist: [40, 120],
    },
    blackberry: {
      name: 'Blackberry', color: '#3a5a2e', fruitColor: '#2a1a3a', shape: 'vine', radius: 6, weight: 0, biomes: ['lowland', 'scrub', 'forest', 'wetland'],
      energy: 1.0, maxFruit: 5, grow: 1.5, spread: 2.0, life: 3000, seedDist: [40, 140],
    },
    old_mans_beard: {
      name: "Old man's beard", color: '#6a8a4a', fruitColor: '#f0f0e0', shape: 'vine', radius: 7, weight: 0, biomes: ['forest', 'scrub', 'lowland'],
      food: 'seed', energy: 0.5, maxFruit: 4, grow: 1.3, spread: 2.0, life: 3000, seedDist: [50, 150],
    },
    wilding_pine: {
      name: 'Wilding pine', color: '#2a4a2a', fruitColor: '#8a6a3a', shape: 'conifer', radius: 11, weight: 0, biomes: ['lowland', 'scrub', 'alpine'],
      food: 'seed', energy: 0.8, maxFruit: 4, grow: 0.8, spread: 1.8, life: 5000, seedDist: [60, 200], habitat: 'dry',
    },
    pampas_grass: {
      name: 'Pampas grass', color: '#9aaa5a', fruitColor: '#f0e8d0', shape: 'flax', radius: 7, weight: 0, biomes: ['lowland', 'scrub', 'dunes'],
      food: 'seed', energy: 0.5, maxFruit: 4, grow: 1.4, spread: 2.0, life: 3000, seedDist: [50, 160],
    },
    privet: {
      name: 'Tree privet', color: '#2a5a3a', fruitColor: '#2a2a4a', shape: 'shrub', radius: 7, weight: 0, biomes: ['lowland', 'forest', 'scrub'],
      energy: 0.8, maxFruit: 5, grow: 1.2, spread: 2.0, life: 3500, seedDist: [40, 140],
    },
    banana_passionfruit: {
      name: 'Banana passionfruit', color: '#3a7a3a', fruitColor: '#f0c840', shape: 'vine', radius: 6, weight: 0, biomes: ['forest', 'scrub'],
      energy: 1.2, maxFruit: 4, grow: 1.4, spread: 1.9, life: 2800, seedDist: [50, 160],
    },
    field_mushroom: {
      name: "Field mushroom", color: '#e8dcc8', fruitColor: '#f4ece0', shape: 'mushroom', mushroom: true, radius: 4, weight: 0, biomes: ['lowland', 'forest'],
      food: 'foliage', energy: 0.5, maxFruit: 3, grow: 1.5, spread: 1.3, life: 1500, habitat: 'wet'
    },
    ink_cap: {
      name: "Common ink cap", color: '#a8a8a8', fruitColor: '#d0d0d0', shape: 'mushroom', mushroom: true, radius: 4, weight: 0, biomes: ['forest', 'wetland'],
      food: 'foliage', energy: 0.5, maxFruit: 3, grow: 1.5, spread: 1.3, life: 1500, habitat: 'wet',
    },
    turkey_tail: {
      name: "Turkey tail", color: '#8a6a4a', fruitColor: '#c8a878', shape: 'bracket', mushroom: true, needs: ['log','group:trees'], radius: 4, weight: 0, biomes: ['forest', 'wetland'],
      food: 'foliage', energy: 0.5, maxFruit: 3, grow: 1.5, spread: 1.3, life: 1500, habitat: 'wet',
    },
    honey_fungus: {
      name: "Honey fungus", color: '#c8963a', fruitColor: '#e8c878', shape: 'mushroom', mushroom: true, needs: ['group:trees'], radius: 4, weight: 0, biomes: ['forest', 'wetland'],
      food: 'foliage', energy: 0.5, maxFruit: 3, grow: 1.5, spread: 1.3, life: 1500, habitat: 'wet',
    },
    orange_peel_fungus: {
      name: "Orange peel fungus", color: '#e8883a', fruitColor: '#f4b068', shape: 'cup', mushroom: true, radius: 4, weight: 0, biomes: ['forest', 'wetland'],
      food: 'foliage', energy: 0.5, maxFruit: 3, grow: 1.5, spread: 1.3, life: 1500, habitat: 'wet',
    },
    starfish_stinkhorn: {
      name: "Starfish stinkhorn", color: '#d8483a', fruitColor: '#f0d0a0', shape: 'star', mushroom: true, radius: 4, weight: 0, biomes: ['forest', 'wetland'],
      food: 'foliage', energy: 0.5, maxFruit: 3, grow: 1.5, spread: 1.3, life: 1500, habitat: 'wet',
    },
    earthstar: {
      name: "Earthstar", color: '#a89070', fruitColor: '#d8c8a8', shape: 'puffball', mushroom: true, radius: 4.5, weight: 0, biomes: ['forest', 'wetland'],
      food: 'foliage', energy: 0.5, maxFruit: 3, grow: 1.5, spread: 1.3, life: 1500, habitat: 'wet',
    },
    fly_agaric: {
      name: "Fly agaric", color: '#c8402a', fruitColor: '#f2f2f2', shape: 'mushroom', mushroom: true, needs: ['group:trees'], radius: 4, weight: 0, biomes: ['forest', 'wetland'],
      toxic: ['possum', 'rabbit', 'deer', 'pig', 'rodent', 'wallaby'],
      food: 'foliage', energy: 0.5, maxFruit: 3, grow: 1.5, spread: 1.3, life: 1500, habitat: 'wet',
    },
    ghost_fungus: {
      name: "Ghost fungus", color: '#d8e8c8', fruitColor: '#b8f0a8', shape: 'mushroom', mushroom: true, needs: ['ponga'], radius: 4, weight: 0, biomes: ['forest', 'wetland'],
      food: 'foliage', energy: 0.5, maxFruit: 3, grow: 1.5, spread: 1.3, life: 1500, habitat: 'wet',
    },
    sky_blue_mushroom: {
      name: "Sky-blue mushroom", color: '#4a8ac8', fruitColor: '#8ac0e8', shape: 'mushroom', mushroom: true, radius: 4, weight: 0, biomes: ['forest', 'wetland'],
      food: 'foliage', energy: 0.5, maxFruit: 3, grow: 1.5, spread: 1.3, life: 1500, habitat: 'wet',
    },
    bracket_fungus: {
      name: "Bracket fungus", color: '#a8825a', fruitColor: '#d8b88a', shape: 'bracket', mushroom: true, needs: ['group:trees','log'], radius: 4, weight: 0, biomes: ['forest', 'wetland'],
      food: 'foliage', energy: 0.5, maxFruit: 3, grow: 1.5, spread: 1.3, life: 1500, habitat: 'wet',
    },
    coral_fungus: {
      name: "Coral fungus", color: '#e0a870', fruitColor: '#f0c898', shape: 'coral', mushroom: true, needs: ['group:trees'], radius: 4, weight: 0, biomes: ['forest', 'wetland'],
      toxic: ['possum', 'rodent'],
      food: 'foliage', energy: 0.5, maxFruit: 3, grow: 1.5, spread: 1.3, life: 1500, habitat: 'wet',
    },
    bird_nest_fungus: {
      name: "Bird's nest fungus", color: '#8a7a5a', fruitColor: '#c8b890', shape: 'cup', mushroom: true, needs: ['log'], radius: 4, weight: 0, biomes: ['forest', 'wetland'],
      food: 'foliage', energy: 0.5, maxFruit: 3, grow: 1.5, spread: 1.3, life: 1500, habitat: 'wet',
    },
    puffball: {
      name: "Giant puffball", color: '#e8e4d0', fruitColor: '#f6f2e0', shape: 'puffball', mushroom: true, radius: 5.5, weight: 0, biomes: ['forest', 'wetland'],
      food: 'foliage', energy: 0.5, maxFruit: 3, grow: 1.5, spread: 1.3, life: 1500, habitat: 'wet',
    },
    wood_ear: {
      name: "Wood ear fungus", color: '#8a5a4a', fruitColor: '#b88a78', shape: 'jelly', mushroom: true, needs: ['log'], radius: 4, weight: 0, biomes: ['forest', 'wetland'],
      food: 'foliage', energy: 0.5, maxFruit: 3, grow: 1.5, spread: 1.3, life: 1500, habitat: 'wet',
    },
    hinau: {
      name: "Hinau", color: '#3a6a3a', fruitColor: '#6a3a5a', shape: 'tree', radius: 11, weight: 0, biomes: ['forest'],
      food: 'fruit', energy: 1.2, maxFruit: 4, grow: 0.9, spread: 1, life: 3500,
    },
    kohekohe: {
      name: "Kohekohe", color: '#3a7a3a', fruitColor: '#e8b868', shape: 'tree', radius: 10, weight: 0, biomes: ['forest'],
      food: 'fruit', energy: 1.1, maxFruit: 4, grow: 0.9, spread: 1, life: 3500,
    },
    pukatea: {
      name: "Pukatea", color: '#3a6a4a', fruitColor: '#d8d8b8', shape: 'tree', radius: 11, weight: 0, biomes: ['forest'],
      toxic: ['deer', 'possum', 'caprid'],
      food: 'seed', energy: 0.9, maxFruit: 4, grow: 0.9, spread: 1, life: 3500,
    },
    northern_rata: {
      name: "Northern rata", color: '#2a6a3a', fruitColor: '#d03a2a', shape: 'tree', radius: 11, weight: 0, biomes: ['forest'],
      food: 'foliage', energy: 0.8, maxFruit: 4, grow: 0.9, spread: 1, life: 3500,
    },
    hangehange: {
      name: "Hangehange", color: '#5a9a4a', fruitColor: '#d85a3a', shape: 'shrub', radius: 6.5, weight: 0, biomes: ['forest'],
      food: 'fruit', energy: 0.9, maxFruit: 4, grow: 0.9, spread: 1, life: 3500,
    },
    five_finger: {
      name: "Five-finger (puahou)", color: '#4a8a4a', fruitColor: '#4a3a5a', shape: 'tree', radius: 8, weight: 0, biomes: ['forest'],
      food: 'fruit', energy: 0.9, maxFruit: 4, grow: 0.9, spread: 1, life: 3500,
    },
    lancewood: {
      name: "Lancewood", color: '#4a6a3a', fruitColor: '#2a2a2a', shape: 'tree', radius: 8, weight: 0, biomes: ['forest'],
      food: 'fruit', energy: 0.7, maxFruit: 4, grow: 0.9, spread: 1, life: 3500,
    },
    native_clematis: {
      name: "Native clematis", color: '#6a9a4a', fruitColor: '#f8f8f0', shape: 'vine', radius: 6, weight: 0, biomes: ['forest'],
      food: 'seed', energy: 0.8, maxFruit: 4, grow: 0.9, spread: 1, life: 3500,
    },
    pate: {
      name: "Pate", color: '#5a8a4a', fruitColor: '#6a3a6a', shape: 'shrub', radius: 6.5, weight: 0, biomes: ['forest'],
      food: 'fruit', energy: 0.8, maxFruit: 4, grow: 0.9, spread: 1, life: 3500,
    },
    nz_flax_lily: {
      name: "Rengarenga lily", color: '#5a9a4a', fruitColor: '#d8e8f8', shape: 'flower', radius: 6, weight: 0, biomes: ['forest'],
      food: 'seed', energy: 0.9, maxFruit: 4, grow: 0.9, spread: 1, life: 3500,
    },
    bush_lawyer: {
      name: "Bush lawyer (tataramoa)", color: '#4a6a3a', fruitColor: '#d84a3a', shape: 'vine', radius: 6, weight: 0, biomes: ['forest'],
      food: 'fruit', energy: 0.9, maxFruit: 4, grow: 0.9, spread: 1, life: 3500,
    },
    native_orchid: {
      name: "Native orchid", color: '#7a5a8a', fruitColor: '#e8c8f0', shape: 'flower', radius: 3.5, weight: 0, biomes: ['forest'],
      food: 'foliage', energy: 0.4, maxFruit: 4, grow: 0.9, spread: 1, life: 3500,
    },
  };

  // true when this animal is harmed by eating the plant (token = species, group or family id)
  const poisonsAnimal = (plant, animal) => !!plant.toxic && plant.toxic.some(t => t === animal.id || t === animal.group || t === animal.family);

  const table = {}, ids = [];
  for (const id in defs) {
    const sp = Object.assign({}, defaults, defs[id]);
    sp.id = id;
    table[id] = sp; ids.push(id);
  }

  Evo.grassTypes = grassTypes;
  Evo.biomes = biomes;
  Evo.biomeIndex = biomeIndex;
  Evo.featureKinds = featureKinds;
  Evo.featureFits = featureFits;
  Evo.poisonsAnimal = poisonsAnimal;
  const plantGroups = [
    { id: 'trees', name: 'Trees' }, { id: 'shrubs', name: 'Shrubs' }, { id: 'vines', name: 'Vines' }, { id: 'ferns', name: 'Ferns' },
    { id: 'flaxes', name: 'Flaxes & grasses' }, { id: 'flowers', name: 'Flowers' }, { id: 'carnivorous', name: 'Carnivorous plants' },
    { id: 'capfungi', name: 'Mushrooms & toadstools' }, { id: 'brackets', name: 'Bracket & jelly fungi (decomposers)' },
    { id: 'puffballs', name: 'Puffballs & stinkhorns' }, { id: 'cups', name: 'Coral & cup fungi' },
  ];
  const FUNGI_GROUP = {
    bracket_fungus: 'brackets', wood_ear: 'brackets', turkey_tail: 'brackets', honey_fungus: 'brackets', ink_cap: 'brackets',
    giant_puffball: 'puffballs', bird_nest_fungus: 'puffballs', starfish_stinkhorn: 'puffballs', earthstar: 'puffballs',
    coral_fungus: 'cups', orange_peel_fungus: 'cups',
  };
  const SHAPE_GROUP = { tree: 'trees', conifer: 'trees', palm: 'trees', shrub: 'shrubs', vine: 'vines', fern: 'ferns', flax: 'flaxes', flower: 'flowers' };
  for (const id of ids) { const sp = table[id]; sp.group = sp.mushroom ? (FUNGI_GROUP[id] || 'capfungi') : sp.carnivore ? 'carnivorous' : SHAPE_GROUP[sp.shape] || 'shrubs'; }
  Evo.plantGroups = plantGroups;
  Evo.decomposers = ids.filter(id => table[id].group === 'brackets');
  Evo.plants = table;
  Evo.plantIds = ids;
})(typeof window !== 'undefined' ? window : globalThis);
