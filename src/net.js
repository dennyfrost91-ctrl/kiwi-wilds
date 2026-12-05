/* Multiplayer client: talks to server/index.js over WebSocket. The server runs the world; this just receives it and sends choices. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});
  let ws = null, handlers = {}, session = null, wanted = false, pinger = null, tries = 0;
  const RETRIES = 10, RETRY_MS = 2000, PING_MS = 20000;

  const open = () => !!ws && ws.readyState === 1;
  function send(msg) { if (open()) ws.send(JSON.stringify(msg)); }
  // address like "localhost:3000" or "192.168.1.5:3000"
  function connect(address, on) {
    close();
    handlers = on || {}; wanted = true; session = { address, code: '', tag: '', password: '' };
    return open_(address);
  }
  function open_(address) {
    return new Promise((resolve, reject) => {
      let s;
      try { s = new G.WebSocket((G.location && G.location.protocol === 'https:' ? 'wss://' : 'ws://') + String(address).trim().replace(/^wss?:\/\//, '')); } catch (e) { return reject(new Error('That server address does not work')); }
      ws = s;
      s.onopen = () => { tries = 0; clearInterval(pinger); pinger = setInterval(() => send({ t: 'ping' }), PING_MS); resolve(); };
      s.onerror = () => reject(new Error('Could not reach the server'));
      s.onclose = () => { if (ws === s) { ws = null; clearInterval(pinger); lost(); } };
      s.onmessage = ev => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } if (m.t === 'snapshot' && session && !session.code) session.code = m.room.code; if (handlers[m.t]) handlers[m.t](m); };
    });
  }
  // dropped connection: try again a few times, rejoin the same room, then give up
  function lost() {
    if (!wanted || !session || !session.code || tries >= RETRIES) { if (handlers.close) handlers.close(); return; }
    tries++;
    if (handlers.reconnecting) handlers.reconnecting(tries);
    setTimeout(() => { if (!wanted) return; open_(session.address).then(() => send({ t: 'join', code: session.code, tag: session.tag, password: session.password }), lost); }, RETRY_MS);
  }
  function close() { wanted = false; clearInterval(pinger); if (ws) { const s = ws; ws = null; try { s.close(); } catch (e) { /* already closed */ } } }

  // turn a server snapshot into a world the renderer can draw
  function worldFrom(data) {
    const w = new Evo.World(Evo.params);
    Evo.save.restore(w, typeof data === 'string' ? JSON.parse(data) : data);
    return w;
  }
  // the regular snapshot fixes everything inside the world we already show (births, deaths, plants, traps)
  function refresh(world, data) { Evo.save.restore(world, typeof data === 'string' ? JSON.parse(data) : data); }
  // the quick update just moves animals we already know about
  function applyPos(world, m) {
    world.time = m.time;
    for (const r of m.a) { const a = world.get(r[0]); if (a) { a.x = r[1]; a.y = r[2]; a.heading = r[3]; } }
  }
  const join = (code, tag, password) => { if (session) { session.code = code; session.tag = tag; session.password = password || ''; } send({ t: 'join', code, tag, password: password || '' }); };

  Evo.net = {
    connect, close, send, open, worldFrom, refresh, applyPos, join,
    list: () => send({ t: 'list' }), servers: () => send({ t: 'servers' }),
    joinServer: (server, tag, pick) => { if (session) { session.code = ''; session.tag = tag; session.password = ''; } send({ t: 'join', server, tag, pick: pick || '' }); },
    create: (name, mode, password) => send({ t: 'create', name, mode, password: password || '' }),
    leave: () => { if (session) session.code = ''; send({ t: 'leave' }); },
    act: (tool, id, x, y) => send({ t: 'act', tool, id, x, y }), chat: text => send({ t: 'chat', text }),
  };
})(typeof window !== 'undefined' ? window : globalThis);
