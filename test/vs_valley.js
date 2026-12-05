// VS. Valley: random players are paired into a 2-player match that waits for an opponent. Run: node test/vs_valley.js
const { Rooms } = require('../server/room.js');
const { Shards } = require('../server/servers.js');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok:', m); };
const rooms = new Rooms(), sh = new Shards(rooms);
const a = sh.pick('valley'); a.join('P1');
a.step(1000); ok(a.elapsed === 0 && !a.over, 'the match waits until an opponent arrives');
const b = sh.pick('valley'); ok(b === a, 'the next player is paired into the same match'); b.join('P2');
const c = sh.pick('valley'); ok(c !== a, 'a third player starts a new match');
a.step(700);
ok(a.over && a.over.board.length === 2 && a.over.rewards[a.over.winner] > 0, 'the match ends with a winner and rewards');
ok(sh.pick('valley') !== a, 'a finished match is not offered to new players');
process.exit(fails ? 1 : 0);
