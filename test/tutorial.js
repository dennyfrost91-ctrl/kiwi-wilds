// Headless test of the kiwi tutorial (no browser needed): node test/tutorial.js
const fs = require("fs"), vm = require("vm"), path = require("path");
function stub(tag) {
  const el = {
    tag, style: {}, children: [], textContent: "", innerHTML: "", className: "",
    classes: new Set(),
    classList: { toggle(c, on) { (on === undefined ? !el.classes.has(c) : on) ? el.classes.add(c) : el.classes.delete(c); }, add(c) { el.classes.add(c); }, remove(c) { el.classes.delete(c); }, contains(c) { return el.classes.has(c); } },
    appendChild(c) { el.children.push(c); return c; },
  };
  return el;
}
const els = {};
global.window = global;
global.document = { getElementById: id => els[id] || (els[id] = stub("div")), createElement: t => stub(t), body: stub("body") };
const store = {};
global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
vm.runInThisContext(fs.readFileSync(path.join(__dirname, "..", "src", "tutorial.js"), "utf8"), { filename: "tutorial.js" });
const T = global.Evo.tutorial;
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m); } else console.log("ok:", m); };

ok(T.STEPS.length >= 5 && T.STEPS.every(s => s.text.length > 20), "every step has words to say");
ok(!T.seen(), "the tutorial has not been seen at first");
T.start();
ok(T.open && T.box.classes.has("open"), "starting opens the box");
ok(/Tama/.test(T.bubble.textContent), "Tama introduces himself first");
ok(T.btnNext.textContent === "Next" && T.count.textContent === "1 / " + T.STEPS.length, "it shows Next and the step count");
T.btnNext.onclick();
ok(T.i === 1 && els.stage.classes.has("tutorGlow"), "step 2 makes the map glow");
T.btnNext.onclick();
ok(!els.stage.classes.has("tutorGlow") && els.tools.classes.has("tutorGlow"), "moving on moves the glow to the tools");
T.btnSkip.onclick();
ok(!T.open && !T.box.classes.has("open"), "Skip closes the tutorial");
ok(!els.tools.classes.has("tutorGlow"), "Skip also turns the glow off");
ok(T.seen(), "after skipping it counts as seen");
T.start();
ok(T.open && T.i === 0, "it can be replayed from the Tutorial button");
for (let i = 0; i < T.STEPS.length - 1; i++) T.btnNext.onclick();
ok(T.i === T.STEPS.length - 1 && T.btnNext.textContent === "Done" && T.btnSkip.style.display === "none", "the last step says Done and hides Skip");
T.btnNext.onclick();
ok(!T.open, "Done closes it with no glow left: " + Object.keys(els).filter(k => els[k].classes.has("tutorGlow")).join(",") || "none");

console.log(fails ? fails + " FAILED" : "ALL OK");
process.exit(fails ? 1 : 0);
