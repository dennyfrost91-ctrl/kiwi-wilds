/* Accounts: a gamertag like TipsyTuatara2343 (adjective + animal + join number), a profile picture of that animal, and two codes to sign in.
   Kept in this browser (localStorage). The join number counts accounts made here, and a reload only changes the words, never the number. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});
  const KEY = 'evo.accounts', ME = 'evo.me', MATCH = 999;

  const ADJECTIVES = ('Able Active Adorable Adventurous Agile Alert Amazing Ancient Angry Anxious Arctic Awesome Awkward Bashful Beaming Bold Bouncy Brave Breezy Bright Brilliant Bubbly Burly Busy Calm Careful Cheeky Cheerful Chilly Chirpy Chubby Clever Cloudy Clumsy Cosmic Cozy Cranky Crafty Crazy Creepy Crimson Crispy Cuddly Curious Dainty Dandy Dapper Daring Dazzling Deadly Dizzy Dreamy Drowsy Dusty Eager Earnest Elegant Elusive Epic Fabulous Fancy Fearless Feisty Fierce Fiery Fluffy Foggy Frosty Funky Furry Fuzzy Gallant Gentle Giddy Gigantic Glad Gleaming Glossy Glowing Golden Goofy Graceful Grand Grumpy Gusty Happy Hasty Hearty Hidden Honest Hungry Icy Immense Inky Jazzy Jolly Jumpy Keen Kind Lazy Legendary Lively Lone Lucky Lunar Majestic Marvelous Mellow Mighty Misty Modest Moonlit Mossy Muddy Mystic Nifty Nimble Noble Noisy Odd Peaceful Peppy Perky Plucky Polite Proud Quick Quiet Quirky Radiant Rapid Rare Rowdy Rustic Rusty Sandy Sassy Scruffy Shady Shaggy Sharp Shiny Shy Silent Silky Silly Sleepy Sly Smiley Snappy Sneaky Snowy Snug Sparkly Speedy Spicy Spiffy Spooky Spotty Springy Steady Stormy Sunny Super Swift Tame Tangy Tidy Tiny Tipsy Toasty Tricky Twinkly Unseen Upbeat Valiant Velvet Vivid Wacky Wandering Warm Wee Whimsical Wild Windy Wise Witty Wobbly Wonky Zany Zappy Zesty Zippy Plush Rosy Sleek Jaunty Hardy Brisk Gleeful Dashing Fluttery Lofty Merry Peachy Sturdy Wily Amber Airy Artful Astral Autumn Avid Admirable Alpine Amiable Atomic Balmy Beefy Blazing Blissful Bonny Brawny Bumpy Bustling Buzzy Billowy Bouncing Beloved Bendy Dawdling Decent Deep Delightful Devoted Dewy Dim Dinky Distant Doting Dozy Drifting Dynamic Daffy Dusky Earthy Easy Ebony Echoing Eccentric Edgy Elfin Emerald Enchanted Endless Energetic Enormous Eternal Euphoric Everlasting Exotic Excited Exuberant Faithful Famous Faraway Fast Feathery Fetching Flashy Fleet Flowery Fluent Frisky Frolicking Frilly Free Fresh Friendly Gaudy Generous Gifted Gilded Glittery Gloomy Glorious Glum Gnarly Grassy Great Grinning Groovy Gruff Gutsy Hairy Handsome Harmonious Hazy Heavenly Hefty Helpful Heroic Hilarious Hollow Hopeful Humble Hushed Husky Hip Hot Large Leaping Leafy Lanky Lavish Lemony Light Lilting Little Lovely Loyal Lumpy Luminous Lush Limber Lithe Loud Magical Magnificent Mammoth Messy Mini Minty Mirthful Mischievous Moody Mountain Munchy Musical Murky Marshy Mad Oaken Obedient Oily Old Olive Open Optimistic Orange Orderly Original Outgoing Outrageous Oval Overjoyed Oceanic Ornate Outlandish Observant Opal Padded Painted Pale Patient Pearly Peculiar Perfect Pesky Petite Pink Playful Pleasant Plump Pointy Polished Pouncing Prickly Prim Prompt Puffy Purple Purring Radical Rambunctious Ragged Raspy Ready Real Regal Restless Rich Ripe Roaming Robust Rocky Rolling Round Rugged Rumbling Running Ruddy Shadowy Shaky Shallow Shapely Shimmery Shivery Shimmering Shocking Shrewd Shrill Shuffling Shipshape Shining Shielded Shrouded Shameless Sheer Shooting Tall Tawny Teensy Tender Tough Tranquil Trusty Tumbling Tuneful Twirling Tangled Tasty Tattered Trim Tropical Turbo Tireless Timid Tiptop Wavy Weathered Weary Weird Wet Whispering Whistling Winning Winsome Wintry Wispy Wondrous Woolly Worldly Wired Kooky Kindly Kingly Kinetic Klutzy Kicky Kittenish Kilted Kempt Kaleidoscopic Kindhearted Khaki Kingsize Candid Caring Casual Cautious Colourful Comfy Cool Cunning Cute Calico').split(' ');
  // the animal word in the tag, and the species whose picture it gets
  const ANIMALS = {
    Tuatara: 'tuatara', Kiwi: 'brown_kiwi', Kakapo: 'kakapo', Kea: 'kea', Kaka: 'kaka', Tui: 'tui', Morepork: 'morepork', Takahe: 'takahe', Pukeko: 'pukeko',
    Kereru: 'kereru', Robin: 'robin', Falcon: 'nz_falcon', Gecko: 'jewelled_gecko', Bat: 'long_tailed_bat', Weta: 'giant_weta', Whio: 'whio', Kokako: 'kokako',
    Saddleback: 'saddleback', Hihi: 'hihi', Kingfisher: 'kotare', Stoat: 'stoat', Ferret: 'ferret', Weasel: 'weasel', Hedgehog: 'european_hedgehog', Rat: 'ship_rat',
    Huia: 'huia', Mudfish: 'mudfish', Eel: 'longfin_eel', Deer: 'red_deer', Cicada: 'cicada', Dragonfly: 'dragonfly', Katipo: 'katipo', Weka: 'weka',
    Fantail: 'fantail', Bellbird: 'bellbird', Tomtit: 'tomtit', Rifleman: 'rifleman', Swan: 'nz_swan', Adzebill: 'adzebill', Eagle: 'haasts_eagle', Gull: 'karoro',
    Heron: 'kotuku', Bittern: 'matuku', Trout: 'brown_trout', Goldfish: 'goldfish', Lamprey: 'lamprey', Pig: 'feral_pig', Goat: 'feral_goat', Tahr: 'himalayan_tahr',
    Chamois: 'chamois', Rabbit: 'european_rabbit', Hare: 'brown_hare', Horse: 'feral_horse', Cattle: 'feral_cattle', Sheep: 'feral_sheep', Weevil: 'giraffe_weevil',
    Beetle: 'huhu_beetle', Moth: 'puriri_moth', Admiral: 'red_admiral', Bee: 'native_bee', Spider: 'redback_spider', Frog: 'archeys_frog', Kokopu: 'banded_kokopu',
    Moa: 'little_bush_moa', Possum: 'brushtail_possum', Wallaby: 'dama_wallaby', Raven: 'nz_raven', Shelduck: 'paradise_shelduck', Scaup: 'scaup', Mohua: 'mohua',
    Creeper: 'brown_creeper', Piopio: 'piopio', Wren: 'bush_wren', Stickbug: 'stick_insect', Tench: 'tench', Catfish: 'catfish', Bully: 'upland_bully', Skink: 'otago_skink', Owl: 'laughing_owl', Duck: 'grey_duck',
  };
  const TAGS = Object.keys(ANIMALS);

  // the first SOUND, not the letter: Kiwi and Cosmic both start with k, Cicada and Cosy with s, Whio with f, Chamois with sh
  const EXC = { whio: 'f', giant: 'j', gentle: 'j', gigantic: 'j', cicada: 's', chamois: 'sh' };
  function sound(w) {
    w = String(w).toLowerCase();
    if (EXC[w]) return EXC[w];
    for (const [p, v] of [['kn', 'n'], ['wr', 'r'], ['wh', 'w'], ['ph', 'f'], ['ch', 'ch'], ['sh', 'sh'], ['th', 'th']]) if (w.startsWith(p)) return v;
    if (w[0] === 'c') return /^c[eiy]/.test(w) ? 's' : 'k';
    return w[0] === 'q' ? 'k' : w[0] === 'x' ? 'z' : w[0];
  }
  // adjective picked evenly; animal weighted so a pair with the same first letter is 999 times as likely as one without
  function randomName(rnd) {
    rnd = rnd || Math.random;
    const adj = ADJECTIVES[Math.floor(rnd() * ADJECTIVES.length)], w = TAGS.map(t => (sound(t) === sound(adj) ? MATCH : 1));
    let r = rnd() * w.reduce((a, b) => a + b, 0), i = 0;
    while (i < TAGS.length - 1 && (r -= w[i]) >= 0) i++;
    return { adjective: adj, animal: TAGS[i] };
  }

  const store = () => { try { return G.localStorage || null; } catch (e) { return null; } };
  const read = () => { const s = store(); let d = null; if (s) try { d = JSON.parse(s.getItem(KEY)); } catch (e) { d = null; } return d && typeof d === 'object' && Array.isArray(d.list) ? d : { count: 0, list: [] }; };
  const write = d => { const s = store(); if (s) try { s.setItem(KEY, JSON.stringify(d)); } catch (e) { /* storage full or blocked */ } };
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
  const digest = (code, num) => hash('kiwi-wilds|' + num + '|' + String(code).trim().toUpperCase());
  const makeCode = rnd => { let c = ''; for (let i = 0; i < 6; i++) c += 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor((rnd || Math.random)() * 32)]; return c; };
  const tagOf = a => a.adjective + a.animal + a.num;

  // sign-up: draft() gives a number and a first gamertag; reroll() changes the words but keeps the number; create() saves it and returns the two codes (shown once)
  function draft() { const d = read(); return Object.assign(randomName(), { num: d.count + 1 }); }
  // with a chosen animal (dr.locked) only the adjective changes; same-letter adjectives are still 999x as likely
  function adjectiveFor(animal, rnd) {
    rnd = rnd || Math.random;
    const w = ADJECTIVES.map(a => (sound(a) === sound(animal) ? MATCH : 1));
    let r = rnd() * w.reduce((a, b) => a + b, 0), i = 0;
    while (i < ADJECTIVES.length - 1 && (r -= w[i]) >= 0) i++;
    return ADJECTIVES[i];
  }
  const reroll = dr => (dr.locked && ANIMALS[dr.animal] ? { adjective: adjectiveFor(dr.animal), animal: dr.animal, num: dr.num, locked: true } : Object.assign(randomName(), { num: dr.num }));
  const pickAnimal = (dr, animal) => (ANIMALS[animal] ? { adjective: adjectiveFor(animal), animal, num: dr.num, locked: true } : { adjective: dr.adjective, animal: dr.animal, num: dr.num });
  function create(dr) {
    const d = read();
    if (!ADJECTIVES.includes(dr.adjective) || !ANIMALS[dr.animal]) return { ok: false, errors: ['That gamertag is not valid.'] };
    if (dr.num !== d.count + 1) return { ok: false, errors: ['Your number was taken. Start again.'] };
    const c1 = makeCode(), c2 = makeCode();
    d.count = dr.num;
    d.list.push({ adjective: dr.adjective, animal: dr.animal, num: dr.num, h1: digest(c1, dr.num), h2: digest(c2, dr.num), c1, c2 });
    write(d);
    me(dr.num);
    return { ok: true, tag: tagOf(dr), codes: [c1, c2] };
  }
  function signIn(tag, c1, c2) {
    const a = read().list.find(x => tagOf(x).toLowerCase() === String(tag || '').trim().toLowerCase());
    if (!a || a.h1 !== digest(c1, a.num) || a.h2 !== digest(c2, a.num)) return { ok: false, errors: ['That gamertag or those codes are not right.'] };
    me(a.num);
    return { ok: true, tag: tagOf(a) };
  }
  function me(num) {
    const s = store();
    if (num === undefined) { const n = s ? Number(s.getItem(ME)) : 0; return read().list.find(x => x.num === n) || null; }
    if (s) try { if (num) s.setItem(ME, String(num)); else s.removeItem(ME); } catch (e) { /* blocked */ }
    return null;
  }
  const signOut = () => me(0);
  // the signed-in account can see its own codes; older accounts that never stored them get new ones
  function codes(renew) {
    const a = me(); if (!a) return null;
    if (renew || !a.c1) { const d = read(), x = d.list.find(y => y.num === a.num); x.c1 = makeCode(); x.c2 = makeCode(); x.h1 = digest(x.c1, x.num); x.h2 = digest(x.c2, x.num); write(d); return [x.c1, x.c2]; }
    return [a.c1, a.c2];
  }
  const current = () => { const a = me(); return a ? { tag: tagOf(a), adjective: a.adjective, animal: a.animal, num: a.num, species: ANIMALS[a.animal] } : null; };

  // move an account to another address (file page <-> localhost): the account plus its saved data, as one line of text
  function exportAccount() {
    const a = me(), s = store(); if (!a || !s) return '';
    const data = {};
    for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k.endsWith(':' + a.num)) data[k] = s.getItem(k); }
    return 'KW1' + btoa(unescape(encodeURIComponent(JSON.stringify({ a, data }))));
  }
  function importAccount(text) {
    let p; try { p = JSON.parse(decodeURIComponent(escape(atob(String(text).trim().replace(/^KW1/, ''))))); } catch (e) { p = null; }
    const a = p && p.a, s = store();
    if (!a || !s || !ADJECTIVES.includes(a.adjective) || !ANIMALS[a.animal] || !(a.num > 0) || !a.h1 || !a.h2) return { ok: false, errors: ['That transfer code is not valid.'] };
    const d = read();
    if (d.list.some(x => x.num === a.num)) return { ok: false, errors: ['This address already has an account with number ' + a.num + '.'] };
    d.list.push(a); d.count = Math.max(d.count, a.num); write(d);
    for (const k of Object.keys(p.data || {})) if (k.endsWith(':' + a.num)) try { s.setItem(k, String(p.data[k])); } catch (e) { /* storage full */ }
    me(a.num);
    return { ok: true, tag: tagOf(a) };
  }

  // the profile picture: the animal's own body drawn on a small round canvas (the real renderer draws it, so it matches the game)
  function drawAvatar(canvas, animal) {
    const id = ANIMALS[animal], sp = Evo.species && Evo.species[id], ctx = canvas.getContext('2d');
    if (!sp || !Evo.Renderer) return false;
    const s = canvas.width, r = s * 0.2;
    ctx.save(); ctx.clearRect(0, 0, s, s);
    ctx.fillStyle = '#2b3b2e'; ctx.beginPath(); ctx.arc(s / 2, s / 2, s / 2, 0, Math.PI * 2); ctx.fill(); ctx.clip();
    ctx.translate(s / 2, s / 2);
    const fake = { ctx, zoom: 1, vx0: -1e9, vx1: 1e9, vy0: -1e9, vy1: 1e9, world: { get() { return null; }, time: 0 } };
    const a = { x: 0, y: 0, r, heading: -0.4, sp, coat: null, dead: false, isEgg: false, state: 'idle', hiding: false, carriedBy: 0, age: 1, working: 0, mature: true };
    try { Evo.Renderer.prototype.drawAnimal.call(fake, a, 1); } catch (e) { ctx.restore(); return false; }
    ctx.restore();
    return true;
  }

  // per-account storage keys: signed in -> "evo.profile:7", signed out -> the plain key
  function scope(key) { const s = store(); const n = s ? Number(s.getItem(ME)) : 0; return n > 0 ? key + ':' + n : key; }

  Evo.accounts = { scope, sound, ADJECTIVES, ANIMALS, MATCH, randomName, adjectiveFor, draft, reroll, pickAnimal, create, signIn, signOut, codes, current, tagOf, exportAccount, importAccount, drawAvatar, KEY };
})(typeof window !== 'undefined' ? window : globalThis);
