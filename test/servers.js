// Big public servers: shards fill up and new ones open. Run: node test/servers.js
const { Rooms } = require('../server/room.js');
const { SERVERS, Shards } = require('../server/servers.js');
const { start } = require('../server/index.js');
const WebSocket = require('ws');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok:', m); };

ok(Object.keys(SERVERS).join() === 'mania,valley,eco' && SERVERS.mania.name === 'Be-a-Mania' && SERVERS.valley.name === 'VS. Valley' && SERVERS.eco.name === 'Multi-Ecosystem', 'the three servers exist');

const rooms = new Rooms(), sh = new Shards(rooms);
for (let i = 0; i < 10500; i++) { const r = sh.pick('mania'); r.players.set('P' + i, { tag: 'P' + i }); }
ok(sh.count('mania') === 10500, '10,500 players fit on one server');
ok(sh.of('mania').every(r => r.players.size <= r.max) && sh.of('mania').length === Math.ceil(10500 / SERVERS.mania.shardMax), 'no shard is over its limit and new shards opened as needed');
ok(sh.pick('nope') === null, 'an unknown server gives nothing');
ok(rooms.list().length === 0, 'shards stay out of the friends room list');
const capped = new Shards(new Rooms(), { cap: 3 });
for (let i = 0; i < 3; i++) capped.pick('eco').players.set('Q' + i, {});
ok(capped.pick('eco') === null, 'a server stops taking players at its cap');
const v = new Shards(new Rooms()).pick('valley');
ok(v.mode === 'versus' && v.max === 2 && v.server === 'valley', 'VS. Valley shards are 2-player versus');

(async () => {
  const srv = await start(0), ws = new WebSocket('ws://localhost:' + srv.port), q = [];
  ws.on('message', d => q.push(JSON.parse(d)));
  const next = t => new Promise((r, rej) => { const end = Date.now() + 5000, i = setInterval(() => { const k = q.findIndex(m => m.t === t); if (k >= 0) { clearInterval(i); r(q.splice(k, 1)[0]); } else if (Date.now() > end) { clearInterval(i); rej(new Error('timeout ' + t)); } }, 10); });
  await new Promise(r => ws.on('open', r));
  ws.send(JSON.stringify({ t: 'servers' }));
  ok((await next('servers')).servers.length === 3, 'a client can list the three servers');
  ws.send(JSON.stringify({ t: 'join', server: 'mania', tag: 'BraveKiwi1' }));
  const s = await next('snapshot');
  ok(s.room.server === 'mania' && srv.rooms.get(s.room.code).players.has('BraveKiwi1'), 'joining a server puts you in a shard');
  ws.send(JSON.stringify({ t: 'servers' }));
  ok((await next('servers')).servers.find(x => x.id === 'mania').players === 1, 'the list shows the player count');
  ws.close(); srv.close();
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL:', e.message); process.exit(1); });
