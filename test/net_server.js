// Multiplayer server core: join codes, rooms, and a headless world that steps. Run: node test/net_server.js
const { loadGame, joinCode, Room, Rooms } = require('../server/room.js');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok:', m); };

// join codes
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const codes = Array.from({ length: 2000 }, () => joinCode(rnd));
ok(codes.every(c => /^[A-Z0-9]{5}$/.test(c)), 'every join code is 5 letters/digits');
const wordy = c => /^(K1W1|K1W!|KIW1|KIWI|K3A|KEA|TU1|7U1|TUI|M0A|M04)/.test(c) || /^(K[1I]W[1I]|[KT][E3][4A]|W[3E]K[4A]|H[1I]H[1I]|WH[1I]0|K[4A]K[4A])/.test(c);
ok(codes.filter(wordy).length > 700, 'most join codes look like animal words (K1W10), not random (1NM0L)');
ok(new Set(codes).size > 1000, 'join codes vary a lot (the server also re-rolls a code that is taken)');
const rs = new Rooms(); for (let i = 0; i < 300; i++) rs.create({});
ok(rs.list().length === 300, '300 rooms all get different codes');

// rooms
const Evo = loadGame();
ok(Evo && Evo.World, 'game loads headless');
const rooms = new Rooms();
const r = rooms.create({ name: 'Test forest', mode: 'versus', max: 2 });
ok(rooms.get(r.code.toLowerCase()) === r, 'room is found by its code, any case');
ok(r.mode === 'versus' && new Room({ mode: 'nonsense' }).mode === 'coop', 'mode is coop or versus');
ok(r.join('A1').ok && r.join('B2').ok && !r.join('C3').ok, 'room refuses players over its max');
r.leave('B2'); ok(r.join('C3').ok && r.players.size === 2, 'a leaving player frees a seat');
ok(rooms.list().length === 1 && rooms.list()[0].players === 2, 'server lists rooms');

// the world steps
const t0 = r.worldFor('A1').time;
r.step(5);
ok(r.worldFor('A1').time > t0 + 4.9, 'room world steps forward');
process.exit(fails ? 1 : 0);
