/* Look inside a home: a cutaway scene per kind of shelter, with whoever is tucked up in it. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});
  const TAU = Math.PI * 2;
  const NEAR = 18;          // within this of the entrance counts as inside (matches homes.hidden)
  const UNDERGROUND = { burrow: 1, warren: 1, den: 1, rock: 1 };
  const NAMES = { burrow: 'Burrow', warren: 'Warren', den: 'Den', rock: 'Rock crevice', hollow: 'Tree hollow', treenest: 'Woven tree nest', nest: 'Ground nest', leafnest: 'Leaf nest', form: 'Form (a hollow in the grass)' };

  function rng(seed) { let t = (seed * 2654435761) >>> 0; return () => { t = (t + 0x6D2B79F5) >>> 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }

  function occupants(world, s) {
    const inside = [], away = [];
    for (const a of world.animals) {
      if (a.dead || a.carriedBy || a.stage === 'pouch') continue;
      const d = Math.hypot(a.x - s.x, a.y - s.y);
      if (a.isEgg) { if (d <= NEAR + 12) inside.push(a); continue; }
      const here = d <= NEAR && (a.state === 'rest' || a.dependent);
      if (here && (a.shelter === s || a.dependent)) inside.push(a);
      else if (a.shelter === s) away.push(a);
    }
    inside.sort((p, q) => p.id - q.id); away.sort((p, q) => p.id - q.id);
    return { inside, away };
  }

  function describe(world, s) {
    const o = occupants(world, s);
    return { name: NAMES[s.kind] || s.kind, inside: o.inside, away: o.away, safe: !!s.safe, share: s.share, age: Math.max(0, world.time - s.made) };
  }

  // slot positions inside an ellipse, centre first, on a loose grid
  function slots(cx, cy, rx, ry, n, d) {
    const pts = [];
    for (let y = -ry + d / 2; y <= ry - d / 2 + 0.01; y += d * 0.9) {
      const off = (Math.round((y + ry) / (d * 0.9)) % 2) * d / 2;
      for (let x = -rx + d / 2 + off; x <= rx - d / 2 + 0.01; x += d) {
        if ((x * x) / (rx * rx) + (y * y) / (ry * ry) <= 0.9) pts.push({ x: cx + x, y: cy + y });
      }
    }
    pts.sort((p, q) => Math.hypot(p.x - cx, (p.y - cy) * 1.4) - Math.hypot(q.x - cx, (q.y - cy) * 1.4));
    return pts.slice(0, n);
  }

  function sky(ctx, W, h) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#7db7e8'); g.addColorStop(1, '#bfe0f2');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, h);
  }
  function grassStrip(ctx, W, y, r) {
    ctx.fillStyle = '#4f8f3a'; ctx.fillRect(0, y - 6, W, 10);
    ctx.fillStyle = '#3d7a2c';
    for (let x = 0; x < W; x += 7) { const h = 5 + r() * 9; ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.lineTo(x + 2, y - 4 - h); ctx.lineTo(x + 4, y - 4); ctx.fill(); }
  }
  function soil(ctx, W, H, y0, r, base) {
    const g = ctx.createLinearGradient(0, y0, 0, H);
    g.addColorStop(0, base[0]); g.addColorStop(1, base[1]);
    ctx.fillStyle = g; ctx.fillRect(0, y0, W, H - y0);
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.13)' : 'rgba(255,235,200,0.11)';
      ctx.beginPath(); ctx.ellipse(r() * W, y0 + r() * (H - y0), 2 + r() * 6, 1.5 + r() * 4, r() * 3, 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(210,190,150,0.28)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 9; i++) { const x = r() * W; ctx.beginPath(); ctx.moveTo(x, y0); ctx.bezierCurveTo(x + 14, y0 + 40, x - 18, y0 + 80, x + 8, y0 + 40 + r() * (H - y0 - 40)); ctx.stroke(); }
  }
  function chamber(ctx, cx, cy, rx, ry, fill, rim) {
    ctx.fillStyle = rim; ctx.beginPath(); ctx.ellipse(cx, cy, rx + 7, ry + 7, 0, 0, TAU); ctx.fill();
    const g = ctx.createRadialGradient(cx, cy, ry * 0.2, cx, cy, rx);
    g.addColorStop(0, fill[0]); g.addColorStop(1, fill[1]);
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.fill();
  }
  function tunnel(ctx, pts, w, col) {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke(); ctx.lineCap = 'butt';
  }

  function underground(ctx, k, W, H, r) {
    const y0 = H * 0.2, cx = W * 0.56, cy = H * 0.62, rx = W * 0.3, ry = H * 0.2, ex = W * (k === 'warren' ? 0.1 : 0.14);
    sky(ctx, W, y0);
    if (k === 'rock') {
      ctx.fillStyle = '#7d8086'; ctx.fillRect(0, y0, W, H - y0);
      for (let i = 0; i < 26; i++) { ctx.fillStyle = 'rgba(' + (60 + r() * 70 | 0) + ',' + (62 + r() * 70 | 0) + ',' + (70 + r() * 70 | 0) + ',0.45)'; ctx.beginPath(); ctx.ellipse(r() * W, y0 + r() * (H - y0), 30 + r() * 80, 20 + r() * 50, r() * 3, 0, TAU); ctx.fill(); }
      grassStrip(ctx, W, y0, r);
      tunnel(ctx, [[ex, y0 + 2], [W * 0.2, y0 + H * 0.2], [cx - rx * 0.6, cy]], 34, '#23262b');
      chamber(ctx, cx, cy, rx, ry, ['#3a3d44', '#23262b'], '#5a5d64');
    } else {
      soil(ctx, W, H, y0, r, k === 'den' ? ['#6a5440', '#3e2f22'] : ['#6b5238', '#3a2a1b']);
      grassStrip(ctx, W, y0, r);
      if (k === 'warren') {
        tunnel(ctx, [[ex, y0 + 2], [W * 0.16, y0 + H * 0.22], [W * 0.3, H * 0.5], [cx - rx * 0.5, cy]], 30, '#1d140c');
        tunnel(ctx, [[W * 0.86, y0 + 2], [W * 0.82, y0 + H * 0.25], [cx + rx * 0.5, cy]], 26, '#1d140c');
        tunnel(ctx, [[cx, cy + ry * 0.5], [cx + W * 0.1, H * 0.92]], 24, '#1d140c');
        chamber(ctx, W * 0.2, H * 0.78, W * 0.09, H * 0.07, ['#2a1d12', '#1a110a'], '#4a3622');
        chamber(ctx, W * 0.85, H * 0.5, W * 0.07, H * 0.06, ['#2a1d12', '#1a110a'], '#4a3622');
      } else tunnel(ctx, [[ex, y0 + 2], [W * 0.2, y0 + H * 0.22], [cx - rx * 0.6, cy]], k === 'den' ? 34 : 26, '#1d140c');
      chamber(ctx, cx, cy, rx, ry, ['#3a2a1b', '#21160d'], '#54402a');
      if (k === 'den') { ctx.fillStyle = '#8a8478'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.ellipse(ex + (i - 2) * 22, y0 + 8 + (i % 2) * 6, 14, 10, 0, 0, TAU); ctx.fill(); } }
    }
    ctx.fillStyle = '#1d140c'; ctx.beginPath(); ctx.ellipse(ex, y0 + 4, 26, 10, 0, 0, TAU); ctx.fill();
    return { cx, cy, rx: rx * 0.9, ry: ry * 0.9 };
  }

  function hollow(ctx, W, H, r) {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1f3d2a'); g.addColorStop(1, '#122a1d');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const tx = W * 0.2, tw = W * 0.6;
    ctx.fillStyle = '#5a4128'; ctx.fillRect(tx, 0, tw, H);
    ctx.strokeStyle = 'rgba(30,18,8,0.45)'; ctx.lineWidth = 2;
    for (let x = tx + 10; x < tx + tw; x += 14 + r() * 20) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.bezierCurveTo(x + 8, H * 0.3, x - 8, H * 0.6, x + 4, H); ctx.stroke(); }
    chamber(ctx, W / 2, H * 0.5, W * 0.2, H * 0.3, ['#8a6b44', '#6b4f2e'], '#2e1f10');
    ctx.fillStyle = '#120c06'; ctx.beginPath(); ctx.ellipse(W / 2 - W * 0.17, H * 0.28, 16, 26, 0.5, 0, TAU); ctx.fill();
    return { cx: W / 2, cy: H * 0.5, rx: W * 0.18, ry: H * 0.26 };
  }

  function treenest(ctx, W, H, r) {
    sky(ctx, W, H);
    ctx.fillStyle = '#3f7f3a';
    for (let i = 0; i < 22; i++) { ctx.beginPath(); ctx.ellipse(r() * W, r() * H * 0.45, 30 + r() * 50, 20 + r() * 30, r() * 3, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = '#5a4128'; ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(-10, H * 0.9); ctx.lineTo(W * 0.5, H * 0.72); ctx.lineTo(W + 10, H * 0.82); ctx.stroke();
    ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(W * 0.3, H * 0.78); ctx.lineTo(W * 0.18, H * 0.4); ctx.stroke();
    ctx.fillStyle = '#9a7c44'; ctx.beginPath(); ctx.ellipse(W / 2, H * 0.6, W * 0.3, H * 0.22, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#6b5530'; ctx.beginPath(); ctx.ellipse(W / 2, H * 0.6, W * 0.26, H * 0.15, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#b8995a'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 40; i++) { const a = r() * Math.PI, q = 0.6 + r() * 0.4; ctx.beginPath(); ctx.moveTo(W / 2 + Math.cos(a) * W * 0.3 * q, H * 0.6 + Math.sin(a) * H * 0.22 * q); ctx.lineTo(W / 2 + Math.cos(a + 0.4) * W * 0.3, H * 0.6 + Math.sin(a + 0.4) * H * 0.22); ctx.stroke(); }
    return { cx: W / 2, cy: H * 0.55, rx: W * 0.24, ry: H * 0.13 };
  }

  function groundNest(ctx, k, W, H, r) {
    sky(ctx, W, H * 0.45);
    ctx.fillStyle = '#4f8f3a'; ctx.fillRect(0, H * 0.45, W, H * 0.55);
    for (let i = 0; i < 90; i++) { ctx.fillStyle = r() < 0.5 ? '#3d7a2c' : '#62a04a'; const x = r() * W, y = H * 0.45 + r() * H * 0.55; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 2, y - 8 - r() * 8); ctx.lineTo(x + 4, y); ctx.fill(); }
    const nx = W / 2, ny = H * 0.62;
    if (k === 'form') {
      ctx.fillStyle = '#a99a62'; ctx.beginPath(); ctx.ellipse(nx, ny, W * 0.32, H * 0.2, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#8a7c48'; ctx.beginPath(); ctx.ellipse(nx, ny + 4, W * 0.27, H * 0.16, 0, 0, TAU); ctx.fill();
    } else if (k === 'leafnest') {
      for (let i = 0; i < 70; i++) { ctx.fillStyle = ['#7f7436', '#a89a4a', '#8a6a2c', '#6a6a30'][i % 4]; const a = r() * Math.PI, q = r(); ctx.beginPath(); ctx.ellipse(nx + Math.cos(a) * W * 0.3 * q * (r() < 0.5 ? 1 : -1), ny - Math.sin(a) * H * 0.2 * q + 10, 14 + r() * 12, 5 + r() * 5, r() * 3, 0, TAU); ctx.fill(); }
    } else {
      ctx.fillStyle = '#b79a62'; ctx.beginPath(); ctx.ellipse(nx, ny, W * 0.32, H * 0.21, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#8c7340'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 50; i++) { const a = r() * TAU; ctx.beginPath(); ctx.moveTo(nx + Math.cos(a) * W * 0.2, ny + Math.sin(a) * H * 0.12); ctx.lineTo(nx + Math.cos(a) * W * 0.32, ny + Math.sin(a) * H * 0.21); ctx.stroke(); }
      ctx.fillStyle = '#6b5530'; ctx.beginPath(); ctx.ellipse(nx, ny, W * 0.25, H * 0.15, 0, 0, TAU); ctx.fill();
    }
    return { cx: nx, cy: ny, rx: W * 0.24, ry: H * 0.14 };
  }

  function scene(ctx, s, W, H, r) {
    const k = s.kind;
    if (UNDERGROUND[k]) return underground(ctx, k, W, H, r);
    if (k === 'hollow') return hollow(ctx, W, H, r);
    if (k === 'treenest') return treenest(ctx, W, H, r);
    return groundNest(ctx, k, W, H, r);
  }

  function shadowText(ctx, text, x, y, size, col, align) {
    ctx.font = size + 'px system-ui, sans-serif'; ctx.textAlign = align || 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillText(text, x + 1, y + 1);
    ctx.fillStyle = col || '#fff'; ctx.fillText(text, x, y);
  }

  // draws the whole canvas as the inside of shelter s; returns [{a, x, y, r}] for click tests
  function draw(R, world, s, selected) {
    const ctx = R.ctx, W = R.cssW, H = R.cssH;
    ctx.setTransform(R.dpr, 0, 0, R.dpr, 0, 0);
    ctx.globalAlpha = 1;
    const area = scene(ctx, s, W, H, rng(s.id * 31 + 7));
    const d = describe(world, s), items = d.inside;
    let maxR = 3;
    for (const a of items) maxR = Math.max(maxR, a.r);
    const n = Math.max(1, items.length);
    let sc = Math.min(26 / maxR, Math.sqrt(Math.PI * area.rx * area.ry / n) / (2.5 * maxR)), pts = [];
    for (let i = 0; i < 14; i++) {
      pts = slots(area.cx, area.cy, area.rx, area.ry, items.length, 2.5 * maxR * sc);
      if (pts.length >= items.length) break;
      sc *= 0.85;
    }
    R.vx0 = R.vy0 = -1e9; R.vx1 = R.vy1 = 1e9; R.zoom = 1; R.scale = R.dpr;
    const hit = [], t = Date.now() / 1000;
    items.forEach((a, i) => {
      const p = pts[i];
      if (!p) return;
      const r = Math.max(a.r * sc, 4);
      if (a.isEgg) {
        ctx.fillStyle = '#f1ead3'; ctx.strokeStyle = '#a89a76'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 0.8, r, 0, 0, TAU); ctx.fill(); ctx.stroke();
      } else {
        const ghost = Object.create(a);
        ghost.x = p.x; ghost.y = p.y; ghost.r = r; ghost.carriedBy = null; ghost.heading = a.id % 2 ? 0 : Math.PI;
        R.drawAnimal(ghost, 1);
        if (a.state === 'rest') shadowText(ctx, 'z', p.x + r + 2, p.y - r - 2 - 2 * Math.sin(t * 2 + a.id), 12 + (a.id % 3) * 2, '#dfe9ff');
      }
      if (items.length <= 14) shadowText(ctx, a.isEgg ? 'egg' : a.sp.name + (a.isEgg || a.mature ? '' : ' (young)'), p.x, p.y + r * 1.3 + 11, 11, '#fff', 'center');
      hit.push({ a, x: p.x, y: p.y, r: r * 1.3 });
      if (selected === a) {
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.4 + 4, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      }
    });
    const dark = world.p.nightDarkness * (1 - world.daylight());
    if (dark > 0.01) {
      ctx.fillStyle = 'rgba(6,12,38,' + (dark * (UNDERGROUND[s.kind] ? 0.55 : 0.85)).toFixed(3) + ')';
      ctx.fillRect(0, 0, W, UNDERGROUND[s.kind] ? H * 0.2 : H);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(0, 0, W, 54);
    shadowText(ctx, d.name + ' — ' + items.length + ' inside' + (d.away.length ? ', ' + d.away.length + ' away' : ''), 12, 22, 16, '#fff');
    shadowText(ctx, (d.safe ? 'Closed in: sleepers here are hidden from predators.' : 'Open to the air: sleepers here can be spotted.') + (items.length ? '' : '  Nobody is home right now.'), 12, 42, 12, '#cfe1f2');
    if (d.away.length) {
      const names = d.away.slice(0, 4).map(a => a.sp.name + ' #' + a.id + ' (' + a.state + ')').join(', ') + (d.away.length > 4 ? ' +' + (d.away.length - 4) + ' more' : '');
      shadowText(ctx, 'Away: ' + names, 12, H - 30, 12, '#f2e6c8');
    }
    shadowText(ctx, 'Click an animal to inspect it. Esc or "Leave home" goes back to the map.', 12, H - 10, 12, '#cfe1f2');
    return hit;
  }

  const FACTS = {
    burrow: 'Kiwi dig burrows with their claws and often keep several, swapping between them. Kakapo, rodents and tuatara use burrows too; tuatara sometimes share theirs with seabirds.',
    warren: 'Rabbits were released in New Zealand in the 1830s and boomed. A warren is a network of tunnels and chambers that shelters many rabbits at once.',
    den: 'Stoats, ferrets and cats den in hollow logs, rock piles and old rabbit burrows, and carry food back to their young there.',
    rock: 'Many New Zealand lizards shelter in rock crevices, out of reach of most predators. The grand skink lives in the rock outcrops of Otago.',
    hollow: 'A tree hollow takes decades to form. Kaka, morepork, bats, weta and geckos all depend on old trees with holes in them.',
    treenest: 'Kereru build a surprisingly flimsy platform of sticks high in a tree and lay a single egg. Other forest birds weave a neater cup.',
    nest: 'Nests on or near the ground are easy pickings for introduced predators like stoats, rats and cats, which is a big reason many native birds declined.',
    leafnest: 'Hedgehogs build a nest of leaves and grass to sleep in and to hibernate through the cold months. They were introduced to New Zealand in the 1870s.',
    form: 'A hare rests in a shallow scrape in the grass called a form. Leverets are born fully furred with their eyes open and are left alone in the form.',
  };
  function fact(kind, speciesId) {
    const f = speciesId && Evo.facts && Evo.facts.animal(speciesId).text;
    return (FACTS[kind] || '') + (f ? '<br><br><b>' + Evo.species[speciesId].name + ':</b> ' + f : '');
  }

  Evo.interior = { occupants, describe, draw, fact, NAMES };
})(typeof window !== 'undefined' ? window : globalThis);
