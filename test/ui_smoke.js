// Headless smoke test of ui.js + main.js against a stub DOM (no rendering).
const fs = require("fs"), vm = require("vm"), path = require("path");
const root = path.join(__dirname, "..");
function stub(tag) {
  const el = {
    tag, style: {}, children: [], dataset: {}, textContent: "", innerHTML: "", value: "", checked: false, open: false,
    classes: new Set(),
    classList: { toggle(c, on) { (on === undefined ? !el.classes.has(c) : on) ? el.classes.add(c) : el.classes.delete(c); }, add(c) { el.classes.add(c); }, remove(c) { el.classes.delete(c); }, contains(c) { return el.classes.has(c); } },
    appendChild(c) { el.children.push(c); if (tag === "select" && c.tag === "option" && !el.value) el.value = c.value; return c; },
    append(...cs) { cs.forEach(c => el.appendChild(c)); },
    querySelector() { return stub("span"); },
    querySelectorAll(q) { const out = []; const walk = e => { for (const c of e.children) { if (c.tag === q) out.push(c); walk(c); } }; walk(el); return out; },
    addEventListener(t, f) { (el.listeners = el.listeners || {})[t] = f; }, setPointerCapture() {}, getBoundingClientRect() { return { left: 0, top: 0, width: 800, height: 600 }; },
    getContext() { return new Proxy({}, { get: () => () => ({ width: 1 }), set: () => true }); },
  };
  return el;
}
const els = {};
global.window = global;
global.document = { getElementById: id => els[id] || (els[id] = stub("div")), createElement: t => stub(t), body: stub("body") };
global.performance = { now: () => 1e6 };
let frames = [];
global.requestAnimationFrame = f => { frames.push(f); };
const winL = {}; global.addEventListener = (t, f) => { (winL[t] = winL[t] || []).push(f); };
global.confirm = () => true;
const store = {};
global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
for (const f of ["params", "genes", "plants", "species", "seasons", "events", "goals", "facts", "search", "foodweb", "starter", "ecosystems", "map", "parenting", "player", "course", "homes", "interior", "economy", "traps", "ranger", "upgrades", "endgame", "quiz", "quests", "profile", "questpack", "board", "accounts", "animal", "world", "save", "tutorial"])
  vm.runInThisContext(fs.readFileSync(path.join(root, "src", f + ".js"), "utf8"), { filename: f });
const Evo = global.Evo;
Evo.Renderer = class {
  constructor(c, w) { this.world = w; this.cam = { x: 0, y: 0, zoom: 1 }; this.minZoom = 0.4; this.cssW = 800; this.cssH = 600; }
  setWorld(w) { this.world = w; this.fitView(); }
  fitView() { this.cam = { x: 1200, y: 760, zoom: 0.4 }; }
  clampCam() {} centerOn(x, y) { this.cam.x = x; this.cam.y = y; } zoomAt() {} panPx() {} draw() {} resize() {}
  screenToWorld(x, y) { return { x, y }; }
};
Evo.graph = { drawPopulation() {}, drawTraits() {} };
for (const f of ["ui", "main"]) vm.runInThisContext(fs.readFileSync(path.join(root, "src", f + ".js"), "utf8"), { filename: f });
const app = Evo.app, ui = app.ui;
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m); } else console.log("ok:", m); };
let clock = 1e6;
const tick = (n) => { for (let i = 0; i < n; i++) { const f = frames; frames = []; clock += 40; f.forEach(fn => fn(clock)); } };

ok(Evo.speciesIds.every(id => Evo.facts.animal(id) && Evo.facts.animal(id).text.length > 20 && Evo.facts.LABEL[Evo.facts.animal(id).status]), "every animal has an origin and fact");
ok(Evo.plantIds.every(id => Evo.facts.plant(id) && Evo.facts.plant(id).text.length > 20), "every plant has an origin and fact");
tick(3);
ok(app.mode === "sandbox" && app.world.animals.length > 0, "starts in sandbox with animals");
const sbWorld = app.world, sbCount = sbWorld.animals.length;
els.btnMode.onclick();
ok(app.mode === "tycoon" && app.world.mode === "tycoon" && app.world !== sbWorld, "mode button switches to tycoon world");
ok(document.body.classes.has("tycoon"), "body has tycoon class");
ok(Evo.params.spawn.species && Evo.params.spawn !== undefined && Evo.params.spawn.plants.grass === true, "tycoon spawn config active");
tick(5);
ok(app.world.animals.length === 0 && app.world.time === 0, "unstarted tycoon world does not run");
ok(els.shopStart.style.display === "" && els.shopMain.style.display === "none", "start panel shown before zoo started");
els.btnTycoonStart.onclick();
ok(app.world.eco.started && app.world.animals.length === 4, "start zoo spawns 4 kiwi");
ok(els.shopMain.style.display === "" && els.shopStart.style.display === "none", "shop shown after start");
ok(/\$150/.test(els.money.textContent) || /\$1[5-9]\d/.test(els.money.textContent), "money shown: " + els.money.textContent);
ok(ui.shopRows.every(r => /class="badge (native|invasive|introduced)"/.test(r.el.innerHTML)), "every shop row shows its origin badge");
ok(/invasive/.test(ui.shopRows.find(r => r.id === "stoat").el.innerHTML) && /native/.test(ui.shopRows.find(r => r.id === "kakapo").el.innerHTML), "stoat is invasive, kakapo native in the shop list");
// buy a plant and a kiwi through the tool
const row = ui.shopRows.find(r => r.kind === "plant" && r.id === "supplejack");
row.el.onclick();
ok(ui.tool === "buy", "clicking a shop row selects the buy tool");
const m0 = app.world.eco.money, k = app.world.animals[0];
ui.useTool({ x: k.x + 60, y: k.y + 60 }, true);
ok(app.world.eco.money < m0 || /room/.test(els.shopMsg.textContent), "plant purchase charged (or no room): " + els.shopMsg.textContent);
ui.shopRows.find(r => r.kind === "animal" && r.id === "brown_kiwi").el.onclick();
app.world.eco.money = 10;
const n0 = app.world.animals.length;
ui.useTool({ x: k.x, y: k.y }, true);
ok(app.world.animals.length === n0 && /enough/.test(els.shopMsg.textContent), "cannot buy when broke: " + els.shopMsg.textContent);
app.world.eco.money = 500;
ui.useTool(Evo.economy.randomPointIn(app.world, app.world.eco.plots[0], 60), true);
ok(app.world.animals.length === n0 + 1 && app.world.eco.money < 500, "buying a kiwi adds it and charges");
ui.shopRows.find(r => r.kind === "animal" && r.id === "stoat").el.onclick();
ok(/Invasive/.test(els.shopDesc.innerHTML) && /stoat|Stoat/i.test(els.shopDesc.innerHTML + "Stoat"), "shop description shows origin badge");
ui.shopRows.find(r => r.kind === "plant" && r.id === "rimu").el.onmouseenter();
ok(/Native/.test(els.shopDesc.innerHTML), "hover shows plant description");
app.selected = app.world.animals[0]; ui.updateInspect();
ok(/Native/.test(els.inspect.innerHTML) && /factText/.test(els.inspect.innerHTML), "inspector shows origin and fact");
// enclosures and inventory through the tools
{
  const w = app.world, eco = w.eco, E = Evo.economy, r0 = E.plotRect(w, eco.plots[0]);
  ok(eco.plots.length === 1 && /Enclosures: 1/.test(els.shopInfo.textContent), "info shows one enclosure: " + els.shopInfo.textContent);
  ok(/1000/.test(els.btnBuyPlot.textContent), "buy-enclosure button shows the price: " + els.btnBuyPlot.textContent);
  ui.shopRows.find(r => r.kind === "animal" && r.id === "brown_kiwi").el.onclick();
  const n1 = w.animals.length, m1 = eco.money;
  ui.useTool({ x: r0.x1 + 100, y: (r0.y0 + r0.y1) / 2 }, true);
  ok(w.animals.length === n1 && eco.money === m1 && /enclosure/i.test(els.shopMsg.textContent), "cannot place outside an enclosure: " + els.shopMsg.textContent);
  els.btnBuyPlot.onclick();
  ok(ui.tool === "plot", "buy-enclosure button picks the enclosure tool");
  eco.money = 1200;
  const cols = E.plotCols(w), nb = eco.plots[0] % cols < cols - 1 ? eco.plots[0] + 1 : eco.plots[0] - 1, nr = E.plotRect(w, nb);
  ui.useTool({ x: (nr.x0 + nr.x1) / 2, y: (nr.y0 + nr.y1) / 2 }, true);
  ok(eco.plots.length === 2 && Math.abs(eco.money - 200) < 1e-9 && ui.tool === "inspect", "clicking a plot buys it for $1000: " + els.shopMsg.textContent);
  ok(ui.viewFlags().plotMode === false && ui.viewFlags().hover !== undefined, "view flags available for the renderer");
  els.btnExpand.onclick();
  ok(ui.tool === "expand" && /500/.test(els.btnExpand.textContent) && ui.viewFlags().expandMode === true && ui.viewFlags().expandSel === -1, "expand button picks the expand tool: " + els.btnExpand.textContent);
  eco.money = 700;
  const home = eco.plots[0], hm = E.plotRect(w, home), cand = [home + cols, home - cols].find(p => p >= 0 && !E.owns(w, p)), cr = E.plotRect(w, cand);
  ui.useTool({ x: (cr.x0 + cr.x1) / 2, y: (cr.y0 + cr.y1) / 2 }, true);
  ok(eco.plots.length === 2 && /first/i.test(els.shopMsg.textContent), "expanding needs a selected enclosure: " + els.shopMsg.textContent);
  ui.useTool({ x: (hm.x0 + hm.x1) / 2, y: (hm.y0 + hm.y1) / 2 }, true);
  ok(ui.viewFlags().expandSel === eco.enc[0], "clicking an enclosure selects it");
  ui.useTool({ x: (cr.x0 + cr.x1) / 2, y: (cr.y0 + cr.y1) / 2 }, true);
  ok(eco.plots.length === 3 && Math.abs(eco.money - 200) < 1e-9 && E.encIdOf(w, cand) === eco.enc[0] && ui.tool === "expand", "clicking an adjacent plot adds it for $500: " + els.shopMsg.textContent);
  ui.setTool("inspect");
  ui.setTool("remove");
  const victim = w.animals.find(a => a.sp.id === "brown_kiwi" && !a.dead && !a.isEgg), vn = w.animals.length;
  ui.useTool({ x: victim.x, y: victim.y }, true);
  ok(eco.inv.length === 1 && w.animals.filter(a => !a.dead).length === vn - 1 && /inventory/.test(els.shopMsg.textContent), "remove tool stores the animal: " + els.shopMsg.textContent);
  els.tabInv.onclick();
  ok(els.shopInv.style.display === "" && els.shopAnimals.style.display === "none", "inventory tab shows the inventory list");
  tick(2);
  ok(ui.invSigSeen === "abrown_kiwi" && /Inventory \(1\)/.test(els.tabInv.textContent), "inventory lists the stack: " + els.tabInv.textContent);
  ui.shopItem = { kind: "animal", id: "brown_kiwi", inv: true }; ui.setTool("buy");
  const p = E.randomPointIn(w, nb, 60);
  ui.useTool(p, true);
  ok(eco.inv.length === 0 && ui.shopItem === null, "placing from the inventory uses the item up");
  ui.setTool("inspect");
}
// run the loop a while
for (let i = 0; i < 200; i++) app.world.step(Evo.params.dt);
tick(10);
ok(app.world.eco.rate > 0, "income rate positive: " + app.world.eco.rate.toFixed(2));
// save and load
ok(els.btnLoad.disabled === true, "load disabled before any save");
els.btnSave.onclick();
ok(!!store["evo.save.tycoon"] && els.btnLoad.disabled === false, "save writes this mode slot: " + els.saveMsg.textContent);
const savedN = app.world.animals.length, savedMoney = app.world.eco.money;
ui.shopRows.find(r => r.kind === "animal" && r.id === "brown_kiwi").el.onclick();
app.world.eco.money = 900; ui.useTool(Evo.economy.randomPointIn(app.world, app.world.eco.plots[0], 60), true);
ok(app.world.animals.length + app.world.pending.length === savedN + 1, "changed the zoo after saving");
els.btnLoad.onclick();
ok(app.world.animals.length === savedN && Math.abs(app.world.eco.money - savedMoney) < 0.01, "load restores the saved zoo: " + els.saveMsg.textContent);
for (let i = 0; i < 100; i++) app.world.step(Evo.params.dt);
tick(3);
ok(app.mode === "tycoon" && app.world.eco.started, "loaded zoo keeps running");
// tools visibility
ok(ui.toolBtns.add.style.display === "none" && ui.toolBtns.buy.style.display === "", "tools filtered for tycoon");
// back to sandbox
els.btnMode.onclick();
ok(app.mode === "sandbox" && app.world === sbWorld && !document.body.classes.has("tycoon"), "switch back restores the sandbox world");
ok(sbWorld.animals.length > 0 && Evo.params.spawn.plants.grass !== undefined, "sandbox untouched: " + sbCount + " -> " + sbWorld.animals.length);
ok(ui.toolBtns.add.style.display === "" && ui.toolBtns.buy.style.display === "none", "tools restored for sandbox");
// restart in tycoon
els.btnMode.onclick();
els.btnReset.onclick();
ok(app.world.eco && !app.world.eco.started && app.world.animals.length === 0, "restart zoo resets tycoon world");
els.btnMode.onclick();
els.btnReset.onclick();
tick(2);
ok(app.world.mode === "sandbox" && app.world.animals.length > 0 && !app.world.eco, "reset in sandbox stays sandbox");
// animal search
ok(ui.viewFlags().highlight === null, "no highlight before searching");
app.world.spawn("stoat", 500, 500, { adult: true }); app.world.spawn("stoat", 520, 500, { adult: true }); app.world.flush();
els.animalSearch.value = "stoa"; els.animalSearch.oninput();
ok(ui.search.list.length > 0 && ui.search.list[0].entry.key === "species:stoat" && els.searchSuggest.classes.has("open"), "typing a partial name suggests it");
els.animalSearch.onkeydown({ key: "Enter", preventDefault() {} });
ok(ui.search.ids && ui.search.ids.has("stoat") && ui.viewFlags().highlight.has("stoat") && /found/.test(els.searchInfo.textContent), "Enter highlights the species: " + els.searchInfo.textContent);
ok(!els.searchSuggest.classes.has("open") && Evo.search.loadHistory()[0].k === "species:stoat", "search is remembered");
els.searchNext.onclick();
ok(app.selected && app.selected.sp.id === "stoat", "Next selects one");
els.animalSearch.value = ""; els.animalSearch.onfocus();
ok(ui.search.list[0] && ui.search.list[0].recent && els.searchSuggest.classes.has("open"), "empty box suggests recent searches");
els.animalSearch.value = "zzzzq"; els.animalSearch.oninput();
ok(ui.search.list.length === 0, "nonsense gives no suggestions");
els.searchClear.onclick();
ok(ui.viewFlags().highlight === null && els.animalSearch.value === "", "Clear removes the highlight");
// food chain window
els.btnFood.onclick();
ok(els.foodModal.classes.has("open") && ui.food.graph && ui.food.graph.nodes.length > 10, "food chain opens and builds a graph");
els.foodBy.onchange({ target: { value: "species" } });
els.foodLiving.onchange({ target: { checked: true } });
const gnode = ui.food.graph.nodes.find(n => n.kind === "sp");
els.foodCanvas.onmousemove({ clientX: gnode.x * 800 / els.foodCanvas.width, clientY: gnode.y * 800 / els.foodCanvas.width });
ok(ui.food.hover === gnode.key && /Eats:/.test(els.foodInfo.innerHTML), "hovering a node shows what it eats");
els.foodCanvas.onclick({ clientX: gnode.x * 800 / els.foodCanvas.width, clientY: gnode.y * 800 / els.foodCanvas.width });
ok(ui.food.selected === gnode.key, "clicking selects a node");
tick(40);
els.btnFood.onclick();
ok(!els.foodModal.classes.has("open"), "food chain closes");
// add ecosystem tool
const before = app.world.animals.length + app.world.pending.length;
ok(els.addEco.children.length === 5 && !els.btnStarter, "the ecosystem list has 5 choices and the starter button is gone");
els.addEco.value = "wetland"; ui.setTool("eco");
ui.useTool({ x: app.world.map.w / 2, y: app.world.map.h / 2 }, true);
ok(app.world.animals.length + app.world.pending.length > before + 10, "the ecosystem tool adds animals");
// look inside a home
const hs = { id: 777, x: 5, y: 5, kind: "burrow", share: 2, safe: true, members: [], made: 0, emptyAt: 0 };
app.world.shelters.push(hs);
ui.setTool("inspect");
const guest = app.world.animals.find(a => !a.dead && !a.isEgg); const gx = guest.x, gy = guest.y; guest.x = 5; guest.y = 5;
ui.useTool({ x: 5, y: 5 }, true);
guest.x = gx; guest.y = gy;
ok(ui.home === hs && ui.viewFlags().interior === hs, "clicking a home with an animal on it still opens the home");
ok(els.stage.classes.has("inside"), "the stage switches to inside mode");
ok(ui.homeSel === hs && app.selected === null && /Lives here/.test(els.inspect.innerHTML) && /Kiwi dig burrows/.test(els.inspect.innerHTML), "clicking a home inspects the home (residents and a fun fact)");
ok(ui.viewFlags().homeSel === hs, "the inspected home is highlighted on the map");
els.btnLeaveHome.onclick();
ok(!ui.home && ui.viewFlags().interior === null, "Leave home returns to the map");
ui.openHome(hs); hs.gone = true; ui.update(1e6 + 5000);
ok(!ui.home, "a crumbled home closes the view");
ui.closeHome();
const owner = app.world.animals.find(a => !a.dead && !a.isEgg);
hs.gone = false; owner.shelter = hs; app.selected = owner; ui.updateInspect();
ok(/data-look/.test(els.inspect.innerHTML), "inspector offers a look inside link");
els.inspect.listeners.pointerdown({ target: { dataset: { look: "1" } }, preventDefault() {} });
ok(ui.home === hs, "the look inside link opens the animal's home");
ok(app.selected === null && ui.homeSel === hs, "looking at a home from an animal deselects the animal");
ui.closeHome(); owner.shelter = null; ui.homeSel = null;
app.world.shelters.pop();

// inspecting plants: every plant has info, and clicking one selects it
{
  const wm = app.world.map;
  ui.setTool("inspect");
  let nInfo = 0, nOk = 0;
  for (const id of Evo.plantIds) {
    let v = null;
    for (let t = 0; t < 400 && !v; t++) {
      const p = wm.randomLandPoint();
      if (app.world.animals.some(a => !a.dead && Math.hypot(a.x - p.x, a.y - p.y) < 40) || app.world.shelters.some(s => Math.hypot(s.x - p.x, s.y - p.y) < 30)) continue;
      v = wm.addPlant(p.x, p.y, id);
    }
    if (!v) continue;
    nInfo++;
    app.selected = null; ui.homeSel = null;
    ui.useTool({ x: v.x, y: v.y }, true);
    const html = els.inspect.innerHTML;
    if (ui.plantSel === v && app.selected === null && html.indexOf(Evo.plants[id].name) >= 0 && /factText/.test(html) && /Eaten by/.test(html) && /Grows in/.test(html) && Evo.facts.plant(id).text.length > 20) nOk++;
    else console.log("  plant inspect problem:", id);
    wm.removePlant(v);
  }
  ok(nInfo > 25 && nOk === nInfo, "every plant can be inspected and has info (" + nOk + "/" + nInfo + ")");
  ok(ui.viewFlags().plantSel === ui.plantSel, "the inspected plant is marked on the map");
  ui.updateInspect();
  ok(/gone/.test(els.inspect.textContent) && ui.plantSel === null, "a removed plant shows as gone");
}
// sanctuary shop
{
  const P = Evo.profile; P.reset(); P.earn(60); ui.updateMauri(); ui.lockStarters();
  ok(/60 Mauri/.test(els.btnSanct.textContent), "the Sanctuary button shows the Mauri balance");
  els.btnSanct.onclick();
  ok(ui.sanctOpen && els.sanctModal.classes.has("open") && els.sanctList.children.length > 10, "the Sanctuary Shop opens and lists items");
  const rowi = els.startSpecies.querySelectorAll("option").find(o => o.value === "rowi");
  ok(rowi.disabled && /locked/.test(rowi.textContent), "locked founding species are disabled");
  ok(P.buy("drops1").ok, "an item can be bought"); ui.refreshSanct(); ui.lockStarters(); ui.updateMauri();
  ok(/30 Mauri/.test(els.btnSanct.textContent) && els.sanctList.children.length > 10, "the shop redraws after a purchase");
  ok(els.sanctList.children.some(c => /Achievements/.test(c.textContent)), "the shop lists achievements");
  const w = new Evo.World(Evo.params, { mode: 'tycoon' }); Evo.economy.start(w, 'brown_kiwi'); w.eco.money = 5000; ui.renderUpgrades(w, w.eco); ui.updateRanger();
  ok(["Vet clinic", "Fire breaks", "Visitor centre"].every(n => els.upgList.children.some(c => c.textContent.indexOf(n) === 0)), "the zoo lists the upgrades");
  w.goal.done = Evo.goals.LADDER.map(l => l.id); Evo.goals.tick(w, 2);
  app.world = w; ui.updateEndgame(w);
  ok(els.btnEndgame.style.display === "" && ui.doneOpen && els.doneModal.classes.has("open"), "completing the zoo opens the Zoo complete screen");
  w.goal.quizDone = true; ui.refreshDone();
  ok(/Conservation score/.test(els.doneStats.textContent) && els.donePrestige.disabled === true && els.doneEndless.disabled === false, "it shows stats, with prestige locked until Master");
  els.doneEndless.onclick(); ok(w.goal.endless && els.doneEndless.disabled, "endless mode can be started from it");
  els.doneClose.onclick(); ok(!ui.doneOpen, "the screen closes");
  els.sanctClose.onclick(); ok(!ui.sanctOpen, "the shop closes");
  P.reset(); ui.lockStarters(); ui.updateMauri();
}
// built-in quest pack in the scenario menu
{
  Evo.profile.reset(); els.scenarioSel.children.length = 0; ui.fillScenarios();
  const opts = els.scenarioSel.querySelectorAll("option"), has = id => opts.find(o => o.value === id);
  ok(has("q_kea") && has("q_trapline") && has("camp1") && has("daily_" + Evo.questpack.localDate()), "the menu lists rescues, challenges, the campaign and the daily challenge");
  ok(!has("camp2").disabled === false && /locked/.test(has("camp2").textContent) && !has("camp1").disabled, "later campaign stages start locked");
  Evo.profile.awardWin("camp1", {}); els.scenarioSel.children.length = 0; ui.fillScenarios();
  const opts2 = els.scenarioSel.querySelectorAll("option");
  ok(!opts2.find(o => o.value === "camp2").disabled, "winning a stage unlocks the next in the menu");
  Evo.profile.reset();
}
// quest creator
{
  const Q = Evo.quests, P = Evo.profile; P.reset(); app.world = app.worlds.sandbox || app.world;
  ok(els.btnCreator && typeof els.btnCreator.onclick === "function", "the Quest Creator button is wired");
  els.btnCreator.onclick();
  ok(ui.creatorOpen && els.creatorModal.classes.has("open") && els.creatorBody.children.length > 2, "the Quest Creator opens on its home screen");
  ui.creatorStep(0);
  ok(els.creatorBody.children.some(c => /Question 1 of/.test(c.textContent)), "it asks question 1");
  ui.cr.a.name = ""; ui.creatorNext();
  ok(ui.cr.step === 0 && els.creatorErr.textContent.length > 0, "it will not go on without a name");
  ui.cr.a.name = "Smoke Quest"; ui.cr.a.focus = "kea"; ui.cr.a.startN = 6; ui.cr.a.growN = 12;
  for (let i = 0; i < Q.STEPS.length - 1; i++) { ui.creatorNext(); }
  ok(ui.cr.step === Q.STEPS.length - 1, "it walks through every question to the review");
  ok(els.creatorBody.children.some(c => /Smoke Quest/.test(c.textContent)), "the review shows the quest");
  const r = ui.creatorSubmit();
  ok(r.ok && Q.list().length === 1 && Evo.goals.SCENARIOS[r.id], "submitting saves and registers the quest");
  ok(ui.cr.screen === "making", "it shows the Creating screen");
  ok(ui.creatorLaunch(r.id) && !ui.creatorOpen, "the quest launches and the creator closes");
  ok(app.world.goal && app.world.goal.id === r.id && els.scenarioSel.value === r.id, "the new quest is the active scenario");
  els.btnCreator.onclick(); ui.creatorShare(r.id);
  const code = ui.cr.code.value;
  ok(/^EVQ1:/.test(code), "Share puts a code in the box");
  Q.remove(r.id); ui.creatorHome(); ui.cr.code.value = code; ui.creatorImport();
  ok(Q.list().length === 1, "pasting the code imports the quest again");
  ui.cr.code.value = "EVQ1:garbage"; ui.creatorImport();
  ok(Q.list().length === 1 && els.creatorErr.textContent.length > 0, "a bad code is rejected with a message");
  ui.toggleCreator(false);
  ok(Q.decode(Q.encode(Q.list()[0].spec)).ok, "the quest has a working share code");
  P.reset(); localStorage.setItem("evo.quests", "[]");
}
// typed questions
const typedTests = async () => {
  const Q = Evo.quests; Evo.profile.reset(); app.world = app.worlds.sandbox || app.world;
  els.btnCreator.onclick(); Q.setApiKey(""); ui.creatorAsk();
  const T = allTextT(els.creatorBody);
  ok(T.includes("What is the name of your quest?") && T.includes("any rules"), "the three typed questions show");
  ok(!T.includes("Save key") && T.includes("optional"), "with no key nothing is blocked; the key is an optional extra");
  ui.cr.t = { name: "Typed Quest", about: "Save the kakapo from stoats. I play as a kakapo and raise a chick.", rules: "no 1080, traps only" };
  const r = await ui.creatorThink();
  ok(r.ok && ui.cr.screen === "review" && allTextT(els.creatorBody).includes("Typed Quest"), "the free reader answers with no key and shows a review");
  ok(ui.cr.spec.player && ui.cr.spec.player.id === "kakapo" && ui.cr.spec.drops === 0 && ui.cr.spec.noHand.includes("stoat"), "the reader got the role and the rules");
  ui.creatorBack(); ok(ui.cr.screen === "ask", "Back returns to the questions");
  ui.cr.t.about = "xyzzy"; const bad = await ui.creatorThink();
  ok(!bad.ok && ui.cr.screen === "ask" && els.creatorErr.textContent.length > 0, "an unreadable answer gives a message and stays on the questions");
  ui.cr.t.about = "Save the kea"; await ui.creatorThink(); const s = ui.creatorSubmit(ui.cr.spec);
  ok(s.ok && Q.list().some(q => q.id === s.id), "Start saves the quest");
  ui.creatorHome(); ui.creatorAsk(); Q.setApiKey("k"); ui.creatorAsk(); ui.cr.useAI = true;
  ui.cr.t = { name: "AI Quest", about: "Save the kea", rules: "" };
  ui.creatorFetch = async () => ({ ok: true, status: 200, json: async () => ({ content: [{ text: JSON.stringify({ start: { animals: { kea: 6 } }, goals: [{ type: "reach", id: "kea", n: 10 }] }) }] }) });
  const r2 = await ui.creatorThink();
  ok(r2.ok && ui.cr.spec.goals[0].n === 10, "with a key and the box ticked, Claude is used");
  ui.creatorFetch = async () => { throw new Error("offline"); }; ui.creatorBack(); ui.cr.useAI = true;
  const r3 = await ui.creatorThink();
  ok(r3.ok && ui.cr.screen === "review" && allTextT(els.creatorBody).includes("free reader"), "if Claude fails it falls back to the free reader");
  ui.toggleCreator(false); Q.setApiKey(""); Q.remove(s.id); localStorage.setItem("evo.quests", "[]");
  function allTextT(e) { return (e.textContent || "") + (e.children || []).map(allTextT).join(" "); }
};
// play as an animal through the Quest Creator
{
  const allText = e => (e.textContent || "") + (e.children || []).map(allText).join(" ");
  const Q = Evo.quests, P = Evo.player; Evo.profile.reset(); app.world = app.worlds.sandbox || app.world;
  els.btnCreator.onclick(); ui.creatorStep(1);
  ok(allText(els.creatorBody).includes("Play as one of them"), "the animal question offers play-as");
  ui.cr.a.name = "Be a Kea"; ui.cr.a.focus = "kea"; ui.cr.a.play = true; ui.cr.a.pMeals = true; ui.cr.a.pMealsN = 2; ui.cr.a.grow = false;
  ui.creatorStep(2);
  ok(allText(els.creatorBody).includes("Eat"), "player goals show in the goals question");
  const r = ui.creatorSubmit();
  ok(r.ok && Evo.goals.SCENARIOS[r.id].spec.player.id === "kea" && Evo.goals.SCENARIOS[r.id].spec.goals[0].type === "meals", "the wizard builds a player quest");
  ok(ui.creatorLaunch(r.id), "it launches");
  app.world.flush();
  ok(P.active(app.world), "a player animal is active");
  ui.updatePlayer(1e6);
  ok(app.selected === P.current(app.world) && app.follow && els.playHud.innerHTML.indexOf("Energy") >= 0, "the camera follows and the hud shows");
  ui.toggleCreator(false); els.playHud.innerHTML = ""; Evo.profile.reset(); localStorage.setItem("evo.quests", "[]");
  app.reset("sandbox"); ui.updatePlayer(2e6);
  ok(!P.active(app.world) && els.playHud.style.display === "none", "the hud hides outside player quests");
}
// race and maze quests show a course panel
{
  const Q = Evo.quests, P = Evo.player; Evo.profile.reset();
  const id = Q.add({ kind: "race", name: "Smoke Race", player: { id: "weka" }, course: { n: 3, rivals: 1 }, goals: [{ type: "course" }], fails: [{ type: "timer", secs: 120 }] }).id;
  els.toasts.children.length = 0; els.btnCreator.onclick(); ok(ui.creatorLaunch(id), "a race launches");
  app.world.flush(); ui.updatePlayer(3e6);
  ok(els.playHud.innerHTML.indexOf("Get ready") >= 0 && els.playHud.innerHTML.indexOf("Energy") < 0, "the race panel counts down and hides the hunger bars");
  for (let i = 0; i < 6 / Evo.params.dt; i++) app.world.step(Evo.params.dt);
  ui.updatePlayer(4e6);
  ok(els.playHud.innerHTML.indexOf("Checkpoint") >= 0 && els.playHud.innerHTML.indexOf("Rivals: 1") >= 0 && els.playHud.innerHTML.indexOf("left") >= 0, "the race panel shows the checkpoint, the rivals and the time left");
  ui.toggleCreator(false); Evo.profile.reset(); localStorage.setItem("evo.quests", "[]"); app.reset("sandbox"); ui.updatePlayer(5e6);
}
// typing in a text box must not trigger game keys (space used to be swallowed in the quest boxes)
{
  for (const tag of ["TEXTAREA", "INPUT"]) {
    let stopped = false;
    for (const f of winL.keydown || []) f({ code: "Space", key: " ", target: { tagName: tag }, preventDefault() { stopped = true; } });
    ok(!stopped, "space is left alone inside a " + tag.toLowerCase());
  }
  let stopped = false; for (const f of winL.keydown || []) f({ code: "Space", key: " ", target: { tagName: "DIV" }, preventDefault() { stopped = true; } });
  ok(stopped, "space still pauses the game elsewhere");
}
// the kiwi tutorial: starts on first Play, stays away once done, replays from the button
{
  const T = Evo.tutorial;
  els.menuPlay.onclick();
  ok(T.open && /Tama/.test(T.bubble.textContent), "pressing Play the first time starts the kiwi tutorial");
  T.finish();
  els.menuPlay.onclick();
  ok(!T.open, "it does not start again once finished");
  els.btnTutor.onclick();
  ok(T.open && T.i === 0, "the Tutorial button replays it");
  T.finish();
}
function quizTest() {
  const Q = Evo.quiz.QUESTIONS, last = Q[Q.length - 1], w = new Evo.World(Evo.params, { mode: "tycoon" });
  Evo.economy.start(w, "brown_kiwi"); const old = app.world; app.world = w; const g = Evo.endgame.goal(w);
  ok(!!g, "zoo has an endgame goal");
  ok(last.q === "Who was this game made by?" && last.a[last.right] === "A 10-year old" && last.right === last.a.length - 1, "last quiz question: made by a 10-year old, last answer");
  ok(Q.every(q => q.right >= 0 && q.right < q.a.length), "every quiz answer index is valid");
  Object.defineProperty(els.quizBox, "innerHTML", { get: () => "", set: () => { els.quizBox.children = []; } });
  g.quizDone = false;
  ui.refreshDone();
  ok(els.quizBox.style.display === "" && els.doneStats.style.display === "none", "quiz shows before the done screen");
  const btns = els.quizBox.children.filter(c => c.tag === "button");
  ok(btns.length === Q[0].a.length, "first question has its answer buttons");
  for (let i = 0; i < Q.length; i++) {
    els.quizBox.children.filter(c => c.tag === "button")[Q[i].right].onclick();
    els.quizBox.children.filter(c => c.tag === "button").pop().onclick();
  }
  ok(g.quizDone && g.quizScore === Q.length, "finishing the quiz scores all correct");
  ok(els.quizBox.style.display === "none" && els.doneStats.style.display === "", "done screen shows after the quiz");
  app.world = old;
}
try { quizTest(); } catch (e) { fails++; console.log("FAIL quiz:", e.message); }
typedTests().then(() => { console.log(fails ? fails + " FAILED" : "ALL OK"); process.exit(fails ? 1 : 0); });
