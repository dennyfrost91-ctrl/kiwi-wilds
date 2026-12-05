/* Multiplayer server: serves the game files and talks WebSocket. Run: node server/index.js [port]  (free, no accounts needed) */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const { Rooms, loadGame } = require('./room.js');
const { Shards } = require('./servers.js');
const { store } = require('./mania.js');
const { Mail, adminKey } = require('./mail.js');

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const TICK_MS = 50, SNAP_EVERY = 2000, SAVE_EVERY = 30000, IDLE_MS = 5 * 60 * 1000, ACTS_PER_SEC = 30, MEGA_SNAP_EVERY = 15000; // the giant map is heavy to pack, so its players get fresh pieces less often

function start(port, opts) {
  opts = opts || {};
  const Evo = loadGame();
  if (opts.playersFile) { store.file = opts.playersFile; store.load(); }
  const rooms = new Rooms();
  if (opts.saveFile) rooms.load(opts.saveFile);
  const mail = new Mail(opts.mailFile), admin = opts.adminKey || '';
  const shards = new Shards(rooms, { cap: opts.cap });
  const idle = opts.idleMs || IDLE_MS;
  const http_ = http.createServer((req, res) => {
    let url; try { url = decodeURIComponent((req.url || '/').split('?')[0]); } catch (e) { res.writeHead(400); return res.end('Bad'); }
    if (url === '/health') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
    const file = path.normalize(path.join(ROOT, url === '/' ? 'index.html' : url));
    const rel = path.relative(ROOT, file);
    if (rel.startsWith('..') || /^(server|test|node_modules)([\\/]|$)/.test(rel) || path.basename(file).startsWith('.')) { res.writeHead(404); return res.end('Not found'); }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); return res.end('Not found'); }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
      res.end(data);
    });
  });
  const wss = new WebSocketServer({ server: http_, perMessageDeflate: { threshold: 2048 } });
  const send = (ws, msg) => { if (ws.readyState === 1) ws.send(JSON.stringify(msg)); };
  const inRoom = room => [...(room.sockets || [])];
  const cast = (room, msg) => { for (const c of inRoom(room)) send(c, msg); };
  const roster = room => ({ t: 'players', room: room.info(), players: room.who(), board: room.board() });

  wss.on('connection', ws => {
    ws.room = null; ws.tag = ''; ws.seen = Date.now(); ws.acts = [];
    const leave = () => { const r = ws.room; if (r) { r.leave(ws.tag); if (r.sockets) r.sockets.delete(ws); ws.room = null; cast(r, roster(r)); } };
    ws.on('message', raw => {
      ws.seen = Date.now();
      let m; try { m = JSON.parse(raw); } catch (e) { return; }
      if (!m || typeof m !== 'object') return;
      if (m.t === 'list') return send(ws, { t: 'rooms', rooms: rooms.list() });
      if (m.t === 'create') {
        const r = rooms.create({ name: m.name, mode: m.mode, max: m.max, password: m.password });
        return send(ws, { t: 'created', room: r.info() });
      }
      const tag = String(m.tag || ws.tag || '').slice(0, 40);
      if (m.t === 'mail' && tag) return send(ws, { t: 'mail', msgs: mail.inbox(tag) });
      if (m.t === 'mailread' && tag) { for (const id of (Array.isArray(m.ids) ? m.ids : [m.id]).slice(0, 50)) mail.read(tag, Number(id)); return send(ws, { t: 'mail', msgs: mail.inbox(tag) }); }
      if (m.t === 'mailclaim' && tag) { const reward = mail.claim(tag, Number(m.id)); send(ws, { t: 'claimed', id: Number(m.id), reward }); return send(ws, { t: 'mail', msgs: mail.inbox(tag) }); }
      if (m.t === 'request' && tag) return send(ws, mail.request(tag, m.text, m.quest) ? { t: 'sent' } : { t: 'error', reason: 'Could not send that. Write something, and no more than 20 at a time.' });
      if (m.t === 'admin') {
        if (!admin || m.key !== admin) return send(ws, { t: 'error', reason: 'Wrong creator key' });
        if (m.action === 'requests') return send(ws, { t: 'requests', list: mail.requests() });
        return send(ws, mail.send(m) ? { t: 'adminok' } : { t: 'error', reason: 'Write a message to send' });
      }
      if (m.t === 'servers') return send(ws, { t: 'servers', servers: shards.list() });
      if (m.t === 'join') {
        let r = rooms.get(m.code);
        if (m.server) { r = shards.pick(String(m.server)); if (!r) return send(ws, { t: 'error', reason: 'That server is full or does not exist' }); }
        const name = String(m.tag || '').slice(0, 40);
        if (!r) return send(ws, { t: 'error', reason: 'No room has that code' });
        if (!name) return send(ws, { t: 'error', reason: 'You need a gamertag to join' });
        if (r !== ws.room) leave();
        const j = r.join(name, String(m.password || ''), String(m.pick || ''));
        if (!j.ok) return send(ws, { t: 'error', reason: j.reason });
        ws.room = r; ws.tag = name; (r.sockets = r.sockets || new Set()).add(ws);
        send(ws, { t: 'snapshot', room: r.info(), data: r.pack(name), view: r.mega ? r.viewOf(name) : undefined });
        if (r.mania) { send(ws, { t: 'you', id: r.mania.you(name) }); send(ws, Object.assign({ t: 'progress' }, r.mania.progress(name))); }
        if (r.over) send(ws, { t: 'over', over: r.over });
        return cast(r, roster(r));
      }
      if (!ws.room) return;
      if (m.t === 'leave') return leave();
      if (m.t === 'view' && ws.room.mega) { if (ws.room.setView(ws.tag, Number(m.x), Number(m.y))) { ws.snapAt = Date.now(); send(ws, { t: 'snapshot', room: ws.room.info(), data: ws.room.pack(ws.tag), refresh: true }); } return; }
      if (m.t === 'move' && ws.room.mania) return ws.room.mania.move(ws.tag, m);
      if (m.t === 'cmd' && ws.room.mania) { const r = ws.room.mania.cmd(ws.tag, String(m.name)); return send(ws, { t: 'say', ok: r.ok, text: r.text }); }
      if (m.t === 'act') {
        const now = Date.now(); ws.acts = ws.acts.filter(t => now - t < 1000);
        if (ws.acts.length >= ACTS_PER_SEC) return;
        ws.acts.push(now);
        const r = ws.room.act(ws.tag, m);
        if (!r.ok) send(ws, { t: 'error', reason: r.reason || r.msg || 'That did not work' });
        return;
      }
      if (m.t === 'chat') {
        const text = String(m.text || '').trim().slice(0, 140);
        if (text) cast(ws.room, { t: 'chat', from: ws.tag, text });
      }
    });
    ws.on('close', leave);
  });

  let n = 0, last = Date.now();
  const timer = setInterval(() => {
    n++;
    for (const r of rooms.byCode.values()) {
      if (!r.players.size) { if (r.server && n % 200 === 0) rooms.remove(r.code); continue; }
      const was = r.over, earned = r.step(TICK_MS / 1000);
      for (const e of earned) for (const c of inRoom(r)) if (c.tag === e.tag) { send(c, { t: 'achievement', name: e.ach.name, unlock: e.ach.unlock }); send(c, Object.assign({ t: 'progress' }, r.mania.progress(e.tag))); }
      if (r.over && !was) cast(r, { t: 'over', over: r.over });
    }
    if (n % 2 === 0) for (const c of wss.clients) if (c.room) send(c, Object.assign({ t: 'pos' }, c.room.positions(c.tag)));
    if (Date.now() - last >= SNAP_EVERY) {
      last = Date.now();
      for (const c of wss.clients) if (c.room && (!c.room.mega || last - (c.snapAt || 0) >= MEGA_SNAP_EVERY)) { c.snapAt = last; send(c, { t: 'snapshot', room: c.room.info(), data: c.room.pack(c.tag), refresh: true }); }
      for (const r of rooms.byCode.values()) if (r.players.size) cast(r, roster(r));
    }
    for (const c of wss.clients) if (Date.now() - c.seen > idle) c.terminate();
  }, TICK_MS);
  const saver = opts.saveFile ? setInterval(() => { try { rooms.save(opts.saveFile); } catch (e) { /* disk full or locked */ } }, SAVE_EVERY) : null;

  return new Promise(resolve => http_.listen(port, () => resolve({
    port: http_.address().port, rooms,
    close: () => { clearInterval(timer); if (saver) clearInterval(saver); if (opts.saveFile) try { rooms.save(opts.saveFile); } catch (e) { /* ignore */ } wss.clients.forEach(c => c.terminate()); http_.close(); },
  })));
}

module.exports = { start };
if (require.main === module) {
  const port = Number(process.argv[2]) || Number(process.env.PORT) || 3000;
  start(port, { mailFile: path.join(__dirname, 'mail.json'), adminKey: adminKey(path.join(__dirname, 'admin.key')), saveFile: path.join(__dirname, 'rooms.json'), playersFile: path.join(__dirname, 'players.json') }).then(s => console.log('Kiwi Wilds server running: open http://localhost:' + s.port + ' (friends on your Wi-Fi use your computer\'s address)'));
}
