// node test/shop_items.js : the Sanctuary Shop has 30+ new items and their perks work (headless)
const fs = require('fs'), path = require('path'), vm = require('vm');
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
for (const f of ['params', 'genes', 'plants', 'species', 'profile']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'src', f + '.js'), 'utf8'), { filename: f + '.js' });
const P = Evo.profile;
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok:', m); };
ok(P.CATALOG.length >= 45 + 30 && new Set(P.CATALOG.map(c => c.id)).size === P.CATALOG.length, 'at least 30 new items, all ids unique (' + P.CATALOG.length + ' total)');
P.earn(5000);
for (let pass = 0; pass < 6; pass++) for (const c of P.CATALOG) P.buy(c.id);
const missing = P.CATALOG.filter(c => !P.owns(c.id)).map(c => c.id);
ok(missing.length === 0, 'every item can be bought ' + missing.join(','));
ok(P.THEMES.length === 13 && P.CATALOG.filter(c => /^theme_/.test(c.id)).every(c => P.THEMES.includes(c.id.slice(6))), '13 themes, all known');
const css = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8');
ok(P.THEMES.every(t => css.includes('body[data-theme=' + t + ']')), 'every theme has CSS');
ok(P.CATALOG.filter(c => /^skin_/.test(c.id)).every(c => P.SKINS[c.id.slice(5)] && Evo.species[P.SKINS[c.id.slice(5)].sp]), 'every skin recolours a real animal');
ok(P.extraDrops() === 4 && P.trapBonus().trap === 12 && P.loanBonus() === 3000 && P.zooBonus() >= 2250, 'drops, traps, loans and zoo cash perks stack');
ok(P.winValue('kakapo', {}).parts.some(p => p[0] === 'Lucky kaitiaki' && p[1] === 6), 'lucky kaitiaki adds 6 Mauri to a win');
process.exit(fails ? 1 : 0);
