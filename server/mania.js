/* Be-a-Mania: every player is an animal in a world full of NPCs. Players start as a kiwi; server-only achievements unlock more animals. */
const fs = require('fs');

const KIWIS = ['brown_kiwi', 'little_spotted_kiwi', 'great_spotted_kiwi', 'rowi', 'tokoeka'];
const NPCS = ['brown_kiwi', 'weka', 'tui', 'kereru', 'fantail', 'robin', 'pukeko', 'kea', 'takahe', 'stoat', 'kaka', 'tuatara'];
const NPC_EACH = 10;

// stats are counted per life or per session (time); an achievement unlocks one animal for good
const ACHIEVEMENTS = [
  { id: 'first_bites', name: 'First Bites', text: 'Eat 5 times', unlock: 'weka', test: s => s.meals >= 5 },
  { id: 'survivor', name: 'Survivor', text: 'Stay alive for 2 minutes', unlock: 'kea', test: s => s.time >= 120 },
  { id: 'parent', name: 'Proud Parent', text: 'Have young', unlock: 'tui', test: s => s.kids >= 1 },
  { id: 'hunter', name: 'Hunter', text: 'Catch 3 prey', unlock: 'morepork', test: s => s.kills >= 3 },
  { id: 'big_eater', name: 'Big Eater', text: 'Eat 40 times', unlock: 'kakapo', test: s => s.meals >= 40 },
  { id: 'old_timer', name: 'Old Timer', text: 'Stay alive for 10 minutes', unlock: 'takahe', test: s => s.time >= 600 },
  { id: 'big_family', name: 'Big Family', text: 'Have 6 young', unlock: 'kokako', test: s => s.kids >= 6 },
  { id: 'apex', name: 'Apex', text: 'Catch 15 prey', unlock: 'nz_falcon', test: s => s.kills >= 15 },
];

// what each gamertag has earned; the server owns this so a browser cannot fake it
class Store {
  constructor(file) { this.file = file || ''; this.d = {}; if (file) this.load(); }
  load() { try { const d = JSON.parse(fs.readFileSync(this.file, 'utf8')); if (d && typeof d === 'object') this.d = d; } catch (e) { this.d = {}; } }
  save() { if (this.file) try { fs.writeFileSync(this.file, JSON.stringify(this.d)); } catch (e) { /* disk full or locked */ } }
  get(tag) { return this.d[tag] || (this.d[tag] = { done: [], unlocked: [] }); }
  allowed(tag) { return KIWIS.concat(this.get(tag).unlocked); }
}
const store = new Store();

class Mania {
  constructor(room) {
    this.room = room; this.E = room.E; this.me = new Map(); // tag -> { aid, pick, stats }
    const w = room.world;
    w.step(0.1);
    for (const id of NPCS) for (let i = 0; i < NPC_EACH; i++) { const p = w.map.randomLandPoint(); w.spawn(id, p.x, p.y, { adult: true }); }
    w.flush();
  }
  join(tag, pick) {
    const st = this.me.get(tag);
    if (st && pick && store.allowed(tag).includes(pick)) st.pick = pick;
    if (!st) this.me.set(tag, { aid: 0, pick: store.allowed(tag).includes(pick) ? pick : KIWIS[0], stats: { meals: 0, time: 0, kids: 0, kills: 0 }, ctl: { x: 0, y: 0, sprint: false, meals: 0, kids: 0, kills: 0 } });
    this.spawn(tag);
  }
  leave(tag) {
    const s = this.me.get(tag); if (!s) return;
    const w = this.room.world, a = w.get(s.aid);
    if (a) a.ctl = null;
    this.me.delete(tag);
  }
  spawn(tag) {
    const s = this.me.get(tag), w = this.room.world;
    if (!s || (s.aid && w.get(s.aid) && !w.get(s.aid).dead)) return;
    const p = w.map.randomLandPoint(), a = w.spawn(s.pick, p.x, p.y, { adult: true });
    w.flush();
    s.ctl = { x: 0, y: 0, sprint: false, meals: 0, kids: 0, kills: 0 };
    s.aid = a.id; a.ctl = s.ctl;
  }
  move(tag, m) {
    const s = this.me.get(tag); if (!s || !m) return;
    const c = v => (v > 0 ? 1 : v < 0 ? -1 : 0), x = c(Number(m.x)), y = c(Number(m.y)), n = Math.hypot(x, y) || 1;
    s.ctl.x = x / n; s.ctl.y = y / n; s.ctl.sprint = !!m.sprint;
  }
  cmd(tag, name) {
    const s = this.me.get(tag), w = this.room.world, a = s && w.get(s.aid);
    if (!a || a.dead) return { ok: false, text: 'You are not alive yet.' };
    if (!['eat', 'drink', 'call'].includes(name)) return { ok: false, text: 'Unknown command' };
    return this.E.player.commandFor(w, a, name);
  }
  you(tag) { const s = this.me.get(tag); return s ? s.aid : 0; }
  // once per room step: respawn the dead, count time, check achievements; returns [{tag, ach}] earned now
  tick(seconds) {
    const earned = [], w = this.room.world;
    for (const [tag, s] of this.me) {
      const a = w.get(s.aid);
      if (!a || a.dead) { this.spawn(tag); continue; }
      s.stats.time += seconds;
      s.stats.meals = Math.max(s.stats.meals, s.ctl.meals); s.stats.kids = Math.max(s.stats.kids, s.ctl.kids); s.stats.kills = Math.max(s.stats.kills, s.ctl.kills);
      const rec = store.get(tag);
      for (const ach of ACHIEVEMENTS) {
        if (rec.done.includes(ach.id) || !ach.test(s.stats)) continue;
        rec.done.push(ach.id); if (!rec.unlocked.includes(ach.unlock)) rec.unlocked.push(ach.unlock);
        store.save(); earned.push({ tag, ach });
      }
    }
    return earned;
  }
  progress(tag) { const r = store.get(tag); return { done: r.done.slice(), unlocked: store.allowed(tag), all: ACHIEVEMENTS.map(a => ({ id: a.id, name: a.name, text: a.text, unlock: a.unlock })) }; }
}

module.exports = { Mania, Store, store, ACHIEVEMENTS, KIWIS };
