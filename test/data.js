// node test/data.js : every species is complete and every prey/biome link is valid (headless)
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = path.join(__dirname, '..', 'src');
for (const f of ['params', 'genes', 'plants', 'species', 'facts']) vm.runInThisContext(fs.readFileSync(path.join(src, f + '.js'), 'utf8'));
const Evo = globalThis.Evo;
let fails = 0;
const bad = m => { fails++; console.log('FAIL:', m); };
const ids = Evo.speciesIds, groupIds = new Set(ids.map(i => Evo.species[i].family).concat(Evo.groups.map(g => g.id)));
for (const id of ids) {
  const s = Evo.species[id];
  if (!s.name || !/^#[0-9a-f]{6}$/i.test(s.color)) bad(id + ': needs a name and #rrggbb colour');
  if (!(s.radius > 0) || !(s.lifespan > 0) || !(s.matureAge > 0 && s.matureAge < s.lifespan)) bad(id + ': radius/lifespan/matureAge');
  if (!Evo.facts.animal(id)) bad(id + ': needs a fact in facts.js');
  if (!(s.egg.ry < s.radius * 0.7)) bad(id + ': egg is too big for its parent');
  if (!s.diet.length && !s.prey.length) bad(id + ': eats nothing');
  for (const tok of s.prey) { const n = tok.split(':')[0]; if (!Evo.species[n] && !groupIds.has(n)) bad(id + ': unknown prey ' + n); }
  for (const b of s.biomes || []) if (!(b in Evo.biomeIndex)) bad(id + ': unknown biome ' + b);
}
for (const id of ['feral_cat', 'feral_dog', 'feral_horse', 'feral_cattle', 'feral_sheep']) if (!(Evo.species[id].coats || []).length) bad(id + ': has no coat colours');
console.log(ids.length + ' species checked');
console.log(fails ? fails + ' FAILED' : 'ALL OK');
process.exit(fails ? 1 : 0);
