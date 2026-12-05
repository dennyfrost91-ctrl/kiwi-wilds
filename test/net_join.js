// Server over a real WebSocket: list, create, join, snapshot, live updates, and static files. Run: node test/net_join.js
const { start } = require('../server/index.js');
const WebSocket = require('ws');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok:', m); };
const client = port => new Promise(res => {
  const ws = new WebSocket('ws://localhost:' + port), q = [];
  ws.on('message', d => q.push(JSON.parse(d)));
  // wait for the next message of a type, skipping the rest
  ws.next = (t, ms) => new Promise((r, rej) => { const end = Date.now() + (ms || 5000), i = setInterval(() => { const k = q.findIndex(m => m.t === t); if (k >= 0) { clearInterval(i); r(q.splice(k, 1)[0]); } else if (Date.now() > end) { clearInterval(i); rej(new Error('timeout waiting for ' + t)); } }, 10); });
  ws.say = m => ws.send(JSON.stringify(m));
  ws.on('open', () => res(ws));
});

(async () => {
  const srv = await start(0);
  const a = await client(srv.port), b = await client(srv.port);
  a.say({ t: 'create', name: 'Pals', mode: 'coop' });
  const made = await a.next('created');
  ok(/^[A-Z0-9]{5}$/.test(made.room.code), 'create gives a room with a join code');
  b.say({ t: 'list' });
  ok((await b.next('rooms')).rooms.length === 1, 'other player sees the room in the list');
  a.say({ t: 'join', code: made.room.code, tag: 'TipsyTuatara1' });
  const sa = await a.next('snapshot');
  b.say({ t: 'join', code: made.room.code.toLowerCase(), tag: 'BraveKiwi2' });
  const sb = await b.next('snapshot');
  const da = JSON.parse(sa.data), db = JSON.parse(sb.data);
  ok(da.animals.length > 0 && db.map.cols === da.map.cols, 'both players get a snapshot of the same forest');
  const roster = await a.next('players');
  ok(srv.rooms.get(made.room.code).players.size === 2 && roster.board.length >= 1, 'room counts both players and tells them');
  const pos = await b.next('pos');
  ok(pos.a.length > 0 && pos.a[0].length === 4, 'live position updates arrive');
  const again = await b.next('snapshot');
  ok(again.refresh === true, 'a fresh snapshot follows every couple of seconds');
  b.say({ t: 'join', code: 'ZZZZZ', tag: 'x' });
  ok((await b.next('error')).reason, 'bad code gives an error');
  b.send('not json'); b.say({ t: 'list' });
  ok((await b.next('rooms')).t === 'rooms', 'garbage messages are ignored');
  b.close(); await new Promise(r => setTimeout(r, 100));
  ok(srv.rooms.get(made.room.code).players.size === 1, 'closing the tab leaves the room');
  const page = await fetch('http://localhost:' + srv.port + '/');
  ok(page.status === 200 && (await page.text()).includes('<canvas'), 'server serves the game page');
  ok((await fetch('http://localhost:' + srv.port + '/server/room.js')).status === 404 && (await fetch('http://localhost:' + srv.port + '/..%2f..%2fCLAUDE.md')).status === 404, 'server code and outside files are hidden');
  a.close(); srv.close();
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL:', e.message); process.exit(1); });
