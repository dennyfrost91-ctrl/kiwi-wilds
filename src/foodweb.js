/* Food chain: who eats what, laid out in rows (food at the bottom, top predators at the top).
   build() makes the graph from the species table (nodes sized by live population), layout() places it,
   draw() paints it, and nodeAt()/describe() back hover and click. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});

  const RES = [
    { id: 'fruit', name: 'Fruit & berries', color: '#d9534f' },
    { id: 'seed', name: 'Seeds & nuts', color: '#c8a05a' },
    { id: 'foliage', name: 'Leaves & shoots', color: '#4f9d4f' },
    { id: 'grass', name: 'Grass, insects & worms', color: '#8cc46a' },
    { id: 'aqua', name: 'Pond life & water insects', color: '#5aa8c8' },
  ];
  const PLANT_PARTS = { fruit: 1, seed: 1, foliage: 1 };
  const TIER_NAME = { 4: 'Top predators', 3: 'Predators & omnivores', 2: 'Plant & insect eaters', 1: 'Food' };
  const STATUS_COLOR = { native: '#5fbf7f', invasive: '#e0675a', introduced: '#e0b04a', mixed: '#9aa7b4' };

  // row of every animal: plant eaters sit on row 2; a hunter sits one row above the best thing it hunts (max row 4)
  let tierCache = null;
  function tiers() {
    if (tierCache) return tierCache;
    const t = {};
    for (const id of Evo.speciesIds) t[id] = 2;
    for (let pass = 0; pass < 3; pass++) {
      const next = Object.assign({}, t);
      for (const id of Evo.speciesIds) {
        const sp = Evo.species[id];
        if (!sp.isPredator) continue;
        let m = 2;
        for (const pid in sp.preyMap) if (pid !== id) m = Math.max(m, t[pid]);
        next[id] = Math.min(4, m + 1);
      }
      Object.assign(t, next);
    }
    return (tierCache = t);
  }

  function statusOf(ids) {
    let s = null;
    for (const id of ids) {
      const f = Evo.facts && Evo.facts.animal(id), st = f ? f.status : 'native';
      if (s === null) s = st; else if (s !== st) return 'mixed';
    }
    return s || 'native';
  }

  // opts: { by: 'group' | 'species', living: only show what is alive }
  function build(world, opts) {
    opts = opts || {};
    const byGroup = opts.by !== 'species', tr = tiers();
    const counts = world.counts(), nodes = [], byKey = {}, edges = [];
    const add = n => { nodes.push(n); byKey[n.key] = n; return n; };

    // by species the food row lists each plant species; by group it keeps one node per kind of food
    const plantCount = {}, plantById = {};
    for (const v of world.map.plants) { plantCount[v.sp.food] = (plantCount[v.sp.food] || 0) + 1; plantById[v.sp.id] = (plantById[v.sp.id] || 0) + 1; }
    for (const r of RES) {
      if (!byGroup && PLANT_PARTS[r.id]) continue;
      add({ key: 'r:' + r.id, kind: 'res', id: r.id, name: r.name, color: r.color, tier: 1, pop: plantCount[r.id] || 0, members: [], status: null });
    }
    if (!byGroup) {
      const order = Evo.plantIds.slice().sort((a, b) => {
        const pa = Evo.plants[a], pb = Evo.plants[b];
        return RES.findIndex(r => r.id === pa.food) - RES.findIndex(r => r.id === pb.food) || (pa.name < pb.name ? -1 : 1);
      });
      for (const id of order) {
        const p = Evo.plants[id], pop = plantById[id] || 0, f = Evo.facts && Evo.facts.plant(id);
        if (opts.living && !pop) continue;
        add({ key: 'p:' + id, kind: 'plant', id, name: p.name, color: p.color, tier: 1, pop, members: [], status: f ? f.status : 'native', food: p.food });
      }
    }

    const keyOf = id => (byGroup ? 'g:' + Evo.species[id].group : 's:' + id);
    if (byGroup) {
      for (const g of Evo.groups) {
        let pop = 0, tier = 2;
        for (const id of g.species) { pop += counts[id] || 0; tier = Math.max(tier, tr[id]); }
        if (opts.living && !pop) continue;
        add({ key: 'g:' + g.id, kind: 'grp', id: g.id, name: g.name, color: g.color, tier, pop, members: g.species.slice(), status: statusOf(g.species) });
      }
    } else {
      for (const id of Evo.speciesIds) {
        const sp = Evo.species[id], pop = counts[id] || 0;
        if (opts.living && !pop) continue;
        add({ key: 's:' + id, kind: 'sp', id, name: sp.name, color: sp.color, tier: tr[id], pop, members: [id], status: statusOf([id]) });
      }
    }

    const seen = {};
    const link = (from, to, young) => {
      if (from === to || !byKey[from] || !byKey[to]) return;
      const k = from + '>' + to, e = seen[k];
      if (e) { if (!young) e.young = false; return; }
      edges.push(seen[k] = { from, to, young: !!young });
    };
    for (const id of Evo.speciesIds) {
      const sp = Evo.species[id], me = keyOf(id);
      for (const d of sp.diet) {
        if (byGroup || !PLANT_PARTS[d.type]) { link('r:' + d.type, me, false); continue; }
        for (const pid of Evo.plantIds) if (Evo.plants[pid].food === d.type && (!d.only || d.only.indexOf(pid) >= 0)) link('p:' + pid, me, false);
      }
      for (const pid in sp.preyMap) link(keyOf(pid), me, sp.preyMap[pid] === 'young');
    }
    for (const n of nodes) { n.eats = []; n.eatenBy = []; }
    for (const e of edges) { byKey[e.to].eats.push(e.from); byKey[e.from].eatenBy.push(e.to); }
    return { nodes, byKey, edges, byGroup };
  }

  const radius = (n, sp) => (n.kind === 'res' ? (sp ? 13 : 20) : sp ? 9 + Math.min(7, Math.sqrt(n.pop) * 0.8) : 15 + Math.min(14, Math.sqrt(n.pop) * 1.1));

  // refresh counts and circle sizes in place: the node set and every position stay exactly as laid out
  function updateCounts(graph, world) {
    const counts = world.counts(), plantCount = {}, plantById = {};
    for (const v of world.map.plants) { plantCount[v.sp.food] = (plantCount[v.sp.food] || 0) + 1; plantById[v.sp.id] = (plantById[v.sp.id] || 0) + 1; }
    for (const n of graph.nodes) {
      n.pop = n.kind === 'res' ? plantCount[n.id] || 0 : n.kind === 'plant' ? plantById[n.id] || 0 : n.members.reduce((a, id) => a + (counts[id] || 0), 0);
      n.r = radius(n, !graph.byGroup);
    }
  }

  // rows: tier 4 on top ... tier 1 (food) at the bottom; returns the height needed
  function layout(graph, W) {
    const sp = !graph.byGroup, space = sp ? 66 : 104, lineH = sp ? 56 : 84, padTop = 34, bandPad = 18;
    const usable = W - 110, perLine = Math.max(1, Math.floor(usable / space));
    const tierNodes = { 1: [], 2: [], 3: [], 4: [] };
    for (const n of graph.nodes) tierNodes[n.tier].push(n);
    graph.bands = [];
    let y = padTop;
    for (let t = 4; t >= 1; t--) {
      const lines = Math.max(1, Math.ceil(tierNodes[t].length / perLine)), h = lines * lineH + bandPad;
      graph.bands.push({ tier: t, y0: y, y1: y + h, lines });
      y += h;
    }
    const bandOf = {};
    for (const b of graph.bands) bandOf[b.tier] = b;
    // place bottom-up, ordering each row by the average position of what its members eat
    for (let t = 1; t <= 4; t++) {
      const list = tierNodes[t], b = bandOf[t];
      if (t > 1) {
        for (const n of list) {
          let s = 0, c = 0;
          for (const f of n.eats) { const o = graph.byKey[f]; if (o.x !== undefined) { s += o.x; c++; } }
          n._s = c ? s / c : W / 2;
        }
        list.sort((a, c) => a._s - c._s || (a.name < c.name ? -1 : 1));
      }
      const lines = Math.max(1, Math.ceil(list.length / perLine)), per = Math.ceil(list.length / lines) || 1;
      list.forEach((n, i) => {
        const line = Math.floor(i / per), idx = i - line * per, inLine = Math.min(per, list.length - line * per);
        const step = usable / per;
        n.x = 100 + usable / 2 + (idx - (inLine - 1) / 2) * step;
        n.y = b.y0 + lineH * (line + 0.5) + 2;
        n.r = radius(n, sp);
      });
    }
    graph.W = W; graph.H = y + 8;
    return graph.H;
  }

  function nodeAt(graph, x, y) {
    let best = null, bd = Infinity;
    for (const n of graph.nodes) {
      if (n.x === undefined) continue;
      const d = Math.hypot(n.x - x, n.y - y);
      if (d <= n.r + 6 && d < bd) { bd = d; best = n; }
    }
    return best;
  }

  function describe(graph, key) {
    const n = graph.byKey[key];
    if (!n) return null;
    const names = ks => ks.map(k => graph.byKey[k].name);
    return { name: n.name, kind: n.kind, status: n.status, pop: n.pop, eats: names(n.eats), eatenBy: names(n.eatenBy), members: n.members.map(id => Evo.species[id].name) };
  }

  function draw(ctx, graph, state) {
    state = state || {};
    const W = graph.W, H = graph.H, focus = state.hover || state.selected || null;
    const hot = new Set();
    if (focus && graph.byKey[focus]) { const n = graph.byKey[focus]; hot.add(focus); n.eats.forEach(k => hot.add(k)); n.eatenBy.forEach(k => hot.add(k)); }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#12181f'; ctx.fillRect(0, 0, W, H);
    graph.bands.forEach((b, i) => {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.025)' : 'rgba(255,255,255,0.05)';
      ctx.fillRect(0, b.y0, W, b.y1 - b.y0);
      ctx.fillStyle = '#7e8d9c'; ctx.font = '11px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillText(TIER_NAME[b.tier], 8, b.y0 + 6);
    });
    ctx.fillStyle = '#9aa7b4'; ctx.font = '11px sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
    ctx.fillText('arrows point from the food to its eater   - - - = eats the young only', W - 8, 8);

    const isFocus = e => focus && (e.from === focus || e.to === focus);
    const drawEdge = e => {
      const a = graph.byKey[e.from], b = graph.byKey[e.to];
      if (!a || !b || a.x === undefined || b.x === undefined) return;
      const f = isFocus(e), same = a.tier === b.tier;
      ctx.strokeStyle = f ? (e.from === focus ? '#ffd86b' : '#7fd0ff') : b.color;
      ctx.globalAlpha = focus ? (f ? 0.95 : 0.05) : 0.28;
      ctx.lineWidth = f ? 2.2 : 1.2;
      ctx.setLineDash(e.young ? [5, 4] : []);
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, bend = (same ? 0.35 : 0.08) * d;
      const cx = (a.x + b.x) / 2 - dy / d * bend, cy = (a.y + b.y) / 2 + dx / d * bend - (same ? 26 : 0);
      const ex = cx - b.x, ey = cy - b.y, el = Math.hypot(ex, ey) || 1;
      const tx = b.x + ex / el * (b.r + 2), ty = b.y + ey / el * (b.r + 2);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(cx, cy, tx, ty); ctx.stroke();
      ctx.setLineDash([]);
      const ang = Math.atan2(ty - cy, tx - cx), s = f ? 8 : 6;
      ctx.fillStyle = ctx.strokeStyle;
      ctx.beginPath(); ctx.moveTo(tx, ty);
      ctx.lineTo(tx - Math.cos(ang - 0.45) * s, ty - Math.sin(ang - 0.45) * s);
      ctx.lineTo(tx - Math.cos(ang + 0.45) * s, ty - Math.sin(ang + 0.45) * s);
      ctx.closePath(); ctx.fill();
    };
    for (const e of graph.edges) if (!isFocus(e)) drawEdge(e);
    for (const e of graph.edges) if (isFocus(e)) drawEdge(e);
    ctx.globalAlpha = 1; ctx.setLineDash([]);

    for (const n of graph.nodes) {
      if (n.x === undefined) continue;
      const dim = focus && !hot.has(n.key), empty = n.kind !== 'res' && n.pop === 0, sel = n.key === state.selected;
      ctx.globalAlpha = dim ? 0.25 : empty ? 0.5 : 1;
      ctx.fillStyle = n.color;
      ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, 6.2832); ctx.fill();
      ctx.lineWidth = sel ? 3 : 2;
      ctx.strokeStyle = sel ? '#fff' : n.status ? STATUS_COLOR[n.status] : 'rgba(255,255,255,0.4)';
      ctx.stroke();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (n.kind !== 'res' || n.pop) {
        ctx.fillStyle = '#fff'; ctx.font = 'bold ' + (n.r > 14 ? 12 : 10) + 'px sans-serif';
        ctx.fillText(String(n.pop), n.x, n.y);
      }
      ctx.fillStyle = dim ? '#6f7d8a' : '#d6dde4'; ctx.font = '10px sans-serif'; ctx.textBaseline = 'top';
      const max = n.kind === 'sp' || n.kind === 'plant' ? 13 : 18;
      ctx.fillText(n.name.length > max ? n.name.slice(0, max - 1) + '.' : n.name, n.x, n.y + n.r + 3);
    }
    ctx.globalAlpha = 1;
  }

  Evo.foodweb = { RES, STATUS_COLOR, tiers, build, layout, updateCounts, nodeAt, describe, draw };
})(typeof window !== 'undefined' ? window : globalThis);
