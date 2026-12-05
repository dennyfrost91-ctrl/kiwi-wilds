// Be-a-Mania: play as an animal among NPCs, earn achievements that unlock animals. Run: node test/mania.js
const fs = require('fs'), os = require('os'), path = require('path');
const { Rooms } = require('../server/room.js');
const { Shards } = require('../server/servers.js');
const { store, Store, ACHIEVEMENTS, KIWIS } = require('../server/mania.js');
const { start } = require('../server/index.js');
const WebSocket = require('ws');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok:', m); };

const room = new Shards(new Rooms()).pick('mania');
ok(room.mania && room.world.animals.length > 100, 'a Be-a-Mania shard is full of NPCs');
room.join('A1'); room.join('B2', '', 'rowi');
const mine = tag => room.world.get(room.mania.you(tag));
ok(mine('A1').sp.id === 'brown_kiwi' && mine('B2').sp.id === 'rowi', 'players start as the kiwi they chose');
room.join('C3', '', 'kea'); ok(mine('C3').sp.id === 'brown_kiwi', 'a locked animal cannot be picked');
ok(!room.act('A1', { tool: 'add', id: 'kea', x: 10, y: 10 }).ok, 'players cannot use sandbox tools here');

const a = mine('A1'), x0 = a.x, y0 = a.y;
room.mania.move('A1', { x: 1, y: 0, sprint: false });
room.step(3);
ok(Math.abs(a.x - x0) + Math.abs(a.y - y0) > 5, 'move input moves your animal');
room.mania.move('A1', { x: 0, y: 0 });
ok(room.mania.cmd('A1', 'eat').text && room.mania.cmd('A1', 'nonsense').ok === false, 'eat/drink/call commands answer; unknown ones are refused');

// death -> respawn as your kiwi
a.dead = true; room.step(0.1);
ok(room.world.get(room.mania.you('A1')) && !room.world.get(room.mania.you('A1')).dead, 'you come back as a new kiwi after dying');

// achievements unlock animals, saved by gamertag
const file = path.join(os.tmpdir(), 'kw_players_' + process.pid + '.json');
store.file = file; store.d = {};
const s = room.mania.me.get('B2'); s.stats.meals = 5;
const earned = room.step(0.1);
ok(earned.some(e => e.tag === 'B2' && e.ach.id === 'first_bites') && store.get('B2').unlocked.includes('weka'), 'an achievement unlocks an animal');
ok(!room.step(0.1).length, 'an achievement is only earned once');
ok(new Store(file).allowed('B2').includes('weka') && !new Store(file).allowed('A1').includes('weka'), 'unlocks are saved per gamertag');
room.leave('B2'); room.join('B2', '', 'weka'); ok(mine('B2').sp.id === 'weka', 'the unlocked animal can be picked next time');
ok(ACHIEVEMENTS.every(x => require('../server/room.js').loadGame().species[x.unlock]) && KIWIS.length === 5, 'every unlock is a real animal');
const ctl = mine('A1').ctl; mine('A1').kill && ok(typeof ctl.kills === 'number', 'kills are counted for achievements');
fs.unlinkSync(file);

(async () => {
  const srv = await start(0), ws = new WebSocket('ws://localhost:' + srv.port), q = [];
  ws.on('message', d => q.push(JSON.parse(d)));
  const next = t => new Promise((r, rej) => { const end = Date.now() + 5000, i = setInterval(() => { const k = q.findIndex(m => m.t === t); if (k >= 0) { clearInterval(i); r(q.splice(k, 1)[0]); } else if (Date.now() > end) { clearInterval(i); rej(new Error('timeout ' + t)); } }, 10); });
  await new Promise(r => ws.on('open', r));
  ws.send(JSON.stringify({ t: 'join', server: 'mania', tag: 'NetKiwi9', pick: 'rowi' }));
  const you = await next('you'), pr = await next('progress');
  ok(you.id > 0 && pr.all.length === ACHIEVEMENTS.length && pr.unlocked.length === 5, 'over the network you learn which animal is yours and your progress');
  const an = srv.rooms.get((await next('snapshot')).room.code).world.get(you.id), x = an.x;
  ws.send(JSON.stringify({ t: 'move', x: 1, y: 0, sprint: true }));
  await new Promise(r => setTimeout(r, 700));
  ok(Math.abs(an.x - x) > 2, 'move messages move your animal on the server');
  ws.send(JSON.stringify({ t: 'cmd', name: 'drink' }));
  ok(typeof (await next('say')).text === 'string', 'commands get an answer');
  ws.close(); srv.close();
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL:', e.message); process.exit(1); });
