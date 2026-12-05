// Client net layer against a real server: connect, make a room, join, rebuild the world from the snapshot. Run: node test/net_client.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const { start } = require('../server/index.js');
globalThis.WebSocket = require('ws');
vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'net.js'), 'utf8'), { filename: 'net.js' });
const Evo = globalThis.Evo, N = Evo.net;
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok:', m); };

(async () => {
  const srv = await start(0), got = {};
  const wait = t => new Promise(r => { const i = setInterval(() => { if (got[t]) { clearInterval(i); r(got[t]); } }, 10); });
  await N.connect('localhost:' + srv.port, { pos: m => { got.pos = m; }, created: m => { got.created = m; N.join(m.room.code, 'BraveKiwi7'); }, snapshot: m => { got.snapshot = m; }, error: m => { got.error = m; } });
  ok(N.open(), 'client connects');
  N.create('Mine', 'versus');
  const snap = await wait('snapshot');
  const w = N.worldFrom(snap.data);
  ok(snap.room.mode === 'versus' && w.animals.length > 0 && w.map, 'client rebuilds a world with animals from the snapshot');
  const live = await wait('pos'), a0 = w.animals[0];
  N.applyPos(w, { time: 99, a: [[a0.id, 12.5, 13.5, 1]] });
  ok(w.time === 99 && a0.x === 12.5 && a0.y === 13.5, 'position updates move animals in the client world');
  N.refresh(w, snap.data);
  ok(w.animals.length > 0 && w.get(a0.id), 'a refresh snapshot rebuilds the same world in place');
  got.error = null; N.join('NOPE1', 'x');
  ok((await wait('error')).reason, 'bad code error reaches the client');
  let failed = false; await N.connect('localhost:1', {}).catch(() => { failed = true; });
  ok(failed, 'unreachable server gives a clear failure');
  N.close(); srv.close();
  process.exit(fails ? 1 : 0);
})();
