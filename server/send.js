/* Creators: send mail or read requests. Run: node server/send.js "New update on December 15th!" [--to Gamertag] [--reward 50] [--port 3001]
   or:  node server/send.js --read     (shows what players sent to the creators)
   for a hosted server add: --host kiwi-wilds.onrender.com --key YOUR_ADMIN_KEY */
const fs = require('fs');
const path = require('path');
const WebSocket = require('ws');
const args = process.argv.slice(2), opt = n => { const i = args.indexOf('--' + n); return i < 0 ? '' : args[i + 1]; };
const key = opt('key') || fs.readFileSync(path.join(__dirname, 'admin.key'), 'utf8').trim();
const ws = new WebSocket(opt('host') ? 'wss://' + opt('host') : 'ws://localhost:' + (opt('port') || 3000));
ws.on('error', () => { console.log('Could not reach the server. Is it running?'); process.exit(1); });
ws.on('open', () => {
  if (args.includes('--read')) ws.send(JSON.stringify({ t: 'admin', key, action: 'requests' }));
  else ws.send(JSON.stringify({ t: 'admin', key, action: 'send', text: args[0], to: opt('to'), reward: Number(opt('reward')) || 0, quest: opt('quest') }));
});
ws.on('message', d => {
  const m = JSON.parse(d);
  if (m.t === 'requests') { for (const r of m.list) console.log(new Date(r.ts).toLocaleString() + '  ' + r.from + ': ' + r.text + (r.quest ? '\n   QUEST CODE: ' + r.quest : '')); if (!m.list.length) console.log('No requests yet.'); process.exit(0); }
  if (m.t === 'adminok') { console.log('Sent!'); process.exit(0); }
  if (m.t === 'error') { console.log(m.reason); process.exit(1); }
});
