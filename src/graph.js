/* Line graphs fed from world.history: population per species, and mean vision/speed of one species. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});

  function setup(canvas) {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#12181f';
    ctx.fillRect(0, 0, w, h);
    return { ctx, w, h };
  }

  function plot(ctx, w, h, t0, t1, series, title) {
    const L = 34, R = 6, T = 16, B = 14;
    ctx.fillStyle = '#9aa7b4'; ctx.font = '10px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(title, 4, 11);
    ctx.strokeStyle = '#2a343f'; ctx.lineWidth = 1;
    ctx.strokeRect(L, T, w - L - R, h - T - B);
    ctx.textAlign = 'right';
    for (const s of series) {
      if (!s.data.length) continue;
      ctx.strokeStyle = s.color; ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < s.data.length; i++) {
        const x = L + (s.xs[i] - t0) / Math.max(1, t1 - t0) * (w - L - R);
        const y = T + (1 - (s.data[i] - s.min) / Math.max(1e-6, s.max - s.min)) * (h - T - B);
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
    ctx.fillStyle = '#6f7d8a'; ctx.textAlign = 'right';
    const first = series[0];
    if (first) {
      ctx.fillText(Math.round(first.max), L - 3, T + 8);
      ctx.fillText(Math.round(first.min), L - 3, h - B);
    }
    ctx.textAlign = 'left';
    ctx.fillText(Math.round(t0) + 's', L, h - 3);
    ctx.textAlign = 'right';
    ctx.fillText(Math.round(t1) + 's', w - R, h - 3);
  }

  Evo.graph = {
    drawPopulation(canvas, history, mode) {
      const { ctx, w, h } = setup(canvas);
      if (history.length < 2) return;
      const t0 = history[0].t, t1 = history[history.length - 1].t;
      const xs = history.map(s => s.t);
      const items = mode === 'species'
        ? Evo.speciesIds.map(id => ({ name: Evo.species[id].name, color: Evo.species[id].color, ids: [id] }))
        : Evo.groups.map(g => ({ name: g.name, color: g.color, ids: g.species }));
      let max = 5;
      const series = [];
      for (const it of items) {
        const data = history.map(s => it.ids.reduce((n, id) => n + s.pops[id], 0));
        if (!data.some(v => v > 0)) continue;
        max = Math.max(max, ...data);
        series.push({ color: it.color, data, xs, min: 0, max: 0, name: it.name });
      }
      for (const s of series) s.max = max;
      plot(ctx, w, h, t0, t1, series, 'Population');
      // legend: current counts
      ctx.font = '10px sans-serif'; ctx.textAlign = 'left';
      let x = 70;
      for (const s of series) {
        const label = s.name + ' ' + s.data[s.data.length - 1];
        const lw = ctx.measureText(label).width + 12;
        if (x + lw > w - 4) break;
        ctx.fillStyle = s.color; ctx.fillRect(x, 4, 7, 7);
        ctx.fillStyle = '#9aa7b4'; ctx.fillText(label, x + 10, 11);
        x += lw + 6;
      }
    },

    drawTraits(canvas, history, spId) {
      const { ctx, w, h } = setup(canvas);
      const pts = history.filter(s => s.pops[spId] > 0);
      if (pts.length < 2) { ctx.fillStyle = '#6f7d8a'; ctx.font = '11px sans-serif'; ctx.fillText('no ' + spId + ' yet', 8, 30); return; }
      const t0 = history[0].t, t1 = history[history.length - 1].t;
      const xs = pts.map(s => s.t);
      const sp = Evo.species[spId];
      const mk = (key, color) => {
        const data = pts.map(s => s.traits[spId][key]);
        const base = sp.genes[key];
        let lo = Math.min(...data, base), hi = Math.max(...data, base);
        const span = Math.max(hi - lo, base * 0.3), mid = (hi + lo) / 2;
        return { color, xs, data, min: mid - span * 0.6, max: mid + span * 0.6 };
      };
      const vis = mk('vision', '#6fd0ff'), spd = mk('speed', '#ffb35c');
      plot(ctx, w, h, t0, t1, [vis, spd], 'Mean traits: ' + Evo.species[spId].name);
      ctx.textAlign = 'left'; ctx.font = '10px sans-serif';
      ctx.fillStyle = vis.color; ctx.fillText('vision ' + Math.round(vis.data[vis.data.length - 1]), 40, 11);
      ctx.fillStyle = spd.color; ctx.fillText('speed ' + Math.round(spd.data[spd.data.length - 1]), 110, 11);
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
