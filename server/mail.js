/* Mailbox: messages and rewards from the creators, and requests/quests sent to them. The server owns it all (saved to a file). */
const fs = require('fs');
const crypto = require('crypto');

// a quest code from the quest creator travels as plain text; the player's game checks it before adding it
const cleanQuest = q => { q = String(q || '').trim(); return /^EVQ1:[A-Za-z0-9._-]+$/.test(q) && q.length <= 8000 ? q : ''; };

class Mail {
  constructor(file) { this.file = file || ''; this.d = { msgs: [], reqs: [], seen: {}, next: 1 }; if (file) this.load(); }
  load() { try { const d = JSON.parse(fs.readFileSync(this.file, 'utf8')); if (d && Array.isArray(d.msgs)) this.d = Object.assign(this.d, d); } catch (e) { /* first run */ } }
  save() { if (this.file) try { fs.writeFileSync(this.file, JSON.stringify(this.d)); } catch (e) { /* disk full or locked */ } }
  // to: a gamertag, or empty for everybody
  send({ to, text, reward, quest }) {
    text = String(text || '').trim().slice(0, 300);
    if (!text) return null;
    quest = cleanQuest(quest);
    const r = Math.max(0, Math.min(1000, Math.floor(Number(reward) || 0)));
    const m = { id: this.d.next++, to: String(to || '*'), text, reward: r, quest, ts: Date.now() };
    this.d.msgs.push(m); this.save();
    return m;
  }
  seen(tag) { return this.d.seen[tag] || (this.d.seen[tag] = { read: [], claimed: [] }); }
  inbox(tag) {
    const s = this.seen(tag);
    return this.d.msgs.filter(m => m.to === '*' || m.to === tag).reverse().slice(0, 50)
      .map(m => ({ id: m.id, text: m.text, reward: m.reward, ts: m.ts, quest: m.quest || '', read: s.read.includes(m.id), claimed: s.claimed.includes(m.id) }));
  }
  read(tag, id) { const s = this.seen(tag); if (!s.read.includes(id)) { s.read.push(id); this.save(); } }
  // the reward of a message, once per player; 0 if there is none or it was already taken
  claim(tag, id) {
    const m = this.d.msgs.find(x => x.id === id && (x.to === '*' || x.to === tag)), s = this.seen(tag);
    if (!m || !m.reward || s.claimed.includes(id)) return 0;
    s.claimed.push(id); if (!s.read.includes(id)) s.read.push(id); this.save();
    return m.reward;
  }
  // players cannot read each other's requests; at most 20 waiting per player
  request(tag, text, quest) {
    text = String(text || '').trim().slice(0, 500); quest = cleanQuest(quest);
    if ((!text && !quest) || this.d.reqs.filter(r => r.from === tag).length >= 20) return false;
    this.d.reqs.push({ from: tag, text, quest, ts: Date.now() }); this.save();
    return true;
  }
  requests() { return this.d.reqs.slice(); }
}

// the secret the creators use to send mail; made once and kept in a file that is not shared
function adminKey(file) {
  if (process.env.ADMIN_KEY) return process.env.ADMIN_KEY.trim();
  try { const k = fs.readFileSync(file, 'utf8').trim(); if (k) return k; } catch (e) { /* make one */ }
  const k = crypto.randomBytes(12).toString('hex');
  try { fs.writeFileSync(file, k); } catch (e) { /* read-only disk */ }
  return k;
}

module.exports = { Mail, adminKey };
