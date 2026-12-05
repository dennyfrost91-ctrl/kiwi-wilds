# Evolution Ecosystem Simulator - Plan

## Context
Empty project folder (c:\Users\Snork\Documents\Auroras First App). Build a browser-based
New Zealand forest evolution sandbox: HTML + JS + Canvas, no build step, open index.html to run.
Kiwi birds start with small vision and low speed and evolve better vision and speed.
Kiwi fruit vines are the main food. Water tiles and thirst. Animals can be added at any time.

## Files (all new)
index.html, style.css
src/main.js      game loop, fixed timestep, N steps per frame for speed
src/world.js     world state, spatial grid, spawn/remove, spawn toggles
src/map.js       terrain, water tiles, fruit vines (fruit grows and regrows)
src/animal.js    shared behaviour: needs, search, mating, juvenile, parenting states
src/parenting.js reusable parenting behaviours
src/species.js   data table of species (diet, trophic level, prey, litter, parenting mode)
src/genes.js     heritable traits and mutation
src/params.js    tunable parameters and per-species spawn flags
src/render.js    canvas drawing (size follows size gene; babies ~40% size)
src/graph.js     population per species plus mean vision/speed over time
src/ui.js        sliders, pause/step/speed/reset, add/remove tools, species panel

## Needs and search loop
- Hunger, thirst and mating drive rise slowly as animals walk.
- Most urgent need drives behaviour: look for food or water within vision range.
- Otherwise, if mature and healthy, look for a mate of the same species.
- If nothing needed is in sight, walk to a random nearby spot and look again.
- Herbivores flee visible predators; predators chase visible prey.

## Evolution
- Genes: vision range, speed, size, metabolism, reproduction threshold.
- Offspring inherit with small mutations. Vision and speed cost energy (trade-off).
- Kiwi start low on vision/speed; selection should raise them over generations.

## Species (selectable in an Add animal menu at any time)
- Kiwi bird (start species): omnivore (fruit, insects, worms), nocturnal, flightless
- Possum: herbivore. Deer: herbivore, fast, wide vision. Rabbit: herbivore, breeds quickly
- Stoat, Ferret: small predators. Feral cat: larger predator

## Food chain
Level 1 producers (vines, grass) < level 2 herbivores/omnivores < level 3 small predators
< level 4 feral cat. Predators only hunt lower levels (explicit prey list per species),
including babies. Each species declares level and prey in species.js.

## Mating and babies
- Mature, well-fed, receptive animals of the same species and opposite sex pair up.
- Mating lasts 15 s of simulation time; a predator coming into view interrupts it.
- Litter/clutch size per species; cooldown before mating again.
- Baby is a smaller version, grows to adult size, inherits mutated genes, cannot mate until mature.

## Parenting (per species, modelled on real life)
- Kiwi: monogamous; male incubates the large egg; chick is independent soon after hatching
- Possum: joey in pouch then on mother's back, fed until weaned
- Deer: mother hides the fawn, returns to nurse, fawn follows as it grows, she defends it
- Rabbit: mother builds a nest, nurses briefly, kits independent in weeks
- Stoat/Ferret/Cat: mother raises young in a den, brings killed prey
- Behaviours: incubate, carry, nurse-and-hide, nest, bring-food; picked per species.
- Orphans (parent removed) become independent early with lower survival.

## Controls
- Pause, step, speed multiplier, reset; sliders from params.js
- Click tools: add selected animal, add water, add fruit vine, remove
- Remove all of a species; removed animals vanish with no ecological effect
- Spawn toggles: per animal species and per plant type, plus a global toggle.
  Off = no natural births/new plants; existing ones carry on; manual placement still works.

## Verification
1. Open index.html in the browser (static server if ES modules are blocked on file://); no console errors.
2. Animals with nothing in sight wander randomly; they eat and drink when they see food/water.
3. Two kiwi find each other, mate for 15 s, male incubates, a small chick appears.
4. Mating is interrupted by a visible predator; each species shows its own parenting.
5. Run at high speed: kiwi mean vision and speed trend upward; tune defaults if not.
6. Predators respect the food chain; removing all predators lets prey rebound.
7. Every slider, toggle, tool and the graph work.

## Notes
- Not a git repository; no commits unless asked.
- Write/Edit/ExitPlanMode tools were disabled in the session, so files are created via Bash.
