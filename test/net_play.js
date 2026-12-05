// Playing together: actions, co-op sharing, versus worlds and scores, round end, passwords, saving, idle kick. Run: node test/net_play.js
const fs = require('fs'), os = require('os'), path = require('path');
const { Room, Rooms, applyAct, score, VERSUS_SECONDS } = require('../server/room.js');
const { start } = require('../server/index.js');
const WebSocket = require('ws');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok:', m); };

// --- room logic, no network ---
const co = new Room({ mode: 'coop' }); co.join('A'); co.join('B');
ok(co.worldFor('A') === co.worldFor('B'), 'co-op players share one world');
co.step(0.1); const before = co.world.animals.length, mid = co.world.map.cols * co.world.map.tile / 2;
ok(co.act('A', { tool: 'add', id: 'kea', x: mid, y: mid }).ok && co.world.animals.length === before + 1, 'a co-op action by A changes the shared world');
ok(!co.act('Z', { tool: 'add', id: 'kea', x: 10, y: 10 }).ok, 'players outside the room cannot act');
ok(!applyAct(co.world, { tool: 'add', id: 'nonsense', x: 5, y: 5 }).ok && !applyAct(co.world, { tool: 'add', id: 'kea', x: 'a', y: 5 }).ok && !applyAct(co.world, null).ok && !applyAct(co.world, { tool: 'explode' }).ok, 'bad actions are refused');
for (const a of [{ tool: 'plant', id: 'fern' }, { tool: 'water' }, { tool: 'biome', id: 'forest' }, { tool: 'feature', id: 'cave' }, { tool: 'event', id: 'storm' }, { tool: 'trap', id: 'trap' }, { tool: 'trap', id: 'service' }, { tool: 'remove' }]) {
  let r; try { r = applyAct(co.world, Object.assign({ x: mid, y: mid }, a)); } catch (e) { r = { err: e.message }; }
  ok(!r.err && typeof r.ok === 'boolean', 'action ' + a.tool + ' ' + (a.id || '') + ' runs without crashing' + (r.err ? ' (' + r.err + ')' : ''));
}
ok(co.positions('A').a.length > 0 && co.pack('A').length > 1000, 'positions and snapshot are produced');

const vs = new Room({ mode: 'versus' }); vs.join('A'); vs.join('B');
ok(vs.worldFor('A') !== vs.worldFor('B'), 'versus players each get their own world');
vs.step(0.1); const na = vs.worldFor('A').animals.length;
vs.act('A', { tool: 'add', id: 'kea', x: mid, y: mid });
ok(vs.worldFor('A').animals.length === na + 1 && vs.worldFor('B').animals.length === na, 'a versus action only changes your own world');
for (let i = 0; i < 12; i++) vs.act('A', { tool: 'add', id: 'kea', x: mid + i * 40, y: mid });
ok(vs.board()[0].tag === 'A' && score(vs.worldFor('A')) > score(vs.worldFor('B')), 'scoreboard ranks the better forest first');
vs.elapsed = VERSUS_SECONDS - 0.01; vs.step(1);
ok(vs.over && vs.over.winner === 'A' && vs.over.rewards.A > vs.over.rewards.B && vs.over.rewards.B > 0, 'versus round ends with a winner and Mauri for everyone');
ok(!vs.act('A', { tool: 'add', id: 'kea', x: 10, y: 10 }).ok, 'no actions after the round ends');

const pw = new Room({ password: 'kiwi' });
ok(!pw.join('A', 'nope').ok && pw.join('A', 'kiwi').ok && pw.info().locked, 'room password is checked');

// --- saving rooms to disk and loading them back ---
const file = path.join(os.tmpdir(), 'kiwi_rooms_' + process.pid + '.json');
const rs = new Rooms(); const sr = rs.create({ name: 'Saved', mode: 'coop' }); sr.join('A'); sr.act('A', { tool: 'add', id: 'kea', x: mid, y: mid }); sr.step(3);
rs.save(file);
const rs2 = new Rooms(); ok(rs2.load(file) === 1, 'saved room loads again');
const lr = rs2.get(sr.code);
ok(lr && lr.name === 'Saved' && lr.world.animals.length === sr.world.animals.length, 'loaded room has the same name and animals');
fs.writeFileSync(file, 'garbage'); ok(new Rooms().load(file) === 0, 'a broken save file is ignored');
fs.unlinkSync(file);

// --- over a real socket: chat, act, idle kick ---
const client = port => new Promise(res => {
  const ws = new WebSocket('ws://localhost:' + port), q = [];
  ws.on('message', d => q.push(JSON.parse(d)));
  ws.next = (t, ms) => new Promise((r, rej) => { const end = Date.now() + (ms || 5000), i = setInterval(() => { const k = q.findIndex(m => m.t === t); if (k >= 0) { clearInterval(i); r(q.splice(k, 1)[0]); } else if (Date.now() > end) { clearInterval(i); rej(new Error('timeout waiting for ' + t)); } }, 10); });
  ws.say = m => ws.send(JSON.stringify(m));
  ws.on('open', () => res(ws));
});
(async () => {
  const srv = await start(0, { idleMs: 700 });
  const a = await client(srv.port), b = await client(srv.port);
  a.say({ t: 'create', name: 'Chat', mode: 'coop', password: 'pw' });
  const code = (await a.next('created')).room.code;
  b.say({ t: 'join', code, tag: 'B1', password: 'wrong' });
  ok((await b.next('error')).reason.includes('password'), 'wrong password is refused over the socket');
  a.say({ t: 'join', code, tag: 'A1', password: 'pw' }); await a.next('snapshot');
  b.say({ t: 'join', code, tag: 'B1', password: 'pw' }); await b.next('snapshot');
  a.say({ t: 'chat', text: 'hello kiwis' });
  const c = await b.next('chat');
  ok(c.from === 'A1' && c.text === 'hello kiwis', 'chat reaches the other player');
  const room = srv.rooms.get(code), n0 = room.world.animals.length;
  a.say({ t: 'act', tool: 'add', id: 'kea', x: mid, y: mid });
  await new Promise(r => setTimeout(r, 200));
  ok(room.world.animals.length === n0 + 1, 'an action sent over the socket changes the room');
  a.say({ t: 'act', tool: 'add', id: 'nope', x: 1, y: 1 });
  ok((await a.next('error')).reason, 'a refused action tells the player why');
  for (let i = 0; i < 80; i++) a.say({ t: 'act', tool: 'add', id: 'kea', x: mid, y: mid });
  await new Promise(r => setTimeout(r, 300));
  ok(room.world.animals.length < n0 + 1 + 50, 'flooding actions is limited');
  await new Promise(r => setTimeout(r, 1200));
  ok(a.readyState !== 1 && b.readyState !== 1 && room.players.size === 0, 'idle players are kicked');
  srv.close();
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL:', e.message); process.exit(1); });
