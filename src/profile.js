/* Mauri: the sanctuary currency. Earned by winning scenarios, spent in the Sanctuary Shop on sandbox unlocks, zoo head-starts and cosmetics.
   Lives in its own localStorage entry (not in world saves), so it carries across worlds, modes and resets. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});
  const KEY = 'evo.profile';

  // base Mauri for a first win; repeat wins pay 30% of it
  const BASE = { kakapo: 40, kiwi: 30, balance: 30, predfree: 50, takahe: 35, kokako: 35, saddleback: 30, whio: 35, storms: 40 };
  const FIRST_BONUS = 0.5, REPEAT = 0.3, DROP_BONUS = 2, DROP_BONUS_MAX = 10;

  const CATALOG = [
    { id: 'drops1', cat: 'sandbox', name: 'Extra 1080 drop', cost: 30, desc: 'Every scenario starts with one more 1080 drop.' },
    { id: 'drops2', cat: 'sandbox', name: 'Another 1080 drop', cost: 70, req: 'drops1', desc: 'And one more again.' },
    { id: 'start_little_spotted_kiwi', cat: 'sandbox', name: 'Start with little spotted kiwi', cost: 20, desc: 'Choose the little spotted kiwi as your founding species.' },
    { id: 'start_great_spotted_kiwi', cat: 'sandbox', name: 'Start with great spotted kiwi', cost: 30, desc: 'Choose the great spotted kiwi (roroa) as your founding species.' },
    { id: 'start_tokoeka', cat: 'sandbox', name: 'Start with tokoeka', cost: 40, desc: 'Choose the tokoeka, the Fiordland and Stewart Island kiwi, as your founding species.' },
    { id: 'start_rowi', cat: 'sandbox', name: 'Start with rowi', cost: 50, desc: 'Choose the rowi, the rarest kiwi, as your founding species.' },
    { id: 'drops3', cat: 'sandbox', name: 'One more drop again', cost: 120, req: 'drops2', desc: 'Every scenario starts with a third extra 1080 drop.' },
    { id: 'traps_plus2', cat: 'sandbox', name: 'Biggest trap line', cost: 90, req: 'traps_plus', desc: 'Every scenario starts with 4 more traps and 2 more bait stations again.' },
    { id: 'traps_plus', cat: 'sandbox', name: 'Bigger trap line', cost: 40, desc: 'Every scenario starts with 4 more traps and 2 more bait stations.' },
    { id: 'ranger', cat: 'sandbox', name: 'Ranger', cost: 60, desc: 'Hire a ranger in any scenario or free play. They walk the trap line and reset and refill devices for you.' },
    { id: 'up_vet', cat: 'sandbox', name: 'Vet clinic', cost: 45, desc: 'In scenarios and free play, disease outbreaks kill far fewer animals.' },
    { id: 'up_fire', cat: 'sandbox', name: 'Fire breaks', cost: 45, desc: 'In scenarios and free play, fires burn out much smaller.' },
    { id: 'drops4', cat: 'sandbox', name: 'Drop stockpile', cost: 200, req: 'drops3', desc: 'Every scenario starts with a fourth extra 1080 drop.' },
    { id: 'traps_plus3', cat: 'sandbox', name: 'Trap line for everyone', cost: 150, req: 'traps_plus2', desc: 'Every scenario starts with 4 more traps and 2 more bait stations again.' },
    { id: 'lucky1', cat: 'sandbox', name: 'Lucky kaitiaki', cost: 80, desc: 'Every scenario win pays 3 extra Mauri.' },
    { id: 'lucky2', cat: 'sandbox', name: 'Very lucky kaitiaki', cost: 160, req: 'lucky1', desc: 'Every scenario win pays 3 more Mauri again.' },
    { id: 'zoo_cash4', cat: 'zoo', name: 'Mega head-start', cost: 250, req: 'zoo_cash3', desc: 'And another $1,200.' },
    { id: 'zoo_credit3', cat: 'zoo', name: 'Bank legend', cost: 150, req: 'zoo_credit2', desc: 'You can borrow another $1,000 more.' },
    { id: 'zoo_cash1', cat: 'zoo', name: 'Zoo head-start', cost: 25, desc: 'Every new zoo starts with $150 extra.' },
    { id: 'zoo_cash2', cat: 'zoo', name: 'Bigger head-start', cost: 60, req: 'zoo_cash1', desc: 'And another $300.' },
    { id: 'zoo_credit', cat: 'zoo', name: 'Trusted by the bank', cost: 50, desc: 'You can borrow $1,000 more.' },
    { id: 'zoo_cash3', cat: 'zoo', name: 'Huge head-start', cost: 120, req: 'zoo_cash2', desc: 'And another $600.' },
    { id: 'zoo_credit2', cat: 'zoo', name: 'Bank best friend', cost: 90, req: 'zoo_credit', desc: 'You can borrow another $1,000 more.' },
    { id: 'theme_dusk', cat: 'look', name: 'Dusk theme', cost: 15, desc: 'A warm purple twilight for the whole interface.' },
    { id: 'theme_fern', cat: 'look', name: 'Fern theme', cost: 15, desc: 'Deep bush green.' },
    { id: 'theme_mist', cat: 'look', name: 'Mist theme', cost: 15, desc: 'Cool grey-blue, like a morning on the Tasman.' },
    { id: 'theme_ember', cat: 'look', name: 'Ember theme', cost: 15, desc: 'Warm brown-red, like a campfire.' },
    { id: 'theme_sunset', cat: 'look', name: 'Sunset theme', cost: 15, desc: 'Orange and rose, like the sky after a long day.' },
    { id: 'theme_sakura', cat: 'look', name: 'Sakura theme', cost: 15, desc: 'Soft cherry-blossom pink.' },
    { id: 'theme_midnight', cat: 'look', name: 'Midnight theme', cost: 15, desc: 'Deep navy, like the sky above the bush at night.' },
    { id: 'theme_moss', cat: 'look', name: 'Moss theme', cost: 15, desc: 'Mossy yellow-green.' },
    { id: 'theme_sand', cat: 'look', name: 'Sand theme', cost: 15, desc: 'Warm beach sand.' },
    { id: 'theme_berry', cat: 'look', name: 'Berry theme', cost: 15, desc: 'Rich blackberry purple.' },
    { id: 'theme_glacier', cat: 'look', name: 'Glacier theme', cost: 15, desc: 'Icy blue, like the Southern Alps.' },
    { id: 'theme_lava', cat: 'look', name: 'Lava theme', cost: 15, desc: 'Hot volcanic red, like Tongariro.' },
    { id: 'theme_ocean', cat: 'look', name: 'Ocean theme', cost: 15, desc: 'Deep sea teal.' },
  ];
  const byId = {};
  for (const c of CATALOG) byId[c.id] = c;

  const PRESTIGE_MAX = 10, PRESTIGE_INCOME = 0.08, PRESTIGE_CASH = 100;
  const THEMES = ['dusk', 'fern', 'mist', 'ember', 'ocean', 'sunset', 'sakura', 'midnight', 'moss', 'sand', 'berry', 'glacier', 'lava'];
  // skins: each one recolours a single kind of animal. A kiwi type wears one skin at a time; each kiwi type has 3 to choose from.
  const SKINS = {
    little_spotted_kiwi: { sp: 'little_spotted_kiwi', nm: 'Golden little spotted kiwi', color: '#d9a82e', spots: '#c8ccd4', d: 'gold with silver spots' },
    ls_rose: { sp: 'little_spotted_kiwi', nm: 'Rose little spotted kiwi', color: '#d98aa0', spots: '#f4d3dc', d: 'rose pink with pale spots' },
    ls_frost: { sp: 'little_spotted_kiwi', nm: 'Frost little spotted kiwi', color: '#bfe0ee', spots: '#6b8aa6', d: 'icy blue with slate spots' },
    great_spotted_kiwi: { sp: 'great_spotted_kiwi', nm: 'Midnight great spotted kiwi', color: '#2c3f6e', spots: '#9bbcff', d: 'midnight blue with pale blue spots' },
    gs_sunset: { sp: 'great_spotted_kiwi', nm: 'Sunset great spotted kiwi', color: '#e0803a', spots: '#7a2e1c', d: 'sunset orange with dark red spots' },
    gs_moss: { sp: 'great_spotted_kiwi', nm: 'Moss great spotted kiwi', color: '#5f8a3c', spots: '#c9e08a', d: 'moss green with light green spots' },
    brown_kiwi: { sp: 'brown_kiwi', nm: 'Ember brown kiwi', color: '#d4602a', d: 'a glowing ember orange' },
    bk_berry: { sp: 'brown_kiwi', nm: 'Berry brown kiwi', color: '#8a2f6e', d: 'deep berry purple' },
    bk_sky: { sp: 'brown_kiwi', nm: 'Sky brown kiwi', color: '#5aa8e0', d: 'bright sky blue' },
    rowi: { sp: 'rowi', nm: 'Pearl rowi', color: '#ece4e0', d: 'a soft pearly white' },
    rw_cocoa: { sp: 'rowi', nm: 'Cocoa rowi', color: '#4a2e22', d: 'dark chocolate brown' },
    rw_mint: { sp: 'rowi', nm: 'Mint rowi', color: '#8fd9b6', d: 'fresh mint green' },
    tokoeka: { sp: 'tokoeka', nm: 'Jade tokoeka', color: '#2f8a5e', d: 'a deep jade green' },
    tk_amber: { sp: 'tokoeka', nm: 'Amber tokoeka', color: '#e0a020', d: 'warm amber' },
    tk_storm: { sp: 'tokoeka', nm: 'Storm tokoeka', color: '#5c6a7e', d: 'stormy grey-blue' },
    kakapo_sun: { sp: 'kakapo', nm: 'Sunlit kakapo', color: '#e8d060', d: 'sunny yellow', cost: 30 },
    kea_ruby: { sp: 'kea', nm: 'Ruby kea', color: '#c0304a', d: 'ruby red', cost: 30 },
    takahe_royal: { sp: 'takahe', nm: 'Royal takahe', color: '#6a3fb0', d: 'royal purple', cost: 30 },
    tui_copper: { sp: 'tui', nm: 'Copper tui', color: '#b86a30', d: 'shiny copper', cost: 30 },
    kereru_snow: { sp: 'kereru', nm: 'Snow kereru', color: '#f0f0f0', d: 'snowy white', cost: 30 },
    pukeko_teal: { sp: 'pukeko', nm: 'Teal pukeko', color: '#1fa0a0', d: 'bright teal', cost: 30 },
    tuatara_emerald: { sp: 'tuatara', nm: 'Emerald tuatara', color: '#2fbf5a', d: 'emerald green', cost: 30 },
    kaka_scarlet: { sp: 'kaka', nm: 'Scarlet kaka', color: '#c0402a', d: 'scarlet red', cost: 30 },
    takahe_mint: { sp: 'takahe', nm: 'Mint takahe', color: '#5fc9a8', d: 'cool mint', cost: 30 },
    tui_emerald: { sp: 'tui', nm: 'Emerald tui', color: '#2f9a5a', d: 'emerald green', cost: 30 },
    tui_violet: { sp: 'tui', nm: 'Violet tui', color: '#7a4fc0', d: 'violet purple', cost: 30 },
    weka_ginger: { sp: 'weka', nm: 'Ginger weka', color: '#d98a3a', d: 'ginger orange', cost: 30 },
    weka_ash: { sp: 'weka', nm: 'Ash weka', color: '#8a8f98', d: 'ash grey', cost: 30 },
    hihi_lemon: { sp: 'hihi', nm: 'Lemon hihi', color: '#e8d84a', d: 'lemon yellow', cost: 30 },
    kokako_sky: { sp: 'kokako', nm: 'Sky kokako', color: '#7ab0e0', d: 'sky blue', cost: 30 },
    saddleback_cherry: { sp: 'saddleback', nm: 'Cherry saddleback', color: '#a02030', d: 'cherry red', cost: 30 },
    whio_aqua: { sp: 'whio', nm: 'Aqua whio', color: '#3fb6c9', d: 'bright aqua', cost: 30 },
    bellbird_lime: { sp: 'bellbird', nm: 'Lime bellbird', color: '#a8d840', d: 'zesty lime', cost: 30 },
    robin_snow: { sp: 'robin', nm: 'Snow robin', color: '#e8eef2', d: 'snowy white', cost: 30 },
    kakariki_sun: { sp: 'kakariki', nm: 'Sun kakariki', color: '#e8c030', d: 'sunshine yellow', cost: 30 },
    pukeko_crimson: { sp: 'pukeko', nm: 'Crimson pukeko', color: '#b02a3a', d: 'crimson', cost: 30 },
    shelduck_slate: { sp: 'paradise_shelduck', nm: 'Slate paradise shelduck', color: '#6a7a90', d: 'slate blue', cost: 30 },
    swan_ghost: { sp: 'nz_swan', nm: 'Ghost swan', color: '#d8d8e0', d: 'ghostly white', cost: 30 },
    tuatara_ruby: { sp: 'tuatara', nm: 'Ruby tuatara', color: '#b03a3a', d: 'ruby red', cost: 30 },
    fantail_sky: { sp: 'fantail', nm: 'Sky fantail', color: '#7ab8e8', d: 'sky blue', cost: 30 },
    morepork_snow: { sp: 'morepork', nm: 'Snow morepork', color: '#e8e4da', d: 'snowy cream', cost: 30 },
    kotuku_rose: { sp: 'kotuku', nm: 'Rose kotuku', color: '#f0b0c8', d: 'rose pink', cost: 30 },
    fantail_coral: { sp: 'fantail', nm: 'Coral fantail', color: '#f07a6a', d: 'coral pink', cost: 30 },
  };
  // accessories: worn by every animal on top of its skin; any number can be on at once
  const ACC = {
    party_hat: { slot: 'hat', nm: 'Party hat', d: 'a pink party hat' }, crown: { slot: 'hat', nm: 'Golden crown', d: 'a golden crown' }, top_hat: { slot: 'hat', nm: 'Top hat', d: 'a black top hat' },
    sunglasses: { slot: 'hat', nm: 'Sunglasses', d: 'cool dark sunglasses' }, flower: { slot: 'hat', nm: 'Flower', d: 'a pink flower' }, bandana: { slot: 'hat', nm: 'Bandana', d: 'a green bandana' },
    headphones: { slot: 'hat', nm: 'Headphones', d: 'big headphones' }, halo: { slot: 'hat', nm: 'Halo', d: 'a glowing halo' },
    bow_tie: { slot: 'suit', nm: 'Bow tie', d: 'a red bow tie' }, scarf: { slot: 'suit', nm: 'Scarf', d: 'a stripy red scarf' },
    tshirt: { slot: 'suit', nm: 'Blue T-shirt', d: 'a blue t-shirt' }, tuxedo: { slot: 'suit', nm: 'Black suit', d: 'a smart black suit' },
    tee_red: { slot: 'suit', nm: 'Red T-shirt', d: 'a red t-shirt' }, striped: { slot: 'suit', nm: 'Striped shirt', d: 'a stripy shirt' }, hoodie: { slot: 'suit', nm: 'Purple hoodie', d: 'a cosy purple hoodie' },
    hivis: { slot: 'suit', nm: 'Hi-vis vest', d: 'an orange hi-vis vest' }, labcoat: { slot: 'suit', nm: 'Lab coat', d: 'a white science lab coat' }, sweater: { slot: 'suit', nm: 'Knitted sweater', d: 'a warm knitted sweater' },
    dress: { slot: 'suit', nm: 'Pink dress', d: 'a pink polka-dot dress' }, overalls: { slot: 'suit', nm: 'Overalls', d: 'blue farmer overalls' },
    cape: { slot: 'back', nm: 'Hero cape', d: 'a blue hero cape' }, backpack: { slot: 'back', nm: 'Backpack', d: 'a tiny brown backpack' }, wings: { slot: 'back', nm: 'Fairy wings', d: 'sparkly fairy wings' }
  };
  const SLOTS = ['hat', 'suit', 'back'];
  for (const k in ACC) { const c = { id: 'acc_' + k, cat: 'look', name: ACC[k].nm, cost: 20, desc: 'A ' + ACC[k].slot + ': ' + ACC[k].d + '. Put it on any animal in the population list.' }; CATALOG.push(c); byId[c.id] = c; }
  const KIWIS = ['brown_kiwi', 'little_spotted_kiwi', 'great_spotted_kiwi', 'tokoeka', 'rowi'];
  for (const k in SKINS) { const s = SKINS[k], c = { id: 'skin_' + k, cat: 'look', name: s.nm, cost: s.cost || 25, desc: 'Only the ' + s.nm.split(' ').slice(1).join(' ') + ': ' + s.d + '.' }; CATALOG.push(c); byId[c.id] = c; }

  const fresh = () => ({ mauri: 0, total: 0, wins: {}, owned: {}, ach: {}, released: {}, prestige: 0, theme: '', skins: {}, acc: {}, quests: { done: {}, day: '', earned: 0, last: '', streak: 0 } });
  let state = fresh();
  const store = () => { try { return G.localStorage || null; } catch (e) { return null; } };
  const key = () => (Evo.accounts ? Evo.accounts.scope(KEY) : KEY);
  function save() { const s = store(); if (s) try { s.setItem(key(), JSON.stringify(state)); } catch (e) { /* storage full or blocked */ } }
  function load() {
    const s = store(); let d = null;
    if (s) try { d = JSON.parse(s.getItem(key())); } catch (e) { d = null; }
    state = fresh();
    if (d && typeof d === 'object') {
      if (Number.isFinite(d.mauri) && d.mauri > 0) state.mauri = Math.floor(d.mauri);
      if (Number.isFinite(d.total) && d.total > 0) state.total = Math.floor(d.total);
      if (d.wins && typeof d.wins === 'object') for (const k in d.wins) if (Number.isFinite(d.wins[k])) state.wins[k] = Math.floor(d.wins[k]);
      if (d.owned && typeof d.owned === 'object') for (const k in d.owned) if (byId[k] && d.owned[k]) state.owned[k] = true;
      if (d.ach && typeof d.ach === 'object') for (const k in d.ach) if (d.ach[k]) state.ach[k] = true;
      if (d.released && typeof d.released === 'object') for (const k in d.released) if (Number.isFinite(d.released[k]) && d.released[k] > 0) state.released[k] = Math.floor(d.released[k]);
      if (Number.isFinite(d.prestige) && d.prestige > 0) state.prestige = Math.min(PRESTIGE_MAX, Math.floor(d.prestige));
      if (d.quests && typeof d.quests === 'object') {
        if (d.quests.done && typeof d.quests.done === 'object') for (const k in d.quests.done) if (d.quests.done[k]) state.quests.done[k] = true;
        if (typeof d.quests.day === 'string') state.quests.day = d.quests.day.slice(0, 10);
        if (typeof d.quests.last === 'string') state.quests.last = d.quests.last.slice(0, 10);
        if (Number.isFinite(d.quests.streak) && d.quests.streak > 0) state.quests.streak = Math.min(9999, Math.floor(d.quests.streak));
        if (Number.isFinite(d.quests.earned) && d.quests.earned > 0) state.quests.earned = Math.floor(d.quests.earned);
      }
      if (THEMES.indexOf(d.theme) >= 0 && state.owned['theme_' + d.theme]) state.theme = d.theme;
      if (d.owned && d.owned.skin_gold) state.owned.skin_little_spotted_kiwi = true;
      if (d.owned && d.owned.skin_night) state.owned.skin_great_spotted_kiwi = true;
      if (d.acc && typeof d.acc === 'object') for (const sp in d.acc) { const w = d.acc[sp]; if (!w || typeof w !== 'object') continue; for (const s of SLOTS) if (ACC[w[s]] && ACC[w[s]].slot === s && state.owned['acc_' + w[s]]) (state.acc[sp] = state.acc[sp] || {})[s] = w[s]; }
      if (d.skins && typeof d.skins === 'object') for (const k in d.skins) { const v = d.skins[k] === true ? k : d.skins[k]; if (SKINS[v] && SKINS[v].sp === k && state.owned['skin_' + v]) state.skins[k] = v; }
    }
    return state;
  }
  load();

  const owns = id => !!state.owned[id];

  // what a win is worth: { total, first, parts: [[label, n]] }
  function winValue(id, g) {
    const base = BASE[id] || 25, first = !state.wins[id], parts = [];
    parts.push([first ? 'First win' : 'Repeat win', Math.round(base * (first ? 1 + FIRST_BONUS : REPEAT))]);
    const drops = Math.min(DROP_BONUS_MAX, Math.max(0, (g && g.drops) || 0) * DROP_BONUS);
    if (drops) parts.push(['Unused 1080 drops', drops]);
    const lucky = (owns('lucky1') ? 3 : 0) + (owns('lucky2') ? 3 : 0);
    if (lucky) parts.push(['Lucky kaitiaki', lucky]);
    const trapped = Math.min(15, Math.floor(((g && g.trapKills) || 0) / 4));
    if (trapped) parts.push(['Pest trapping', trapped]);
    return { first, parts, total: parts.reduce((s, p) => s + p[1], 0) };
  }
  function awardWin(id, g) {
    const v = winValue(id, g);
    state.mauri += v.total; state.total += v.total; state.wins[id] = (state.wins[id] || 0) + 1;
    save();
    return v;
  }
  function earn(n) { n = Math.max(0, Math.floor(n)); state.mauri += n; state.total += n; save(); }

  // animals released from the zoo into the wild forest, and the sanctuary level earned by completing the zoo
  const released = () => state.released;
  function release(id) { state.released[id] = (state.released[id] || 0) + 1; save(); return state.released[id]; }
  const prestigeLevel = () => state.prestige;
  const prestigeIncome = () => 1 + PRESTIGE_INCOME * state.prestige;
  function prestigeUp() { if (state.prestige >= PRESTIGE_MAX) return false; state.prestige++; save(); return true; }
  const achieved = id => !!state.ach[id];
  // custom quests pay once each, and no more than QUEST_DAILY_CAP Mauri a day in total
  const QUEST_DAILY_CAP = 30;
  const today = () => new Date().toISOString().slice(0, 10);
  function questReward(id, n) {
    const q = state.quests;
    if (q.done[id]) return 0;
    q.done[id] = true;
    if (q.day !== today()) { q.day = today(); q.earned = 0; }
    const grant = Math.max(0, Math.min(Math.floor(n), QUEST_DAILY_CAP - q.earned));
    q.earned += grant;
    earn(grant); save();
    return grant;
  }
  const questDone = id => !!state.quests.done[id];
  // consecutive days with a daily challenge won (date = 'YYYY-MM-DD')
  const dayBefore = date => new Date(Date.parse(date + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);
  function dailyWin(date) {
    const q = state.quests;
    if (q.last === date) return q.streak;
    q.streak = q.last === dayBefore(date) ? q.streak + 1 : 1;
    q.last = date; save();
    return q.streak;
  }
  const dailyStreak = () => state.quests.streak;
  function unlock(id, n) {
    if (state.ach[id]) return false;
    state.ach[id] = true; earn(n || 0); save();
    return true;
  }

  function buy(id) {
    const it = byId[id];
    if (!it) return { ok: false, reason: 'Unknown item' };
    if (owns(id)) return { ok: false, reason: 'Already unlocked' };
    if (it.req && !owns(it.req)) return { ok: false, reason: 'Unlock "' + byId[it.req].name + '" first' };
    if (state.mauri < it.cost) return { ok: false, reason: 'You need ' + it.cost + ' Mauri' };
    state.mauri -= it.cost; state.owned[id] = true; save();
    return { ok: true };
  }

  // perks the rest of the game asks about
  const extraDrops = () => (owns('drops1') ? 1 : 0) + (owns('drops2') ? 1 : 0) + (owns('drops3') ? 1 : 0) + (owns('drops4') ? 1 : 0);
  const zooBonus = () => (owns('zoo_cash1') ? 150 : 0) + (owns('zoo_cash2') ? 300 : 0) + (owns('zoo_cash3') ? 600 : 0) + (owns('zoo_cash4') ? 1200 : 0) + state.prestige * PRESTIGE_CASH;
  const trapBonus = () => ({ trap: (owns('traps_plus') ? 4 : 0) + (owns('traps_plus2') ? 4 : 0) + (owns('traps_plus3') ? 4 : 0), bait: (owns('traps_plus') ? 2 : 0) + (owns('traps_plus2') ? 2 : 0) + (owns('traps_plus3') ? 2 : 0) });
  const loanBonus = () => (owns('zoo_credit') ? 1000 : 0) + (owns('zoo_credit2') ? 1000 : 0) + (owns('zoo_credit3') ? 1000 : 0);
  const startUnlocked = id => id === 'brown_kiwi' || owns('start_' + id) || !Evo.species || !Evo.species[id] || Evo.species[id].group !== 'kiwi';

  // cosmetics: theme is a body attribute; the skin recolours the kiwi species
  const origColor = {};
  function applyLook(doc) {
    if (Evo.species) {
      const ids = new Set(Object.keys(SKINS).map(k => SKINS[k].sp));
      for (const id of ids) {
        const sp = Evo.species[id]; if (!sp) continue;
        if (!(id in origColor)) origColor[id] = sp.color;
        const sk = SKINS[state.skins[id]];
        sp.color = sk ? sk.color : origColor[id];
        if (sk && sk.spots) sp.spotColor = sk.spots; else delete sp.spotColor;
      }
    }
    const d = doc || G.document;
    if (d && d.body) { if (state.theme) d.body.dataset.theme = state.theme; else delete d.body.dataset.theme; }
  }
  function equip(kind, name, off) {
    if (kind === 'theme') { if (name && !(THEMES.indexOf(name) >= 0 && owns('theme_' + name))) return false; state.theme = name || ''; }
    else if (kind === 'skin') { const sk = SKINS[name]; if (!(sk && owns('skin_' + name))) return false; if (off) { if (state.skins[sk.sp] === name) delete state.skins[sk.sp]; } else state.skins[sk.sp] = name; }
    else return false;
    save(); applyLook(); return true;
  }
  // one hat, one suit and one back item per kind of animal; item '' takes it off
  function wear(sp, slot, item) {
    if (!sp || SLOTS.indexOf(slot) < 0) return false;
    if (item) { if (!(ACC[item] && ACC[item].slot === slot && owns('acc_' + item))) return false; (state.acc[sp] = state.acc[sp] || {})[slot] = item; }
    else if (state.acc[sp]) { delete state.acc[sp][slot]; if (!Object.keys(state.acc[sp]).length) delete state.acc[sp]; }
    save(); return true;
  }

  function reset() { state = fresh(); save(); applyLook(); }

  Evo.profile = {
    CATALOG, ACC, SLOTS, wear, THEMES, PRESTIGE_MAX, PRESTIGE_INCOME, PRESTIGE_CASH, SKINS, BASE, KEY,
    get: () => state, mauri: () => state.mauri, owns, winValue, awardWin, earn, released, release, prestigeLevel, prestigeIncome, prestigeUp, achieved, unlock, questReward, questDone, dailyWin, dailyStreak, QUEST_DAILY_CAP, buy, equip, applyLook, reload: load, reset,
    rainbow: () => KIWIS.every(k => !!state.skins[k]), KIWIS,
    extraDrops, trapBonus, zooBonus, loanBonus, startUnlocked,
  };
})(typeof window !== 'undefined' ? window : globalThis);
