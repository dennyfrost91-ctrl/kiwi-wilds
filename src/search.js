/* Animal search: forgiving matching (partial words, typos, group names) that also favours what you searched before.
   match() is pure; history is a small list kept in localStorage. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});
  const KEY = 'evo.searchHistory', MAX_HISTORY = 40;

  const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

  // Levenshtein distance, stopping early once it must exceed `cap`
  function dist(a, b, cap) {
    if (Math.abs(a.length - b.length) > cap) return cap + 1;
    let prev = [], cur = [];
    for (let j = 0; j <= b.length; j++) prev[j] = j;
    for (let i = 1; i <= a.length; i++) {
      cur[0] = i;
      let rowMin = i;
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (cur[j] < rowMin) rowMin = cur[j];
      }
      if (rowMin > cap) return cap + 1;
      [prev, cur] = [cur, prev];
    }
    return prev[b.length];
  }

  const isSubsequence = (q, w) => { let i = 0; for (let j = 0; j < w.length && i < q.length; j++) if (w[j] === q[i]) i++; return i === q.length; };

  // how well one typed word matches one word of a name (0 = no match)
  function wordScore(q, w) {
    if (q === w) return 100;
    if (w.startsWith(q)) return 80 + Math.min(10, q.length * 2);
    if (q.length >= 3 && w.includes(q)) return 55;
    if (q.length >= 3) {
      const cap = q.length >= 6 ? 2 : 1;
      if (dist(q, w, cap) <= cap) return 50 - 5 * dist(q, w, cap);
      if (w.length > q.length && dist(q, w.slice(0, q.length), cap) <= cap) return 42;
      if (q.length >= 3 && isSubsequence(q, w)) return 25;
    }
    return 0;
  }

  let entriesCache = null;
  function entries() {
    if (entriesCache && entriesCache.n === Evo.speciesIds.length) return entriesCache.list;
    const list = [];
    for (const g of Evo.groups) list.push({ key: 'group:' + g.id, kind: 'group', id: g.id, label: g.name + ' (all)', color: g.color, ids: g.species.slice(), words: norm(g.name + ' ' + g.id).split(' '), group: true });
    for (const id of Evo.speciesIds) {
      const sp = Evo.species[id], g = Evo.groups.find(x => x.id === sp.group);
      list.push({ key: 'species:' + id, kind: 'species', id, label: sp.name, color: sp.color, ids: [id], words: norm(sp.name + ' ' + id).split(' '), groupWords: g ? norm(g.name).split(' ') : [] });
    }
    entriesCache = { n: Evo.speciesIds.length, list };
    return list;
  }

  function loadHistory() {
    try { const h = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(h) ? h.filter(x => x && typeof x.k === 'string') : []; } catch (e) { return []; }
  }
  function saveHistory(h) { try { localStorage.setItem(KEY, JSON.stringify(h)); } catch (e) { /* storage full or blocked */ } }

  // remember that an entry was searched for (most recent first)
  function record(key) {
    const h = loadHistory(), i = h.findIndex(x => x.k === key), n = i >= 0 ? h[i].n + 1 : 1;
    if (i >= 0) h.splice(i, 1);
    h.unshift({ k: key, n });
    h.length = Math.min(h.length, MAX_HISTORY);
    saveHistory(h);
    return h;
  }
  function clearHistory() { saveHistory([]); }

  function find(key) { return entries().find(e => e.key === key) || null; }

  // ranked suggestions for what has been typed so far; with nothing typed, the recent searches.
  // history: [{k, n}] most recent first. Returns [{entry, score, recent}]
  function match(query, history, limit) {
    limit = limit || 8;
    history = history || [];
    const hist = {};
    history.forEach((h, i) => { hist[h.k] = { n: h.n, rank: i }; });
    const q = norm(query || '');
    if (!q) return history.map(h => find(h.k)).filter(Boolean).slice(0, limit).map(entry => ({ entry, score: 0, recent: true }));
    const toks = q.split(' ');
    const out = [];
    for (const e of entries()) {
      let sum = 0, ok = true;
      for (const t of toks) {
        let best = 0;
        for (const w of e.words) best = Math.max(best, wordScore(t, w));
        if (!best && e.groupWords) for (const w of e.groupWords) best = Math.max(best, wordScore(t, w) * 0.5);
        if (!best) { ok = false; break; }
        sum += best;
      }
      if (!ok) continue;
      let score = sum / toks.length;
      if (e.group && toks.length === 1 && score >= 80) score += 6; // typing "kiwi" offers all kiwi first
      const h = hist[e.key];
      if (h) score += Math.min(24, 6 + 4 * h.n) + Math.max(0, 8 - h.rank); // past searches rise to the top
      out.push({ entry: e, score, recent: !!h });
    }
    out.sort((a, b) => b.score - a.score || (a.entry.label < b.entry.label ? -1 : 1));
    return out.slice(0, limit);
  }

  Evo.search = { norm, dist, match, record, loadHistory, clearHistory, find, entries };
})(typeof window !== 'undefined' ? window : globalThis);
