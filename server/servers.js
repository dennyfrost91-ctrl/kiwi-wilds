/* The three big public servers. Each is many small shards (copies of the world) so thousands of players can join one server. */
const SERVERS = {
  mania: { id: 'mania', name: 'Be-a-Mania', mode: 'coop', shardMax: 100, blurb: 'Be an animal in a world full of NPCs. Earn achievements to unlock more animals.' },
  valley: { id: 'valley', name: 'VS. Valley', mode: 'versus', shardMax: 2, blurb: 'Take on random players in quick VS. matches.' },
  eco: { id: 'eco', name: 'Multi-Ecosystem', mode: 'coop', shardMax: 100, blurb: 'Everyone builds in sandbox on one giant map.' },
};
const DEFAULT_CAP = 100000; // total players per server; a host can lower it

class Shards {
  constructor(rooms, opts) { this.rooms = rooms; this.cap = (opts && opts.cap) || DEFAULT_CAP; }
  of(id) { return [...this.rooms.byCode.values()].filter(r => r.server === id); }
  count(id) { let n = 0; for (const r of this.of(id)) n += r.players.size; return n; }
  // the fullest shard with a free seat, so players gather; open a new shard when all are full
  pick(id) {
    const s = SERVERS[id]; if (!s) return null;
    if (this.count(id) >= this.cap) return null;
    let best = null;
    for (const r of this.of(id)) if (r.players.size < r.max && (!best || r.players.size > best.players.size) && !r.over) best = r;
    return best || this.rooms.create({ name: s.name, mode: s.mode, max: s.shardMax, server: id });
  }
  list() { return Object.values(SERVERS).map(s => ({ id: s.id, name: s.name, mode: s.mode, blurb: s.blurb, players: this.count(s.id), shards: this.of(s.id).length, full: this.count(s.id) >= this.cap })); }
}

module.exports = { SERVERS, Shards, DEFAULT_CAP };
