/* Multiplayer server core: loads the game headless and runs named rooms (co-op or versus). No network here; server/index.js adds that.
   Co-op: everyone shares one world. Versus: every player has their own forest and the best one at the time limit wins. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SRC = path.join(__dirname, '..', 'src');
const FILES = ['params', 'genes', 'plants', 'species', 'facts', 'foodweb', 'starter', 'ecosystems', 'seasons', 'events', 'traps', 'ranger', 'upgrades', 'endgame', 'goals', 'map', 'parenting', 'homes', 'economy', 'animal', 'player', 'world', 'save'];

let Evo = null;
function loadGame() {
  if (Evo) return Evo;
  for (const f of FILES) vm.runInThisContext(fs.readFileSync(path.join(SRC, f + '.js'), 'utf8'), { filename: f + '.js' });
  Evo = globalThis.Evo;
  return Evo;
}

// join codes: 5 characters, usually an animal word in number-speak (K1W10), sometimes just random (1NM0L)
const WORDS = ['KIWI', 'KEA', 'TUI', 'MOA', 'WEKA', 'HIHI', 'WHIO', 'KAKA', 'TAKAHE', 'PUKEKO', 'HUIA', 'TUATARA'];
const LEET = { I: '1', O: '0', E: '3', A: '4', S: '5', T: '7' };
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const randChar = rnd => ALPHA[Math.floor(rnd() * ALPHA.length)];
function joinCode(rnd, wordChance) {
  rnd = rnd || Math.random;
  const chance = wordChance === undefined ? 0.7 : wordChance;
  let c = '';
  if (rnd() < chance) {
    const w = WORDS.filter(x => x.length <= 5);
    for (const ch of w[Math.floor(rnd() * w.length)]) c += rnd() < 0.7 && LEET[ch] ? LEET[ch] : ch;
  }
  while (c.length < 5) c += randChar(rnd);
  return c;
}

const MODES = ['coop', 'versus'];
const VERSUS_SECONDS = 600; // a versus round is 10 minutes of forest time
const WIN_MAURI = 15, PLAY_MAURI = 5;
const VIEW_W = 1800, VIEW_H = 1100; // half the piece of the giant map each player is sent
const ECO_LIFE = ['brown_kiwi', 'weka', 'tui', 'kereru', 'fantail', 'robin', 'pukeko', 'kea', 'takahe', 'stoat', 'kaka', 'tuatara'];
const num = (v, lo, hi) => Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : null;

// what a player can do to a forest; every choice is checked here because the server owns the world
function applyAct(w, a) {
  const E = loadGame(), m = w.map;
  if (!a || typeof a !== 'object') return { ok: false, reason: 'Bad action' };
  const x = num(a.x, 0, m.cols * m.tile), y = num(a.y, 0, m.rows * m.tile), id = String(a.id || '');
  if (x === null || y === null) return { ok: false, reason: 'Bad position' };
  switch (a.tool) {
    case 'add': {
      if (!E.species[id]) return { ok: false, reason: 'Unknown animal' };
      const why = E.goals.canPlace(w, id); if (why) return { ok: false, reason: why };
      w.spawn(id, x, y, { adult: true }); w.flush(); return { ok: true };
    }
    case 'ecosystem': return E.ecosystems.place(w, id, x, y);
    case 'plant': if (!E.plants[id]) return { ok: false, reason: 'Unknown plant' }; m.addPlant(x, y, id); return { ok: true };
    case 'water': {
      const k = m.tile; let changed = false;
      for (const [dx, dy] of [[0, 0], [k, 0], [-k, 0], [0, k], [0, -k]]) changed = m.addWater(x + dx, y + dy) || changed;
      if (changed) for (const an of w.animals) if (!an.dead && !an.carriedBy && m.isWaterAt(an.x, an.y)) { const l = m.nearestLand(an.x, an.y); an.x = l.x; an.y = l.y; an.tgt = null; }
      return { ok: true };
    }
    case 'biome': m.paintBiome(x, y, 2.5, id, { seed: !w.eco }); return { ok: true };
    case 'feature': m.addFeature(x, y, id); return { ok: true };
    case 'event': { const r = E.events.trigger(w, id, { x, y }); w.flush(); return r.ok ? { ok: true } : { ok: false, reason: r.msg }; }
    case 'trap': {
      if (id === 'trap' || id === 'bait') return E.traps.place(w, id, x, y);
      const d = E.traps.nearest(w, x, y, 18);
      return d ? (id === 'service' ? E.traps.service(w, d.id) : E.traps.remove(w, d.id)) : { ok: false, reason: 'Click on a trap or bait station' };
    }
    case 'remove': {
      const an = w.nearestAnimal(x, y, 12);
      if (an) { const why = E.goals.canRemove(w, an) || E.traps.manualBlock(w, an); if (why) return { ok: false, reason: why }; w.removeAnimal(an); w.flush(); return { ok: true }; }
      const v = m.plantNear(x, y, 12);
      if (v) { m.removePlant(v); return { ok: true }; }
      if (m.removeFeatureAt(x, y, 18)) return { ok: true };
      m.removeWater(x, y); return { ok: true };
    }
    default: return { ok: false, reason: 'Unknown action' };
  }
}

// versus score: kinds of animal alive count most, then how many animals there are
function score(w) {
  const alive = w.animals.filter(a => !a.dead && !a.isEgg);
  return new Set(alive.map(a => a.sp.id)).size * 100 + alive.length;
}

class Room {
  constructor(opts) {
    opts = opts || {};
    this.E = loadGame();
    this.name = String(opts.name || 'Forest').slice(0, 24);
    this.mode = MODES.includes(opts.mode) ? opts.mode : 'coop';
    this.code = opts.code || joinCode();
    this.server = opts.server || ''; // set for shards of a big public server
    this.max = Math.max(1, Math.min(this.server ? 200 : 16, opts.max || 8));
    this.password = String(opts.password || '').slice(0, 20);
    this.worlds = new Map(); // co-op uses the key '' ; versus uses one per gamertag
    this.players = new Map();
    this.elapsed = 0;
    this.over = null; // { winner, board } once a versus round ends
    this.paid = new Set();
    this.sizeId = this.server === 'eco' ? 'mega' : ''; // Multi-Ecosystem is one giant map; players only get the part near them
    this.views = new Map();
    this.mania = this.server === 'mania' ? new (require('./mania.js').Mania)(this) : null;
    if (this.sizeId) this.sized(() => { const w = this.world; w.step(0.1); for (const id of ECO_LIFE) for (let i = 0; i < 12; i++) { const p = w.map.randomLandPoint(); w.spawn(id, p.x, p.y, { adult: true }); } w.flush(); });
  }
  sized(fn) {
    if (!this.sizeId) return fn();
    const E = this.E, prev = E.params.size;
    E.setSize(this.sizeId);
    try { return fn(); } finally { E.setSize(prev); }
  }
  get mega() { return !!this.sizeId; }
  viewOf(tag) {
    let v = this.views.get(tag);
    if (!v) { const p = this.sized(() => this.world.map.randomLandPoint()); v = { x: p.x, y: p.y, sx: p.x, sy: p.y }; this.views.set(tag, v); }
    return v;
  }
  window(tag) { const v = this.viewOf(tag); return { x0: v.x - VIEW_W, y0: v.y - VIEW_H, x1: v.x + VIEW_W, y1: v.y + VIEW_H }; }
  // the player moved their camera; true when they have moved far enough to need a fresh piece of map
  setView(tag, x, y) {
    const v = this.viewOf(tag), m = this.sized(() => this.world.map);
    x = num(x, 0, m.w); y = num(y, 0, m.h); if (x === null || y === null) return false;
    v.x = x; v.y = y;
    if (Math.hypot(x - v.sx, y - v.sy) < VIEW_W / 2) return false;
    v.sx = x; v.sy = y; return true;
  }
  key(tag) { return this.mode === 'coop' ? '' : tag; }
  worldFor(tag) {
    const k = this.key(tag);
    if (!this.worlds.has(k)) this.worlds.set(k, new this.E.World(this.E.params));
    return this.worlds.get(k);
  }
  get world() { return this.worldFor(''); }
  join(tag, password, pick) {
    if (this.password && password !== this.password) return { ok: false, reason: 'Wrong room password' };
    if (this.players.has(tag)) { if (this.mania) this.mania.join(tag, pick); return { ok: true }; }
    if (this.players.size >= this.max) return { ok: false, reason: 'This room is full' };
    this.players.set(tag, { tag, seen: Date.now() });
    this.worldFor(tag);
    if (this.mania) this.mania.join(tag, pick);
    return { ok: true };
  }
  leave(tag) { this.players.delete(tag); this.views.delete(tag); if (this.mania) this.mania.leave(tag); }
  act(tag, a) {
    if (!this.players.has(tag)) return { ok: false, reason: 'Join the room first' };
    if (this.over) return { ok: false, reason: 'The round is over' };
    if (this.mania) return { ok: false, reason: 'In Be-a-Mania you play as an animal' };
    if (this.mega) {
      const win = this.window(tag);
      if (!a || !(a.x >= win.x0 && a.x <= win.x1 && a.y >= win.y0 && a.y <= win.y1)) return { ok: false, reason: 'That is too far away. Move there first.' };
      return this.sized(() => applyAct(this.world, a));
    }
    return applyAct(this.worldFor(tag), a);
  }
  step(seconds) {
    if (this.server === 'valley' && this.players.size < 2 && !this.over) return []; // the match starts when an opponent arrives
    if (this.mega) return this.sized(() => this.step_(seconds));
    return this.step_(seconds);
  }
  step_(seconds) {
    const dt = this.E.params.dt, ws = this.mode === 'coop' ? [this.world] : [...this.players.keys()].map(t => this.worldFor(t));
    for (let t = 0; t < seconds && !this.over; t += dt) { for (const w of ws) w.step(dt); this.elapsed += dt; }
    const earned = this.mania ? this.mania.tick(seconds) : [];
    if (this.mode === 'versus' && !this.over && this.elapsed >= VERSUS_SECONDS && this.players.size) {
      const board = this.board();
      this.over = { winner: board[0].tag, board, rewards: Object.fromEntries(board.map((b, i) => [b.tag, i === 0 ? WIN_MAURI : PLAY_MAURI])) };
    }
    return earned;
  }
  board() {
    if (this.mode === 'coop') return [...this.players.keys()].map(tag => ({ tag, score: 0 }));
    return [...this.players.keys()].map(tag => ({ tag, score: score(this.worldFor(tag)) })).sort((a, b) => b.score - a.score);
  }
  info() { return { server: this.server, name: this.name, mode: this.mode, code: this.code, players: this.players.size, max: this.max, locked: !!this.password, left: this.mode === 'versus' ? Math.max(0, Math.round(VERSUS_SECONDS - this.elapsed)) : null }; }
  who() { return [...this.players.keys()]; }
  pack(tag) { return this.mega ? this.sized(() => this.E.save.pack(this.world, this.window(tag))) : this.E.save.pack(this.worldFor(tag)); }
  // positions only, sent often; full snapshots are sent now and then to fix everything else
  positions(tag) {
    const w = this.worldFor(tag), a = [], win = this.mega ? this.window(tag) : null;
    for (const an of w.animals) if (!an.dead && (!win || (an.x >= win.x0 && an.x <= win.x1 && an.y >= win.y0 && an.y <= win.y1))) a.push([an.id, Math.round(an.x * 10) / 10, Math.round(an.y * 10) / 10, Math.round(an.heading * 100) / 100]);
    return { time: w.time, a };
  }
  toJSON() { return { name: this.name, mode: this.mode, code: this.code, max: this.max, server: this.server, password: this.password, elapsed: this.elapsed, worlds: [...this.worlds].map(([k, w]) => [k, this.E.save.pack(w)]) }; }
  static fromJSON(d) {
    const r = new Room({ name: d.name, mode: d.mode, code: d.code, max: d.max, server: d.server, password: d.password });
    r.elapsed = d.elapsed || 0; r.worlds = new Map();
    for (const [k, s] of d.worlds || []) { const w = new r.E.World(r.E.params); r.E.save.restore(w, JSON.parse(s)); r.worlds.set(k, w); }
    return r;
  }
}

// the server's list of rooms, found by join code
class Rooms {
  constructor() { this.byCode = new Map(); }
  create(opts) {
    let code;
    do code = joinCode(); while (this.byCode.has(code));
    const room = new Room(Object.assign({}, opts, { code }));
    this.byCode.set(code, room);
    return room;
  }
  get(code) { return this.byCode.get(String(code || '').trim().toUpperCase()) || null; }
  list() { return [...this.byCode.values()].filter(r => !r.server).map(r => r.info()); }
  remove(code) { return this.byCode.delete(code); }
  save(file) { fs.writeFileSync(file, JSON.stringify([...this.byCode.values()].filter(r => !r.server))); }
  load(file) {
    let d; try { d = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return 0; }
    let n = 0;
    for (const x of Array.isArray(d) ? d : []) try { const r = Room.fromJSON(x); this.byCode.set(r.code, r); n++; } catch (e) { /* skip a broken room */ }
    return n;
  }
}

module.exports = { loadGame, joinCode, Room, Rooms, applyAct, score, MODES, VERSUS_SECONDS, WIN_MAURI, PLAY_MAURI };
