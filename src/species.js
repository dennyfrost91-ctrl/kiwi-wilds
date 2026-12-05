/* Species data. Each animal group (kiwi, deer, ...) has several real NZ species, each its own
   entry in the table with distinct genes/size/lifespan/colour. Animals only mate within their own species.
   Trophic levels: 1 producers (plants, grass) < 2 herbivores/omnivores < 3 small predators < 4 feral cat.
   Predators hunt the species/groups in `prey` ("deer:young" = only juveniles; names match a group or a species id). */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});

  // diet entries: type = fruit | foliage | seed (standing plants, see plants.js) | grass; eff = digestion efficiency;
  // only = restrict to some plant species; mult = per grass-type appetite (e.g. kiwi find more insects in leaf litter);
  // fallback = only eaten when quite hungry (kiwi probe for insects & worms in grass). Meat comes from the prey list.
  const extraFacts = {};
  const LITTER = { litter: 3, herbfield: 1.2, tussock: 0.8 };
  const groups = {
    kiwi: {
      name: 'Kiwi', color: '#8a6a3c', shape: 'kiwi',
      base: {
        diet: [{ type: 'fruit', eff: 1.0 }, { type: 'seed', eff: 0.6 },
          { type: 'grass', eff: 0.09, fallback: true, label: 'insects & worms', mult: LITTER }],
        prey: [], nocturnal: true, flightless: true,
        genes: { vision: 95, speed: 25, size: 1.0, metabolism: 1.0, repro: 0.7 },
        radius: 8, lifespan: 700, matureAge: 90,
        litter: [1, 1], gestation: 0, mateCooldown: 35, monogamous: true,
        fleeBoost: 1.25, burst: 7, meatValue: 70, eggSize: 1.6,
        parenting: { mode: 'incubate', incubation: 40, eggCost: 22 },
      },
      species: {
        brown_kiwi: { name: 'North Island brown kiwi', color: '#8a6a3c' },
        little_spotted_kiwi: {
          name: 'Little spotted kiwi', color: '#d6b84f', spots: true, radius: 7, lifespan: 620, matureAge: 75, meatValue: 55,
          genes: { vision: 100, speed: 27, size: 0.8 }, parenting: { incubation: 34, eggCost: 18 },
        },
        great_spotted_kiwi: {
          name: 'Great spotted kiwi (roroa)', color: '#6f8ea0', spots: true, radius: 9, lifespan: 780, matureAge: 105, meatValue: 85,
          genes: { vision: 90, speed: 24, size: 1.15 }, parenting: { incubation: 46, eggCost: 26 },
        },
        rowi: {
          name: 'Rowi', color: '#c08a86', lifespan: 820, matureAge: 110, mateCooldown: 45,
          genes: { vision: 92, speed: 25, size: 1.05, repro: 0.6 },
        },
        tokoeka: {
          name: 'Tokoeka', color: '#a0522d', lifespan: 740, matureAge: 95,
          genes: { vision: 96, speed: 26, size: 1.05, repro: 0.68 },
        },
      },
    },
    possum: {
      name: 'Possum', color: '#8d8f94', shape: 'possum',
      base: {
        diet: [{ type: 'fruit', eff: 1.0 }, { type: 'foliage', eff: 0.9 }, { type: 'seed', eff: 0.5 }, { type: 'grass', eff: 0.6 }],
        prey: [], nocturnal: true,
        genes: { vision: 110, speed: 30, size: 1.0, metabolism: 1.0, repro: 0.65 },
        radius: 8, lifespan: 600, matureAge: 90,
        litter: [1, 1], gestation: 12, mateCooldown: 40,
        fleeBoost: 1.25, burst: 7, meatValue: 70,
        parenting: { mode: 'carry', pouchTime: 35, carryTime: 75, weanAge: 95 },
      },
      species: {
        brushtail_possum: { name: 'Common brushtail possum', color: '#8d8f94' },
        black_possum: { name: 'Black brushtail possum', color: '#3c3e46', genes: { vision: 115, size: 1.05 }, lifespan: 640 },
        golden_possum: { name: 'Golden brushtail possum', color: '#dcab3a', genes: { vision: 105, speed: 31, repro: 0.62 }, mateCooldown: 45 },
      },
    },
    deer: {
      name: 'Deer', color: '#b4673a', shape: 'deer',
      base: {
        diet: [{ type: 'grass', eff: 1.0 }, { type: 'foliage', eff: 0.9 }, { type: 'fruit', eff: 0.6 }, { type: 'seed', eff: 0.5 }],
        prey: [],
        genes: { vision: 190, speed: 60, size: 1.0, metabolism: 1.0, repro: 0.7 },
        radius: 11, lifespan: 750, matureAge: 120,
        litter: [1, 1], gestation: 25, mateCooldown: 65,
        fleeBoost: 1.3, burst: 9, meatValue: 100,
        parenting: { mode: 'nurseHide', hideAge: 45, weanAge: 110, nurseInterval: 18, nurseTime: 4 },
      },
      species: {
        red_deer: { name: 'Red deer', color: '#c0653a' },
        fallow_deer: {
          name: 'Fallow deer', color: '#e3bd78', spots: true, radius: 9.5, lifespan: 700, matureAge: 105, gestation: 22, meatValue: 85,
          genes: { vision: 175, speed: 58, size: 0.9 },
        },
        sika_deer: {
          name: 'Sika deer', color: '#5f4630', radius: 8.5, lifespan: 700, matureAge: 100, meatValue: 75,
          diet: [{ type: 'grass', eff: 1.0 }, { type: 'foliage', eff: 1.0 }, { type: 'fruit', eff: 0.8 }, { type: 'seed', eff: 0.6 }],
          genes: { vision: 165, speed: 54, size: 0.85 },
        },
        whitetail_deer: {
          name: 'White-tailed deer', color: '#cf9a5e', radius: 9.5, lifespan: 650, meatValue: 85,
          genes: { vision: 180, speed: 64, size: 0.9, repro: 0.72 },
        },
        sambar_deer: {
          name: 'Sambar deer', color: '#7a5d49', radius: 13, lifespan: 820, matureAge: 135, gestation: 30, mateCooldown: 85, meatValue: 130,
          genes: { vision: 175, speed: 52, size: 1.2, repro: 0.65 },
        },
      },
    },
    rabbit: {
      name: 'Rabbit & hare', color: '#c9b79c', shape: 'rabbit',
      base: {
        diet: [{ type: 'grass', eff: 1.0, mult: { herbfield: 1.2 } }, { type: 'foliage', eff: 0.5 }, { type: 'fruit', eff: 0.4 }],
        prey: [],
        genes: { vision: 110, speed: 48, size: 1.0, metabolism: 1.0, repro: 0.55 },
        radius: 6, lifespan: 380, matureAge: 50,
        litter: [2, 4], gestation: 12, mateCooldown: 45,
        fleeBoost: 1.35, burst: 6, meatValue: 60,
        parenting: { mode: 'nest', nestBuild: 5, weanAge: 32, nurseInterval: 10, nurseTime: 3 },
      },
      species: {
        european_rabbit: { name: 'European rabbit', color: '#c9b79c' },
        brown_hare: {
          name: 'Brown hare', color: '#a8793f', ears: 1.5, radius: 8, lifespan: 420, matureAge: 60, mateCooldown: 55, litter: [2, 3], meatValue: 80,
          genes: { vision: 150, speed: 72, size: 1.15, repro: 0.5 },
          parenting: { nestBuild: 3, weanAge: 18, nurseInterval: 14 },
        },
      },
    },
    mustelid: {
      name: 'Mustelid', color: '#b4572e', shape: 'mustelid', level: 3,
      base: {
        diet: [], prey: [],
        genes: { vision: 130, speed: 52, size: 1.0, metabolism: 1.0, repro: 0.6 },
        radius: 6, lifespan: 420, matureAge: 60,
        litter: [2, 4], gestation: 14, mateCooldown: 32,
        fleeBoost: 1.2, burst: 12, meatValue: 38,
        parenting: { mode: 'bringFood', denAge: 40, weanAge: 70 },
      },
      species: {
        stoat: {
          name: 'Stoat', color: '#b4572e', mark: 'belly',
          prey: ['rabbit', 'kiwi', 'possum:young', 'ferret:young', 'weasel:young', 'rodent', 'lizard', 'bird:young', 'kakapo',
            'hedgehog:young', 'wallaby:young'],
        },
        ferret: {
          name: 'Ferret', color: '#d9c27a', mark: 'mask', radius: 7, lifespan: 450, matureAge: 65, meatValue: 45, mateCooldown: 38,
          genes: { vision: 125, speed: 50, size: 1.1 },
          prey: ['rabbit', 'kiwi', 'possum:young', 'stoat:young', 'weasel:young', 'rodent', 'lizard', 'bird:young', 'hedgehog',
            'wallaby:young'],
          parenting: { weanAge: 75 },
        },
        weasel: {
          name: 'Weasel', color: '#7c4a2b', mark: 'belly', radius: 4.8, lifespan: 330, matureAge: 40, meatValue: 25, litter: [3, 5], burst: 11,
          genes: { vision: 105, speed: 50, size: 0.8, repro: 0.55 },
          prey: ['rabbit:young', 'kiwi:young', 'rodent', 'lizard', 'bird:young'],
          parenting: { denAge: 30, weanAge: 55 },
        },
      },
    },
    cat: {
      name: 'Cat', color: '#e0893a', shape: 'cat', level: 4,
      base: {
        diet: [], prey: [], nocturnal: true,
        genes: { vision: 190, speed: 58, size: 1.2, metabolism: 1.0, repro: 0.65 },
        radius: 9, lifespan: 650, matureAge: 100,
        litter: [2, 4], gestation: 20, mateCooldown: 50,
        fleeBoost: 1.2, burst: 14, meatValue: 80,
        parenting: { mode: 'bringFood', denAge: 50, weanAge: 90 },
      },
      species: {
        feral_cat: {
          name: 'Feral cat', color: '#e0893a',
          prey: ['rabbit', 'kiwi', 'possum', 'stoat', 'ferret', 'weasel', 'deer:young', 'rodent', 'lizard', 'bird', 'hedgehog:young',
            'wallaby:young', 'caprid:young', 'pig:young'],
        },
      },
    },
    bird: {
      name: 'Bird', color: '#3d7fa8', shape: 'bird',
      base: {
        diet: [{ type: 'fruit', eff: 0.9 }, { type: 'seed', eff: 0.8 }, { type: 'foliage', eff: 0.5 },
          { type: 'grass', eff: 0.1, fallback: true, label: 'insects & worms', mult: LITTER }],
        prey: [], beak: '#c9a24a',
        genes: { vision: 125, speed: 38, size: 1.0, metabolism: 1.0, repro: 0.66 },
        radius: 8, lifespan: 700, matureAge: 80,
        litter: [1, 1], gestation: 0, mateCooldown: 40, monogamous: true,
        fleeBoost: 1.3, burst: 8, meatValue: 60,
        parenting: { mode: 'incubate', incubation: 36, eggCost: 18 },
      },
      species: {
        weka: {
          name: 'Weka', color: '#8b5a2b', radius: 8, lifespan: 650, matureAge: 70, meatValue: 55,
          diet: [{ type: 'fruit', eff: 0.8 }, { type: 'seed', eff: 0.6 }, { type: 'grass', eff: 0.14, label: 'insects & worms', mult: LITTER }],
          prey: ['lizard', 'house_mouse', 'bird:young'],
          genes: { vision: 130, speed: 42, size: 0.95 },
        },
        kotare: {
          name: 'Sacred kingfisher (kotare)', color: '#3a8aa8', beak: '#2a2a2a', fly: true, radius: 5, lifespan: 480, matureAge: 40, mateCooldown: 30, meatValue: 26,
          diet: [{ type: 'grass', eff: 0.4, label: 'insects & worms', mult: LITTER }],
          prey: ['lizard', 'weta', 'frog:young', 'house_mouse:young', 'inanga', 'common_bully', 'redfin_bully', 'upland_bully', 'bluegill_bully', 'common_smelt', 'koaro'],
          fleeBoost: 1.5, genes: { vision: 190, speed: 80, size: 0.6, repro: 0.7 }, parenting: { incubation: 22, eggCost: 9 },
        },
        matuku: {
          name: 'Australasian bittern (matuku)', color: '#6e5a3a', beak: '#b8a050', fly: true, radius: 9, lifespan: 700, matureAge: 90, mateCooldown: 55, meatValue: 70, nocturnal: true,
          diet: [{ type: 'grass', eff: 0.15, label: 'insects & worms', mult: LITTER }],
          prey: ['frog', 'lizard', 'rodent:young', 'weta', 'inanga', 'koaro', 'common_bully', 'redfin_bully', 'upland_bully', 'common_smelt', 'black_flounder', 'mudfish', 'banded_kokopu', 'shortfin_eel:young'],
          genes: { vision: 170, speed: 40, size: 1.1, repro: 0.6 }, parenting: { incubation: 32, eggCost: 18 },
        },
        koekoea: {
          name: 'Long-tailed cuckoo (koekoea)', color: '#8a6a44', beak: '#4a4a3a', fly: true, radius: 6.5, lifespan: 450, matureAge: 45, mateCooldown: 40, meatValue: 34,
          diet: [{ type: 'grass', eff: 0.2, label: 'insects & caterpillars', mult: LITTER }],
          prey: ['bird:young', 'weta', 'lizard:young'],
          fleeBoost: 1.5, genes: { vision: 180, speed: 84, size: 0.7, repro: 0.65 }, parenting: { incubation: 24, eggCost: 10 },
        },
        takahe: {
          name: 'Takahe', color: '#2a6f8f', beak: '#d9503a', radius: 11, lifespan: 900, matureAge: 120, mateCooldown: 70, meatValue: 110,
          diet: [{ type: 'grass', eff: 1.0, mult: { tussock: 1.5, herbfield: 1.1, litter: 0.5 } }, { type: 'seed', eff: 0.5 }],
          genes: { vision: 115, speed: 28, size: 1.3, repro: 0.6 }, parenting: { incubation: 48, eggCost: 28 },
        },
        pukeko: {
          name: 'Pukeko', color: '#3a4aa8', beak: '#d9503a', radius: 7.5, lifespan: 620, matureAge: 65, mateCooldown: 34, meatValue: 55,
          diet: [{ type: 'grass', eff: 0.9, mult: { herbfield: 1.2 } }, { type: 'seed', eff: 0.8 }, { type: 'fruit', eff: 0.6 }],
          genes: { vision: 120, speed: 40, size: 0.9 }, parenting: { incubation: 32, eggCost: 16 },
        },
        kakapo: {
          name: 'Kakapo', color: '#7fa84a', beak: '#d8c9a0', radius: 10, lifespan: 1000, matureAge: 150, mateCooldown: 110, meatValue: 90,
          nocturnal: true, flightless: true,
          diet: [{ type: 'fruit', eff: 1.0 }, { type: 'seed', eff: 0.9, only: ['rimu', 'red_beech'] }, { type: 'foliage', eff: 0.7 }],
          genes: { vision: 105, speed: 22, size: 1.2, repro: 0.72 }, parenting: { incubation: 52, eggCost: 30 },
        },
        kereru: {
          name: 'Kereru', color: '#3f7f6a', beak: '#d04a3a', fly: true, radius: 8, lifespan: 650, matureAge: 70, meatValue: 55,
          diet: [{ type: 'fruit', eff: 1.1 }, { type: 'foliage', eff: 0.7 }],
          fleeBoost: 1.5, genes: { vision: 175, speed: 78, size: 0.9, repro: 0.66 }, parenting: { incubation: 30, eggCost: 14 },
        },
        tui: {
          name: 'Tui', color: '#2a3f5a', beak: '#3a3a3a', fly: true, radius: 7, lifespan: 600, matureAge: 60, meatValue: 40,
          diet: [{ type: 'fruit', eff: 0.8 }, { type: 'foliage', eff: 0.5 }, { type: 'grass', eff: 0.14, label: 'nectar & insects', mult: LITTER }],
          fleeBoost: 1.5, genes: { vision: 165, speed: 74, size: 0.8, repro: 0.7 }, parenting: { incubation: 26, eggCost: 12 },
        },
        bellbird: {
          name: 'Bellbird (korimako)', color: '#6f8f3a', beak: '#4a4a3a', fly: true, radius: 5.5, lifespan: 480, matureAge: 45, mateCooldown: 32, meatValue: 28,
          diet: [{ type: 'fruit', eff: 0.7 }, { type: 'foliage', eff: 0.4 }, { type: 'grass', eff: 0.16, label: 'nectar & insects', mult: LITTER }],
          fleeBoost: 1.5, genes: { vision: 150, speed: 70, size: 0.65, repro: 0.74 }, parenting: { incubation: 22, eggCost: 9 },
        },
        fantail: {
          name: 'Fantail (piwakawaka)', color: '#6a5a3a', beak: '#3a3a3a', fly: true, radius: 4.5, lifespan: 450, matureAge: 35, mateCooldown: 26, meatValue: 18,
          diet: [{ type: 'grass', eff: 0.9, label: 'flying insects', mult: LITTER }, { type: 'fruit', eff: 0.7 }],
          fleeBoost: 1.6, genes: { vision: 155, speed: 82, size: 0.5, repro: 0.8 }, parenting: { incubation: 18, eggCost: 7 },
        },
        robin: {
          name: 'NZ robin (toutouwai)', color: '#4a4f58', beak: '#2a2a2a', radius: 5.5, lifespan: 460, matureAge: 45, mateCooldown: 34, meatValue: 25,
          diet: [{ type: 'grass', eff: 0.3, label: 'insects & worms', mult: LITTER }, { type: 'fruit', eff: 0.4 }],
          genes: { vision: 125, speed: 44, size: 0.6, repro: 0.7 }, parenting: { incubation: 22, eggCost: 9 },
        },
        kea: {
          name: 'Kea', color: '#6a7a3a', beak: '#4a4a40', fly: true, radius: 9, lifespan: 800, matureAge: 90, mateCooldown: 60, meatValue: 60,
          diet: [{ type: 'seed', eff: 0.9 }, { type: 'fruit', eff: 0.8 }, { type: 'foliage', eff: 0.6 }, { type: 'grass', eff: 0.2, label: 'insects & carrion', mult: LITTER }],
          prey: ['house_mouse:young'],
          fleeBoost: 1.4, genes: { vision: 170, speed: 68, size: 1.0, repro: 0.62 }, parenting: { incubation: 28, eggCost: 15 },
        },
        kaka: {
          name: 'Kaka', color: '#7a5a3a', beak: '#4a4a40', fly: true, radius: 8.5, lifespan: 750, matureAge: 80, mateCooldown: 55, meatValue: 55,
          diet: [{ type: 'fruit', eff: 0.9 }, { type: 'seed', eff: 0.8 }, { type: 'foliage', eff: 0.6 }],
          fleeBoost: 1.4, genes: { vision: 165, speed: 66, size: 0.95, repro: 0.64 }, parenting: { incubation: 26, eggCost: 14 },
        },
        kokako: {
          name: "Kokako", color: "#5a6a7a", beak: "#2a2a2a", radius: 9, lifespan: 800, matureAge: 100, mateCooldown: 70, meatValue: 60,
          diet: [{ type: "fruit", eff: 1.0 }, { type: "foliage", eff: 0.8 }, { type: "grass", eff: 0.15, label: "insects", mult: LITTER }],
          genes: { vision: 130, speed: 40, size: 1.0, repro: 0.64 }, parenting: { incubation: 34, eggCost: 18 },
        },
        saddleback: {
          name: "Saddleback (tieke)", color: "#4a2f1f", beak: "#2a2a2a", radius: 6, lifespan: 480, matureAge: 45, mateCooldown: 34, meatValue: 32,
          diet: [{ type: "grass", eff: 0.9, label: "insects & worms", mult: LITTER }, { type: "fruit", eff: 0.7 }],
          genes: { vision: 125, speed: 46, size: 0.7, repro: 0.72 }, parenting: { incubation: 22, eggCost: 10 },
        },
        hihi: {
          name: "Hihi (stitchbird)", color: "#6a5a2a", beak: "#2a2a2a", fly: true, radius: 5, lifespan: 420, matureAge: 40, mateCooldown: 30, meatValue: 22,
          diet: [{ type: "fruit", eff: 0.9 }, { type: "grass", eff: 0.9, label: "nectar & insects", mult: LITTER }],
          fleeBoost: 1.5, genes: { vision: 150, speed: 72, size: 0.55, repro: 0.78 }, parenting: { incubation: 20, eggCost: 8 },
        },
        whio: {
          name: "Blue duck (whio)", color: "#6a7f94", beak: "#d8c0b0", radius: 8, lifespan: 700, matureAge: 80, mateCooldown: 55, meatValue: 55,
          diet: [{ type: "grass", eff: 0.9, label: "stream insects & larvae", mult: { litter: 1.6, meadow: 1.4 } }, { type: "foliage", eff: 0.4 }],
          genes: { vision: 130, speed: 40, size: 0.95, repro: 0.62 }, parenting: { incubation: 34, eggCost: 18 },
        },
        paradise_shelduck: {
          name: "Paradise shelduck (putangitangi)", color: "#5a3a2a", beak: "#2a2a2a", fly: true, radius: 9, lifespan: 700, matureAge: 70, meatValue: 65,
          diet: [{ type: "grass", eff: 1.0, mult: { herbfield: 1.2, meadow: 1.2 } }, { type: "seed", eff: 0.6 }],
          fleeBoost: 1.4, genes: { vision: 145, speed: 60, size: 1.05, repro: 0.68 }, parenting: { incubation: 32, eggCost: 16 },
        },
        rifleman: {
          name: "Rifleman (titipounamu)", color: "#8a9a4a", beak: "#2a2a2a", fly: true, radius: 3.8, lifespan: 360, matureAge: 30, mateCooldown: 24, meatValue: 10,
          diet: [{ type: "grass", eff: 1.0, label: "bark insects", mult: LITTER }, { type: "fruit", eff: 0.6 }],
          fleeBoost: 1.5, genes: { vision: 150, speed: 70, size: 0.4, repro: 0.82 }, parenting: { incubation: 16, eggCost: 6 },
        },
        tomtit: {
          name: "Tomtit (miromiro)", color: "#2a2a2a", beak: "#1a1a1a", fly: true, radius: 4.3, lifespan: 400, matureAge: 32, mateCooldown: 26, meatValue: 14,
          diet: [{ type: "grass", eff: 1.0, label: "insects", mult: LITTER }, { type: "fruit", eff: 0.6 }],
          fleeBoost: 1.5, genes: { vision: 145, speed: 72, size: 0.45, repro: 0.8 }, parenting: { incubation: 17, eggCost: 6 },
        },
        banded_rail: {
          name: 'Banded rail (moho-pereru)', color: '#7a5a44', beak: '#b86a4a', radius: 6, lifespan: 520, matureAge: 50, mateCooldown: 34, meatValue: 38,
          diet: [{ type: 'grass', eff: 0.5, label: 'insects, worms & snails', mult: { litter: 2, meadow: 1.2 } }, { type: 'seed', eff: 0.6 }],
          prey: ['weta', 'spider', 'skink:young', 'gecko:young', 'frog:young'],
          genes: { vision: 115, speed: 44, size: 0.65, repro: 0.7 }, parenting: { incubation: 22, eggCost: 9 },
        },
        spotless_crake: {
          name: 'Spotless crake (puweto)', color: '#2e3238', beak: '#8a8a6a', radius: 4.6, lifespan: 420, matureAge: 34, mateCooldown: 28, meatValue: 20,
          diet: [{ type: 'grass', eff: 0.7, label: 'insects & snails', mult: { litter: 2, meadow: 1.3 } }, { type: 'seed', eff: 0.7 }],
          prey: ['weta:young', 'spider', 'skink:young'],
          genes: { vision: 110, speed: 46, size: 0.42, repro: 0.76 }, parenting: { incubation: 18, eggCost: 6 },
        },
        karoro: {
          name: 'Southern black-backed gull (karoro)', color: '#dcdcd6', beak: '#e0b030', fly: true, radius: 9, lifespan: 760, matureAge: 70, mateCooldown: 44, meatValue: 60,
          diet: [{ type: 'fruit', eff: 0.5 }, { type: 'grass', eff: 0.3, label: 'scraps, carrion & insects', mult: LITTER }],
          prey: ['skink', 'gecko', 'weta', 'frog:young', 'common_smelt', 'redfin_bully'],
          fleeBoost: 1.3, genes: { vision: 190, speed: 64, size: 1.05, repro: 0.68 }, parenting: { incubation: 28, eggCost: 14 },
        },
        white_faced_heron: {
          name: 'White-faced heron (matuku moana)', color: '#7e8a96', beak: '#2a2a2a', fly: true, radius: 8.5, lifespan: 640, matureAge: 66, mateCooldown: 48, meatValue: 55,
          diet: [{ type: 'grass', eff: 0.2, label: 'insects & worms', mult: LITTER }, { type: 'aqua', eff: 0.3, label: 'water insects & crayfish' }],
          prey: ['frog', 'skink', 'gecko', 'weta', 'koaro', 'bluegill_bully', 'upland_bully', 'dwarf_galaxias', 'torrentfish', 'black_flounder:young'],
          genes: { vision: 190, speed: 52, size: 0.95, repro: 0.64 }, parenting: { incubation: 28, eggCost: 14 },
        },
        kawau_paka: {
          name: 'Little shag (kawau paka)', color: '#2a2e38', beak: '#c9a24a', fly: true, radius: 7.5, lifespan: 620, matureAge: 60, mateCooldown: 42, meatValue: 50,
          diet: [{ type: 'aqua', eff: 0.6, label: 'crayfish, shellfish & pond life' }],
          prey: ['torrentfish', 'black_flounder', 'mudfish', 'bluegill_bully', 'common_smelt', 'redfin_bully', 'banded_kokopu:young'],
          genes: { vision: 180, speed: 56, size: 0.85, repro: 0.66 }, parenting: { incubation: 26, eggCost: 12 },
        },
        kotuku: {
          name: 'White heron (kotuku)', color: '#f0f0e8', beak: '#d8b84a', fly: true, radius: 10.5, lifespan: 780, matureAge: 90, mateCooldown: 70, meatValue: 70,
          diet: [{ type: 'grass', eff: 0.15, label: 'insects', mult: LITTER }, { type: 'aqua', eff: 0.3, label: 'water insects & crayfish' }],
          prey: ['frog', 'common_bully', 'dwarf_galaxias', 'koaro', 'black_flounder:young'],
          genes: { vision: 200, speed: 48, size: 1.1, repro: 0.55 }, parenting: { incubation: 32, eggCost: 16 },
        },
        shining_cuckoo: {
          name: 'Shining cuckoo (pipiwharauroa)', color: '#4a8a5a', beak: '#3a3a2a', fly: true, radius: 4.8, lifespan: 380, matureAge: 36, mateCooldown: 34, meatValue: 15,
          diet: [{ type: 'grass', eff: 0.5, label: 'caterpillars & insects', mult: LITTER }, { type: 'fruit', eff: 0.4 }],
          prey: ['weta:young'],
          fleeBoost: 1.5, genes: { vision: 170, speed: 82, size: 0.45, repro: 0.78 }, parenting: { incubation: 20, eggCost: 7 },
        },
        silvereye: {
          name: "Silvereye (tauhou)", color: "#8aa87a", beak: "#4a4a3a", fly: true, radius: 4.2, lifespan: 400, matureAge: 30, mateCooldown: 24, meatValue: 12,
          diet: [{ type: "fruit", eff: 1.0 }, { type: "grass", eff: 0.8, label: "insects & nectar", mult: LITTER }],
          fleeBoost: 1.5, genes: { vision: 150, speed: 74, size: 0.42, repro: 0.82 }, parenting: { incubation: 15, eggCost: 6 },
        },
        grey_warbler: {
          name: 'Grey warbler (riroriro)', color: '#8a9486', beak: '#3a3a3a', fly: true, radius: 3.8, lifespan: 360, matureAge: 28, mateCooldown: 22, meatValue: 9,
          diet: [{ type: 'grass', eff: 0.9, label: 'tiny insects & spiders', mult: LITTER }],
          fleeBoost: 1.5, genes: { vision: 150, speed: 70, size: 0.35, repro: 0.85 }, parenting: { incubation: 14, eggCost: 4 },
        },
        fernbird: {
          name: 'Fernbird (mātātā)', color: '#7a5a3a', beak: '#4a3a2a', radius: 5, lifespan: 420, matureAge: 36, mateCooldown: 28, meatValue: 16,
          diet: [{ type: 'grass', eff: 0.8, label: 'insects & spiders', mult: LITTER }],
          genes: { vision: 120, speed: 44, size: 0.5, repro: 0.78 }, parenting: { incubation: 16, eggCost: 6 },
        },
        rock_wren: {
          name: 'Rock wren (tuke)', color: '#6a8a4a', beak: '#3a3a3a', radius: 3.6, lifespan: 380, matureAge: 30, mateCooldown: 26, meatValue: 8,
          diet: [{ type: 'grass', eff: 0.8, label: 'alpine insects', mult: LITTER }, { type: 'seed', eff: 0.4 }],
          fleeBoost: 1.4, genes: { vision: 130, speed: 50, size: 0.33, repro: 0.7 }, parenting: { incubation: 14, eggCost: 4 },
        },
        brown_creeper: {
          name: 'Brown creeper (pīpipi)', color: '#8a7050', beak: '#3a3a3a', fly: true, radius: 4, lifespan: 380, matureAge: 30, mateCooldown: 24, meatValue: 10,
          diet: [{ type: 'grass', eff: 0.8, label: 'insects from bark', mult: LITTER }],
          fleeBoost: 1.5, genes: { vision: 140, speed: 66, size: 0.38, repro: 0.8 }, parenting: { incubation: 14, eggCost: 5 },
        },
        mohua: {
          name: 'Yellowhead (mōhua)', color: '#e8c93a', beak: '#3a3a3a', fly: true, radius: 4.4, lifespan: 420, matureAge: 34, mateCooldown: 30, meatValue: 12,
          diet: [{ type: 'grass', eff: 0.8, label: 'insects & caterpillars', mult: LITTER }, { type: 'fruit', eff: 0.3 }],
          fleeBoost: 1.5, genes: { vision: 145, speed: 68, size: 0.42, repro: 0.72 }, parenting: { incubation: 18, eggCost: 6 },
        },
        kakariki: {
          name: 'Red-crowned parakeet (kākāriki)', color: '#5ab04a', beak: '#d8c9a0', fly: true, radius: 5.4, lifespan: 520, matureAge: 40, mateCooldown: 30, meatValue: 20,
          diet: [{ type: 'seed', eff: 0.9 }, { type: 'fruit', eff: 0.8 }, { type: 'foliage', eff: 0.6 }],
          fleeBoost: 1.5, genes: { vision: 150, speed: 72, size: 0.55, repro: 0.7 }, parenting: { incubation: 20, eggCost: 8 },
        },
        nz_pipit: {
          name: 'New Zealand pipit (pīhoihoi)', color: '#a8946a', beak: '#4a4a3a', radius: 4.6, lifespan: 400, matureAge: 32, mateCooldown: 26, meatValue: 12,
          diet: [{ type: 'grass', eff: 0.8, label: 'insects & seeds', mult: { tussock: 1.3, herbfield: 1.2, litter: 0.6 } }, { type: 'seed', eff: 0.5 }],
          genes: { vision: 140, speed: 56, size: 0.42, repro: 0.78 }, parenting: { incubation: 14, eggCost: 5 },
        },
        pateke: {
          name: 'Brown teal (pāteke)', color: '#8a6a44', beak: '#3a3a3a', fly: true, radius: 6.5, lifespan: 560, matureAge: 50, mateCooldown: 40, meatValue: 35,
          diet: [{ type: 'grass', eff: 0.6, label: 'worms & insects', mult: LITTER }, { type: 'seed', eff: 0.6 }, { type: 'aqua', eff: 0.4, label: 'pond life' }],
          genes: { vision: 130, speed: 52, size: 0.7, repro: 0.7 }, parenting: { incubation: 28, eggCost: 12 },
        },
        grey_duck: {
          name: 'Grey duck (pārera)', color: '#6a6458', beak: '#6a7a8a', fly: true, radius: 8, lifespan: 640, matureAge: 56, mateCooldown: 38, meatValue: 50,
          diet: [{ type: 'seed', eff: 0.7 }, { type: 'grass', eff: 0.4, label: 'plants & insects', mult: LITTER }, { type: 'aqua', eff: 0.5, label: 'pond life' }],
          genes: { vision: 130, speed: 56, size: 0.95, repro: 0.7 }, parenting: { incubation: 30, eggCost: 14 },
        },
        scaup: {
          name: 'New Zealand scaup (pāpango)', color: '#2a2e38', beak: '#6a7a8a', fly: true, radius: 6.8, lifespan: 560, matureAge: 50, mateCooldown: 40, meatValue: 38,
          diet: [{ type: 'aqua', eff: 0.8, label: 'pond life & water plants' }, { type: 'seed', eff: 0.4 }],
          genes: { vision: 130, speed: 50, size: 0.75, repro: 0.66 }, parenting: { incubation: 28, eggCost: 12 },
        },
        dabchick: {
          name: 'New Zealand dabchick (weweia)', color: '#5a4a3a', beak: '#3a3a3a', fly: true, radius: 5.4, lifespan: 480, matureAge: 40, mateCooldown: 32, meatValue: 22,
          diet: [{ type: 'aqua', eff: 0.9, label: 'water insects & tiny fish' }],
          genes: { vision: 140, speed: 44, size: 0.55, repro: 0.74 }, parenting: { incubation: 22, eggCost: 8 },
        },
        pied_stilt: {
          name: 'Pied stilt (poaka)', color: '#e8e8e2', beak: '#1a1a1a', fly: true, radius: 6, lifespan: 540, matureAge: 44, mateCooldown: 34, meatValue: 26,
          diet: [{ type: 'aqua', eff: 0.7, label: 'water insects & snails' }, { type: 'grass', eff: 0.4, label: 'insects & worms', mult: LITTER }],
          genes: { vision: 160, speed: 58, size: 0.6, repro: 0.72 }, parenting: { incubation: 24, eggCost: 9 },
        },
        black_stilt: {
          name: 'Black stilt (kakī)', color: '#1e1e24', beak: '#1a1a1a', fly: true, radius: 6, lifespan: 540, matureAge: 48, mateCooldown: 50, meatValue: 26,
          diet: [{ type: 'aqua', eff: 0.7, label: 'water insects' }, { type: 'grass', eff: 0.4, label: 'insects & worms', mult: LITTER }],
          genes: { vision: 160, speed: 58, size: 0.6, repro: 0.55 }, parenting: { incubation: 26, eggCost: 10 },
        },
        banded_dotterel: {
          name: 'Banded dotterel (pohowera)', color: '#a89a82', beak: '#2a2a2a', fly: true, radius: 4.6, lifespan: 420, matureAge: 34, mateCooldown: 28, meatValue: 12,
          diet: [{ type: 'grass', eff: 0.8, label: 'insects & sandhoppers', mult: LITTER }],
          fleeBoost: 1.4, genes: { vision: 150, speed: 66, size: 0.42, repro: 0.78 }, parenting: { incubation: 22, eggCost: 6 },
        },
        wrybill: {
          name: 'Wrybill (ngutuparore)', color: '#b8b8b0', beak: '#2a2a2a', fly: true, radius: 5, lifespan: 460, matureAge: 38, mateCooldown: 32, meatValue: 14,
          diet: [{ type: 'aqua', eff: 0.8, label: 'insects under river stones' }],
          fleeBoost: 1.4, genes: { vision: 150, speed: 66, size: 0.46, repro: 0.7 }, parenting: { incubation: 22, eggCost: 7 },
        },
        oystercatcher: {
          name: 'Variable oystercatcher (tōrea pango)', color: '#1e1e24', beak: '#e0602a', fly: true, radius: 7.2, lifespan: 640, matureAge: 56, mateCooldown: 40, meatValue: 38,
          diet: [{ type: 'aqua', eff: 0.7, label: 'shellfish & worms' }, { type: 'grass', eff: 0.4, label: 'worms & insects', mult: LITTER }],
          genes: { vision: 160, speed: 56, size: 0.8, repro: 0.7 }, parenting: { incubation: 28, eggCost: 12 },
        },
        shore_plover: {
          name: 'Shore plover (tuturuatu)', color: '#c8c2aa', beak: '#e0602a', fly: true, radius: 4.8, lifespan: 420, matureAge: 36, mateCooldown: 34, meatValue: 12,
          diet: [{ type: 'grass', eff: 0.8, label: 'sandhoppers & insects', mult: LITTER }],
          fleeBoost: 1.4, genes: { vision: 150, speed: 64, size: 0.44, repro: 0.68 }, parenting: { incubation: 24, eggCost: 6 },
        },
      },
    },
    moa: {
      name: 'Moa (extinct)', color: '#7a6a4a', shape: 'bird',
      base: {
        diet: [{ type: 'foliage', eff: 1.0 }, { type: 'fruit', eff: 0.8 }, { type: 'seed', eff: 0.6 }, { type: 'grass', eff: 0.5 }],
        prey: [], beak: '#6a5a3a', extinct: true, flightless: true,
        genes: { vision: 110, speed: 34, size: 1.5, metabolism: 1.0, repro: 0.5 },
        radius: 12, lifespan: 1300, matureAge: 190,
        litter: [1, 1], gestation: 0, mateCooldown: 110, monogamous: true,
        fleeBoost: 1.3, burst: 8, meatValue: 130,
        parenting: { mode: 'incubate', incubation: 60, eggCost: 36 },
      },
      species: {
        little_bush_moa: { name: 'Little bush moa', color: '#6a7a4a', radius: 8, lifespan: 1000, matureAge: 140, mateCooldown: 80, meatValue: 70, genes: { size: 0.9, speed: 38 }, parenting: { incubation: 48, eggCost: 22 } },
        upland_moa: { name: 'Upland moa', color: '#8a7a5a', radius: 9, lifespan: 1050, matureAge: 150, mateCooldown: 85, meatValue: 85, genes: { size: 1.0, speed: 36 }, parenting: { incubation: 50, eggCost: 26 } },
        mantells_moa: { name: "Mantell's moa", color: '#7a6048', radius: 9.5, genes: { size: 1.1 }, parenting: { incubation: 52, eggCost: 28 } },
        crested_moa: { name: 'Crested moa', color: '#5a6a5a', radius: 10, genes: { size: 1.2 } },
        eastern_moa: { name: 'Eastern moa', color: '#8a6a44', radius: 11, genes: { size: 1.3 } },
        stout_legged_moa: { name: 'Stout-legged moa', color: '#6a5238', radius: 11, genes: { size: 1.35, speed: 30 } },
        heavy_footed_moa: { name: 'Heavy-footed moa', color: '#5a4a38', radius: 12.5, mateCooldown: 120, genes: { size: 1.6, speed: 30 } },
        north_island_giant_moa: { name: 'North Island giant moa', color: '#5a5040', radius: 15, lifespan: 1500, matureAge: 220, mateCooldown: 140, meatValue: 190, genes: { size: 2.0, speed: 36, vision: 120 }, parenting: { incubation: 70, eggCost: 44 } },
        south_island_giant_moa: { name: 'South Island giant moa', color: '#6a5a44', radius: 16, lifespan: 1500, matureAge: 230, mateCooldown: 150, meatValue: 210, genes: { size: 2.2, speed: 36, vision: 120 }, parenting: { incubation: 72, eggCost: 48 } },
      },
    },
    lostbird: {
      name: 'Lost bird (extinct)', color: '#4a5a6a', shape: 'bird',
      base: {
        diet: [{ type: 'fruit', eff: 0.9 }, { type: 'seed', eff: 0.7 }, { type: 'grass', eff: 0.5, label: 'insects & worms', mult: LITTER }],
        prey: [], beak: '#c9a24a', extinct: true,
        genes: { vision: 130, speed: 44, size: 0.7, metabolism: 1.0, repro: 0.6 },
        radius: 6, lifespan: 520, matureAge: 50,
        litter: [1, 1], gestation: 0, mateCooldown: 40, monogamous: true,
        fleeBoost: 1.3, burst: 8, meatValue: 35,
        parenting: { mode: 'incubate', incubation: 26, eggCost: 12 },
      },
      species: {
        huia: { name: 'Huia', color: '#1e2a2e', beak: '#e8e0c0', fly: true, radius: 8, lifespan: 560, matureAge: 60, mateCooldown: 55, meatValue: 55, diet: [{ type: 'grass', eff: 0.7, label: 'huhu grubs & insects', mult: LITTER }, { type: 'fruit', eff: 0.6 }], genes: { vision: 140, speed: 48, size: 0.85, repro: 0.5 }, parenting: { incubation: 30, eggCost: 14 } },
        piopio: { name: 'Piopio', color: '#6a5a3a', beak: '#3a3a3a', fly: true, radius: 6.5, genes: { size: 0.65 }, parenting: { incubation: 24, eggCost: 10 } },
        bush_wren: { name: 'Bush wren (mātuhituhi)', color: '#7a8a4a', beak: '#3a3a3a', radius: 3.4, lifespan: 360, matureAge: 28, mateCooldown: 28, meatValue: 8, diet: [{ type: 'grass', eff: 0.9, label: 'tiny insects', mult: LITTER }], fleeBoost: 1.4, genes: { speed: 50, size: 0.3, repro: 0.7 }, parenting: { incubation: 14, eggCost: 4 } },
        nz_raven: { name: 'New Zealand raven', color: '#1a1a20', beak: '#2a2a2a', fly: true, radius: 8.5, lifespan: 680, meatValue: 55, diet: [{ type: 'fruit', eff: 0.6 }, { type: 'grass', eff: 0.4, label: 'carrion & insects', mult: LITTER }], prey: ['lizard', 'weta', 'bird:young'], genes: { vision: 170, speed: 66, size: 0.9 }, parenting: { incubation: 30, eggCost: 14 } },
        nz_swan: { name: 'New Zealand swan', color: '#2a2a2e', beak: '#d9503a', fly: true, radius: 11, lifespan: 800, matureAge: 90, mateCooldown: 60, meatValue: 100, diet: [{ type: 'grass', eff: 0.9, mult: { herbfield: 1.2 } }, { type: 'aqua', eff: 0.5, label: 'water plants' }], genes: { vision: 140, speed: 42, size: 1.3 }, parenting: { incubation: 38, eggCost: 24 } },
        adzebill: { name: 'Adzebill', color: '#6a4a3a', beak: '#3a3a3a', flightless: true, radius: 10, lifespan: 900, matureAge: 110, mateCooldown: 80, meatValue: 100, diet: [{ type: 'grass', eff: 0.2, label: 'worms & insects', mult: LITTER }], prey: ['lizard', 'frog', 'weta', 'kiwi:young', 'rodent', 'bird:young'], genes: { vision: 140, speed: 36, size: 1.3, repro: 0.5 }, parenting: { incubation: 42, eggCost: 26 } },
      },
    },
    raptor: {
      name: 'Bird of prey', color: '#8a5a2a', shape: 'raptor', level: 3,
      base: {
        diet: [], prey: [], fly: true, beak: '#d8b84a',
        genes: { vision: 260, speed: 72, size: 1.0, metabolism: 1.0, repro: 0.6 },
        radius: 9, lifespan: 600, matureAge: 80,
        litter: [1, 2], gestation: 15, mateCooldown: 60,
        fleeBoost: 1.4, burst: 14, meatValue: 70,
        parenting: { mode: 'bringFood', nestKind: 'nest', denAge: 45, weanAge: 85 },
      },
      species: {
        swamp_harrier: {
          name: 'Swamp harrier (kahu)', color: '#6b4a30', radius: 10,
          prey: ['rabbit', 'rodent', 'lizard', 'bird:young', 'possum:young', 'wallaby:young', 'hedgehog:young', 'stoat:young'],
        },
        morepork: {
          name: 'Morepork (ruru)', color: '#7a6046', nocturnal: true, radius: 7, lifespan: 520, matureAge: 60, mateCooldown: 50, meatValue: 50,
          prey: ['rodent', 'lizard', 'weta', 'spider', 'bat', 'bird:young', 'rabbit:young'], genes: { vision: 240, speed: 62, size: 0.85, metabolism: 0.85 },
        },
        nz_falcon: {
          name: 'NZ falcon (karearea)', color: '#8a4a2a', radius: 8, lifespan: 560, mateCooldown: 70, meatValue: 55, burst: 16, fleeBoost: 1.5,
          prey: ['bird', 'rabbit:young', 'rodent', 'lizard'], genes: { vision: 280, speed: 98, size: 0.9, metabolism: 0.85 },
        },
        haasts_eagle: {
          name: "Haast's eagle (pouakai)", color: '#5a3a24', radius: 15, lifespan: 900, matureAge: 140, mateCooldown: 110, meatValue: 160, burst: 18, nocturnal: false,
          prey: ['moa', 'kiwi', 'weka', 'takahe', 'kakapo', 'pukeko', 'kereru', 'deer:young', 'possum:young', 'wallaby:young', 'rabbit:young', 'kunekune:young'],
          genes: { vision: 320, speed: 86, size: 1.9, metabolism: 1.15, repro: 0.5 },
        },
        laughing_owl: {
          name: 'Laughing owl (whekau)', color: '#9a8662', nocturnal: true, radius: 8, lifespan: 540, matureAge: 60, mateCooldown: 55, meatValue: 55,
          prey: ['rodent', 'lizard', 'weta', 'bat', 'frog', 'bird:young', 'rabbit:young'], genes: { vision: 250, speed: 58, size: 0.9, metabolism: 0.85 },
        },
      },
    },
    rodent: {
      name: 'Rat & mouse', color: '#6a5a50', shape: 'rodent',
      base: {
        diet: [{ type: 'seed', eff: 1.0 }, { type: 'fruit', eff: 0.7 }, { type: 'foliage', eff: 0.3 }, { type: 'grass', eff: 0.4 }],
        prey: [], nocturnal: true,
        genes: { vision: 90, speed: 38, size: 0.8, metabolism: 1.0, repro: 0.55 },
        radius: 4.5, lifespan: 260, matureAge: 28,
        litter: [3, 6], gestation: 8, mateCooldown: 22,
        fleeBoost: 1.4, burst: 6, meatValue: 34,
        parenting: { mode: 'nest', nestBuild: 3, weanAge: 22, nurseInterval: 9, nurseTime: 3 },
      },
      species: {
        ship_rat: {
          name: 'Ship rat', color: '#5a4a40', radius: 5, lifespan: 280, litter: [4, 7],
          prey: ['kiwi:young', 'bird:young', 'lizard'],
        },
        norway_rat: {
          name: 'Norway rat', color: '#7a6a58', radius: 6, lifespan: 300, meatValue: 28,
          prey: ['kiwi:young', 'bird:young', 'lizard:young'], genes: { vision: 85, speed: 36, size: 1.0 },
        },
        kiore: {
          name: 'Kiore (Pacific rat)', color: '#8a7a68', radius: 4.2, lifespan: 240, litter: [3, 5],
          prey: ['lizard:young'], genes: { vision: 92, speed: 38, size: 0.7 },
        },
        house_mouse: {
          name: 'House mouse', color: '#a89a88', radius: 3.4, lifespan: 200, matureAge: 20, litter: [4, 8], mateCooldown: 18, meatValue: 12,
          prey: ['lizard:young'], genes: { vision: 80, speed: 34, size: 0.5 },
          parenting: { weanAge: 18 },
        },
      },
    },
    hedgehog: {
      name: 'Hedgehog', color: '#a08060', shape: 'hedgehog',
      base: {
        diet: [{ type: 'grass', eff: 0.2, label: 'insects & worms', mult: { litter: 3, meadow: 1.2 } }, { type: 'fruit', eff: 0.5 }],
        prey: ['lizard', 'bird:young', 'rodent:young', 'weta', 'frog'], nocturnal: true,
        genes: { vision: 80, speed: 22, size: 0.9, metabolism: 1.0, repro: 0.6 },
        radius: 6, lifespan: 480, matureAge: 55,
        litter: [3, 5], gestation: 12, mateCooldown: 40,
        fleeBoost: 1.1, burst: 4, meatValue: 45,
        parenting: { mode: 'nest', nestBuild: 4, weanAge: 38, nurseInterval: 12, nurseTime: 3 },
      },
      species: {
        european_hedgehog: { name: 'European hedgehog', color: '#a08060' },
      },
    },
    wallaby: {
      name: 'Wallaby', color: '#b8845a', shape: 'wallaby',
      base: {
        diet: [{ type: 'grass', eff: 1.0 }, { type: 'foliage', eff: 0.8 }, { type: 'fruit', eff: 0.4 }, { type: 'seed', eff: 0.4 }],
        prey: [],
        genes: { vision: 150, speed: 55, size: 1.0, metabolism: 1.0, repro: 0.65 },
        radius: 9, lifespan: 650, matureAge: 100,
        litter: [1, 1], gestation: 18, mateCooldown: 55,
        fleeBoost: 1.3, burst: 9, meatValue: 90,
        parenting: { mode: 'carry', pouchTime: 35, carryTime: 80, weanAge: 100 },
      },
      species: {
        dama_wallaby: { name: 'Dama wallaby', color: '#9a7a56' },
        bennett_wallaby: {
          name: 'Bennett wallaby', color: '#6a4a3a', radius: 10, lifespan: 700, matureAge: 110, meatValue: 105, mateCooldown: 62,
          genes: { vision: 145, speed: 57, size: 1.1 },
        },
      },
    },
    caprid: {
      name: 'Goat & tahr', color: '#d8cdb8', shape: 'goat',
      base: {
        diet: [{ type: 'grass', eff: 1.0 }, { type: 'foliage', eff: 1.0 }, { type: 'fruit', eff: 0.4 }, { type: 'seed', eff: 0.4 }],
        prey: [],
        genes: { vision: 170, speed: 52, size: 1.0, metabolism: 1.0, repro: 0.68 },
        radius: 10, lifespan: 700, matureAge: 100,
        litter: [1, 2], gestation: 22, mateCooldown: 55,
        fleeBoost: 1.3, burst: 9, meatValue: 90,
        parenting: { mode: 'nurseHide', hideAge: 35, weanAge: 95, nurseInterval: 16, nurseTime: 4 },
      },
      species: {
        feral_goat: { name: 'Feral goat', color: '#c9b8a0' },
        himalayan_tahr: {
          name: 'Himalayan tahr', color: '#8a5a38', radius: 11, lifespan: 750, matureAge: 110, gestation: 28, mateCooldown: 75, litter: [1, 1], meatValue: 105,
          diet: [{ type: 'grass', eff: 1.0, mult: { tussock: 1.4 } }, { type: 'foliage', eff: 0.9 }, { type: 'seed', eff: 0.4 }],
          genes: { vision: 160, speed: 50, size: 1.1 },
        },
        chamois: {
          name: 'Chamois', color: '#b08a52', radius: 8.5, lifespan: 650, matureAge: 90, mateCooldown: 70, litter: [1, 1], meatValue: 70,
          diet: [{ type: 'grass', eff: 1.0, mult: { herbfield: 1.3, tussock: 1.2 } }, { type: 'foliage', eff: 0.8 }],
          genes: { vision: 190, speed: 70, size: 0.85 },
        },
      },
    },
    pig: {
      name: 'Pig', color: '#c89a8a', shape: 'pig',
      base: {
        diet: [{ type: 'fruit', eff: 1.0 }, { type: 'seed', eff: 1.0 }, { type: 'grass', eff: 0.5, label: 'roots & grubs', mult: { litter: 1.8 } },
          { type: 'foliage', eff: 0.4 }],
        prey: [],
        genes: { vision: 100, speed: 42, size: 1.1, metabolism: 1.15, repro: 0.55 },
        radius: 10, lifespan: 700, matureAge: 150,
        litter: [2, 3], gestation: 20, mateCooldown: 110,
        fleeBoost: 1.2, burst: 7, meatValue: 120,
        parenting: { mode: 'nest', nestBuild: 5, weanAge: 60, nurseInterval: 14, nurseTime: 3, defend: true },
      },
      species: {
        feral_pig: {
          name: 'Feral pig', color: '#4a3a32', radius: 11, genes: { size: 1.2 },
          prey: ['rabbit:young', 'kiwi:young', 'rodent:young', 'lizard', 'bird:young'],
        },
        kunekune: {
          name: 'Kunekune', color: '#d9b48a', radius: 9, lifespan: 650, litter: [2, 3], meatValue: 95, genes: { size: 0.95, repro: 0.6 },
        },
      },
    },
    lizard: {
      name: 'Lizard', color: '#7ab04a', shape: 'lizard',
      base: {
        diet: [{ type: 'grass', eff: 0.25, label: 'insects', mult: { litter: 2.5, meadow: 1.1 } }, { type: 'fruit', eff: 0.5 }],
        prey: [], nocturnal: false,
        genes: { vision: 70, speed: 24, size: 0.5, metabolism: 0.8, repro: 0.6 },
        radius: 4, lifespan: 600, matureAge: 60,
        litter: [2, 3], gestation: 14, mateCooldown: 45,
        fleeBoost: 1.5, burst: 5, meatValue: 18,
        parenting: { mode: 'none' },
      },
      species: {
        gecko: { name: 'Forest gecko', color: '#7ab04a', nocturnal: true, diet: [{ type: 'fruit', eff: 0.9 }, { type: 'grass', eff: 0.2, label: 'insects', mult: { litter: 2.5 } }] },
        skink: { name: 'Common skink', color: '#9a7a4a', radius: 3.6, lifespan: 480, matureAge: 45, litter: [2, 4], mateCooldown: 38, genes: { vision: 75, speed: 28 } },
        tuatara: {
          name: 'Tuatara', color: '#6f8a58', radius: 7, lifespan: 1200, matureAge: 200, mateCooldown: 140, litter: [1, 2], meatValue: 45, nocturnal: true,
          prey: ['house_mouse', 'skink:young', 'gecko:young', 'weta', 'spider'],
          genes: { vision: 85, speed: 20, size: 0.9, repro: 0.65 },
        },
        kawekaweau: {
          name: 'Kawekaweau (giant gecko)', color: '#8a6a4a', nocturnal: true, radius: 8, lifespan: 1000, matureAge: 120, mateCooldown: 90, litter: [1, 2], meatValue: 40,
          diet: [{ type: 'fruit', eff: 0.6 }, { type: 'grass', eff: 0.3, label: 'insects', mult: { litter: 2.5 } }],
          prey: ['weta', 'spider', 'skink:young', 'gecko:young'],
          genes: { vision: 85, speed: 24, size: 0.85, repro: 0.6 },
        },
        green_gecko: {
          name: 'Green gecko', color: '#4ab04a', radius: 3.8, lifespan: 600, matureAge: 55, mateCooldown: 40,
          diet: [{ type: 'fruit', eff: 0.9 }, { type: 'grass', eff: 0.2, label: 'insects', mult: { litter: 2.5 } }],
          genes: { vision: 80, speed: 26 },
        },
        duvaucel_gecko: {
          name: "Duvaucel's gecko", color: '#6a7a5a', radius: 6, lifespan: 1000, matureAge: 120, mateCooldown: 90, litter: [1, 2], nocturnal: true, meatValue: 28,
          diet: [{ type: 'fruit', eff: 0.9 }, { type: 'grass', eff: 0.2, label: 'insects & nectar', mult: { litter: 2.5 } }],
          genes: { vision: 85, speed: 24, size: 0.9, repro: 0.62 },
        },
        grand_skink: {
          name: 'Grand skink', color: '#8a8a6a', radius: 5, lifespan: 900, matureAge: 100, mateCooldown: 80, litter: [1, 3], meatValue: 25,
          diet: [{ type: 'fruit', eff: 0.6 }, { type: 'grass', eff: 0.2, label: 'insects', mult: { tussock: 1.5, litter: 2 } }],
          genes: { vision: 80, speed: 26, size: 0.85, repro: 0.62 },
        },
        jewelled_gecko: {
          name: "Jewelled gecko", color: "#5ac07a", radius: 4.2, lifespan: 800, matureAge: 80, mateCooldown: 60, litter: [1, 2], meatValue: 20,
          diet: [{ type: "fruit", eff: 1.0 }, { type: "grass", eff: 0.25, label: "insects & nectar", mult: { litter: 2.5 } }],
          genes: { vision: 85, speed: 26, size: 0.7, repro: 0.62 },
        },
        speckled_skink: {
          name: "Speckled skink", color: "#7a6a4a", radius: 4.2, lifespan: 600, matureAge: 55, mateCooldown: 45, spots: true,
          diet: [{ type: "grass", eff: 0.3, label: "insects", mult: { litter: 2.5, meadow: 1.2 } }, { type: "fruit", eff: 0.6 }],
          genes: { vision: 75, speed: 28 },
        },
      },
    },
    weta: {
      name: "Weta", color: "#a07a3a", shape: "insect",
      base: {
        diet: [{ type: "foliage", eff: 0.7 }, { type: "fruit", eff: 0.5 }, { type: "grass", eff: 0.5, label: "leaf litter", mult: { litter: 2.0 } }],
        prey: [], nocturnal: true,
        genes: { vision: 60, speed: 22, size: 0.4, metabolism: 0.8, repro: 0.62 },
        radius: 4, lifespan: 420, matureAge: 40,
        litter: [3, 5], gestation: 10, mateCooldown: 30,
        fleeBoost: 1.6, burst: 6, meatValue: 10,
        parenting: { mode: "none" },
      },
      species: {
        giant_weta: { name: "Giant weta (wetapunga)", color: "#8a6a30", radius: 5.5, lifespan: 600, matureAge: 70, mateCooldown: 50, litter: [2, 4], meatValue: 16, genes: { vision: 60, speed: 20, size: 0.55 } },
        tree_weta: { name: "Tree weta", color: "#a88a4a" },
        cave_weta: {
          name: "Cave weta (tokoriro)", color: "#b89a6a", radius: 3.8, lifespan: 360,
          diet: [{ type: "grass", eff: 0.7, label: "leaf litter & fungi", mult: { litter: 2.5 } }, { type: "fruit", eff: 0.5 }],
        },
      },
    },
    spider: {
      name: 'Spider', color: '#2a2a2e', shape: 'spider',
      base: {
        diet: [], prey: [], nocturnal: true,
        genes: { vision: 70, speed: 24, size: 0.4, metabolism: 0.7, repro: 0.6 },
        radius: 3.4, lifespan: 460, matureAge: 40,
        litter: [3, 5], gestation: 10, mateCooldown: 36,
        fleeBoost: 1.6, burst: 6, meatValue: 9,
        parenting: { mode: 'none' },
      },
      species: {
        katipo: { name: 'Katipo spider', color: '#26262c', diet: [{ type: 'grass', eff: 0.3, label: 'flies, moths & small insects', mult: { litter: 2, meadow: 1.2 } }], prey: ['tree_weta', 'cave_weta'], genes: { vision: 70, speed: 26, size: 0.35 } },
        nelson_cave_spider: { name: 'Nelson cave spider', color: '#6a5a44', radius: 5, lifespan: 700, matureAge: 70, meatValue: 18, diet: [{ type: 'grass', eff: 0.3, label: 'flies, moths & small insects', mult: { litter: 2, meadow: 1.2 } }], prey: ['cave_weta', 'tree_weta:young'], genes: { vision: 65, speed: 24, size: 0.6 } },
      },
    },
    insect: {
      name: 'Insect', color: '#8a7a3a', shape: 'beetle', auto: true,
      base: {
        diet: [{ type: 'grass', eff: 0.8, label: 'leaf litter & rotting wood', mult: { litter: 2.5 } }, { type: 'foliage', eff: 0.3 }],
        prey: [], nocturnal: false,
        genes: { vision: 45, speed: 16, size: 0.3, metabolism: 0.7, repro: 0.6 },
        radius: 2.6, lifespan: 260, matureAge: 25,
        litter: [2, 3], gestation: 8, mateCooldown: 30,
        fleeBoost: 1.8, burst: 5, meatValue: 6,
        parenting: { mode: 'none' },
      },
      species: {
        huhu_beetle: { name: 'Huhu beetle', color: '#6a4a2a', nocturnal: true, radius: 3.2, meatValue: 8 },
        giraffe_weevil: { name: 'Giraffe weevil (tuwhaipapa)', color: '#3a2a22', radius: 3, meatValue: 8, diet: [{ type: 'foliage', eff: 0.6 }, { type: 'grass', eff: 0.4, label: 'rotting wood & fungus', mult: { litter: 2.5 } }] },
        stick_insect: { name: 'NZ stick insect', color: '#7a8a3a', shape: 'insect', nocturnal: true, genes: { speed: 10, vision: 35 }, diet: [{ type: 'foliage', eff: 0.7 }, { type: 'fruit', eff: 0.3 }] },
        cicada: { name: 'Chorus cicada (kihikihi)', color: '#5a7a4a', shape: 'wingbug', fly: true, radius: 3.2, genes: { speed: 22 }, diet: [{ type: 'foliage', eff: 0.7 }, { type: 'fruit', eff: 0.3 }] },
        puriri_moth: { name: 'Puriri moth (pepetuna)', color: '#7ab09a', shape: 'wingbug', fly: true, nocturnal: true, radius: 4, meatValue: 9, genes: { speed: 22 }, diet: [{ type: 'foliage', eff: 0.6 }, { type: 'fruit', eff: 0.4 }] },
        red_admiral: { name: 'NZ red admiral butterfly (kahukura)', color: '#c0392b', shape: 'wingbug', fly: true, radius: 3.6, genes: { speed: 24 }, diet: [{ type: 'fruit', eff: 0.6 }, { type: 'foliage', eff: 0.4 }] },
        native_bee: { name: 'Native bee', color: '#4a4a30', shape: 'bee', fly: true, radius: 2.4, meatValue: 5, genes: { speed: 26 }, diet: [{ type: 'fruit', eff: 0.7 }, { type: 'foliage', eff: 0.3 }] },
        dragonfly: { name: 'Bush giant dragonfly (kapokapowai)', color: '#3a7a8a', shape: 'wingbug', fly: true, radius: 4, meatValue: 9, genes: { speed: 30, vision: 70 }, diet: [{ type: 'grass', eff: 0.7, label: 'midges & mosquitoes', mult: { meadow: 1.3 } }, { type: 'foliage', eff: 0.2 }] },
      },
    },
    frog: {
      name: "Frog", color: "#6a8a4a", shape: "frog",
      base: {
        diet: [{ type: "grass", eff: 1.0, label: "insects & slugs", mult: { litter: 2.5, meadow: 1.2 } }],
        prey: [], nocturnal: true,
        genes: { vision: 85, speed: 24, size: 0.5, metabolism: 0.7, repro: 0.6 },
        radius: 4.5, lifespan: 700, matureAge: 70,
        litter: [2, 4], gestation: 14, mateCooldown: 55,
        fleeBoost: 1.7, burst: 7, meatValue: 15,
        parenting: { mode: "none" },
      },
      species: {
        archeys_frog: { name: "Archey's frog", color: "#7a8a4a", radius: 4, lifespan: 1000, matureAge: 110, mateCooldown: 90, litter: [2, 3], meatValue: 12, genes: { vision: 80, speed: 20, repro: 0.58 } },
        hochstetter_frog: { name: "Hochstetter's frog", color: "#5a7a3a", radius: 5, lifespan: 800, matureAge: 90, mateCooldown: 70, spots: true, genes: { vision: 85, speed: 24 } },
      },
    },
    fish: {
      name: 'Freshwater fish', color: '#5a9ab8', shape: 'fish',
      base: {
        diet: [{ type: 'aqua', eff: 1.0, label: 'insect larvae, snails & plankton' }],
        prey: [], aquatic: true,
        genes: { vision: 80, speed: 34, size: 0.4, metabolism: 0.8, repro: 0.7 },
        radius: 3.5, lifespan: 500, matureAge: 50,
        litter: [3, 6], gestation: 10, mateCooldown: 40,
        fleeBoost: 1.8, burst: 6, meatValue: 11,
        parenting: { mode: 'none' },
      },
      species: {
        inanga: { name: 'Inanga (whitebait)', color: '#b9cfa0', radius: 3, lifespan: 360, matureAge: 40, litter: [4, 8], meatValue: 8, genes: { vision: 85, speed: 38, size: 0.3 } },
        koaro: { name: 'Koaro', color: '#8a9a62', radius: 3.8, lifespan: 600, genes: { vision: 85, speed: 36, size: 0.4 } },
        banded_kokopu: { name: 'Banded kokopu', color: '#6a5836', radius: 5, lifespan: 750, matureAge: 70, nocturnal: true, litter: [3, 5], meatValue: 18, genes: { vision: 75, speed: 32, size: 0.6 } },
        common_bully: { name: 'Common bully (toitoi)', color: '#8a7a5a', radius: 3.4, lifespan: 420, matureAge: 40, litter: [3, 6], meatValue: 9, genes: { vision: 70, speed: 30, size: 0.3 } },
        redfin_bully: { name: 'Redfin bully', color: '#a2563a', radius: 3.4, lifespan: 420, matureAge: 40, litter: [3, 6], meatValue: 9, genes: { vision: 70, speed: 30, size: 0.3 } },
        mudfish: { name: 'Brown mudfish (hauhau)', color: '#5a4a3a', radius: 4.4, lifespan: 850, matureAge: 90, nocturnal: true, litter: [2, 4], meatValue: 14, genes: { vision: 60, speed: 26, size: 0.5, metabolism: 0.6 } },
        giant_kokopu: {
          name: 'Giant kokopu', color: '#5a4a2e', radius: 6.5, lifespan: 1000, matureAge: 110, nocturnal: true, litter: [3, 5], mateCooldown: 80, meatValue: 30,
          prey: ['inanga', 'common_bully', 'redfin_bully', 'upland_bully', 'bluegill_bully', 'common_smelt', 'dwarf_galaxias', 'koaro:young'],
          genes: { vision: 80, speed: 34, size: 0.9, metabolism: 0.65, repro: 0.6 },
        },
        shortjaw_kokopu: { name: 'Shortjaw kokopu', color: '#7a6a42', radius: 4.6, lifespan: 800, matureAge: 80, nocturnal: true, litter: [3, 5], meatValue: 18, genes: { vision: 75, speed: 32, size: 0.55 } },
        upland_bully: { name: 'Upland bully', color: '#7d8668', radius: 3.2, lifespan: 420, matureAge: 40, litter: [3, 6], meatValue: 8, genes: { vision: 70, speed: 30, size: 0.28 } },
        bluegill_bully: { name: 'Bluegill bully', color: '#4f7a8a', radius: 3.4, lifespan: 430, matureAge: 40, litter: [3, 6], meatValue: 9, genes: { vision: 72, speed: 30, size: 0.3 } },
        giant_bully: {
          name: 'Giant bully', color: '#6e5a40', radius: 4.8, lifespan: 600, matureAge: 60, nocturnal: true, litter: [3, 5], meatValue: 18,
          prey: ['common_bully:young', 'redfin_bully:young', 'inanga:young', 'upland_bully:young'],
          genes: { vision: 70, speed: 32, size: 0.6 },
        },
        torrentfish: { name: 'Torrentfish', color: '#9a9a78', radius: 4, lifespan: 520, matureAge: 55, litter: [4, 7], meatValue: 11, genes: { vision: 80, speed: 44, size: 0.4 } },
        common_smelt: { name: 'Common smelt (paraki)', color: '#cfd8d8', radius: 3.2, lifespan: 340, matureAge: 36, litter: [4, 8], meatValue: 8, genes: { vision: 90, speed: 42, size: 0.28 } },
        black_flounder: { name: 'Black flounder (patiki)', color: '#46483a', radius: 4.6, lifespan: 650, matureAge: 65, nocturnal: true, litter: [3, 6], meatValue: 18, genes: { vision: 75, speed: 28, size: 0.55 } },
        lamprey: {
          name: 'Lamprey (kanakana)', color: '#55605a', shape: 'eel', radius: 5.2, lifespan: 1100, matureAge: 120, nocturnal: true, litter: [3, 5], mateCooldown: 100, meatValue: 28,
          genes: { vision: 55, speed: 30, size: 0.7, metabolism: 0.6, repro: 0.6 },
        },
        dwarf_galaxias: { name: 'Dwarf galaxias', color: '#b8a068', radius: 2.9, lifespan: 330, matureAge: 36, litter: [4, 8], meatValue: 7, genes: { vision: 80, speed: 36, size: 0.25 } },
        longfin_eel: {
          name: 'Longfin eel (tuna)', color: '#4a5a46', shape: 'eel', radius: 8, lifespan: 1700, matureAge: 170, nocturnal: true, litter: [3, 5], gestation: 20, mateCooldown: 110, meatValue: 70,
          prey: ['inanga', 'koaro', 'common_bully', 'redfin_bully', 'upland_bully', 'bluegill_bully', 'common_smelt', 'dwarf_galaxias', 'torrentfish', 'banded_kokopu', 'shortjaw_kokopu', 'giant_bully', 'mudfish', 'black_flounder', 'shortfin_eel:young'],
          genes: { vision: 95, speed: 36, size: 1.2, metabolism: 0.6, repro: 0.6 },
        },
        shortfin_eel: {
          name: 'Shortfin eel (tuna)', color: '#5c5e3e', shape: 'eel', radius: 6.5, lifespan: 1200, matureAge: 130, nocturnal: true, litter: [3, 5], gestation: 18, mateCooldown: 100, meatValue: 50,
          prey: ['inanga', 'koaro', 'common_bully', 'redfin_bully', 'upland_bully', 'bluegill_bully', 'common_smelt', 'dwarf_galaxias', 'torrentfish', 'giant_bully:young', 'mudfish:young', 'banded_kokopu:young', 'black_flounder:young'],
          genes: { vision: 90, speed: 36, size: 0.9, metabolism: 0.65, repro: 0.6 },
        },
      },
    },
    bat: {
      name: "Bat", color: "#5a4a3a", shape: "bat",
      base: {
        diet: [{ type: "grass", eff: 1.0, label: "flying insects", mult: LITTER }],
        prey: [], nocturnal: true, fly: true,
        genes: { vision: 150, speed: 70, size: 0.5, metabolism: 0.9, repro: 0.55 },
        radius: 5, lifespan: 800, matureAge: 90,
        litter: [1, 1], gestation: 25, mateCooldown: 90,
        fleeBoost: 1.4, burst: 8, meatValue: 12,
        parenting: { mode: "carry", pouchTime: 20, carryTime: 50, weanAge: 70 },
      },
      species: {
        long_tailed_bat: { name: "Long-tailed bat (pekapeka)", color: "#5a4a3a" },
        short_tailed_bat: { name: "Short-tailed bat", color: "#4a3a30", radius: 5.5, lifespan: 900, genes: { vision: 140, speed: 60, size: 0.55 } },
      },
    },
  };

  // Real-life homes. kind picks the drawing; share = how many animals can live in one (pairs, or a colony);
  // tree = sits in a tree (hollow / tree nest); safe = a resting animal cannot be seen or hunted inside it.
  // Deer, wallabies and goats have none: they just bed down wherever they are.
  const SHELTER_GROUP = {
    kiwi: { kind: 'burrow', share: 2, safe: true },
    possum: { kind: 'hollow', share: 1, tree: true, safe: true },
    rabbit: { kind: 'warren', share: 8, safe: true },
    mustelid: { kind: 'den', share: 1, safe: true },
    cat: { kind: 'den', share: 1, safe: true },
    bird: { kind: 'nest', share: 2, safe: false },
    raptor: { kind: 'nest', share: 2, safe: false },
    rodent: { kind: 'burrow', share: 3, safe: true },
    hedgehog: { kind: 'leafnest', share: 1, safe: false },
    pig: { kind: 'leafnest', share: 3, safe: false },
    lizard: { kind: 'rock', share: 2, safe: true },
    weta: { kind: 'hollow', share: 4, tree: true, safe: true },
    frog: { kind: 'rock', share: 3, safe: true },
    bat: { kind: 'hollow', share: 6, tree: true, safe: true },
    spider: { kind: 'rock', share: 2, safe: true },
  };
  const SHELTER_SPECIES = {
    brown_hare: { kind: 'form', share: 1, safe: false },
    kereru: { kind: 'treenest', share: 2, tree: true, safe: false },
    kakapo: { kind: 'burrow', share: 1, safe: true },
    morepork: { kind: 'hollow', share: 2, tree: true, safe: true },
    nz_falcon: { kind: 'form', share: 2, safe: false },
    laughing_owl: { kind: 'hollow', share: 2, tree: true, safe: true },
    kotare: { kind: 'hollow', share: 2, tree: true, safe: true },
    ship_rat: { kind: 'hollow', share: 3, tree: true, safe: true },
    gecko: { kind: 'hollow', share: 2, tree: true, safe: true },
    tuatara: { kind: 'burrow', share: 1, safe: true },
    tui: { kind: 'treenest', share: 2, tree: true, safe: false },
    bellbird: { kind: 'treenest', share: 2, tree: true, safe: false },
    fantail: { kind: 'treenest', share: 2, tree: true, safe: false },
    kea: { kind: 'burrow', share: 2, safe: true },
    kaka: { kind: 'hollow', share: 2, tree: true, safe: true },
    green_gecko: { kind: 'hollow', share: 2, tree: true, safe: true },
    duvaucel_gecko: { kind: 'hollow', share: 2, tree: true, safe: true },
    jewelled_gecko: { kind: 'hollow', share: 2, tree: true, safe: true },
    kokako: { kind: 'treenest', share: 2, tree: true, safe: false },
    saddleback: { kind: 'hollow', share: 2, tree: true, safe: true },
    hihi: { kind: 'hollow', share: 2, tree: true, safe: true },
    rifleman: { kind: 'hollow', share: 2, tree: true, safe: true },
    tomtit: { kind: 'treenest', share: 2, tree: true, safe: false },
    silvereye: { kind: 'treenest', share: 2, tree: true, safe: false },
    paradise_shelduck: { kind: 'burrow', share: 2, safe: true },
    white_faced_heron: { kind: 'treenest', share: 2, tree: true, safe: false },
    kawau_paka: { kind: 'treenest', share: 2, tree: true, safe: false },
    kotuku: { kind: 'treenest', share: 2, tree: true, safe: false },
    shining_cuckoo: { kind: 'treenest', share: 2, tree: true, safe: false },
    kawekaweau: { kind: 'hollow', share: 2, tree: true, safe: true },
    cave_weta: { kind: 'rock', share: 6, safe: true },
    giant_weta: { kind: 'burrow', share: 3, safe: true },
  };

  // where each animal belongs (biome ids). Most of its time is spent there; null = anywhere.
  const BIOME_GROUP = {
    kiwi: ['forest', 'scrub'], possum: ['forest', 'scrub'], deer: ['forest', 'scrub', 'lowland'], rabbit: ['lowland', 'dunes', 'scrub'],
    hedgehog: ['lowland', 'dunes', 'scrub'], pig: ['forest', 'scrub', 'wetland'], wallaby: ['forest', 'scrub'], caprid: ['alpine', 'scrub'],
    lizard: ['scrub', 'forest', 'dunes'], weta: ['forest', 'scrub'], frog: ['forest', 'wetland'], bat: ['forest', 'alpine'],
    spider: ['forest', 'scrub'], rodent: ['forest', 'scrub', 'lowland'],
  };
  const BIOME_SPECIES = {
    weka: ['scrub', 'lowland', 'forest'], kotare: ['wetland', 'lowland', 'dunes'], matuku: ['wetland'], koekoea: ['forest'], takahe: ['alpine'],
    pukeko: ['wetland', 'lowland'], kakapo: ['forest', 'alpine'], kereru: ['forest'], tui: ['forest', 'scrub'], bellbird: ['forest'],
    fantail: ['forest', 'scrub'], robin: ['forest'], kea: ['alpine'], kaka: ['forest'], kokako: ['forest'], saddleback: ['forest'],
    hihi: ['forest', 'scrub'], whio: ['wetland', 'alpine'], paradise_shelduck: ['lowland', 'wetland'], rifleman: ['forest'], tomtit: ['forest'],
    banded_rail: ['wetland', 'dunes'], spotless_crake: ['wetland'], karoro: ['dunes', 'wetland'], white_faced_heron: ['wetland'],
    kawau_paka: ['wetland', 'dunes'], kotuku: ['wetland'], shining_cuckoo: ['forest', 'scrub'], silvereye: ['scrub', 'lowland', 'forest'],
    swamp_harrier: ['lowland', 'wetland', 'scrub'], morepork: ['forest'], nz_falcon: ['alpine', 'scrub'], haasts_eagle: ['alpine', 'forest'],
    laughing_owl: ['alpine', 'scrub'],
    little_bush_moa: ['forest'], upland_moa: ['alpine', 'forest'], mantells_moa: ['alpine', 'scrub'], crested_moa: ['alpine', 'forest'],
    eastern_moa: ['lowland', 'scrub'], stout_legged_moa: ['lowland', 'dunes', 'scrub'], heavy_footed_moa: ['lowland', 'scrub', 'forest'],
    north_island_giant_moa: ['forest', 'scrub'], south_island_giant_moa: ['lowland', 'forest', 'scrub'],
    huia: ['forest'], piopio: ['forest'], bush_wren: ['forest'], nz_raven: ['forest', 'scrub', 'alpine'], nz_swan: ['wetland'], adzebill: ['forest', 'wetland', 'scrub'],
    grey_warbler: ['forest', 'scrub'], fernbird: ['wetland', 'scrub'], rock_wren: ['alpine'], brown_creeper: ['forest'], mohua: ['forest'],
    kakariki: ['forest', 'scrub'], nz_pipit: ['alpine', 'lowland', 'dunes'], pateke: ['wetland', 'forest'], grey_duck: ['wetland', 'lowland'],
    scaup: ['wetland'], dabchick: ['wetland'], pied_stilt: ['wetland', 'lowland'], black_stilt: ['wetland', 'alpine'],
    banded_dotterel: ['dunes', 'alpine', 'lowland'], wrybill: ['wetland', 'dunes'], oystercatcher: ['dunes', 'wetland'], shore_plover: ['dunes'],
    gecko: ['forest', 'scrub'], skink: ['lowland', 'scrub', 'dunes'], tuatara: ['scrub', 'dunes'], kawekaweau: ['forest'], green_gecko: ['forest', 'scrub'],
    duvaucel_gecko: ['dunes', 'scrub'], grand_skink: ['alpine'], jewelled_gecko: ['scrub', 'forest'], speckled_skink: ['dunes', 'scrub'],
    himalayan_tahr: ['alpine'], chamois: ['alpine'], feral_goat: ['alpine', 'scrub'],
    giant_weta: ['scrub', 'forest'], tree_weta: ['forest'], cave_weta: ['forest', 'alpine'], katipo: ['dunes'], nelson_cave_spider: ['forest', 'alpine'],
    huhu_beetle: ['forest'], giraffe_weevil: ['forest'], stick_insect: ['scrub', 'forest'], cicada: ['scrub', 'forest'], puriri_moth: ['forest'],
    red_admiral: ['lowland', 'scrub', 'forest'], native_bee: ['lowland', 'scrub', 'dunes'], dragonfly: ['wetland'],
    archeys_frog: ['forest'], hochstetter_frog: ['forest', 'wetland'], long_tailed_bat: ['forest'], short_tailed_bat: ['forest'],
    stoat: null, ferret: null, weasel: null, feral_cat: null, ship_rat: null, norway_rat: null, kiore: null, house_mouse: null,
  };

  // more native reptiles (compact table): [id, name, color, radius, lifespan, kind, biomes, fact]
  const REPTILES = [
    ['pacific_gecko', 'Pacific gecko', '#8a8a5a', 4.2, 700, 'gecko', ['forest', 'dunes', 'scrub'], 'A nocturnal gecko of northern forests and coasts that eats insects and licks nectar from flax and pōhutukawa flowers.'],
    ['raukawa_gecko', 'Raukawa gecko', '#9a8a5a', 4, 650, 'gecko', ['scrub', 'dunes', 'lowland'], 'A gecko of the lower North Island and Cook Strait, found under rocks and in flax bushes, bearing live young.'],
    ['northland_green_gecko', 'Northland green gecko', '#4aa04a', 4.4, 800, 'gecko', ['forest', 'scrub'], 'A big green gecko of the far north, resting on manuka by day and feeding on fruit and nectar at night.'],
    ['elegant_gecko', 'Elegant gecko', '#8a7a4a', 4.2, 750, 'gecko', ['forest', 'scrub'], 'A gecko with a delicate pattern of pale and dark markings. Some live their whole lives in one manuka tree.'],
    ['goldstripe_gecko', 'Goldstripe gecko', '#b09a4a', 3.8, 650, 'gecko', ['scrub', 'dunes'], 'A small gecko with a golden stripe down its back, often seen on flax and coastal shrubs.'],
    ['harlequin_gecko', 'Harlequin gecko', '#9a7a6a', 4.2, 700, 'gecko', ['forest', 'scrub'], 'A rare gecko of the Aupouri and Coromandel forests, with a bold harlequin pattern.'],
    ['rough_gecko', 'Rough gecko', '#7a8a5a', 4.4, 750, 'gecko', ['alpine', 'scrub'], 'A spiny-scaled gecko of Fiordland and the southern mountains, living in rock piles and beech forests.'],
    ['starred_gecko', 'Starred gecko', '#8a9a6a', 4, 700, 'gecko', ['alpine', 'scrub'], 'A stocky gecko of the South Island, with star-shaped scales and a habit of sunning itself on rocks.'],
    ['cascade_gecko', 'Cascade gecko', '#7a7a5a', 4.2, 800, 'gecko', ['alpine', 'forest'], 'A gecko of Fiordland and Westland that lives in rocky ground and alpine scrub.'],
    ['southern_alps_gecko', 'Southern Alps gecko', '#8a9a7a', 4.4, 900, 'gecko', ['alpine'], 'A cold-climate gecko that lives in the high Southern Alps and can be active at low temperatures.'],
    ['ornate_skink', 'Ornate skink', '#4a4a3a', 3.8, 600, 'skink', ['dunes', 'scrub', 'forest'], 'A shiny skink with bold dark and cream stripes. It is very rare on the mainland.'],
    ['copper_skink', 'Copper skink', '#b8743a', 3.4, 500, 'skink', ['lowland', 'scrub', 'forest'], 'A small skink with a coppery sheen, one of our most common lizards. It lives in leaf litter and gardens.'],
    ['mccanns_skink', "McCann's skink", '#8a7a5a', 4.2, 600, 'skink', ['lowland', 'dunes'], 'A common South Island skink of coastal grassland, with a stripe along its back.'],
    ['otago_skink', 'Otago skink', '#8a8a6a', 6, 1000, 'skink', ['alpine'], 'One of our largest skinks, living in schist rocks of the Otago high country. It is critically endangered.'],
    ['chevron_skink', 'Chevron skink', '#9a8a5a', 5, 800, 'skink', ['forest'], 'A big skink with chevron markings, found only on a few offshore islands. Rats wiped it out on the mainland.'],
    ['glossy_brown_skink', 'Glossy brown skink', '#6a4a30', 4.2, 600, 'skink', ['forest', 'scrub'], 'A big, dark skink of forest floors, eating insects and fruit.'],
    ['brown_skink', 'Brown skink', '#8a5a3a', 3.8, 500, 'skink', ['lowland', 'forest', 'scrub'], 'A shiny, hardy brown skink that lives almost everywhere from forests to the high country.'],
    ['green_skink', 'Green skink', '#6a9a4a', 3.6, 550, 'skink', ['scrub', 'dunes'], 'A rare green skink of the Auckland region and Northland, living in shrubs.'],
    ['shore_skink', 'Shore skink', '#7a7a8a', 3.6, 500, 'skink', ['dunes'], 'A coastal skink found along rocky shores, where it eats sandhoppers and seaweed flies.'],
    ['spotted_skink', 'Spotted skink', '#8a9a7a', 4, 650, 'skink', ['scrub', 'dunes'], 'A skink with dark spots, found in rocky coastal areas in the lower North Island and Cook Strait.'],
    ['cryptic_skink', 'Cryptic skink', '#5a5a4a', 4, 750, 'skink', ['alpine', 'forest'], 'A nocturnal skink of Fiordland and Stewart Island that lives in dark crevices. It was only found in 1999.'],
    ['scree_skink', 'Scree skink', '#9a9a8a', 4.8, 900, 'skink', ['alpine'], 'A high-alpine skink that lives in scree, one of the rarest and most threatened reptiles in the country.'],
    ['robust_skink', 'Robust skink', '#8a8a5a', 5.2, 900, 'skink', ['dunes', 'scrub'], 'A big skink of rocky coasts and offshore islands, now extinct on most of the mainland.'],
    ['te_kakahu_skink', 'Te Kakahu skink', '#7a7a7a', 4.6, 900, 'skink', ['alpine', 'scrub'], 'A very rare skink, living in Chalky Island and a few predator-free places.'],
    ['marlborough_green_gecko','Marlborough green gecko','#5ab04a',4.4,800,'gecko',['scrub','forest'],'A green gecko of Marlborough and Nelson that basks on manuka and kanuka and eats nectar and fruit.'],
    ['mokopirirakau_gecko','Mokopirirakau gecko','#7a8a5a',4.2,700,'gecko',['alpine','scrub'],'A gecko that lives under rocks and in crevices of the central South Island, hunting at night.'],
    ['korero_gecko','Kōrero gecko','#8a7a5a',4,700,'gecko',['alpine','forest'],'A little gecko of the South Island mountains, only described recently.'],
    ['barking_gecko','Barking gecko','#8a8a6a',4.4,800,'gecko',['scrub','lowland'],'A gecko of Canterbury and Otago that makes a barking call when disturbed.'],
    ['yellow_bellied_skink','Yellow-bellied skink','#9a8a3a',3.8,500,'skink',['alpine','scrub'],'A bold little skink of the high country, with a bright yellow belly.'],
    ['waikato_skink','Waikato skink','#7a6a4a',3.6,500,'skink',['scrub','wetland'],'A skink of Waikato wetlands and farm edges, one of the less-known lizards.'],
    ['northern_grass_skink','Northern grass skink','#9a8a4a',3.4,500,'skink',['lowland','dunes'],'A small skink of northern grasslands and dunes that basks on warm days.'],
    ['minimac_skink','Minimac skink','#8a8a7a',3.6,550,'skink',['scrub','alpine'],'A small, dark skink of the inland South Island.'],
    ['grand_skink_south','Roundhill skink','#7a7a6a',4.4,900,'skink',['alpine'],'A rare skink of the Southland high country found in dry rocky tops.'],
    ['oligosoma_northern','Northern spotted skink','#7a8a6a',4,650,'skink',['scrub','dunes'],'A skink of northern offshore islands, brought back with predator control.'],
    ['whitaker_skink',"Whitaker's skink",'#8a6a5a',4.4,750,'skink',['scrub','dunes'],'A shy skink that lives on Mokopuna Island and a few predator-free places.'],
    ['egg_island_skink','Egg Island skink','#7a7a5a',4,650,'skink',['dunes'],'A lizard of a tiny offshore island, kept alive by being free of rats.'],
    ['macgregors_skink',"McGregor's skink",'#8a7a6a',5,800,'skink',['dunes','scrub'],'A critically endangered skink from Mana Island and a few offshore homes.'],
    ['kapiti_skink','Kapiti skink','#8a8a5a',4,650,'skink',['scrub','dunes'],'A wee skink of Kapiti Island that lives in bush and grass.'],
  ];
  for (const r of REPTILES) {
    const g = r[5] === 'gecko';
    groups.lizard.species[r[0]] = {
      name: r[1], color: r[2], radius: r[3], lifespan: r[4], matureAge: Math.round(r[4] / 10), mateCooldown: g ? 60 : 45, litter: g ? [1, 2] : [2, 3], meatValue: Math.round(r[3] * 5),
      nocturnal: g, genes: { vision: g ? 85 : 75, speed: 24 + (g ? 0 : 3), size: r[3] / 7, repro: 0.62 },
      diet: g ? [{ type: 'fruit', eff: 0.9 }, { type: 'grass', eff: 0.2, label: 'insects & nectar', mult: { litter: 2.5 } }] : [{ type: 'grass', eff: 0.3, label: 'insects', mult: { litter: 2.5, meadow: 1.2 } }, { type: 'fruit', eff: 0.6 }],
    };
    BIOME_SPECIES[r[0]] = r[6];
    SHELTER_SPECIES[r[0]] = g ? { kind: 'hollow', share: 2, tree: true, safe: true } : { kind: 'rock', share: 2, safe: true };
    extraFacts[r[0]] = ['native', r[7]];
  }

  // ---------- frogs, bats and the new invasive animals ----------
  const NATIVE_FISH = ['inanga', 'koaro', 'banded_kokopu', 'common_bully', 'redfin_bully', 'upland_bully', 'bluegill_bully', 'common_smelt', 'dwarf_galaxias', 'torrentfish', 'shortjaw_kokopu', 'giant_bully:young', 'mudfish:young'];
  const INSECTS = { type: 'grass', eff: 0.3, label: 'insects & worms', mult: LITTER };
  Object.assign(groups.frog.species, {
    hamiltons_frog: { name: "Hamilton's frog", color: '#7a8a5a', radius: 4.4, lifespan: 1000, matureAge: 110, mateCooldown: 90, litter: [2, 3], genes: { vision: 80, speed: 20, repro: 0.55 } },
    maud_island_frog: { name: 'Maud Island frog', color: '#8a8a4a', radius: 4.2, lifespan: 1000, matureAge: 110, mateCooldown: 90, litter: [2, 3], genes: { vision: 80, speed: 20, repro: 0.55 } },
    aurora_frog: { name: 'Aurora frog', color: '#6a7a4a', radius: 4.2, extinct: true, lifespan: 900, matureAge: 100, mateCooldown: 85, litter: [2, 3] },
    markhams_frog: { name: "Markham's frog", color: '#7a7a5a', radius: 4.4, extinct: true, lifespan: 900, matureAge: 100, mateCooldown: 85, litter: [2, 3] },
    golden_bell_frog: { name: 'Southern bell frog', color: '#6aa04a', radius: 5.5, lifespan: 700, matureAge: 60, mateCooldown: 45, litter: [3, 6], prey: ['weta:young', 'lizard:young', 'insect'], genes: { vision: 90, speed: 30, size: 0.7 } },
    whistling_frog: { name: 'Whistling tree frog', color: '#8a7a4a', radius: 3.6, lifespan: 600, matureAge: 50, mateCooldown: 40, litter: [3, 6], genes: { vision: 90, speed: 30, size: 0.4 } },
  });
  groups.bat.species.greater_short_tailed_bat = { name: 'Greater short-tailed bat', color: '#3a3028', extinct: true, radius: 6.5, lifespan: 1000, genes: { vision: 130, speed: 56, size: 0.7 } };
  Object.assign(groups.spider.species, {
    white_tailed_spider: { name: 'White-tailed spider', color: '#6a6a70', radius: 4, prey: ['katipo:young', 'weta:young', 'insect'], genes: { vision: 70, speed: 28, size: 0.5 } },
    redback_spider: { name: 'Redback spider', color: '#4a1a1a', radius: 3.6, diet: [INSECTS], prey: ['insect'], genes: { vision: 70, speed: 24, size: 0.4 } },
  });
  groups.lizard.species.plague_skink = { name: 'Plague skink', color: '#8a7a6a', radius: 3.2, lifespan: 420, matureAge: 40, litter: [2, 4], mateCooldown: 30, genes: { vision: 75, speed: 30, size: 0.35, repro: 0.8 }, diet: [{ type: 'grass', eff: 0.4, label: 'insects', mult: { litter: 2.5, meadow: 1.2 } }] };
  groups.raptor.species.little_owl = { name: 'Little owl', color: '#9a8a6a', radius: 5.5, lifespan: 480, matureAge: 50, mateCooldown: 45, meatValue: 28, prey: ['lizard', 'weta', 'rodent:young', 'bird:young'], genes: { vision: 220, speed: 52, size: 0.45, metabolism: 0.9 } };
  Object.assign(groups.fish.species, {
    brown_trout: { name: 'Brown trout', color: '#8a6a3a', radius: 8, lifespan: 900, matureAge: 90, litter: [2, 4], meatValue: 40, prey: NATIVE_FISH, genes: { vision: 110, speed: 44, size: 1.1, repro: 0.6 } },
    rainbow_trout: { name: 'Rainbow trout', color: '#b87a8a', radius: 7.5, lifespan: 800, matureAge: 80, litter: [2, 4], meatValue: 38, prey: NATIVE_FISH, genes: { vision: 110, speed: 46, size: 1.0, repro: 0.62 } },
    redfin_perch: { name: 'Redfin perch', color: '#6a8a4a', radius: 6, lifespan: 700, matureAge: 70, litter: [3, 6], meatValue: 25, prey: NATIVE_FISH, genes: { vision: 100, speed: 40, size: 0.8, repro: 0.7 } },
    koi_carp: { name: 'Koi carp', color: '#d0703a', radius: 8.5, lifespan: 1200, matureAge: 110, litter: [3, 6], meatValue: 45, genes: { vision: 80, speed: 30, size: 1.2, repro: 0.7 } },
    goldfish: { name: 'Goldfish', color: '#e0902a', radius: 4.2, lifespan: 600, matureAge: 60, litter: [3, 6], meatValue: 12, genes: { vision: 80, speed: 30, size: 0.45, repro: 0.7 } },
    mosquitofish: { name: 'Mosquitofish', color: '#9aa88a', radius: 2.6, lifespan: 300, matureAge: 30, litter: [4, 8], meatValue: 6, prey: ['inanga:young', 'dwarf_galaxias:young'], genes: { vision: 80, speed: 36, size: 0.25, repro: 0.85 } },
    tench: { name: 'Tench', color: '#6a7a4a', radius: 6.5, lifespan: 900, matureAge: 90, litter: [3, 5], meatValue: 28, genes: { vision: 70, speed: 28, size: 0.8, repro: 0.65 } },
    catfish: { name: 'Brown bullhead catfish', color: '#5a4a3a', radius: 5.5, lifespan: 800, matureAge: 80, nocturnal: true, litter: [3, 6], meatValue: 22, prey: ['common_bully:young', 'inanga:young', 'koaro:young'], genes: { vision: 60, speed: 28, size: 0.7, repro: 0.7 } },
  });
  const bb = groups.bird.base;
  groups.invbird = {
    name: 'Introduced birds', color: '#a8643a', shape: 'bird', family: 'bird',
    base: Object.assign({}, bb, { genes: Object.assign({}, bb.genes, { size: 0.6, repro: 0.8 }) }),
    species: {
      australian_magpie: { name: 'Australian magpie', color: '#2a2e38', beak: '#c9c9c0', fly: true, radius: 8, lifespan: 600, meatValue: 45, diet: [INSECTS, { type: 'fruit', eff: 0.4 }], prey: ['lizard:young', 'weta', 'bird:young'], genes: { vision: 190, speed: 62, size: 0.9 } },
      indian_myna: { name: 'Common myna', color: '#6a4a2a', beak: '#e8b83a', fly: true, radius: 5.5, lifespan: 480, meatValue: 22, diet: [{ type: 'fruit', eff: 0.7 }, INSECTS], prey: ['bird:young'], genes: { vision: 160, speed: 64, size: 0.55 } },
      mallard: { name: 'Mallard', color: '#4a7a5a', beak: '#e8c83a', fly: true, radius: 7.5, lifespan: 620, meatValue: 50, diet: [{ type: 'seed', eff: 0.7 }, INSECTS], genes: { vision: 130, speed: 56, size: 0.9, repro: 0.82 } },
      canada_goose: { name: 'Canada goose', color: '#6a5a4a', beak: '#1a1a1a', fly: true, radius: 10, lifespan: 800, meatValue: 80, diet: [{ type: 'grass', eff: 1.0, mult: { herbfield: 1.2 } }], genes: { vision: 140, speed: 50, size: 1.2 } },
      black_swan: { name: 'Black swan', color: '#1e1e24', beak: '#d9503a', fly: true, radius: 11, lifespan: 850, meatValue: 90, diet: [{ type: 'grass', eff: 0.8, mult: { herbfield: 1.2 } }], genes: { vision: 140, speed: 44, size: 1.3 } },
      eastern_rosella: { name: 'Eastern rosella', color: '#d04a4a', beak: '#d8c9a0', fly: true, radius: 5.5, lifespan: 520, meatValue: 22, diet: [{ type: 'seed', eff: 0.9 }, { type: 'fruit', eff: 0.8 }], genes: { vision: 150, speed: 70, size: 0.55 } },
      house_sparrow: { name: 'House sparrow', color: '#8a7a5a', beak: '#4a4a3a', fly: true, radius: 3.6, lifespan: 380, meatValue: 10, diet: [{ type: 'seed', eff: 0.9 }, INSECTS], genes: { vision: 140, speed: 62, size: 0.35, repro: 0.9 } },
      song_thrush: { name: 'Song thrush', color: '#9a7a4a', beak: '#6a5a3a', fly: true, radius: 5, lifespan: 420, meatValue: 15, diet: [{ type: 'fruit', eff: 0.8 }, INSECTS], genes: { vision: 150, speed: 64, size: 0.45 } },
    },
  };
  groups.livestock = {
    name: 'Feral livestock', color: '#a8844a', shape: 'farm', family: 'deer',
    base: Object.assign({}, groups.deer.base, { radius: 13, meatValue: 140 }),
    species: {
      feral_sheep: { name: 'Feral sheep', color: '#e0dccc', radius: 9, meatValue: 90 },
      feral_horse: { name: 'Feral horse', color: '#7a5a3a', radius: 14, lifespan: 1200 },
      feral_cattle: { name: 'Feral cattle', color: '#4a3a30', radius: 14.5, lifespan: 1100, meatValue: 190 },
    },
  };
  groups.dog = {
    name: 'Feral dog', color: '#8a6a4a', shape: 'dog', level: groups.cat.level, family: 'cat',
    base: Object.assign({}, groups.cat.base, { radius: 10, meatValue: 90 }),
    species: { feral_dog: { name: 'Feral dog', color: '#8a6a4a', prey: ['deer', 'pig:young', 'kiwi', 'weka', 'possum', 'rabbit', 'wallaby:young', 'bird:young'] } },
  };
  const ib = groups.insect.base;
  groups.pestbug = {
    name: 'Wasps, ants & bees', color: '#d0a02a', shape: 'wingbug', family: 'insect',
    base: Object.assign({}, ib, { fly: true, radius: 2.6, lifespan: 240, genes: Object.assign({}, ib.genes, { speed: 26, repro: 0.7 }) }),
    species: {
      german_wasp: { shape: 'wasp', name: 'German wasp', color: '#d8b02a', prey: ['insect', 'weta:young'] },
      common_wasp: { shape: 'wasp', name: 'Common wasp', color: '#c8a02a', prey: ['insect', 'weta:young'] },
      asian_paper_wasp: { shape: 'wasp', name: 'Asian paper wasp', color: '#b88a2a', prey: ['insect', 'weta:young'] },
      argentine_ant: { name: 'Argentine ant', color: '#5a3a2a', shape: 'ant', fly: false, radius: 2, prey: ['insect:young', 'weta:young'], genes: { speed: 18, repro: 0.8 } },
      honey_bee: { shape: 'bee', name: 'Honey bee', color: '#d8a82a', radius: 2.4, diet: [{ type: 'fruit', eff: 0.7 }, { type: 'foliage', eff: 0.3 }] },
      bumblebee: { shape: 'bee', name: 'Bumblebee', color: '#e8c82a', radius: 3, diet: [{ type: 'fruit', eff: 0.7 }, { type: 'foliage', eff: 0.3 }] },
    },
  };
  const INV = 'invasive', INT = 'introduced';
  const NEWFACTS = {
    hamiltons_frog: ['native', 'A frog that lives only on Stephens Island, on a rock pile where there are no rats. It has no tadpole stage.'],
    maud_island_frog: ['native', 'A tiny frog from Maud Island that lives in damp forest litter. The father looks after the eggs, and the young hatch as little froglets.'],
    aurora_frog: ['native', 'An extinct frog that lived in Southland forests. Only its bones are left.'],
    markhams_frog: ['native', 'An extinct frog of the North Island. People and rats arrived, and it is known only from bones.'],
    golden_bell_frog: [INT, 'Brought from Australia in the 1870s. It eats insects and the young of small natives, and can spread disease.'],
    whistling_frog: [INT, 'A small Australian tree frog, brought in by accident. Its loud calls can be heard at night from ponds.'],
    greater_short_tailed_bat: ['native', 'A big bat that hunted on the forest floor and became extinct in the 1960s after rats reached Big South Cape Island.'],
    white_tailed_spider: [INV, 'An Australian spider found in houses. It hunts other spiders and insects, including the native ones.'],
    redback_spider: [INV, 'A venomous Australian spider that is not yet widespread. It builds webs in sheltered, dry spots.'],
    plague_skink: [INV, 'A small Australian skink, first seen at Auckland in the 1960s. It breeds fast and competes with native skinks for food and shelter.'],
    little_owl: [INT, 'A tiny owl brought from Europe in 1906 to eat pest insects. Instead it eats native lizards, weta and small birds.'],
    brown_trout: [INT, 'Brought in for fishing in 1867. It eats native fish like inanga, bullies and kokopu, and has taken over many streams.'],
    rainbow_trout: [INT, 'Brought from California in the 1880s. It eats native fish and stream insects.'],
    redfin_perch: [INV, 'A European fish brought in the 1860s. It hunts native fish and fish eggs in lakes.'],
    koi_carp: [INV, 'A big carp that stirs up mud and uproots water plants, which makes lakes cloudy and kills native plants.'],
    goldfish: [INT, 'Pet fish that were dumped in ponds. They breed quickly and stir up the mud.'],
    mosquitofish: [INV, 'A small fish released to control mosquitoes. It nips the fins of native fish and eats their young.'],
    tench: [INT, 'A slow, mud-loving fish introduced from Europe for fishing. It lives in weedy ponds.'],
    catfish: [INV, 'A night-feeding fish brought from North America. It eats native fish eggs and young.'],
    australian_magpie: [INV, 'Brought from Australia in the 1860s. It swoops at people in the spring, and takes eggs and chicks of small birds.'],
    indian_myna: [INV, 'A noisy bird brought from India in the 1870s. It steals nest holes and eggs from native birds.'],
    mallard: [INT, 'Brought from Europe for hunting. It mates with the native grey duck, so pure grey ducks are becoming rare.'],
    canada_goose: [INT, 'Brought from North America in 1905. Big flocks eat farm grass and foul the lakes.'],
    black_swan: [INT, 'The black swan seen today came from Australia in the 1860s. The native black swan was hunted out long before.'],
    eastern_rosella: [INT, 'An Australian parrot that escaped from cages. It competes with native parakeets for food and nest holes.'],
    house_sparrow: [INT, 'Brought from England in the 1860s to eat crop insects. It now lives all around towns and farms.'],
    song_thrush: [INT, 'A European songbird brought in the 1860s because settlers missed home. It spreads weed seeds and competes with native birds for fruit.'],
    feral_sheep: [INT, 'Sheep that were left to run wild. They graze alpine plants and tussock down to the roots.'],
    feral_horse: [INT, 'Wild horses, like the Kaimanawa herd. They trample wetlands and graze tussock.'],
    feral_cattle: [INT, 'Cattle that have gone wild in the forest. They trample the forest floor and eat young trees.'],
    feral_dog: [INV, 'Abandoned dogs that hunt in packs. They kill kiwi, weka and kakapo, and have wiped out many birds.'],
    german_wasp: [INV, 'The German wasp came from Europe in the 1940s. It eats native insects and spiders, and takes honeydew that native birds and lizards need.'],
    common_wasp: [INV, 'A wasp from Europe, in huge nests of up to 10,000. It is one of the worst pests of beech forest.'],
    asian_paper_wasp: [INV, 'A wasp from Asia that makes small, open nests and eats caterpillars and other insects.'],
    argentine_ant: [INV, 'A tiny ant from South America that forms huge colonies. It attacks native insects and lizard eggs.'],
    honey_bee: [INT, 'Brought in 1839 to make honey. It pollinates crops and flowers, but competes with native bees for nectar.'],
    bumblebee: [INT, 'Brought from England in 1885 to pollinate red clover. It also visits native flowers.'],
  };
  for (const id in NEWFACTS) extraFacts[id] = NEWFACTS[id];
  Object.assign(BIOME_SPECIES, {
    hamiltons_frog: ['forest', 'scrub'], maud_island_frog: ['forest'], aurora_frog: ['forest', 'wetland'], markhams_frog: ['forest', 'wetland'],
    golden_bell_frog: ['wetland'], whistling_frog: ['wetland', 'lowland'], greater_short_tailed_bat: ['forest'], plague_skink: ['scrub', 'lowland', 'dunes'],
    australian_magpie: ['lowland', 'scrub'], indian_myna: ['lowland', 'scrub'], mallard: ['wetland', 'lowland'], canada_goose: ['wetland', 'lowland'], black_swan: ['wetland'],
    eastern_rosella: ['forest', 'scrub'], house_sparrow: ['lowland', 'scrub'], song_thrush: ['forest', 'scrub', 'lowland'], feral_sheep: ['alpine', 'lowland', 'scrub'],
    feral_horse: ['lowland', 'alpine'], feral_cattle: ['forest', 'lowland', 'scrub'], little_owl: ['lowland', 'scrub'],
  });
  Object.assign(SHELTER_SPECIES, { feral_dog: { kind: 'den', share: 1, safe: true }, honey_bee: { kind: 'hollow', share: 6, tree: true, safe: true }, bumblebee: { kind: 'burrow', share: 4, safe: true }, little_owl: { kind: 'hollow', share: 2, tree: true, safe: true } });
  Evo.newPests = ['feral_dog', 'plague_skink', 'little_owl', 'australian_magpie', 'indian_myna', 'redfin_perch', 'koi_carp', 'mosquitofish', 'catfish', 'german_wasp', 'common_wasp', 'asian_paper_wasp', 'argentine_ant', 'white_tailed_spider', 'redback_spider'];

  // split the big groups into smaller ones; `family` keeps the old group id for rules that mean "every bird" etc.
  const SPLIT = {
    bird: [
      ['parrot', 'Parrots', '#5aa84a', ['kakapo', 'kea', 'kaka', 'kakariki']],
      ['songbird', 'Forest birds', '#3d7fa8', ['tui', 'bellbird', 'fantail', 'robin', 'kokako', 'saddleback', 'hihi', 'rifleman', 'tomtit', 'silvereye', 'grey_warbler', 'brown_creeper', 'mohua', 'fernbird', 'rock_wren', 'nz_pipit', 'shining_cuckoo', 'koekoea', 'kereru', 'kotare']],
      ['groundbird', 'Ground birds', '#8b5a2b', ['weka', 'takahe', 'pukeko', 'banded_rail', 'spotless_crake']],
      ['waterfowl', 'Ducks & grebes', '#4a7a8a', ['whio', 'paradise_shelduck', 'pateke', 'grey_duck', 'scaup', 'dabchick']],
      ['shorebird', 'Waders & gulls', '#b8b8a8', ['pied_stilt', 'black_stilt', 'banded_dotterel', 'wrybill', 'oystercatcher', 'shore_plover', 'karoro']],
      ['heron', 'Herons & shags', '#7e8a96', ['matuku', 'white_faced_heron', 'kawau_paka', 'kotuku']],
    ],
    lizard: [
      ['gecko', 'Geckos', '#7ab04a', null, id => /gecko$/.test(id) || id === 'kawekaweau'],
      ['tuatara', 'Tuatara', '#6f8a58', ['tuatara']],
      ['skink', 'Skinks', '#9a7a4a', null, () => true],
    ],
  };
  for (const old in SPLIT) {
    const from = groups[old];
    for (const [nid, nname, ncol, ids, test] of SPLIT[old]) {
      const pick = (ids || Object.keys(from.species).filter(test)).filter(id => from.species[id]);
      if (!pick.length) continue;
      groups[nid] = { name: nname, color: ncol, shape: from.shape, level: from.level, family: old, base: from.base, species: {} };
      for (const id of pick) { groups[nid].species[id] = from.species[id]; delete from.species[id]; }
    }
    if (!Object.keys(from.species).length) delete groups[old];
  }

  // Coat colours: each animal of these species is born with one (color, optional patch colour for spots)
  const COATS = {
    feral_cat: [{ color: '#e0893a' }, { color: '#2a2a2e' }, { color: '#8a8a90' }, { color: '#f0ece0' }, { color: '#f4f0e6', patch: '#d8802a' }, { color: '#3a3a3e', patch: '#e8e4d8' }, { color: '#8a6a44', patch: '#2a2a2a' }],
    feral_dog: [{ color: '#8a6a4a' }, { color: '#2a2a2e' }, { color: '#d8c08a' }, { color: '#e8e4d8', patch: '#4a3a2a' }, { color: '#6a6a70' }],
    feral_horse: [{ color: '#7a5a3a' }, { color: '#2a2220' }, { color: '#b8b0a0' }, { color: '#e8e4dc', patch: '#7a5a3a' }, { color: '#c8883a' }],
    feral_cattle: [{ color: '#4a3a30' }, { color: '#e8e4d8', patch: '#2a2a2a' }, { color: '#8a4a2a' }, { color: '#2a2a2e' }],
    feral_sheep: [{ color: '#e0dccc' }, { color: '#3a3430' }, { color: '#8a7a68' }],
    european_rabbit: [{ color: '#c9b79c' }, { color: '#e8e4d8' }, { color: '#3a3430' }, { color: '#e8e4d8', patch: '#6a5a44' }],
    feral_pig: [{ color: '#4a3a32' }, { color: '#c8a090' }, { color: '#c8a090', patch: '#3a3030' }],
  };
  const table = {};
  const groupList = [];
  for (const gid in groups) {
    const g = groups[gid];
    const ids = [];
    for (const id in g.species) {
      const o = g.species[id];
      const sp = Object.assign({}, g.base, o);
      sp.id = id; sp.group = gid; sp.family = g.family || gid; sp.shape = o.shape || g.shape;
      if (COATS[id]) sp.coats = COATS[id];
      sp.level = g.level || 2;
      sp.genes = Object.assign({}, g.base.genes, o.genes);
      sp.parenting = Object.assign({}, g.base.parenting, o.parenting);
      sp.shelter = SHELTER_SPECIES[id] || SHELTER_GROUP[gid] || SHELTER_GROUP[sp.family] || null;
      const erx = Math.max(Math.min(1.4, sp.radius * 0.3), sp.radius * 0.32 * (sp.eggSize || 1));
      sp.egg = { rx: erx, ry: erx * 1.28 };
      sp.biomes = sp.aquatic ? null : (id in BIOME_SPECIES ? BIOME_SPECIES[id] : BIOME_GROUP[gid] || BIOME_GROUP[sp.family]) || null;
      sp.biomeMask = null;
      if (sp.biomes) { sp.biomeMask = Evo.biomes.map(b => sp.biomes.indexOf(b.id) >= 0); sp.biomeIdx = sp.biomes.map(b => Evo.biomeIndex[b]); }
      sp.prey = o.prey || g.base.prey;
      table[id] = sp;
      ids.push(id);
    }
    groupList.push({ id: gid, name: g.name, color: g.color, species: ids });
  }

  // anything whose food is described as insects (plus a few weta hunters) really catches the insect animals too
  for (const id in table) {
    const sp = table[id];
    if (sp.group === 'insect' || sp.prey.includes('insect')) continue;
    const bugs = sp.diet.some(d => d.type === 'grass' && /insect|caterpillar|flies/.test(d.label || '')) || ['tuatara', 'morepork', 'kawekaweau'].includes(id);
    if (bugs) sp.prey = sp.prey.concat('insect');
  }

  // parse prey tokens (species id or group name, optional ":young") into preyMap[preyId] = 'any' | 'young'
  for (const id in table) {
    const sp = table[id];
    sp.preyMap = {};
    for (const tok of sp.prey) {
      const [name, flag] = tok.split(':');
      for (const pid in table) {
        if (pid !== id && (pid === name || table[pid].group === name || table[pid].family === name)) sp.preyMap[pid] = flag || 'any';
      }
    }
    // insect eaters are not "predators": they keep their place in the food web and are not counted as hunters
    sp.eatsBugs = Object.keys(sp.preyMap).some(pid => table[pid].group === 'insect');
    sp.isPredator = Object.keys(sp.preyMap).some(pid => table[pid].group !== 'insect');
    sp.eatsPlants = sp.diet.length > 0;
    for (const d of sp.diet) {
      if (d.type === 'grass') d.gw = Float32Array.from(Evo.grassTypes.map(t => t.nutr * ((d.mult && d.mult[t.id]) || 1)));
    }
    sp.predators = [];
  }

  // how each hunter really hunts. strikeAt 0 = plain chase. otherwise: sneak up (sneak x speed) until strikeAt px,
  // hold still for freeze s, then lunge (lunge x speed) for at most lungeTime s, rest for recover s and try again.
  // stealth shrinks the range at which prey notice a sneaking hunter.
  const S = (text, o) => Object.assign({ text, strikeAt: 0, giveUp: 25, sneak: 1, freeze: 0, lunge: 1, lungeTime: 0, recover: 0, stealth: 1 }, o);
  const HS = {
    pursue: S('Runs its prey down in a straight chase.'),
    hawk: S('Snaps up insects on the wing in twisting chases.'),
    charge: S('Charges and tramples its prey.'),
    pounce: S('Stalks low and slow, freezes, then pounces.', { sneak: 0.4, strikeAt: 40, freeze: 0.9, lunge: 2.1, lungeTime: 1.1, recover: 2.5, stealth: 0.5, giveUp: 40 }),
    stalk: S('Creeps close under cover, then bursts into a short sprint.', { sneak: 0.65, strikeAt: 55, freeze: 0.3, lunge: 1.7, lungeTime: 2.4, recover: 1.5, stealth: 0.6, giveUp: 30 }),
    stoop: S('Glides high and quiet, then stoops on prey in a fast dive.', { sneak: 0.75, strikeAt: 90, lunge: 2.2, lungeTime: 1.8, recover: 2, stealth: 0.6, giveUp: 35 }),
    quarter: S('Quarters low over the ground, then drops on prey.', { sneak: 0.6, strikeAt: 60, lunge: 1.8, lungeTime: 1.5, recover: 2, stealth: 0.65, giveUp: 35 }),
    aerial: S('Chases birds in a very fast aerial pursuit.', { sneak: 0.9, strikeAt: 120, lunge: 1.9, lungeTime: 4.5, recover: 1, stealth: 0.8, giveUp: 30 }),
    swoop: S('Perches and watches in silence, then swoops on soft wings.', { sneak: 0.4, strikeAt: 75, freeze: 1.2, lunge: 1.9, lungeTime: 1.3, recover: 3, stealth: 0.35, giveUp: 40 }),
    dive: S('Watches from a perch, then dives on its prey.', { sneak: 0.3, strikeAt: 60, freeze: 1.4, lunge: 2.4, lungeTime: 1, recover: 2.5, stealth: 0.5, giveUp: 35 }),
    stab: S('Wades slowly, stands very still, then stabs.', { sneak: 0.25, strikeAt: 26, freeze: 1, lunge: 3, lungeTime: 0.5, recover: 2, stealth: 0.55, giveUp: 40 }),
    ambush: S('Lies motionless and strikes when prey comes close.', { sneak: 0.15, strikeAt: 24, freeze: 1.5, lunge: 3, lungeTime: 0.5, recover: 4, stealth: 0.4, giveUp: 45 }),
    web: S('Waits in cover and lunges at anything that comes close.', { sneak: 0.1, strikeAt: 18, freeze: 0.6, lunge: 3, lungeTime: 0.4, recover: 4, stealth: 0.35, giveUp: 45 }),
    eel: S('Lurks in a hole, then lunges from cover.', { sneak: 0.2, strikeAt: 30, freeze: 0.5, lunge: 3, lungeTime: 0.8, recover: 3, stealth: 0.4, giveUp: 45 }),
    creep: S('Creeps up, then snaps in a quick lunge.', { sneak: 0.4, strikeAt: 15, freeze: 0.5, lunge: 2.5, lungeTime: 0.5, recover: 1, stealth: 0.6, giveUp: 30 }),
    probe: S('Snuffles through the litter, then snaps up what it finds.', { sneak: 0.5, strikeAt: 14, lunge: 1.6, lungeTime: 1, recover: 1, stealth: 0.8, giveUp: 30 }),
    peck: S('Hops closer, then darts at its prey.', { sneak: 0.55, strikeAt: 20, freeze: 0.3, lunge: 2.2, lungeTime: 0.6, recover: 1, stealth: 0.7, giveUp: 25 }),
    scurry: S('Scurries along cover, then rushes in.', { sneak: 0.7, strikeAt: 25, freeze: 0.2, lunge: 1.6, lungeTime: 1.2, recover: 1, stealth: 0.7, giveUp: 30 }),
  };
  const byId = {
    feral_cat: 'pounce', stoat: 'stalk', ferret: 'stalk', weasel: 'stalk', koekoea: 'stalk', swamp_harrier: 'quarter', haasts_eagle: 'stoop',
    nz_falcon: 'aerial', morepork: 'swoop', laughing_owl: 'swoop', kotare: 'dive', white_faced_heron: 'stab', kotuku: 'stab', matuku: 'stab',
    tuatara: 'ambush', kawekaweau: 'ambush', katipo: 'web', nelson_cave_spider: 'web', longfin_eel: 'eel', shortfin_eel: 'eel',
    giant_kokopu: 'ambush', giant_bully: 'ambush', european_hedgehog: 'probe', feral_pig: 'charge', fantail: 'hawk', shining_cuckoo: 'peck',
    long_tailed_bat: 'hawk', short_tailed_bat: 'hawk', banded_rail: 'probe', spotless_crake: 'probe',
  };
  const byGroup = { kiwi: 'probe', rodent: 'scurry', lizard: 'creep', frog: 'ambush', spider: 'web', bat: 'hawk' };
  for (const id in table) {
    const sp = table[id];
    if (!sp.isPredator && !sp.eatsBugs) continue;
    const name = byId[id] || byGroup[sp.family] || (sp.family === 'bird' && sp.eatsBugs && !sp.isPredator ? 'peck' : 'pursue');
    sp.huntStyle = name; sp.hunt = HS[name];
  }
  // who hunts whom (so prey can look up its predators quickly)
  for (const pid in table) {
    for (const prey in table[pid].preyMap) table[prey].predators.push({ id: pid, mode: table[pid].preyMap[prey] });
  }

  Evo.extraFacts = extraFacts;
  Evo.species = table;
  Evo.insectIds = Object.keys(table).filter(id => table[id].group === 'insect');
  Evo.speciesIds = Object.keys(table);
  Evo.groups = groupList;
})(typeof window !== 'undefined' ? window : globalThis);
