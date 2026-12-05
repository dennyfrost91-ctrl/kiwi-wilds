// node test/health.js : the server answers /health (for UptimeRobot) and serves the game page (headless)
const http = require('http'), { start } = require('../server/index.js');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok:', m); };
const get = (port, p) => new Promise(r => http.get({ port, path: p }, res => { let d = ''; res.on('data', c => d += c); res.on('end', () => r({ code: res.statusCode, body: d })); }));
start(0, {}).then(async s => {
  const h = await get(s.port, '/health'), i = await get(s.port, '/');
  ok(h.code === 200 && h.body === 'ok', '/health says ok');
  ok(i.code === 200 && /<html/i.test(i.body), 'the game page is served');
  s.close(); process.exit(fails ? 1 : 0);
});
