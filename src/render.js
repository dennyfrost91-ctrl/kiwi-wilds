/* Canvas renderer: cached terrain layer, plants, homes and nests, species-shaped animals, night overlay. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});
  const TAU = Math.PI * 2;
  const MAX_ZOOM = 7;
  const MIN_PX = 1.5; // animals shrink with the zoom, down to this on-screen radius so they stay visible as dots
  const SPOTS = [[-0.5, -0.35], [0.1, 0.4], [-0.8, 0.25], [0.45, -0.3], [-0.1, -0.05], [0.6, 0.25]];
  const NEST_STYLE = { songbird: 'cup', parrot: 'cup', invbird: 'cup', raptor: 'platform', heron: 'platform', shorebird: 'scrape', groundbird: 'scrape', waterfowl: 'reed', moa: 'mound', lostbird: 'mound' };
  const FLOWER_COL = { kowhai: '#f2c82a', pohutukawa: '#e03a3a', northern_rata: '#d83a2a', karaka: '#cfd890', manuka: '#fbfbfb', kanuka: '#fbfbfb', ti_kouka: '#f4f0dc', hebe: '#b890d0', alpine_hebe: '#c8a0e0', pohuehue: '#f4f0e0', hinau: '#e8e4c8', gorse: '#f2d020', scotch_broom: '#f2d020', blackberry: '#fbf0f0', old_mans_beard: '#f8f8f0', privet: '#fbfbfb', banana_passionfruit: '#f0a0b8', pampas_grass: '#f0e8d0', kawakawa: '#d8e8a0' };
  const OWLS = { morepork: 1, laughing_owl: 1, little_owl: 1 };
  // where each body shape keeps its head and body (same frame as drawAnimal): head centre hx and radius hr,
  // body centre bx with radii brx/bry. Clothes are drawn for a standard body (0.66 x 0.78) and stretched to these.
  const ACC_FIT = {
    kiwi: { hx: 0.9, hr: 0.45, bx: 0, brx: 1.1, bry: 0.95 },
    possum: { hx: 1.05, hr: 0.5, bx: 0, brx: 1.2, bry: 0.85 },
    deer: { hx: 1.5, hr: 0.48, bx: 0, brx: 1.5, bry: 0.8 },
    farm: { hx: 1.6, hr: 0.48, bx: 0, brx: 1.4, bry: 0.88 },
    rabbit: { hx: 0.95, hr: 0.5, bx: 0, brx: 1.1, bry: 0.85 },
    mustelid: { hx: 1.7, hr: 0.5, bx: 0, brx: 1.8, bry: 0.7 },
    cat: { hx: 1.3, hr: 0.6, bx: 0, brx: 1.4, bry: 0.8 },
    dog: { hx: 1.5, hr: 0.52, bx: 0, brx: 1.5, bry: 0.7 },
    bird: { hx: 0.95, hr: 0.45, bx: 0, brx: 1.15, bry: 0.85 },
    raptor: { hx: 1.0, hr: 0.55, bx: 0, brx: 1.15, bry: 0.75 },
    rodent: { hx: 1.05, hr: 0.5, bx: 0, brx: 1.2, bry: 0.8 },
    hedgehog: { hx: 1.1, hr: 0.5, bx: -0.1, brx: 1.2, bry: 0.95 },
    wallaby: { hx: 1.25, hr: 0.5, bx: 0, brx: 1.2, bry: 0.85 },
    goat: { hx: 1.4, hr: 0.43, bx: 0, brx: 1.35, bry: 0.78 },
    pig: { hx: 1.35, hr: 0.58, bx: 0, brx: 1.4, bry: 0.95 },
    insect: { hx: 1.1, hr: 0.4, bx: -0.2, brx: 1.2, bry: 0.5 },
    spider: { hx: 0.65, hr: 0.45, bx: -0.45, brx: 0.95, bry: 0.75 },
    frog: { hx: 0.95, hr: 0.52, bx: 0, brx: 1.1, bry: 0.85, crx: 0.8 },
    fish: { hx: 0.85, hr: 0.4, bx: 0, brx: 1.35, bry: 0.62 },
    eel: { hx: 1.2, hr: 0.3, bx: -0.8, brx: 1.6, bry: 0.5 },
    beetle: { hx: 1.15, hr: 0.4, bx: -0.1, brx: 1.15, bry: 0.8 },
    ant: { hx: 1.0, hr: 0.42, bx: -0.5, brx: 1.1, bry: 0.6 },
    wasp: { hx: 1.0, hr: 0.3, bx: -0.5, brx: 1.3, bry: 0.4 },
    bee: { hx: 0.8, hr: 0.4, bx: -0.3, brx: 1.15, bry: 0.8 },
    wingbug: { hx: 0.95, hr: 0.38, bx: -0.2, brx: 1.1, bry: 0.4 },
    bat: { hx: 0.95, hr: 0.38, bx: 0, brx: 0.9, bry: 0.5 },
    lizard: { hx: 1.6, hr: 0.45, bx: 0, brx: 1.5, bry: 0.55 },
    other: { hx: 0.7, hr: 0.45, bx: 0, brx: 1, bry: 1 },
  };
  // the patch of body a suit covers: long bodies get a shirt at the shoulders, round bodies are covered whole
  const accCloth = F => {
    const crx = F.crx || Math.min(F.brx, F.bry * 1.3), cry = F.cry || F.bry;
    return { crx, cry, cx: Math.max(F.bx - F.brx + crx, F.hx - F.hr - crx * 0.9) };
  };
  Evo.accFit = ACC_FIT;
  Evo.accCloth = accCloth;

  class Renderer {
    constructor(canvas, world) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.world = world;
      this.terrain = document.createElement('canvas');
      this.tctx = this.terrain.getContext('2d');
      this.seenTerrain = -1;
      this.seenGrass = -1;
      this.dpr = window.devicePixelRatio || 1;
      this.zoom = 1;
      this.scale = 1; // device pixels per world unit
      this.cssW = 800; this.cssH = 500;
      this.cam = { x: 0, y: 0, zoom: 1 }; // zoom = CSS pixels per world unit
      this.setWorld(world);
    }

    setWorld(world) {
      this.world = world;
      const m = world.map;
      this.TS = this.terrainScale(m);
      this.terrain.width = m.cols * this.TS;
      this.terrain.height = m.rows * this.TS;
      this.noise = this.buildNoise(this.terrain.width, this.terrain.height, this.TS);
      this.waterPix = this.wetPix = this.kindPix = this.img = this.tileColor = null;
      this.seenTerrain = -1;
      this.seenGrass = -1;
      this.mapCols = m.cols; this.mapRows = m.rows;
      this.fitView();
    }

    // the map got bigger (zoo enclosures): rebuild the terrain layers but keep the camera where it is
    mapGrew() {
      const m = this.world.map;
      this.TS = this.terrainScale(m);
      this.terrain.width = m.cols * this.TS;
      this.terrain.height = m.rows * this.TS;
      this.noise = this.buildNoise(this.terrain.width, this.terrain.height, this.TS);
      this.waterPix = this.wetPix = this.kindPix = this.img = this.tileColor = null;
      this.seenTerrain = -1;
      this.seenGrass = -1;
      this.mapCols = m.cols; this.mapRows = m.rows;
      this.minZoom = this.fitZoom();
      this.clampCam();
    }

    resize(cssW, cssH) {
      const dpr = window.devicePixelRatio || 1;
      this.cssW = cssW; this.cssH = cssH;
      this.canvas.style.width = cssW + 'px';
      this.canvas.style.height = cssH + 'px';
      this.canvas.width = Math.round(cssW * dpr);
      this.canvas.height = Math.round(cssH * dpr);
      this.dpr = dpr;
      this.minZoom = this.fitZoom();
      if (this.cam.zoom < this.minZoom) this.cam.zoom = this.minZoom;
      this.clampCam();
    }

    // ---- camera ----
    // on the giant map you can never zoom out to see it all: the server only sends the part near you
    fitZoom() { const m = this.world.map, z = Math.min(this.cssW / m.w, this.cssH / m.h); return Evo.params.size === 'mega' ? Math.max(z, this.cssW / 3400, this.cssH / 2000) : z; }
    fitView() {
      const m = this.world.map;
      this.minZoom = this.fitZoom();
      this.cam.zoom = Evo.params.size === 'mega' ? this.minZoom * 1.3 : this.minZoom; this.cam.x = m.w / 2; this.cam.y = m.h / 2;
    }
    clampCam() {
      const m = this.world.map, c = this.cam;
      c.zoom = Math.max(this.minZoom, Math.min(MAX_ZOOM, c.zoom));
      const hw = this.cssW / c.zoom / 2, hh = this.cssH / c.zoom / 2;
      c.x = hw * 2 >= m.w ? m.w / 2 : Math.max(hw, Math.min(m.w - hw, c.x));
      c.y = hh * 2 >= m.h ? m.h / 2 : Math.max(hh, Math.min(m.h - hh, c.y));
    }
    screenToWorld(sx, sy) {
      const c = this.cam;
      return { x: c.x + (sx - this.cssW / 2) / c.zoom, y: c.y + (sy - this.cssH / 2) / c.zoom };
    }
    zoomAt(sx, sy, factor) {
      const before = this.screenToWorld(sx, sy), c = this.cam;
      c.zoom = Math.max(this.minZoom, Math.min(MAX_ZOOM, c.zoom * factor));
      c.x = before.x - (sx - this.cssW / 2) / c.zoom;
      c.y = before.y - (sy - this.cssH / 2) / c.zoom;
      this.clampCam();
    }
    panPx(dx, dy) { this.cam.x -= dx / this.cam.zoom; this.cam.y -= dy / this.cam.zoom; this.clampCam(); }
    centerOn(x, y) { this.cam.x = x; this.cam.y = y; this.clampCam(); }

    // terrain is painted at several pixels per tile (TS) with bilinear blending, texture noise, beaches and shaded water
    terrainScale(m) { return Math.max(2, Math.min(8, Math.floor(Math.sqrt(1.5e6 / (m.cols * m.rows))))); }

    buildNoise(W, H, TS) {
      const nz = new Int8Array(W * H);
      let s = 1234567;
      const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
      const octave = (cell, amp) => {
        const gw = Math.ceil(W / cell) + 2, gh = Math.ceil(H / cell) + 2;
        const g = new Float32Array(gw * gh);
        for (let i = 0; i < g.length; i++) g[i] = rnd() * 2 - 1;
        for (let y = 0; y < H; y++) {
          const v = y / cell, y0 = Math.floor(v); let fy = v - y0; fy = fy * fy * (3 - 2 * fy);
          for (let x = 0; x < W; x++) {
            const u = x / cell, x0 = Math.floor(u); let fx = u - x0; fx = fx * fx * (3 - 2 * fx);
            const a = g[y0 * gw + x0], b = g[y0 * gw + x0 + 1], c = g[(y0 + 1) * gw + x0], d = g[(y0 + 1) * gw + x0 + 1];
            nz[y * W + x] += (a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy) * amp;
          }
        }
      };
      octave(TS * 2.5, 55); octave(TS * 0.9, 50);
      for (let i = 0; i < nz.length; i++) nz[i] += (rnd() * 2 - 1) * 34;
      return nz;
    }

    // separable 3-tap blur of a tile grid with kernel kw / sum
    blur1(src, cols, rows, kw, sum, ch) {
      ch = ch || 1;
      const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
      for (let ty = 0; ty < rows; ty++) for (let tx = 0; tx < cols; tx++) {
        const xl = Math.max(0, tx - 1), xr = Math.min(cols - 1, tx + 1), o = (ty * cols + tx) * ch;
        for (let c = 0; c < ch; c++) tmp[o + c] = (src[(ty * cols + xl) * ch + c] * kw[0] + src[o + c] * kw[1] + src[(ty * cols + xr) * ch + c] * kw[2]) / sum;
      }
      for (let ty = 0; ty < rows; ty++) for (let tx = 0; tx < cols; tx++) {
        const yu = Math.max(0, ty - 1), yd = Math.min(rows - 1, ty + 1), o = (ty * cols + tx) * ch;
        for (let c = 0; c < ch; c++) out[o + c] = (tmp[(yu * cols + tx) * ch + c] * kw[0] + tmp[o + c] * kw[1] + tmp[(yd * cols + tx) * ch + c] * kw[2]) / sum;
      }
      return out;
    }

    // static layer (shoreline, water shading), rebuilt only when the terrain is edited
    paintStatic() {
      const m = this.world.map, TS = this.TS, W = m.cols * TS, H = m.rows * TS, nz = this.noise;
      const cols = m.cols, rows = m.rows, n = cols * rows;
      // water depth in tiles: distance to land (two-pass chamfer)
      const dep = new Float32Array(n);
      for (let i = 0; i < n; i++) dep[i] = m.water[i] ? 99 : 0;
      for (let ty = 0; ty < rows; ty++) for (let tx = 0; tx < cols; tx++) {
        const i = ty * cols + tx; let v = dep[i];
        if (tx > 0) v = Math.min(v, dep[i - 1] + 1);
        if (ty > 0) v = Math.min(v, dep[i - cols] + 1);
        dep[i] = v;
      }
      for (let ty = rows - 1; ty >= 0; ty--) for (let tx = cols - 1; tx >= 0; tx--) {
        const i = ty * cols + tx; let v = dep[i];
        if (tx < cols - 1) v = Math.min(v, dep[i + 1] + 1);
        if (ty < rows - 1) v = Math.min(v, dep[i + cols] + 1);
        dep[i] = v;
      }
      const mb = this.blur1(Float32Array.from(m.water), cols, rows, [1, 4, 1], 6);
      const water = this.waterPix || (this.waterPix = new Uint8ClampedArray(W * H * 4));
      const wet = this.wetPix || (this.wetPix = new Uint8Array(W * H));
      const kind = this.kindPix || (this.kindPix = new Uint8Array(W * H));
      for (let py = 0; py < H; py++) {
        const v = (py + 0.5) / TS - 0.5, y0 = Math.max(0, Math.min(rows - 1, Math.floor(v))), y1 = Math.min(rows - 1, y0 + 1);
        const fy = Math.max(0, Math.min(1, v - y0));
        for (let px = 0; px < W; px++) {
          const u = (px + 0.5) / TS - 0.5, x0 = Math.max(0, Math.min(cols - 1, Math.floor(u))), x1 = Math.min(cols - 1, x0 + 1);
          const fx = Math.max(0, Math.min(1, u - x0));
          const i00 = y0 * cols + x0, i10 = y0 * cols + x1, i01 = y1 * cols + x0, i11 = y1 * cols + x1;
          const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
          const mk = mb[i00] * w00 + mb[i10] * w10 + mb[i01] * w01 + mb[i11] * w11;
          const j = py * W + px, k = nz[j] / 127;
          const e = mk - 0.4 - k * 0.09;
          if (e > 0) {
            kind[j] = 1; wet[j] = 0;
            const dp = dep[i00] * w00 + dep[i10] * w10 + dep[i01] * w01 + dep[i11] * w11;
            let t = Math.min(1, Math.max(0, (dp - 0.5) / 5)); t = Math.sqrt(t);
            let r = 104 + (26 - 104) * t, g = 168 + (82 - 168) * t, b = 186 + (138 - 186) * t;
            const br = 1 + k * 0.09;
            r *= br; g *= br; b *= br;
            if (k > 0.8) { r += 22; g += 24; b += 22; }
            if (e < 0.13) {
              const f = (1 - e / 0.13) * (0.5 + 0.3 * k);
              r += (232 - r) * f; g += (244 - g) * f; b += (244 - b) * f;
            }
            const o = j * 4;
            water[o] = r; water[o + 1] = g; water[o + 2] = b; water[o + 3] = 255;
          } else {
            kind[j] = 0;
            wet[j] = e > -0.12 ? Math.round((1 + e / 0.12) * 255) : 0;
          }
        }
      }
    }

    paintTerrain(rebuildStatic) {
      const m = this.world.map, c = this.tctx, TS = this.TS, W = m.cols * TS, H = m.rows * TS, cols = m.cols, rows = m.rows;
      if (rebuildStatic) this.paintStatic();
      const tc = this.tileColor && this.tileColor.length === cols * rows * 3 ? this.tileColor : (this.tileColor = new Float32Array(cols * rows * 3));
      for (let i = 0; i < cols * rows; i++) {
        const o = i * 3;
        if (m.water[i]) { tc[o] = 170; tc[o + 1] = 158; tc[o + 2] = 112; continue; }
        const g = m.grass[i], gt = Evo.grassTypes[m.grassType[i]], sh = m.forest[i] ? 0.66 : 1;
        tc[o] = (gt.dry[0] + (gt.lush[0] - gt.dry[0]) * g) * sh;
        tc[o + 1] = (gt.dry[1] + (gt.lush[1] - gt.dry[1]) * g) * sh;
        tc[o + 2] = (gt.dry[2] + (gt.lush[2] - gt.dry[2]) * g) * sh;
      }
      const tcb = this.blur1(tc, cols, rows, [1, 6, 1], 8, 3);
      const img = this.img && this.img.width === W && this.img.height === H ? this.img : (this.img = c.createImageData(W, H));
      const d = img.data, nz = this.noise, kind = this.kindPix, wet = this.wetPix, wp = this.waterPix;
      for (let py = 0; py < H; py++) {
        const v0 = (py + 0.5) / TS - 0.5;
        for (let px = 0; px < W; px++) {
          const j = py * W + px, o = j * 4;
          if (kind[j]) { d[o] = wp[o]; d[o + 1] = wp[o + 1]; d[o + 2] = wp[o + 2]; d[o + 3] = 255; continue; }
          const jn = nz[j < nz.length - 3 ? j + 3 : j - 3] * 0.0028;
          const u = (px + 0.5) / TS - 0.5 + nz[j] * 0.0028, x0 = Math.max(0, Math.min(cols - 1, Math.floor(u))), x1 = Math.min(cols - 1, x0 + 1);
          const fx = Math.max(0, Math.min(1, u - x0));
          const v = v0 + jn, y0 = Math.max(0, Math.min(rows - 1, Math.floor(v))), y1 = Math.min(rows - 1, y0 + 1);
          const fy = Math.max(0, Math.min(1, v - y0));
          const a = (y0 * cols + x0) * 3, b = (y0 * cols + x1) * 3, cc = (y1 * cols + x0) * 3, dd = (y1 * cols + x1) * 3;
          const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
          const k = nz[j] / 127, br = 1 + k * 0.22, wt = wet[j] * (1 / 255);
          const wm = 1 - wt * 0.35;
          d[o] = (tcb[a] * w00 + tcb[b] * w10 + tcb[cc] * w01 + tcb[dd] * w11) * br * wm;
          d[o + 1] = (tcb[a + 1] * w00 + tcb[b + 1] * w10 + tcb[cc + 1] * w01 + tcb[dd + 1] * w11) * br * wm * (1 + k * 0.05);
          d[o + 2] = (tcb[a + 2] * w00 + tcb[b + 2] * w10 + tcb[cc + 2] * w01 + tcb[dd + 2] * w11) * br * wm;
          d[o + 3] = 255;
        }
      }
      c.putImageData(img, 0, 0);
    }

    draw(view) {
      const world = this.world, m = world.map, ctx = this.ctx;
      view = view || {};
      if (this.mapCols !== m.cols || this.mapRows !== m.rows) this.mapGrew();
      if (view.interior) { this.interiorSlots = Evo.interior.draw(this, world, view.interior, view.selected); return; }
      if (this.seenTerrain !== m.terrainVersion || this.seenGrass !== m.grassVersion) {
        // grass changes slowly; redraw on terrain edits or every few grass updates
        const now = Date.now();
        if (this.seenTerrain !== m.terrainVersion || (m.grassVersion - this.seenGrass >= 4 && now - (this.lastPaint || 0) > 1200)) {
          this.lastPaint = now;
          this.paintTerrain(this.seenTerrain !== m.terrainVersion);
          this.seenTerrain = m.terrainVersion;
          this.seenGrass = m.grassVersion;
        }
      }
      const cam = this.cam, k = cam.zoom * this.dpr;
      this.zoom = cam.zoom;
      this.scale = k;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#0a0f14';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.setTransform(k, 0, 0, k, (this.cssW / 2 - cam.x * cam.zoom) * this.dpr, (this.cssH / 2 - cam.y * cam.zoom) * this.dpr);
      const hw = this.cssW / cam.zoom / 2 + 30, hh = this.cssH / cam.zoom / 2 + 30;
      this.vx0 = cam.x - hw; this.vx1 = cam.x + hw; this.vy0 = cam.y - hh; this.vy1 = cam.y + hh;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(this.terrain, 0, 0, m.w, m.h);

      this.drawFeatures(m);
      this.drawPlants(m);
      this.drawSteam(m, world.time);
      this.drawShelters(world);
      this.drawNests(world);
      this.drawCourse(world);
      this.drawBuildFx(world);
      this.drawZoo(world, view, false);

      const list = world.animals;
      for (let i = 0; i < list.length; i++) if (list[i].isEgg && !list[i].dead) this.drawEgg(list[i]);
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        if (a.dead || a.isEgg || a.stage === 'pouch' || Evo.homes.hidden(a)) continue;
        this.drawAnimal(a, a.carriedBy ? 0.9 : 1);
      }
      this.drawZoo(world, view, true);
      if (view.showVision) this.drawVision(list);

      // night overlay
      const dark = world.p.nightDarkness * (1 - world.daylight());
      if (dark > 0.01) {
        ctx.fillStyle = 'rgba(6,12,38,' + dark.toFixed(3) + ')';
        ctx.fillRect(0, 0, m.w, m.h);
      }

      this.drawEnv(world);
      if (view.highlight && view.highlight.size) this.drawHighlight(list, view.highlight);
      if (view.homeSel && !view.homeSel.gone) this.markHome(view.homeSel, Evo.interior.NAMES[view.homeSel.kind] || view.homeSel.kind, null);

      const ps = view.plantSel;
      if (ps && !ps.dead) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5 / this.zoom;
        ctx.setLineDash([4 / this.zoom, 3 / this.zoom]);
        ctx.beginPath(); ctx.arc(ps.x, ps.y, Math.max(ps.sp.radius, 4.5 / this.zoom) + 4 / this.zoom, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
      }
      const sel = view.selected;
      if (sel && !sel.dead) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5 / this.zoom;
        ctx.setLineDash([4 / this.zoom, 3 / this.zoom]);
        ctx.beginPath();
        ctx.arc(sel.x, sel.y, Math.max(sel.r, 4.5 / this.zoom) + 6 / this.zoom, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 1 / this.zoom;
        ctx.beginPath();
        ctx.arc(sel.x, sel.y, sel.vis, 0, TAU);
        ctx.stroke();
        if (sel.shelter && !sel.shelter.gone) this.drawHomeMark(sel);
      }
      this.drawSky(world);
    }

    // season tint, burnt ground, fires, poison drops and event pings (world space)
    drawEnv(world) {
      const env = world.env, ctx = this.ctx, m = world.map;
      if (!env) return;
      const S = Evo.seasons;
      if (world.p.seasonal) {
        const ph = S.clock(world).phase, t = this._tint || (this._tint = [0, 1, 2, 3].map(i => S.SEASONS.map(s => s.tint[i])));
        const a = S.interp(t[3], ph);
        if (a > 0.005) { ctx.fillStyle = 'rgba(' + Math.round(S.interp(t[0], ph)) + ',' + Math.round(S.interp(t[1], ph)) + ',' + Math.round(S.interp(t[2], ph)) + ',' + a.toFixed(3) + ')'; ctx.fillRect(0, 0, m.w, m.h); }
      }
      const tm = world.time, z = this.zoom;
      for (const f of env.fires) {
        if (f.out) {
          const al = 0.32 * (1 - f.out / 120);
          if (al > 0) { ctx.fillStyle = 'rgba(25,18,12,' + al.toFixed(3) + ')'; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, TAU); ctx.fill(); }
          continue;
        }
        const g = ctx.createRadialGradient(f.x, f.y, f.r * 0.5, f.x, f.y, f.r);
        g.addColorStop(0, 'rgba(30,20,12,0.35)'); g.addColorStop(0.85, 'rgba(255,110,20,0.28)'); g.addColorStop(1, 'rgba(255,200,60,0.5)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, TAU); ctx.fill();
        for (let i = 0; i < 26; i++) {
          const an = i * 2.399 + tm * 0.4, rr = f.r * (0.7 + 0.3 * Math.sin(tm * 6 + i * 1.7)), fl = 3 + 3 * Math.abs(Math.sin(tm * 9 + i));
          ctx.fillStyle = i % 3 ? 'rgba(255,140,30,0.8)' : 'rgba(255,220,80,0.85)';
          ctx.beginPath(); ctx.arc(f.x + Math.cos(an) * rr, f.y + Math.sin(an) * rr, fl, 0, TAU); ctx.fill();
        }
      }
      for (const p of env.poison) {
        const k = Math.max(0, 1 - Math.max(0, p.t - p.dur) / 20);
        ctx.fillStyle = 'rgba(190,210,60,' + (0.10 * k).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(210,230,70,' + (0.5 * k).toFixed(3) + ')'; ctx.lineWidth = 1.5 / z; ctx.setLineDash([8 / z, 6 / z]); ctx.stroke(); ctx.setLineDash([]);
      }
      if (env.traps) for (const t of env.traps) {
        const full = t.left > 0, s = 5 / Math.sqrt(z) + 3;
        ctx.fillStyle = t.kind === 'trap' ? '#3a3f45' : '#c8b43a';
        ctx.fillRect(t.x - s / 2, t.y - s / 2, s, s);
        ctx.lineWidth = 1.4 / z; ctx.strokeStyle = full ? '#8fd18f' : '#ff6b5a';
        ctx.strokeRect(t.x - s / 2, t.y - s / 2, s, s);
        if (t.kind === 'bait') { ctx.fillStyle = '#5a4a10'; ctx.beginPath(); ctx.arc(t.x, t.y, s * 0.2, 0, TAU); ctx.fill(); }
        else { ctx.strokeStyle = '#d6dde4'; ctx.beginPath(); ctx.moveTo(t.x - s * 0.3, t.y); ctx.lineTo(t.x + s * 0.3, t.y); ctx.stroke(); }
      }
      if (env.ranger) {
        const r = env.ranger, s = 4 / Math.sqrt(z) + 2;
        // a person seen from above, facing the way they walk: backpack, green uniform shoulders and sleeves, hands, head, wide-brim hat
        ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.face || 0); const u = s * 1.15;
        ctx.lineWidth = 1 / z; ctx.strokeStyle = '#1e3a1f';
        ctx.fillStyle = '#7a5a32'; ctx.fillRect(-u * 0.95, -u * 0.5, u * 0.55, u); ctx.strokeRect(-u * 0.95, -u * 0.5, u * 0.55, u);
        ctx.fillStyle = '#3d6b3a'; ctx.beginPath(); ctx.ellipse(0, 0, u * 0.55, u * 1.0, 0, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#2f5a30'; ctx.beginPath(); ctx.arc(u * 0.45, -u * 0.95, u * 0.28, 0, TAU); ctx.arc(u * 0.45, u * 0.95, u * 0.28, 0, TAU); ctx.fill();
        ctx.fillStyle = '#e0b088'; ctx.beginPath(); ctx.arc(u * 0.8, -u * 0.95, u * 0.17, 0, TAU); ctx.arc(u * 0.8, u * 0.95, u * 0.17, 0, TAU); ctx.fill();
        ctx.fillStyle = '#e0b088'; ctx.beginPath(); ctx.arc(u * 0.1, 0, u * 0.45, 0, TAU); ctx.fill();
        ctx.fillStyle = '#b8a468'; ctx.beginPath(); ctx.arc(u * 0.1, 0, u * 0.85, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#8a7a44'; ctx.beginPath(); ctx.arc(u * 0.1, 0, u * 0.45, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#4a3a1a'; ctx.beginPath(); ctx.arc(u * 0.1, 0, u * 0.5, 0, TAU); ctx.stroke();
        ctx.restore();
      }
      for (const p of env.pings) {
        const k = p.t / p.life, col = p.kind === 'bad' ? '255,90,70' : p.kind === 'good' ? '120,230,140' : p.kind === 'warn' ? '255,200,80' : '200,220,255';
        ctx.strokeStyle = 'rgba(' + col + ',' + (1 - k).toFixed(3) + ')'; ctx.lineWidth = 2.5 / z;
        ctx.beginPath(); ctx.arc(p.x, p.y, 12 + (k * 3 % 1) * 40, 0, TAU); ctx.stroke();
      }
    }

    // rain, snow, fog, lightning and a grey cast (screen space)
    drawSky(world) {
      const env = world.env, ctx = this.ctx;
      if (!env || !world.p.seasonal) return;
      const fx = world.fx, k = fx.wk, kind = fx.weather, W = this.cssW * this.dpr, H = this.cssH * this.dpr, t = world.time, d = this.dpr;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (kind === 'rain' || kind === 'storm') {
        ctx.fillStyle = 'rgba(40,55,80,' + ((kind === 'storm' ? 0.22 : 0.12) * k).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H);
        const n = Math.round((kind === 'storm' ? 260 : 150) * k), sp = kind === 'storm' ? 1.9 : 1.3, len = (kind === 'storm' ? 16 : 11) * d;
        ctx.strokeStyle = 'rgba(190,210,240,0.45)'; ctx.lineWidth = d; ctx.beginPath();
        for (let i = 0; i < n; i++) {
          const x = ((i * 0.618034) % 1) * W, y = ((i * 0.381966 + t * sp) % 1) * H;
          ctx.moveTo(x, y); ctx.lineTo(x - len * 0.25, y + len);
        }
        ctx.stroke();
      } else if (kind === 'snow') {
        ctx.fillStyle = 'rgba(220,232,255,' + (0.1 * k).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        const n = Math.round(110 * k);
        for (let i = 0; i < n; i++) {
          const x = (((i * 0.618034) % 1) * W + Math.sin(t * 0.8 + i) * 18 * d + W) % W, y = ((i * 0.381966 + t * 0.12) % 1) * H;
          ctx.beginPath(); ctx.arc(x, y, (1 + (i % 3) * 0.7) * d, 0, TAU); ctx.fill();
        }
      } else if (kind === 'fog') {
        ctx.fillStyle = 'rgba(225,230,235,' + (0.32 * k).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H);
      } else if (kind === 'heat') {
        ctx.fillStyle = 'rgba(255,170,60,' + (0.07 * k).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H);
      } else if (kind === 'drought') {
        ctx.fillStyle = 'rgba(200,150,70,' + (0.1 * k).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H);
      }
      if (env.flash > 0.02) { ctx.fillStyle = 'rgba(235,240,255,' + (env.flash * 0.55).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
    }
    // the selected animal's home: a pulsing ring, a label and a dashed line to it
    drawHomeMark(a) { this.markHome(a.shelter, a.sp.name + "'s " + a.shelter.kind, a); }

    markHome(s, txt, a) {
      const ctx = this.ctx, z = this.zoom, pulse = 0.5 + 0.5 * Math.sin(Date.now() / 260);
      const R = Math.max(14 / z, 9) + pulse * 3 / z;
      ctx.strokeStyle = 'rgba(255,214,90,0.7)'; ctx.lineWidth = 1.2 / z;
      if (a) {
        ctx.setLineDash([5 / z, 4 / z]);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(s.x, s.y); ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.strokeStyle = '#ffd65a'; ctx.lineWidth = 2.2 / z;
      ctx.beginPath(); ctx.arc(s.x, s.y, R, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(255,214,90,' + (0.12 + 0.12 * pulse).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(s.x, s.y, R, 0, TAU); ctx.fill();
      ctx.font = (11 / z) + 'px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillText(txt, s.x + 0.6 / z, s.y - R - 4 / z + 0.6 / z);
      ctx.fillStyle = '#ffe9a8'; ctx.fillText(txt, s.x, s.y - R - 4 / z);
    }

    // pulsing rings round every animal of the searched species (kept a readable size when zoomed out)
    drawHighlight(list, ids) {
      const ctx = this.ctx, z = this.zoom, pulse = 0.5 + 0.5 * Math.sin(Date.now() / 220);
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        if (a.dead || a.isEgg || !ids.has(a.sp.id) || Evo.homes.hidden(a)) continue;
        if (a.x < this.vx0 || a.x > this.vx1 || a.y < this.vy0 || a.y > this.vy1) continue;
        const r = Math.max(a.r, 3 / z) + (6 + 3 * pulse) / z;
        ctx.lineWidth = 3.5 / z; ctx.strokeStyle = 'rgba(0,0,0,0.65)';
        ctx.beginPath(); ctx.arc(a.x, a.y, r, 0, TAU); ctx.stroke();
        ctx.lineWidth = 2 / z; ctx.strokeStyle = '#ffe14d';
        ctx.beginPath(); ctx.arc(a.x, a.y, r, 0, TAU); ctx.stroke();
      }
    }

    // zoo enclosures: fence lines round each enclosure (joined plots share one fence); unowned plots are shaded
    // (with a price tag while buying or expanding)
    drawZoo(world, view, over) {
      const eco = world.eco;
      if (!eco || !eco.started || !eco.plots.length) return;
      const ctx = this.ctx, Z = Evo.economy, z = this.zoom, cols = Z.plotCols(world), rows = Z.plotRows(world), F = Z.FENCE;
      const encAt = {};
      eco.plots.forEach((p, i) => { encAt[p] = eco.enc[i]; });
      if (!over) {
        const lw = Math.max(2.4, 1.8 / z);
        const sides = [];
        for (const idx of eco.plots) {
          const r = Z.plotRect(world, idx);
          if (r.x1 < this.vx0 || r.x0 > this.vx1 || r.y1 < this.vy0 || r.y0 > this.vy1) continue;
          const cx = idx % cols, id = encAt[idx];
          const same = (dx, dy) => { const nx = cx + dx; return nx >= 0 && nx < cols && encAt[idx + dy * cols + dx] === id; };
          const l = r.x0 + F / 2, t = r.y0 + F / 2, rt = r.x1 - F / 2, b = r.y1 - F / 2;
          // a fence runs along every edge that does not touch the same enclosure (and stretches to meet the corners)
          if (!same(0, -1)) sides.push([l, t, rt, t]);
          if (!same(0, 1)) sides.push([l, b, rt, b]);
          if (!same(-1, 0)) sides.push([l, t, l, b]);
          if (!same(1, 0)) sides.push([rt, t, rt, b]);
        }
        ctx.setLineDash([]); ctx.lineWidth = lw; ctx.strokeStyle = '#6b4a2b'; ctx.lineCap = 'square';
        ctx.beginPath();
        for (const s of sides) { ctx.moveTo(s[0], s[1]); ctx.lineTo(s[2], s[3]); }
        ctx.stroke();
        ctx.lineWidth = lw * 0.55; ctx.strokeStyle = '#c9a36b'; ctx.lineCap = 'butt';
        ctx.setLineDash([lw * 1.2, lw * 3.2]);
        ctx.beginPath();
        for (const s of sides) { ctx.moveTo(s[0], s[1]); ctx.lineTo(s[2], s[3]); }
        ctx.stroke();
        ctx.setLineDash([]); ctx.lineCap = 'butt';
        return;
      }
      const buying = !!view.plotMode, expanding = view.expandSel != null && view.expandSel >= 0, picking = !!view.expandMode;
      const encPrice = Z.enclosurePrice(world), expPrice = expanding ? Z.expandPrice(world, view.expandSel) : 0;
      const hover = view.hover ? Z.plotIndexAt(world, view.hover.x, view.hover.y) : -1;
      const label = (r, text) => {
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = 'bold ' + Math.max(16, 15 / z) + 'px sans-serif';
        ctx.fillText(text, (r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2);
      };
      for (let idx = 0; idx < cols * rows; idx++) {
        const r = Z.plotRect(world, idx);
        if (r.x1 < this.vx0 || r.x0 > this.vx1 || r.y1 < this.vy0 || r.y0 > this.vy1) continue;
        const w = r.x1 - r.x0, h = r.y1 - r.y0;
        if (encAt[idx] !== undefined) {
          if (picking) {
            const sel = expanding && encAt[idx] === view.expandSel;
            ctx.fillStyle = sel ? 'rgba(255,215,90,0.20)' : (idx === hover ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0)');
            ctx.fillRect(r.x0, r.y0, w, h);
          }
          continue;
        }
        if (picking) {
          const ok = expanding && Z.canExpandInto(world, view.expandSel, idx), hot = ok && idx === hover, can = eco.money >= expPrice;
          ctx.fillStyle = ok ? (hot ? (can ? 'rgba(80,220,120,0.34)' : 'rgba(230,90,80,0.34)') : 'rgba(80,220,120,0.14)') : 'rgba(0,0,0,0.30)';
          ctx.fillRect(r.x0, r.y0, w, h);
          if (ok) {
            ctx.lineWidth = Math.max(1, 1.2 / z); ctx.strokeStyle = hot ? '#fff' : 'rgba(255,255,255,0.5)';
            ctx.setLineDash([8 / z, 6 / z]); ctx.strokeRect(r.x0 + 3, r.y0 + 3, w - 6, h - 6); ctx.setLineDash([]);
            label(r, '+ $' + expPrice);
          }
          continue;
        }
        const hot = buying && idx === hover, can = eco.money >= encPrice;
        ctx.fillStyle = hot ? (can ? 'rgba(80,220,120,0.28)' : 'rgba(230,90,80,0.28)') : (buying ? 'rgba(0,0,0,0.32)' : 'rgba(0,0,0,0.16)');
        ctx.fillRect(r.x0, r.y0, w, h);
        if (buying) {
          ctx.lineWidth = Math.max(1, 1.2 / z); ctx.strokeStyle = hot ? '#fff' : 'rgba(255,255,255,0.35)';
          ctx.setLineDash([8 / z, 6 / z]); ctx.strokeRect(r.x0 + 3, r.y0 + 3, w - 6, h - 6); ctx.setLineDash([]);
          label(r, '$' + encPrice);
        }
      }
    }

    drawPlants(m) {
      const ctx = this.ctx;
      for (const v of m.plants) {
        if (v.x < this.vx0 || v.x > this.vx1 || v.y < this.vy0 || v.y > this.vy1) continue;
        const sp = v.sp, R = sp.radius, x = v.x, y = v.y;
        switch (sp.shape) {
          case 'tree':
            ctx.fillStyle = shade(sp.color, -18);
            ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
            ctx.fillStyle = sp.color;
            ctx.beginPath(); ctx.arc(x - R * 0.2, y - R * 0.2, R * 0.72, 0, TAU); ctx.fill();
            ctx.fillStyle = shade(sp.color, 22);
            ctx.beginPath(); ctx.arc(x - R * 0.35, y - R * 0.35, R * 0.36, 0, TAU); ctx.fill();
            break;
          case 'conifer':
            ctx.fillStyle = shade(sp.color, -22);
            ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
            ctx.fillStyle = sp.color;
            ctx.beginPath(); ctx.arc(x, y, R * 0.74, 0, TAU); ctx.fill();
            ctx.fillStyle = shade(sp.color, 26);
            ctx.beginPath(); ctx.moveTo(x, y - R * 0.55); ctx.lineTo(x + R * 0.42, y + R * 0.3); ctx.lineTo(x - R * 0.42, y + R * 0.3); ctx.closePath(); ctx.fill();
            break;
          case 'palm':
            ctx.strokeStyle = sp.color; ctx.lineWidth = Math.max(1.4, R * 0.26); ctx.lineCap = 'round';
            ctx.beginPath();
            for (let k = 0; k < 9; k++) { const a = k * TAU / 9 + v.id; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * R * 1.15, y + Math.sin(a) * R * 1.15); }
            ctx.stroke();
            ctx.lineCap = 'butt';
            ctx.fillStyle = shade(sp.color, -40);
            ctx.beginPath(); ctx.arc(x, y, R * 0.25, 0, TAU); ctx.fill();
            break;
          case 'shrub':
            ctx.fillStyle = shade(sp.color, -15);
            ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
            ctx.fillStyle = sp.color;
            ctx.beginPath(); ctx.arc(x - R * 0.35, y - R * 0.2, R * 0.6, 0, TAU); ctx.arc(x + R * 0.3, y + R * 0.1, R * 0.55, 0, TAU); ctx.fill();
            break;
          case 'fern':
            ctx.strokeStyle = sp.color; ctx.lineWidth = Math.max(1.4, R * 0.3); ctx.lineCap = 'round';
            ctx.beginPath();
            for (let k = 0; k < 7; k++) { const a = k * TAU / 7 + v.id; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); }
            ctx.stroke();
            ctx.lineCap = 'butt';
            ctx.fillStyle = shade(sp.color, -30);
            ctx.beginPath(); ctx.arc(x, y, R * 0.28, 0, TAU); ctx.fill();
            break;
          case 'flower': {
            ctx.strokeStyle = sp.color; ctx.lineWidth = Math.max(1.2, R * 0.22); ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(x - R * 0.9, y + R * 0.9); ctx.quadraticCurveTo(x - R * 0.7, y + R * 0.2, x, y + R * 0.4); ctx.moveTo(x + R * 0.9, y + R * 0.9); ctx.quadraticCurveTo(x + R * 0.7, y + R * 0.2, x, y + R * 0.4); ctx.stroke();
            ctx.lineCap = 'butt';
            ctx.fillStyle = sp.fruitColor;
            for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + v.id; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * R * 0.55, y - R * 0.1 + Math.sin(a) * R * 0.55, R * 0.4, R * 0.24, a, 0, TAU); ctx.fill(); }
            ctx.fillStyle = '#e8b82a'; ctx.beginPath(); ctx.arc(x, y - R * 0.1, R * 0.3, 0, TAU); ctx.fill();
            continue;
          }
          case 'puffball': {
            const k = 0.6 + 0.4 * Math.min(1, v.fruit / sp.maxFruit), q = R * k;
            ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(x, y + q * 0.75, q * 0.9, q * 0.3, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = sp.color; ctx.beginPath(); ctx.arc(x, y, q, 0, TAU); ctx.fill();
            ctx.fillStyle = sp.fruitColor; ctx.beginPath(); ctx.arc(x - q * 0.3, y - q * 0.3, q * 0.5, 0, TAU); ctx.fill();
            ctx.fillStyle = shade(sp.color, -25);
            for (const [dx, dy] of [[0.35, 0.2], [-0.1, 0.5], [0.5, -0.3], [-0.5, 0.15]]) { ctx.beginPath(); ctx.arc(x + dx * q, y + dy * q, q * 0.09, 0, TAU); ctx.fill(); }
            continue;
          }
          case 'bracket': { // shelves stacked up a trunk
            const k = 0.6 + 0.4 * Math.min(1, v.fruit / sp.maxFruit);
            ctx.fillStyle = 'rgba(40,28,18,0.45)'; ctx.fillRect(x - R * 0.2, y - R * 0.7, R * 0.4, R * 1.5);
            for (let q = 0; q < 3; q++) {
              const sy = y - R * 0.45 + q * R * 0.5, sw = R * (0.95 - q * 0.12) * k;
              ctx.fillStyle = q % 2 ? shade(sp.color, 18) : sp.color;
              ctx.beginPath(); ctx.ellipse(x + (q - 1) * R * 0.18, sy, sw, sw * 0.42, 0, Math.PI, 0); ctx.fill();
              ctx.fillStyle = sp.fruitColor; ctx.fillRect(x + (q - 1) * R * 0.18 - sw, sy - 0.5, sw * 2, 1);
            }
            continue;
          }
          case 'jelly': { // wobbly translucent ear-shaped blob
            const k = 0.6 + 0.4 * Math.min(1, v.fruit / sp.maxFruit);
            ctx.fillStyle = sp.color; ctx.globalAlpha *= 0.9;
            ctx.beginPath();
            for (let q = 0; q <= 12; q++) { const a = q * TAU / 12, rr = R * k * (0.8 + 0.28 * Math.sin(a * 3 + v.id)); const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.7; if (q) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
            ctx.closePath(); ctx.fill();
            ctx.fillStyle = sp.fruitColor; ctx.beginPath(); ctx.ellipse(x - R * 0.15, y - R * 0.1, R * 0.4 * k, R * 0.22 * k, 0.5, 0, TAU); ctx.fill();
            ctx.globalAlpha = 1;
            continue;
          }
          case 'coral': { // branching fingers
            const k = 0.6 + 0.4 * Math.min(1, v.fruit / sp.maxFruit);
            ctx.strokeStyle = sp.color; ctx.lineWidth = Math.max(1, R * 0.22); ctx.lineCap = 'round';
            ctx.beginPath();
            for (let q = 0; q < 4; q++) {
              const a = -Math.PI / 2 + (q - 1.5) * 0.45, ex = x + Math.cos(a) * R * 1.0 * k, ey = y + R * 0.5 + Math.sin(a) * R * 1.3 * k;
              ctx.moveTo(x, y + R * 0.6); ctx.lineTo(ex, ey);
              ctx.moveTo(ex, ey); ctx.lineTo(ex - R * 0.25, ey - R * 0.35 * k); ctx.moveTo(ex, ey); ctx.lineTo(ex + R * 0.25, ey - R * 0.35 * k);
            }
            ctx.stroke(); ctx.lineCap = 'butt';
            ctx.fillStyle = sp.fruitColor;
            ctx.beginPath(); ctx.arc(x, y - R * 0.6 * k, R * 0.14, 0, TAU); ctx.fill();
            continue;
          }
          case 'cup': { // little open cup with eggs or a bright rim
            const k = 0.6 + 0.4 * Math.min(1, v.fruit / sp.maxFruit);
            ctx.fillStyle = sp.color; ctx.beginPath(); ctx.ellipse(x, y + R * 0.1, R * 0.8 * k, R * 0.6 * k, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = sp.fruitColor; ctx.beginPath(); ctx.ellipse(x, y - R * 0.05, R * 0.62 * k, R * 0.3 * k, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = shade(sp.color, -30); for (let q = 0; q < 3; q++) { ctx.beginPath(); ctx.arc(x + (q - 1) * R * 0.28 * k, y - R * 0.05, R * 0.11, 0, TAU); ctx.fill(); }
            continue;
          }
          case 'star': { // red star arms around a stalk
            const k = 0.6 + 0.4 * Math.min(1, v.fruit / sp.maxFruit);
            ctx.fillStyle = sp.fruitColor; ctx.fillRect(x - R * 0.14, y - R * 0.5 * k, R * 0.28, R * 1.1 * k);
            ctx.strokeStyle = sp.color; ctx.lineWidth = Math.max(1, R * 0.2); ctx.lineCap = 'round'; ctx.beginPath();
            for (let q = 0; q < 6; q++) { const a = q * TAU / 6 + 0.3; ctx.moveTo(x, y - R * 0.5 * k); ctx.lineTo(x + Math.cos(a) * R * 1.1 * k, y - R * 0.5 * k + Math.sin(a) * R * 0.7 * k); }
            ctx.stroke(); ctx.lineCap = 'butt';
            continue;
          }
          case 'mushroom': {
            const k = 0.55 + 0.45 * Math.min(1, v.fruit / sp.maxFruit);
            ctx.fillStyle = '#efe8d4';
            ctx.fillRect(x - R * 0.18 * k, y - R * 0.1 * k, R * 0.36 * k, R * 0.9 * k);
            ctx.fillStyle = sp.color;
            ctx.beginPath(); ctx.ellipse(x, y - R * 0.1 * k, R * 0.8 * k, R * 0.55 * k, 0, Math.PI, 0); ctx.fill();
            ctx.fillStyle = sp.fruitColor;
            ctx.beginPath(); ctx.arc(x - R * 0.3 * k, y - R * 0.35 * k, R * 0.13 * k, 0, TAU); ctx.arc(x + R * 0.25 * k, y - R * 0.3 * k, R * 0.1 * k, 0, TAU); ctx.fill();
            continue;
          }
          case 'flax':
            ctx.strokeStyle = sp.color; ctx.lineWidth = Math.max(1.2, R * 0.2); ctx.lineCap = 'round';
            ctx.beginPath();
            for (let k = 0; k < 6; k++) { const a = -2.6 + k * 0.42 + (v.id % 5) * 0.1; ctx.moveTo(x, y + R * 0.4); ctx.lineTo(x + Math.cos(a) * R * 1.15, y + R * 0.4 + Math.sin(a) * R * 1.15); }
            ctx.stroke();
            ctx.lineCap = 'butt';
            break;
          default: // vine
            ctx.fillStyle = sp.color;
            ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
            ctx.fillStyle = shade(sp.color, 22);
            ctx.beginPath(); ctx.arc(x - 2, y - 2, R * 0.64, 0, TAU); ctx.fill();
        }
        const ripe = v.fruit / sp.maxFruit;
        if (sp.mushroom || sp.shape === 'puffball') continue;
        if (sp.carnivore) { this.drawTrap(v, x, y, R); continue; }
        const leafy = sp.food === 'foliage';
        const eats = leafy ? 0 : Math.min(sp.maxFruit, Math.floor(v.fruit));
        // leaves: fresh ones for leaf-eaters, a few always-green ones on other plants
        const nLeaf = leafy ? Math.min(sp.maxFruit, Math.floor(v.fruit)) : 3;
        ctx.fillStyle = shade(sp.color, 38);
        for (let k = 0; k < nLeaf; k++) {
          const a = k * 1.7 + v.id;
          ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * R * 0.6, y + Math.sin(a) * R * 0.6, 2.8, 1.3, a, 0, TAU); ctx.fill();
        }
        // flowers: fruit and seed plants bloom until ripe; leafy plants with a flower colour bloom too
        const blooms = leafy ? (FLOWER_COL[sp.id] ? 2 : 0) : (ripe < 0.9 ? Math.max(1, Math.round(sp.maxFruit * (0.9 - ripe))) : 0);
        for (let k = 0; k < blooms; k++) {
          const a = k * 1.7 + v.id + 0.8, fx = x + Math.cos(a) * R * 0.75, fy = y + Math.sin(a) * R * 0.75;
          ctx.fillStyle = FLOWER_COL[sp.id] || '#f6efe2';
          for (let q = 0; q < 5; q++) { const pa = q * TAU / 5 + v.id; ctx.beginPath(); ctx.ellipse(fx + Math.cos(pa) * 1.8, fy + Math.sin(pa) * 1.8, 1.7, 1.1, pa, 0, TAU); ctx.fill(); }
          ctx.fillStyle = '#e8a82a'; ctx.beginPath(); ctx.arc(fx, fy, 1, 0, TAU); ctx.fill();
        }
        // fruit or seeds
        for (let k = 0; k < eats; k++) {
          const a = k * 1.7 + v.id, fx = x + Math.cos(a) * R * 0.5, fy = y + Math.sin(a) * R * 0.5;
          if (sp.food === 'seed') {
            ctx.fillStyle = sp.fruitColor; ctx.beginPath(); ctx.ellipse(fx, fy, 2.6, 1.3, a, 0, TAU); ctx.fill();
            ctx.fillStyle = shade(sp.fruitColor, -40); ctx.beginPath(); ctx.arc(fx - Math.cos(a) * 2, fy - Math.sin(a) * 2, 0.7, 0, TAU); ctx.fill();
          } else {
            ctx.fillStyle = sp.fruitColor; ctx.beginPath(); ctx.arc(fx, fy, 2.3, 0, TAU); ctx.fill();
            ctx.fillStyle = shade(sp.fruitColor, -35); ctx.beginPath(); ctx.arc(fx + 0.6, fy + 0.7, 1.3, 0, TAU); ctx.fill();
            ctx.fillStyle = sp.fruitColor; ctx.beginPath(); ctx.arc(fx - 0.2, fy - 0.2, 1.8, 0, TAU); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.arc(fx - 0.8, fy - 0.9, 0.6, 0, TAU); ctx.fill();
            ctx.fillStyle = '#4a7a32'; ctx.fillRect(fx - 0.4, fy - 3.2, 0.8, 1.3);
          }
        }
      }
    }

    drawTrap(v, x, y, R) {
      const ctx = this.ctx, sp = v.sp, shut = v.digest > 0;
      if (sp.shape === 'sundew') { // flat rosette with sticky red tentacles tipped by a dew drop
        ctx.fillStyle = shade(sp.color, -25); ctx.beginPath(); ctx.arc(x, y, R * 0.8, 0, TAU); ctx.fill();
        for (let k = 0; k < 9; k++) {
          const a = k * TAU / 9 + v.id, r1 = R * (shut ? 0.3 : 0.9);
          ctx.strokeStyle = sp.color; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); ctx.stroke();
          ctx.fillStyle = shut ? '#8a3a2a' : 'rgba(255,230,230,0.95)'; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r1, y + Math.sin(a) * r1, 1, 0, TAU); ctx.fill();
        }
      } else if (sp.shape === 'pitcher') { // tall green tube with a red rim and lid
        ctx.fillStyle = sp.color; ctx.beginPath(); ctx.ellipse(x, y, R * 0.55, R * 0.95, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = shade(sp.color, 25); ctx.beginPath(); ctx.ellipse(x - 1, y, R * 0.2, R * 0.7, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = sp.fruitColor; ctx.beginPath(); ctx.ellipse(x, y - R * 0.8, R * 0.6, R * 0.25, 0, 0, TAU); ctx.fill();
        if (!shut) { ctx.fillStyle = '#1a2a14'; ctx.beginPath(); ctx.ellipse(x, y - R * 0.8, R * 0.38, R * 0.13, 0, 0, TAU); ctx.fill(); }
        else { ctx.fillStyle = shade(sp.color, -30); ctx.beginPath(); ctx.ellipse(x, y - R * 0.8, R * 0.5, R * 0.2, 0, 0, TAU); ctx.fill(); }
      } else { // flytrap: two toothed jaws, closed while digesting
        const open = shut ? 0.1 : 0.7;
        for (const sd of [-1, 1]) {
          ctx.fillStyle = shut ? shade(sp.color, -20) : sp.color;
          ctx.beginPath(); ctx.ellipse(x + sd * R * 0.45 * open, y, R * 0.55, R * 0.9, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = sp.fruitColor; ctx.beginPath(); ctx.ellipse(x + sd * R * 0.35 * open, y, R * 0.3, R * 0.55, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = '#e8f0d0'; for (let t = -2; t <= 2; t++) ctx.fillRect(x + sd * R * 0.9 * open - 0.4, y + t * R * 0.3, 0.8, 1.2);
        }
      }
    }

    // permanent homes, one drawing per kind
    drawShelters(world) {
      const ctx = this.ctx;
      for (const s of world.shelters) {
        const x = s.x, y = s.y;
        if (x < this.vx0 || x > this.vx1 || y < this.vy0 || y > this.vy1) continue;
        const prog = Evo.homes.built(s) ? 1 : s.progress;
        // sized to fit the animals that live in it (the shapes are drawn for a body radius of about 4.5)
        if (s.fit === undefined || s.style === undefined) { s.fit = 0; s.style = ''; for (const id of s.members) { const o = world.get(id); if (o) { s.fit = Math.max(s.fit, Evo.homes.fitOf(o)); s.style = s.style || NEST_STYLE[o.sp.group] || ''; } } s.fit = s.fit || 4.5; }
        const fit = Math.max(0.4, Math.min(3.2, (s.fit || 4.5) / 4.5));
        if (prog >= 1) {
          ctx.save(); ctx.translate(x, y); ctx.scale(fit, fit); ctx.translate(-x, -y);
          this.shelterShape(s);
          ctx.restore();
          continue;
        }
        // under construction: the finished shape grows and firms up as the work goes on
        const k = (0.45 + 0.55 * prog) * fit;
        ctx.save();
        ctx.globalAlpha = 0.3 + 0.7 * prog;
        ctx.translate(x, y); ctx.scale(k, k); ctx.translate(-x, -y);
        this.shelterShape(s);
        ctx.restore();
        const ring = 7 + 4 * fit;
        ctx.strokeStyle = 'rgba(255,240,170,0.9)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(x, y, ring, -Math.PI / 2, -Math.PI / 2 + TAU * prog); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 0.8;
        ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.arc(x, y, ring, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      }
    }

    shelterShape(s) {
      const ctx = this.ctx, x = s.x, y = s.y;
      {
        switch (s.kind) {
          case 'burrow':
            ctx.fillStyle = '#6e5238';
            ctx.beginPath(); ctx.ellipse(x, y + 1, 8, 5.5, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = '#1d140c';
            ctx.beginPath(); ctx.ellipse(x, y, 4.5, 3, 0, 0, TAU); ctx.fill();
            break;
          case 'warren':
            ctx.fillStyle = '#7a5e42';
            ctx.beginPath(); ctx.ellipse(x, y, 13, 8.5, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = '#1d140c';
            for (let k = 0; k < 3; k++) {
              const a = k * 2.1 + s.id;
              ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * 6, y + Math.sin(a) * 3.5, 3.2, 2.2, 0, 0, TAU); ctx.fill();
            }
            break;
          case 'form':
            ctx.fillStyle = 'rgba(190,170,110,0.75)';
            ctx.beginPath(); ctx.ellipse(x, y, 8, 5, 0.4, 0, TAU); ctx.fill();
            ctx.strokeStyle = 'rgba(120,100,60,0.8)'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.ellipse(x, y, 8, 5, 0.4, 0, TAU); ctx.stroke();
            break;
          case 'hollow':
            ctx.fillStyle = '#5a4430';
            ctx.beginPath(); ctx.arc(x, y, 5, 0, TAU); ctx.fill();
            ctx.fillStyle = '#120c06';
            ctx.beginPath(); ctx.ellipse(x, y, 2.4, 3.2, 0, 0, TAU); ctx.fill();
            break;
          case 'den':
            ctx.fillStyle = '#7b7468';
            ctx.beginPath(); ctx.arc(x - 3, y + 1, 4.5, 0, TAU); ctx.arc(x + 4, y + 1, 4, 0, TAU); ctx.fill();
            ctx.fillStyle = '#1b1510';
            ctx.beginPath(); ctx.arc(x, y + 2, 3.6, Math.PI, 0); ctx.fill();
            break;
          case 'nest':
          case 'treenest': {
            const st = s.style;
            if (s.kind === 'treenest') { ctx.strokeStyle = '#5a4430'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 8, y + 3); ctx.lineTo(x + 8, y + 3); ctx.stroke(); }
            if (st === 'cup') { // small woven cup with blue eggs
              ctx.fillStyle = '#8a7048'; ctx.beginPath(); ctx.ellipse(x, y, 5.5, 4.2, 0, 0, TAU); ctx.fill();
              ctx.fillStyle = '#4a3a22'; ctx.beginPath(); ctx.ellipse(x, y - 0.5, 3.6, 2.6, 0, 0, TAU); ctx.fill();
              ctx.fillStyle = '#9ad0d8'; ctx.beginPath(); ctx.ellipse(x - 1, y - 0.5, 1.1, 0.8, 0, 0, TAU); ctx.ellipse(x + 1.2, y, 1.1, 0.8, 0, 0, TAU); ctx.fill();
            } else if (st === 'platform') { // big stick platform
              ctx.fillStyle = '#4a3a26'; ctx.beginPath(); ctx.ellipse(x, y, 10, 7, 0, 0, TAU); ctx.fill();
              ctx.strokeStyle = '#8a6e44'; ctx.lineWidth = 1.2; ctx.beginPath();
              for (let k = 0; k < 7; k++) { const a = k * 0.9; ctx.moveTo(x - Math.cos(a) * 9, y - Math.sin(a) * 6); ctx.lineTo(x + Math.cos(a + 0.5) * 9, y + Math.sin(a + 0.5) * 6); }
              ctx.stroke();
              ctx.fillStyle = '#2e2418'; ctx.beginPath(); ctx.ellipse(x, y, 4.5, 3, 0, 0, TAU); ctx.fill();
            } else if (st === 'scrape') { // bare scrape with pebbles and a speckled egg
              ctx.fillStyle = '#c8b88a'; ctx.beginPath(); ctx.ellipse(x, y, 6.5, 4.6, 0, 0, TAU); ctx.fill();
              ctx.fillStyle = '#9a8a62'; ctx.beginPath(); ctx.ellipse(x, y + 0.5, 4.2, 2.8, 0, 0, TAU); ctx.fill();
              ctx.fillStyle = '#e8e2cc'; for (const [px, py] of [[-7, 1], [6, -2], [7, 3], [-5, -4]]) { ctx.beginPath(); ctx.arc(x + px, y + py, 1, 0, TAU); ctx.fill(); }
              ctx.fillStyle = '#d8cfa8'; ctx.beginPath(); ctx.ellipse(x, y, 1.6, 1.2, 0, 0, TAU); ctx.fill();
            } else if (st === 'reed') { // reed mound with down feathers
              ctx.fillStyle = '#7a8a46'; ctx.beginPath(); ctx.ellipse(x, y, 8.5, 6, 0, 0, TAU); ctx.fill();
              ctx.strokeStyle = '#a8b060'; ctx.lineWidth = 1; ctx.beginPath();
              for (let k = -3; k <= 3; k++) { ctx.moveTo(x + k * 2.4, y + 4); ctx.lineTo(x + k * 2.9, y - 5); }
              ctx.stroke();
              ctx.fillStyle = '#e8e8e0'; ctx.beginPath(); ctx.ellipse(x, y, 4, 2.6, 0, 0, TAU); ctx.fill();
              ctx.fillStyle = '#d8d0b0'; ctx.beginPath(); ctx.ellipse(x - 1, y, 1.3, 1, 0, 0, TAU); ctx.ellipse(x + 1.5, y + 0.3, 1.3, 1, 0, 0, TAU); ctx.fill();
            } else if (st === 'mound') { // wide flat mound of grass and leaves
              ctx.fillStyle = '#7a7040'; ctx.beginPath(); ctx.ellipse(x, y, 11, 7.5, 0, 0, TAU); ctx.fill();
              ctx.strokeStyle = '#a89a58'; ctx.lineWidth = 1; ctx.beginPath();
              for (let k = 0; k < 8; k++) { const a = k * 0.8; ctx.moveTo(x + Math.cos(a) * 4, y + Math.sin(a) * 2.5); ctx.lineTo(x + Math.cos(a) * 10, y + Math.sin(a) * 6.5); }
              ctx.stroke();
              ctx.fillStyle = '#4e4626'; ctx.beginPath(); ctx.ellipse(x, y, 4.5, 3, 0, 0, TAU); ctx.fill();
            } else if (s.kind === 'treenest') {
              ctx.strokeStyle = '#8a6e3e'; ctx.lineWidth = 1.2;
              ctx.beginPath(); ctx.ellipse(x, y, 5.5, 4, 0, 0, TAU); ctx.stroke();
              ctx.beginPath(); ctx.moveTo(x - 6, y - 1); ctx.lineTo(x + 6, y + 1); ctx.moveTo(x - 3, y - 4); ctx.lineTo(x + 3, y + 4); ctx.stroke();
            } else {
              ctx.fillStyle = '#b79a62'; ctx.beginPath(); ctx.ellipse(x, y, 8, 5.5, 0, 0, TAU); ctx.fill();
              ctx.fillStyle = '#6b5530'; ctx.beginPath(); ctx.ellipse(x, y, 5, 3, 0, 0, TAU); ctx.fill();
            }
            break;
          }
          case 'leafnest':
            ctx.fillStyle = '#7f7436';
            ctx.beginPath(); ctx.ellipse(x, y, 8, 6, 0, Math.PI, 0); ctx.fill();
            ctx.strokeStyle = '#a89a4a'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(x - 5, y - 1); ctx.lineTo(x - 1, y - 5); ctx.moveTo(x + 1, y - 5); ctx.lineTo(x + 5, y - 1); ctx.stroke();
            break;
          default: // rock
            ctx.fillStyle = '#8a8d92';
            ctx.beginPath(); ctx.ellipse(x - 2, y, 5, 3.6, 0.2, 0, TAU); ctx.fill();
            ctx.fillStyle = '#6d7075';
            ctx.beginPath(); ctx.ellipse(x + 3, y + 1, 3.5, 2.6, -0.3, 0, TAU); ctx.fill();
        }
      }
    }

    drawFeatures(m) {
      const ctx = this.ctx;
      for (const f of m.features) {
        if (f.x < this.vx0 || f.x > this.vx1 || f.y < this.vy0 || f.y > this.vy1) continue;
        ctx.save();
        ctx.translate(f.x, f.y);
        if (f.kind === 'cave') {
          ctx.fillStyle = '#6f6a62';
          ctx.beginPath(); ctx.ellipse(0, 1, 12, 8, 0, Math.PI, 0); ctx.lineTo(12, 5); ctx.lineTo(-12, 5); ctx.fill();
          ctx.fillStyle = '#8d877c';
          ctx.beginPath(); ctx.ellipse(-3, -4, 6, 3, -0.3, 0, 6.3); ctx.fill();
          ctx.fillStyle = '#0d0c0b';
          ctx.beginPath(); ctx.ellipse(0, 3, 6, 4.5, 0, Math.PI, 0); ctx.lineTo(6, 5); ctx.lineTo(-6, 5); ctx.fill();
        } else if (f.kind === 'log') {
          ctx.rotate(((f.id * 37) % 60 - 30) * Math.PI / 180);
          ctx.fillStyle = '#5a4128';
          ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-13, -3.5, 26, 7, 3) : ctx.rect(-13, -3.5, 26, 7); ctx.fill();
          ctx.fillStyle = '#7a5a38';
          ctx.fillRect(-11, -3.5, 22, 2);
          ctx.fillStyle = '#c8a572';
          ctx.beginPath(); ctx.ellipse(13, 0, 2, 3.5, 0, 0, 6.3); ctx.fill();
          ctx.fillStyle = '#5f8a3a';
          ctx.fillRect(-6, -4.5, 7, 1.8);
          ctx.fillStyle = '#d9c9a0';
          ctx.fillRect(-2, 0.5, 2, 2); ctx.fillRect(5, -1, 2, 2);
        } else {
          const rocks = [[-7, 2, 6, '#7c7a76'], [3, 3, 7, '#8b8984'], [-1, -3, 5, '#6d6b68'], [8, -2, 4, '#9a978f']];
          for (const [x, y, r, c] of rocks) {
            ctx.fillStyle = c;
            ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.75, 0, 0, 6.3); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.18)';
            ctx.beginPath(); ctx.ellipse(x - r * 0.25, y - r * 0.3, r * 0.45, r * 0.25, 0, 0, 6.3); ctx.fill();
          }
        }
        ctx.restore();
      }
    }

    // rising steam over geothermal ground
    drawSteam(m, t) {
      const list = m.biomeTiles(Evo.biomeIndex.thermal), ctx = this.ctx, T = m.tile;
      if (!list.length) return;
      for (let n = 0; n < list.length; n++) {
        const i = list[n];
        if ((i * 2654435761 >>> 0) % 5) continue;
        const x = ((i % m.cols) + 0.5) * T, y = (Math.floor(i / m.cols) + 0.5) * T;
        if (x < this.vx0 || x > this.vx1 || y < this.vy0 || y > this.vy1) continue;
        for (let k = 0; k < 3; k++) {
          const q = t * 0.35 + k / 3 + (i % 7) * 0.13, p = q - Math.floor(q);
          ctx.globalAlpha = 0.28 * Math.sin(p * Math.PI);
          ctx.fillStyle = '#eef2f2';
          ctx.beginPath(); ctx.arc(x + Math.sin(q * 5 + i) * 3, y - p * 20, 2.5 + p * 5, 0, 6.3); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }

    // flying dirt, twigs and chips around animals at work on a home
    drawBuildFx(world) {
      const ctx = this.ctx, t = world.time, list = world.animals;
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        if (a.dead || a.x < this.vx0 || a.x > this.vx1 || a.y < this.vy0 || a.y > this.vy1) continue;
        let kind;
        if (a.state === 'buildHome' && a.working > 0 && a.shelter) kind = a.shelter.kind;
        else if (a.state === 'build') kind = (a.sp.parenting && a.sp.parenting.nestKind) || 'nest';
        else continue;
        const cols = kind === 'hollow' ? ['#e3d3a6', '#c8b583', '#a89468']
          : (kind === 'nest' || kind === 'treenest' || kind === 'leafnest' || kind === 'form') ? ['#8a6e3e', '#a89a4a', '#6b8a3a']
          : ['#7a5e42', '#5a4330', '#9a7d5a'];
        const sx = a.state === 'build' ? a.x : a.shelter.x, sy = a.state === 'build' ? a.y : a.shelter.y;
        for (let k = 0; k < 7; k++) {
          const q = t * 1.7 + k / 7, p = q - Math.floor(q), n = Math.floor(q);
          const ang = k * 1.9 + n * 0.8, out = 2 + p * 9;
          ctx.globalAlpha = 1 - p * 0.5;
          ctx.fillStyle = cols[k % 3];
          const px = sx + Math.cos(ang) * out, py = sy - Math.sin(p * Math.PI) * 8 + p * p * 5 + Math.sin(ang) * out * 0.5;
          ctx.fillRect(px - 0.9, py - 0.9, 1.8, kind === 'nest' || kind === 'treenest' ? 1 : 1.8);
        }
        ctx.globalAlpha = 1;
      }
    }

    drawNests(world) {
      const ctx = this.ctx;
      for (const n of world.nests) {
        if (n.x < this.vx0 || n.x > this.vx1 || n.y < this.vy0 || n.y > this.vy1) continue;
        if (n.kind === 'nest') {
          ctx.fillStyle = '#b79a62';
          ctx.beginPath(); ctx.ellipse(n.x, n.y, 8, 5.5, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = '#6b5530';
          ctx.beginPath(); ctx.ellipse(n.x, n.y, 5, 3, 0, 0, TAU); ctx.fill();
        } else {
          ctx.fillStyle = '#3b2b1c';
          ctx.beginPath(); ctx.arc(n.x, n.y, 6, Math.PI, 0); ctx.fill();
          ctx.strokeStyle = '#6a4e30'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(n.x, n.y, 6, Math.PI, 0); ctx.stroke();
        }
      }
    }

    drawCourse(world) {
      const g = world.goal, c = g && g.course;
      if (!c) return;
      const ctx = this.ctx, pulse = 0.5 + 0.5 * Math.sin(world.time * 4), maze = c.kind === 'maze', me = Evo.player && Evo.player.current(world);
      const next = Math.min(g.cp || 0, c.pts.length - 1);
      ctx.save();
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.arc(c.start.x, c.start.y, 22, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      c.pts.forEach((p, i) => {
        const done = i < (g.cp || 0), cur = i === next && !done;
        ctx.lineWidth = cur ? 4 : 2.5;
        ctx.strokeStyle = done ? 'rgba(98,201,122,0.55)' : cur ? 'rgba(232,176,74,' + (0.7 + 0.3 * pulse) + ')' : 'rgba(223,232,240,0.55)';
        ctx.beginPath(); ctx.arc(p.x, p.y, c.r * (cur ? 0.9 + 0.1 * pulse : 0.85), 0, TAU); ctx.stroke();
        ctx.fillStyle = done ? 'rgba(98,201,122,0.18)' : cur ? 'rgba(232,176,74,0.22)' : 'rgba(223,232,240,0.1)';
        ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(maze ? '⚑' : c.carry ? (i ? '🏠' : '🥚') : String(i + 1), p.x, p.y);
      });
      if (me && c.carry && g.cp === 1) { ctx.fillStyle = '#f1ead3'; ctx.strokeStyle = '#a89a76'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(me.x, me.y - me.r - 6, 4.5, 6, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
      if (me && !maze && (g.cp || 0) < c.pts.length) {
        const t = c.pts[next], ang = Math.atan2(t.y - me.y, t.x - me.x), d = Math.hypot(t.x - me.x, t.y - me.y);
        if (d > 90) {
          const ax = me.x + Math.cos(ang) * 46, ay = me.y + Math.sin(ang) * 46;
          ctx.translate(ax, ay); ctx.rotate(ang);
          ctx.fillStyle = 'rgba(232,176,74,0.9)';
          ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-5, -6); ctx.lineTo(-5, 6); ctx.closePath(); ctx.fill();
        }
      }
      ctx.restore();
    }

    drawEgg(a) {
      if (a.x < this.vx0 || a.x > this.vx1 || a.y < this.vy0 || a.y > this.vy1) return;
      const ctx = this.ctx;
      ctx.fillStyle = '#f1ead3';
      ctx.strokeStyle = '#a89a76';
      ctx.lineWidth = 0.8;
      const e = a.sp.egg || { rx: 4.2, ry: 5.4 };
      ctx.beginPath(); ctx.ellipse(a.x, a.y, e.rx, e.ry, 0, 0, TAU); ctx.fill(); ctx.stroke();
    }

    drawVision(list) {
      const ctx = this.ctx;
      ctx.lineWidth = 0.6;
      for (const a of list) {
        if (a.dead || a.isEgg || a.x < this.vx0 || a.x > this.vx1 || a.y < this.vy0 || a.y > this.vy1) continue;
        ctx.strokeStyle = a.sp.color + '66';
        ctx.beginPath(); ctx.arc(a.x, a.y, a.vis, 0, TAU); ctx.stroke();
      }
    }

    // accessories sit in the animal's own frame (x points the way it faces); ACC_FIT stretches them to each body
    drawAccessories(ctx, shape, r, worn) {
      if (!worn) return;
      const F = ACC_FIT[shape] || ACC_FIT.other, hx = F.hx, bx = hx - 0.9, hc = hx - 0.1, cl = accCloth(F);
      // map the standard clothes body (centre bx-0.05, radii 0.66 x 0.78) onto the patch this shape's suit covers
      const bodyFit = () => { ctx.save(); ctx.translate(cl.cx * r, 0); ctx.scale(cl.crx / 0.66, cl.cry / 0.78); ctx.translate(-(bx - 0.05) * r, 0); };
      // scale head items around the head centre to this shape's real head size (standard head radius 0.45)
      const headFit = () => { const s = F.hr / 0.45; ctx.save(); ctx.translate(hx * r, 0); ctx.scale(s, s); ctx.translate(-hx * r, 0); };
      const fill = c => { ctx.fillStyle = c; ctx.fill(); }, line = (c, w) => { ctx.strokeStyle = c; ctx.lineWidth = Math.max(0.8, w * r); ctx.stroke(); };
      const E = (x, y, rx, ry, col, rot) => { ctx.beginPath(); ctx.ellipse(x * r, y * r, rx * r, ry * r, rot || 0, 0, TAU); fill(col); };
      const C = (x, y, rad, col) => E(x, y, rad, rad, col);
      const O = (x, y, rad, col, w) => { ctx.beginPath(); ctx.arc(x * r, y * r, rad * r, 0, TAU); line(col, w); };
      const P = (pts, col) => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0] * r, p[1] * r) : ctx.moveTo(p[0] * r, p[1] * r))); ctx.closePath(); fill(col); };
      const S = (x1, y1, x2, y2, col, w) => { ctx.beginPath(); ctx.moveTo(x1 * r, y1 * r); ctx.lineTo(x2 * r, y2 * r); line(col, w); };
      // shirt shape: body, two sleeves, neckline at the front
      const tee = (col, neck) => { E(bx - 0.05, 0, 0.66, 0.78, col); E(bx + 0.1, -0.82, 0.3, 0.2, col, -0.5); E(bx + 0.1, 0.82, 0.3, 0.2, col, 0.5); C(bx + 0.58, 0, 0.17, neck); };
      const back = worn.back, suit = worn.suit, hat = worn.hat;
      const drawBack = () => {
      if (back === 'cape') {
        P([[bx + 0.2, -0.7], [bx - 1.2, -1.05], [bx - 1.55, 0], [bx - 1.2, 1.05], [bx + 0.2, 0.7]], '#3a63c8');
        S(bx + 0.1, 0, bx - 1.35, -0.5, '#2a4a9a', 0.06); S(bx + 0.1, 0, bx - 1.35, 0.5, '#2a4a9a', 0.06); S(bx - 1.3, -0.9, bx - 1.3, 0.9, '#f2c230', 0.07);
        C(bx + 0.2, -0.7, 0.13, '#f2c230'); C(bx + 0.2, 0.7, 0.13, '#f2c230');
      } else if (back === 'backpack') {
        P([[bx - 0.85, -0.5], [bx - 0.05, -0.5], [bx - 0.05, 0.5], [bx - 0.85, 0.5]], '#8a5a2c'); P([[bx - 0.85, -0.5], [bx - 0.45, -0.5], [bx - 0.45, 0.5], [bx - 0.85, 0.5]], '#a8743a');
        P([[bx - 0.75, -0.3], [bx - 0.55, -0.3], [bx - 0.55, 0.3], [bx - 0.75, 0.3]], '#6a4220'); S(bx - 0.05, -0.42, bx + 0.4, -0.5, '#3e2610', 0.1); S(bx - 0.05, 0.42, bx + 0.4, 0.5, '#3e2610', 0.1); C(bx - 0.45, 0, 0.07, '#f2c230');
      } else if (back === 'wings') {
        for (const sd of [-1, 1]) {
          E(bx - 0.15, sd * 1.0, 0.85, 0.4, 'rgba(190,230,255,0.8)', sd * 0.6); E(bx - 0.7, sd * 0.8, 0.55, 0.25, 'rgba(255,200,240,0.75)', sd * 0.9);
          S(bx, sd * 0.35, bx - 0.5, sd * 1.35, 'rgba(255,255,255,0.9)', 0.04); C(bx - 0.5, sd * 1.2, 0.05, '#fff');
        }
      }
      };
      const neckItem = suit === 'bow_tie' || suit === 'scarf';
      if (suit) neckItem ? headFit() : bodyFit();
      // all clothes are seen from straight above: the back and shoulders, with the collar at the neck (front edge)
      const sl = (col) => { if (shape === 'kiwi') return; E(bx + 0.1, -0.85, 0.3, 0.2, col, -0.5); E(bx + 0.1, 0.85, 0.3, 0.2, col, 0.5); };
      const collar = (col) => E(bx + 0.62, 0, 0.13, 0.3, col);
      if (suit === 'tshirt' || suit === 'tee_red' || suit === 'sweater' || suit === 'striped') {
        const col = ({ tshirt: '#3a7bd8', tee_red: '#d8423a', sweater: '#c8503a', striped: '#f4f4f4' })[suit], dk = ({ tshirt: '#2a5aa8', tee_red: '#a82a24', sweater: '#8a2a1a', striped: '#555' })[suit];
        E(bx - 0.05, 0, 0.66, 0.78, col); sl(col);
        if (suit === 'striped') for (let i = -3; i <= 3; i++) S(bx + i * 0.17, -0.72, bx + i * 0.17, 0.72, '#2a3f8a', 0.09);
        if (suit === 'sweater') for (let i = -2; i <= 2; i++) S(bx - 0.5, i * 0.27, bx + 0.45, i * 0.27, '#e8a080', 0.07);
        S(bx - 0.6, 0, bx + 0.45, 0, dk, 0.03); collar(dk);
      } else if (suit === 'tuxedo') {
        E(bx - 0.05, 0, 0.68, 0.8, '#1c1c22'); sl('#1c1c22'); if (shape !== 'kiwi') { E(bx + 0.3, -1.0, 0.1, 0.07, '#fff', -0.5); E(bx + 0.3, 1.0, 0.1, 0.07, '#fff', 0.5); }
        S(bx - 0.65, 0, bx + 0.5, 0, '#3a3a44', 0.04); S(bx - 0.65, 0, bx - 0.3, 0, '#000', 0.04); P([[bx + 0.5, -0.32], [bx + 0.72, 0], [bx + 0.5, 0.32], [bx + 0.45, 0]], '#fff'); collar('#2e2e36');
      } else if (suit === 'hoodie') {
        E(bx - 0.05, 0, 0.68, 0.8, '#7a5ac8'); sl('#7a5ac8'); E(bx + 0.3, 0, 0.4, 0.5, '#5a3ea8'); E(bx + 0.28, 0, 0.22, 0.32, '#4a3290'); S(bx - 0.6, 0, bx - 0.1, 0, '#5a3ea8', 0.03);
      } else if (suit === 'hivis') {
        E(bx - 0.05, 0, 0.62, 0.76, '#ff8a1c'); S(bx - 0.3, -0.72, bx - 0.3, 0.72, '#eee', 0.11); S(bx + 0.15, -0.72, bx + 0.15, 0.72, '#eee', 0.11); S(bx + 0.5, -0.4, bx + 0.5, 0.4, '#c86a10', 0.06); collar('#c86a10');
      } else if (suit === 'labcoat') {
        E(bx - 0.05, 0, 0.68, 0.8, '#f4f4f4'); sl('#f4f4f4'); S(bx - 0.65, 0, bx + 0.5, 0, '#bbb', 0.04); S(bx - 0.62, -0.3, bx + 0.45, -0.3, '#e2e2e2', 0.03); S(bx - 0.62, 0.3, bx + 0.45, 0.3, '#e2e2e2', 0.03); collar('#ccc');
      } else if (suit === 'dress') {
        P([[bx + 0.4, -0.4], [bx - 0.95, -1.0], [bx - 0.95, 1.0], [bx + 0.4, 0.4]], '#ff7ab8'); E(bx + 0.25, 0, 0.3, 0.45, '#ff7ab8'); S(bx + 0.05, -0.5, bx + 0.05, 0.5, '#fff', 0.08);
        C(bx - 0.4, -0.4, 0.07, '#ffd0e8'); C(bx - 0.5, 0.3, 0.07, '#ffd0e8'); C(bx - 0.1, 0.35, 0.06, '#ffd0e8'); C(bx - 0.7, -0.05, 0.07, '#ffd0e8');
        P([[bx + 0.05, 0], [bx - 0.15, -0.25], [bx - 0.15, 0.25]], '#fff'); collar('#e0509a');
      } else if (suit === 'overalls') {
        E(bx - 0.05, 0, 0.62, 0.74, '#f0f0f0'); sl('#f0f0f0'); P([[bx - 0.55, -0.55], [bx + 0.1, -0.55], [bx + 0.1, 0.55], [bx - 0.55, 0.55]], '#3a6ac0');
        S(bx + 0.1, -0.4, bx + 0.55, 0.1, '#3a6ac0', 0.12); S(bx + 0.1, 0.4, bx + 0.55, -0.1, '#3a6ac0', 0.12); C(bx + 0.1, -0.4, 0.06, '#f2c230'); C(bx + 0.1, 0.4, 0.06, '#f2c230'); P([[bx - 0.4, -0.15], [bx - 0.15, -0.15], [bx - 0.15, 0.15], [bx - 0.4, 0.15]], '#2c54a0');
      } else if (suit === 'bow_tie') {
        P([[hx - 0.5, 0], [hx - 0.85, -0.35], [hx - 0.85, 0.35]], '#e02a50'); P([[hx - 0.5, 0], [hx - 0.15, -0.35], [hx - 0.15, 0.35]], '#e02a50'); C(hx - 0.5, 0, 0.1, '#a01530');
      } else if (suit === 'scarf') {
        O(hx - 0.55, 0, 0.5, '#d83a3a', 0.2); O(hx - 0.55, 0, 0.5, '#f4e4e4', 0.07); P([[hx - 0.75, 0.4], [hx - 1.25, 0.45], [hx - 1.25, 0.7], [hx - 0.8, 0.65]], '#d83a3a');
      }
      if (suit) ctx.restore();
      if (back) { bodyFit(); drawBack(); ctx.restore(); }
      if (hat) headFit();
      if (hat === 'party_hat') { C(hc, 0, 0.42, '#ff6ab0'); O(hc, 0, 0.3, '#ffe060', 0.08); O(hc, 0, 0.18, '#6ad0ff', 0.07); C(hc, 0, 0.1, '#fff'); }
      else if (hat === 'crown') {
        C(hc, 0, 0.36, 'rgba(120,20,40,0.9)'); O(hc, 0, 0.4, '#f2c230', 0.14);
        for (let i = 0; i < 5; i++) { const t = i * 1.2566, x = hc + Math.cos(t) * 0.4, y = Math.sin(t) * 0.4, x2 = hc + Math.cos(t) * 0.68, y2 = Math.sin(t) * 0.68, nx = -Math.sin(t) * 0.1, ny = Math.cos(t) * 0.1; P([[x + nx, y + ny], [x2, y2], [x - nx, y - ny]], '#f2c230'); C(x2, y2, 0.06, i % 2 ? '#d83a5a' : '#4aa8f0'); }
      } else if (hat === 'top_hat') { C(hc, 0, 0.6, '#15151a'); C(hc, 0, 0.38, '#25252c'); O(hc, 0, 0.38, '#c83a3a', 0.1); C(hc - 0.12, -0.12, 0.09, 'rgba(255,255,255,0.22)'); }
      else if (hat === 'sunglasses') {
        S(hx + 0.2, -0.28, hx + 0.2, 0.28, '#111', 0.07); S(hx + 0.2, -0.45, hx - 0.4, -0.52, '#111', 0.06); S(hx + 0.2, 0.45, hx - 0.4, 0.52, '#111', 0.06);
        E(hx + 0.25, -0.28, 0.2, 0.16, '#111'); E(hx + 0.25, 0.28, 0.2, 0.16, '#111'); C(hx + 0.18, -0.32, 0.04, '#fff'); C(hx + 0.18, 0.24, 0.04, '#fff');
      } else if (hat === 'flower') {
        E(hc - 0.4, -0.35, 0.22, 0.09, '#3fa84a', 0.5); for (let i = 0; i < 6; i++) C(hc - 0.1 + Math.cos(i * 1.0472) * 0.2, -0.5 + Math.sin(i * 1.0472) * 0.2, 0.14, i % 2 ? '#ff8ac0' : '#ffb0d8'); C(hc - 0.1, -0.5, 0.1, '#ffe060');
      } else if (hat === 'bandana') {
        P([[hc - 0.15, 0.5], [hc - 0.7, 0.35], [hc - 0.7, 0.8]], '#3fa84a'); S(hc - 0.1, -0.58, hc - 0.1, 0.58, '#3fa84a', 0.3); C(hc - 0.1, -0.3, 0.05, '#e8f4e8'); C(hc - 0.1, 0.05, 0.05, '#e8f4e8'); C(hc - 0.1, 0.35, 0.05, '#e8f4e8');
      } else if (hat === 'headphones') { S(hc, -0.55, hc, 0.55, '#333', 0.1); for (const sd of [-1, 1]) { E(hc, sd * 0.6, 0.2, 0.26, '#d8423a'); E(hc, sd * 0.6, 0.12, 0.17, '#a02a24'); } }
      else if (hat === 'halo') { O(hc - 0.1, 0, 0.65, 'rgba(255,240,170,0.35)', 0.24); O(hc - 0.1, 0, 0.65, 'rgba(255,225,110,0.95)', 0.1); }
      if (hat) ctx.restore();
    }

    drawAnimal(a, alpha) {
      if (a.x < this.vx0 || a.x > this.vx1 || a.y < this.vy0 || a.y > this.vy1) return;
      const ctx = this.ctx, sp = a.sp, r = Math.max(a.r, MIN_PX / this.zoom);
      let x = a.x, y = a.y;
      if (a.carriedBy) {
        const m = this.world.get(a.carriedBy);
        if (m) { x = m.x; y = m.y; }
      }
      if (a.state === 'hide' || a.hiding) alpha *= 0.4;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.rotate(a.heading);
      if ((a.state === 'buildHome' && a.working > 0) || a.state === 'build') ctx.rotate(Math.sin(this.world.time * 15) * 0.32); // busy wiggle
      if (a.state === 'hunt' && sp.hunt.strikeAt) {
        const ph = a.huntPhase;
        if (ph === 'approach') ctx.scale(1.08, 0.86);
        else if (ph === 'freeze') { ctx.translate(0, Math.sin(this.world.time * 45) * 0.5); ctx.scale(0.95, 0.8); }
        else if (ph === 'strike') {
          ctx.scale(1.25, 0.8);
          ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 0.8;
          ctx.beginPath(); ctx.moveTo(-r * 1.4, -r * 0.5); ctx.lineTo(-r * 2.6, -r * 0.5); ctx.moveTo(-r * 1.4, r * 0.5); ctx.lineTo(-r * 2.6, r * 0.5); ctx.stroke();
        }
      }
      const coat = a.coat;
      const col = coat ? coat.color : sp.color;
      const dark = shade(col, -35);

      switch (sp.shape) {
        case 'kiwi':
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.ellipse(0, 0, r * 1.1, r * 0.95, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = dark;
          ctx.beginPath(); ctx.arc(r * 0.9, 0, r * 0.45, 0, TAU); ctx.fill();
          ctx.strokeStyle = '#e8d9a0'; ctx.lineWidth = Math.max(1, r * 0.16);
          ctx.beginPath(); ctx.moveTo(r * 1.2, 0); ctx.lineTo(r * 2.4, r * 0.1); ctx.stroke();
          break;
        case 'possum':
          ctx.strokeStyle = dark; ctx.lineWidth = Math.max(1.2, r * 0.22);
          ctx.beginPath(); ctx.moveTo(-r, 0); ctx.quadraticCurveTo(-r * 1.9, r * 0.6, -r * 2.2, -r * 0.2); ctx.stroke();
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.ellipse(0, 0, r * 1.2, r * 0.85, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = shade(col, 45);
          ctx.beginPath(); ctx.arc(r * 1.05, 0, r * 0.5, 0, TAU); ctx.fill();
          ctx.fillStyle = dark;
          ctx.beginPath(); ctx.arc(r * 0.95, -r * 0.45, r * 0.2, 0, TAU); ctx.arc(r * 0.95, r * 0.45, r * 0.2, 0, TAU); ctx.fill();
          break;
        case 'deer':
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.ellipse(0, 0, r * 1.5, r * 0.8, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.ellipse(r * 1.5, 0, r * 0.55, r * 0.4, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = '#e8d6b0';
          ctx.beginPath(); ctx.arc(-r * 1.45, 0, r * 0.22, 0, TAU); ctx.fill();
          if (a.sex === 'M' && a.mature) {
            ctx.strokeStyle = '#d8c9a6'; ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(r * 1.5, -r * 0.2); ctx.lineTo(r * 1.1, -r * 1.1); ctx.moveTo(r * 1.35, -r * 0.7); ctx.lineTo(r * 1.9, -r * 1);
            ctx.moveTo(r * 1.5, r * 0.2); ctx.lineTo(r * 1.1, r * 1.1); ctx.moveTo(r * 1.35, r * 0.7); ctx.lineTo(r * 1.9, r * 1);
            ctx.stroke();
          }
          break;
        case 'farm': {
          const k = sp.id;
          ctx.fillStyle = dark; // legs
          for (const lx of [-0.9, -0.4, 0.5, 1.0]) { ctx.fillRect(r * lx - r * 0.1, -r * 0.8, r * 0.2, r * 1.6); }
          ctx.fillStyle = col;
          if (k === 'feral_sheep') { // woolly fluff
            for (const [fx, fy] of [[-0.8, -0.3], [0, -0.5], [0.8, -0.3], [-0.8, 0.3], [0, 0.5], [0.8, 0.3], [0, 0]]) { ctx.beginPath(); ctx.arc(r * fx, r * fy, r * 0.6, 0, TAU); ctx.fill(); }
            ctx.fillStyle = '#4a3f38'; ctx.beginPath(); ctx.ellipse(r * 1.45, 0, r * 0.5, r * 0.38, 0, 0, TAU); ctx.fill();
          } else {
            ctx.beginPath(); ctx.ellipse(0, 0, r * 1.4, r * (k === 'feral_cattle' ? 0.95 : 0.8), 0, 0, TAU); ctx.fill();
            ctx.beginPath(); ctx.ellipse(r * 1.6, 0, r * (k === 'feral_horse' ? 0.75 : 0.55), r * 0.4, 0, 0, TAU); ctx.fill();
            if (k === 'feral_horse') { // mane + tail
              ctx.strokeStyle = '#2a2018'; ctx.lineWidth = Math.max(1.5, r * 0.25);
              ctx.beginPath(); ctx.moveTo(r * 0.5, -r * 0.5); ctx.lineTo(r * 1.5, -r * 0.3); ctx.moveTo(-r * 1.3, 0); ctx.lineTo(-r * 2, r * 0.6); ctx.stroke();
            } else { // cattle: horns + white patches
              ctx.strokeStyle = '#efe6cf'; ctx.lineWidth = Math.max(1.2, r * 0.15);
              ctx.beginPath(); ctx.moveTo(r * 1.6, -r * 0.35); ctx.lineTo(r * 1.9, -r * 0.8); ctx.moveTo(r * 1.6, r * 0.35); ctx.lineTo(r * 1.9, r * 0.8); ctx.stroke();
              ctx.fillStyle = '#efe6cf'; ctx.beginPath(); ctx.ellipse(-r * 0.2, -r * 0.2, r * 0.5, r * 0.35, 0, 0, TAU); ctx.fill();
            }
          }
          break;
        }
        case 'rabbit':
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.ellipse(0, 0, r * 1.1, r * 0.85, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.arc(r * 0.95, 0, r * 0.5, 0, TAU); ctx.fill();
          ctx.fillStyle = dark;
          const ear = r * 0.5 * (sp.ears || 1);
          ctx.beginPath(); ctx.ellipse(r * 0.8, -r * 0.5, ear, r * 0.18, 0.3, 0, TAU);
          ctx.ellipse(r * 0.8, r * 0.5, ear, r * 0.18, -0.3, 0, TAU); ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.arc(-r * 1.05, 0, r * 0.28, 0, TAU); ctx.fill();
          break;
        case 'mustelid':
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.ellipse(0, 0, r * 1.8, r * 0.7, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.arc(r * 1.7, 0, r * 0.5, 0, TAU); ctx.fill();
          ctx.fillStyle = sp.mark === 'belly' ? '#f4efe6' : '#3b2a1c';
          if (sp.mark === 'belly') { ctx.beginPath(); ctx.ellipse(-r * 0.2, r * 0.3, r * 1.2, r * 0.25, 0, 0, TAU); ctx.fill(); }
          else { ctx.beginPath(); ctx.arc(r * 1.8, 0, r * 0.28, 0, TAU); ctx.fill(); }
          ctx.strokeStyle = dark; ctx.lineWidth = Math.max(1, r * 0.2);
          ctx.beginPath(); ctx.moveTo(-r * 1.7, 0); ctx.lineTo(-r * 2.6, r * 0.2); ctx.stroke();
          break;
        case 'cat':
          ctx.strokeStyle = dark; ctx.lineWidth = Math.max(1.5, r * 0.22);
          ctx.beginPath(); ctx.moveTo(-r * 1.3, 0); ctx.quadraticCurveTo(-r * 2, -r * 1, -r * 2.5, -r * 0.3); ctx.stroke();
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.ellipse(0, 0, r * 1.4, r * 0.8, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.arc(r * 1.3, 0, r * 0.6, 0, TAU); ctx.fill();
          ctx.beginPath();
          ctx.moveTo(r * 1.1, -r * 0.4); ctx.lineTo(r * 1.0, -r * 1); ctx.lineTo(r * 1.5, -r * 0.5);
          ctx.moveTo(r * 1.1, r * 0.4); ctx.lineTo(r * 1.0, r * 1); ctx.lineTo(r * 1.5, r * 0.5); ctx.fill();
          break;
        case 'dog':
          ctx.strokeStyle = dark; ctx.lineWidth = Math.max(1.5, r * 0.25);
          ctx.beginPath(); ctx.moveTo(-r * 1.3, 0); ctx.lineTo(-r * 2.1, -r * 0.6); ctx.stroke();
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.ellipse(0, 0, r * 1.5, r * 0.7, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.ellipse(r * 1.5, 0, r * 0.6, r * 0.45, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.ellipse(r * 2.1, 0, r * 0.5, r * 0.25, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = dark;
          ctx.beginPath(); ctx.arc(r * 2.5, 0, r * 0.15, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.ellipse(r * 1.3, -r * 0.45, r * 0.25, r * 0.4, 0.5, 0, TAU);
          ctx.ellipse(r * 1.3, r * 0.45, r * 0.25, r * 0.4, -0.5, 0, TAU); ctx.fill();
          break;
        case 'bird': {
          if (sp.fly) {
            ctx.fillStyle = dark;
            ctx.beginPath(); ctx.ellipse(-r * 0.1, -r * 0.95, r * 0.7, r * 0.28, 0.5, 0, TAU); ctx.ellipse(-r * 0.1, r * 0.95, r * 0.7, r * 0.28, -0.5, 0, TAU); ctx.fill();
          }
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.ellipse(0, 0, r * 1.15, r * 0.85, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = shade(col, 20);
          ctx.beginPath(); ctx.arc(r * 0.95, 0, r * 0.45, 0, TAU); ctx.fill();
          ctx.fillStyle = sp.beak || '#c9a24a';
          if (sp.family === 'moa') { ctx.beginPath(); ctx.moveTo(r * 1.3, -r * 0.2); ctx.lineTo(r * 1.85, -r * 0.08); ctx.lineTo(r * 1.85, r * 0.08); ctx.lineTo(r * 1.3, r * 0.2); ctx.fill(); }
          else { ctx.beginPath(); ctx.moveTo(r * 1.3, -r * 0.18); ctx.lineTo(r * 2, 0); ctx.lineTo(r * 1.3, r * 0.18); ctx.fill(); }
          break;
        }
        case 'raptor':
          if (OWLS[sp.id]) {
            ctx.fillStyle = col;
            ctx.beginPath(); ctx.ellipse(0, 0, r * 1.1, r * 0.95, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = dark;
            ctx.beginPath(); ctx.ellipse(-r * 0.2, -r * 0.9, r * 0.8, r * 0.3, 0.3, 0, TAU); ctx.ellipse(-r * 0.2, r * 0.9, r * 0.8, r * 0.3, -0.3, 0, TAU); ctx.fill();
            ctx.fillStyle = shade(col, 25);
            ctx.beginPath(); ctx.arc(r * 0.8, 0, r * 0.7, 0, TAU); ctx.fill();
            ctx.fillStyle = '#f2d24a';
            ctx.beginPath(); ctx.arc(r * 1.0, -r * 0.3, r * 0.25, 0, TAU); ctx.arc(r * 1.0, r * 0.3, r * 0.25, 0, TAU); ctx.fill();
            ctx.fillStyle = '#111';
            ctx.beginPath(); ctx.arc(r * 1.05, -r * 0.3, r * 0.12, 0, TAU); ctx.arc(r * 1.05, r * 0.3, r * 0.12, 0, TAU); ctx.fill();
            ctx.fillStyle = '#c9a24a';
            ctx.beginPath(); ctx.moveTo(r * 1.35, -r * 0.08); ctx.lineTo(r * 1.65, 0); ctx.lineTo(r * 1.35, r * 0.08); ctx.fill();
            break;
          }
          ctx.fillStyle = dark;
          ctx.beginPath(); ctx.ellipse(-r * 0.2, -r * 1.3, r * 1.0, r * 0.38, 0.35, 0, TAU); ctx.ellipse(-r * 0.2, r * 1.3, r * 1.0, r * 0.38, -0.35, 0, TAU); ctx.fill();
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.ellipse(0, 0, r * 1.2, r * 0.55, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.arc(r * 1.05, 0, r * 0.4, 0, TAU); ctx.fill();
          ctx.fillStyle = sp.beak || '#d8b84a';
          ctx.beginPath(); ctx.moveTo(r * 1.35, -r * 0.14); ctx.lineTo(r * 1.85, r * 0.12); ctx.lineTo(r * 1.35, r * 0.16); ctx.fill();
          break;
        case 'rodent':
          ctx.strokeStyle = shade(col, 30); ctx.lineWidth = Math.max(0.8, r * 0.14);
          ctx.beginPath(); ctx.moveTo(-r * 1.1, 0); ctx.quadraticCurveTo(-r * 2, r * 0.7, -r * 2.6, 0.2 * r); ctx.stroke();
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.ellipse(0, 0, r * 1.2, r * 0.8, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.ellipse(r * 1.05, 0, r * 0.6, r * 0.42, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = shade(col, 35);
          ctx.beginPath(); ctx.arc(r * 0.8, -r * 0.45, r * 0.26, 0, TAU); ctx.arc(r * 0.8, r * 0.45, r * 0.26, 0, TAU); ctx.fill();
          break;
        case 'hedgehog':
          ctx.fillStyle = '#e8d2b0';
          ctx.beginPath(); ctx.ellipse(r * 1.1, 0, r * 0.6, r * 0.4, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = dark;
          ctx.beginPath(); ctx.ellipse(-r * 0.1, 0, r * 1.2, r * 0.95, 0, 0, TAU); ctx.fill();
          ctx.strokeStyle = shade(col, 25); ctx.lineWidth = Math.max(0.8, r * 0.12);
          ctx.beginPath();
          for (let k = 0; k < 11; k++) { const a = 1.2 + k * 0.35; ctx.moveTo(-r * 0.1 + Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.55); ctx.lineTo(-r * 0.1 + Math.cos(a) * r * 1.45, Math.sin(a) * r * 1.2); }
          ctx.stroke();
          break;
        case 'wallaby':
          ctx.strokeStyle = dark; ctx.lineWidth = Math.max(1.4, r * 0.24);
          ctx.beginPath(); ctx.moveTo(-r * 0.9, 0); ctx.quadraticCurveTo(-r * 1.8, r * 0.1, -r * 2.5, r * 0.5); ctx.stroke();
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.ellipse(0, 0, r * 1.2, r * 0.85, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.ellipse(r * 1.25, 0, r * 0.6, r * 0.38, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = dark;
          ctx.beginPath(); ctx.ellipse(r * 1.0, -r * 0.4, r * 0.4, r * 0.16, 0.5, 0, TAU); ctx.ellipse(r * 1.0, r * 0.4, r * 0.4, r * 0.16, -0.5, 0, TAU); ctx.fill();
          break;
        case 'goat':
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.ellipse(0, 0, r * 1.35, r * 0.78, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.ellipse(r * 1.4, 0, r * 0.5, r * 0.36, 0, 0, TAU); ctx.fill();
          ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = Math.max(1, r * 0.14);
          ctx.beginPath();
          ctx.moveTo(r * 1.3, -r * 0.25); ctx.quadraticCurveTo(r * 1.0, -r * 0.9, r * 0.45, -r * 0.8);
          ctx.moveTo(r * 1.3, r * 0.25); ctx.quadraticCurveTo(r * 1.0, r * 0.9, r * 0.45, r * 0.8);
          ctx.stroke();
          ctx.fillStyle = dark;
          ctx.beginPath(); ctx.ellipse(r * 1.75, 0, r * 0.14, r * 0.1, 0, 0, TAU); ctx.fill();
          break;
        case 'pig':
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.ellipse(0, 0, r * 1.4, r * 0.95, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.ellipse(r * 1.35, 0, r * 0.62, r * 0.55, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = shade(col, 40);
          ctx.beginPath(); ctx.ellipse(r * 1.85, 0, r * 0.22, r * 0.3, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = dark;
          ctx.beginPath(); ctx.moveTo(r * 1.1, -r * 0.4); ctx.lineTo(r * 1.0, -r * 0.95); ctx.lineTo(r * 1.5, -r * 0.5);
          ctx.moveTo(r * 1.1, r * 0.4); ctx.lineTo(r * 1.0, r * 0.95); ctx.lineTo(r * 1.5, r * 0.5); ctx.fill();
          break;
        case 'insect':
          ctx.strokeStyle = dark; ctx.lineWidth = Math.max(0.6, r * 0.16);
          ctx.beginPath();
          for (const k of [-0.5, 0, 0.5]) {
            ctx.moveTo(k * r, -r * 0.3); ctx.lineTo(k * r - r * 0.3, -r * 1.2);
            ctx.moveTo(k * r, r * 0.3); ctx.lineTo(k * r - r * 0.3, r * 1.2);
          }
          ctx.moveTo(r * 1.1, -r * 0.15); ctx.quadraticCurveTo(r * 2.2, -r * 0.9, r * 3.2, -r * 0.8);
          ctx.moveTo(r * 1.1, r * 0.15); ctx.quadraticCurveTo(r * 2.2, r * 0.9, r * 3.2, r * 0.8);
          ctx.stroke();
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.ellipse(-r * 0.2, 0, r * 1.2, r * 0.5, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.arc(r * 1.1, 0, r * 0.4, 0, TAU); ctx.fill();
          break;
        case 'spider':
          ctx.strokeStyle = dark; ctx.lineWidth = Math.max(0.6, r * 0.14);
          ctx.beginPath();
          for (const k of [-0.6, -0.2, 0.2, 0.6]) {
            ctx.moveTo(k * r, -r * 0.2); ctx.lineTo(k * r + r * 0.3, -r * 1.5); ctx.moveTo(k * r, r * 0.2); ctx.lineTo(k * r + r * 0.3, r * 1.5);
          }
          ctx.stroke();
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.ellipse(-r * 0.45, 0, r * 0.95, r * 0.75, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.ellipse(r * 0.65, 0, r * 0.5, r * 0.4, 0, 0, TAU); ctx.fill();
          if (sp.id === 'katipo') { ctx.fillStyle = '#d83a2a'; ctx.beginPath(); ctx.arc(-r * 0.55, 0, r * 0.25, 0, TAU); ctx.fill(); }
          break;
        case 'frog':
          ctx.fillStyle = dark;
          ctx.beginPath(); ctx.ellipse(-r * 0.8, -r * 0.75, r * 0.8, r * 0.3, 0.5, 0, TAU); ctx.ellipse(-r * 0.8, r * 0.75, r * 0.8, r * 0.3, -0.5, 0, TAU); ctx.fill();
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.ellipse(0, 0, r * 1.1, r * 0.85, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.ellipse(r * 0.95, 0, r * 0.55, r * 0.5, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = shade(col, 50);
          ctx.beginPath(); ctx.arc(r * 1.1, -r * 0.3, r * 0.17, 0, TAU); ctx.arc(r * 1.1, r * 0.3, r * 0.17, 0, TAU); ctx.fill();
          break;
        case 'fish':
          ctx.fillStyle = dark;
          ctx.beginPath(); ctx.moveTo(-r * 0.8, 0); ctx.lineTo(-r * 1.9, -r * 0.8); ctx.lineTo(-r * 1.6, 0); ctx.lineTo(-r * 1.9, r * 0.8); ctx.closePath(); ctx.fill();
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.ellipse(0, 0, r * 1.35, r * 0.62, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = shade(col, 45);
          ctx.beginPath(); ctx.ellipse(r * 0.1, r * 0.18, r * 0.9, r * 0.24, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = '#111';
          ctx.beginPath(); ctx.arc(r * 0.85, -r * 0.15, Math.max(0.5, r * 0.14), 0, TAU); ctx.fill();
          break;
        case 'eel':
          ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1.2, r * 0.5);
          ctx.beginPath(); ctx.moveTo(r * 1.4, 0); ctx.bezierCurveTo(r * 0.4, -r * 0.9, -r * 0.8, r * 0.9, -r * 1.6, 0); ctx.bezierCurveTo(-r * 2.4, -r * 0.8, -r * 3, r * 0.5, -r * 3.6, 0); ctx.stroke();
          ctx.strokeStyle = shade(col, 40); ctx.lineWidth = Math.max(0.5, r * 0.15);
          ctx.beginPath(); ctx.moveTo(r * 1.2, r * 0.05); ctx.bezierCurveTo(r * 0.4, -r * 0.8, -r * 0.8, r * 0.95, -r * 1.6, r * 0.08); ctx.stroke();
          ctx.lineCap = 'butt';
          ctx.fillStyle = '#111';
          ctx.beginPath(); ctx.arc(r * 1.2, -r * 0.12, Math.max(0.5, r * 0.12), 0, TAU); ctx.fill();
          break;
        case 'beetle':
          ctx.strokeStyle = dark; ctx.lineWidth = Math.max(0.5, r * 0.18);
          ctx.beginPath();
          for (const k of [-0.5, 0, 0.5]) { ctx.moveTo(k * r, -r * 0.4); ctx.lineTo(k * r - r * 0.2, -r * 1.2); ctx.moveTo(k * r, r * 0.4); ctx.lineTo(k * r - r * 0.2, r * 1.2); }
          ctx.stroke();
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.ellipse(-r * 0.1, 0, r * 1.15, r * 0.8, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = dark;
          ctx.beginPath(); ctx.arc(r * 1.15, 0, r * 0.4, 0, TAU); ctx.fill();
          break;
        case 'ant': { // three round body parts, six legs and bent antennae
          ctx.strokeStyle = col; ctx.lineWidth = Math.max(0.5, r * 0.2); ctx.beginPath();
          for (const lx of [0.4, -0.1, -0.6]) { ctx.moveTo(r * lx, 0); ctx.lineTo(r * (lx + 0.3), -r * 1.1); ctx.moveTo(r * lx, 0); ctx.lineTo(r * (lx + 0.3), r * 1.1); }
          ctx.moveTo(r * 1.3, 0); ctx.lineTo(r * 1.9, -r * 0.6); ctx.moveTo(r * 1.3, 0); ctx.lineTo(r * 1.9, r * 0.6);
          ctx.stroke();
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.ellipse(-r * 1.3, 0, r * 0.85, r * 0.6, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.ellipse(r * 0.15, 0, r * 0.5, r * 0.38, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.arc(r * 1.0, 0, r * 0.42, 0, TAU); ctx.fill();
          break;
        }
        case 'wasp': { // slim, pinched waist, sharp black and yellow bands
          ctx.fillStyle = 'rgba(235,245,250,0.5)';
          ctx.beginPath(); ctx.ellipse(r * 0.2, -r * 0.9, r * 1.0, r * 0.4, -0.5, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.ellipse(r * 0.2, r * 0.9, r * 1.0, r * 0.4, 0.5, 0, TAU); ctx.fill();
          ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(-r * 1.0, 0, r * 0.95, r * 0.4, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = '#1a1a14';
          for (const bx of [-1.5, -0.9, -0.3]) ctx.fillRect(r * bx, -r * 0.34, r * 0.22, r * 0.68);
          ctx.fillRect(r * 0.05, -r * 0.08, r * 0.4, r * 0.16);
          ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(r * 0.5, 0, r * 0.42, r * 0.34, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = '#1a1a14'; ctx.beginPath(); ctx.arc(r * 1.0, 0, r * 0.3, 0, TAU); ctx.fill();
          break;
        }
        case 'bee': { // round, fuzzy and chubby with soft stripes
          ctx.fillStyle = 'rgba(235,245,250,0.6)';
          ctx.beginPath(); ctx.ellipse(-r * 0.1, -r * 0.95, r * 0.9, r * 0.55, -0.3, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.ellipse(-r * 0.1, r * 0.95, r * 0.9, r * 0.55, 0.3, 0, TAU); ctx.fill();
          ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(-r * 0.3, 0, r * 1.15, r * 0.8, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = shade(col, -55);
          ctx.fillRect(-r * 0.9, -r * 0.7, r * 0.35, r * 1.4); ctx.fillRect(-r * 0.2, -r * 0.78, r * 0.3, r * 1.56);
          ctx.fillStyle = shade(col, 30); ctx.beginPath(); ctx.arc(r * 0.8, 0, r * 0.4, 0, TAU); ctx.fill();
          break;
        }
        case 'wingbug':
          ctx.fillStyle = 'rgba(235,245,250,0.55)';
          ctx.beginPath(); ctx.ellipse(-r * 0.1, -r * 0.9, r * 1.1, r * 0.55, -0.4, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.ellipse(-r * 0.1, r * 0.9, r * 1.1, r * 0.55, 0.4, 0, TAU); ctx.fill();
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.ellipse(-r * 0.2, 0, r * 1.1, r * 0.38, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.arc(r * 0.95, 0, r * 0.38, 0, TAU); ctx.fill();
          break;
        case 'bat':
          ctx.fillStyle = dark;
          ctx.beginPath();
          ctx.moveTo(r * 0.3, -r * 0.2); ctx.lineTo(-r * 0.4, -r * 2.2); ctx.lineTo(-r * 0.9, -r * 1.2); ctx.lineTo(-r * 1.3, -r * 0.3);
          ctx.moveTo(r * 0.3, r * 0.2); ctx.lineTo(-r * 0.4, r * 2.2); ctx.lineTo(-r * 0.9, r * 1.2); ctx.lineTo(-r * 1.3, r * 0.3);
          ctx.fill();
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.ellipse(0, 0, r * 0.9, r * 0.5, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.arc(r * 0.95, 0, r * 0.38, 0, TAU); ctx.fill();
          break;
        case 'lizard':
          ctx.strokeStyle = dark; ctx.lineWidth = Math.max(0.8, r * 0.3);
          ctx.beginPath(); ctx.moveTo(-r * 1.2, 0); ctx.quadraticCurveTo(-r * 2.2, r * 0.6, -r * 3.2, -r * 0.2); ctx.stroke();
          ctx.lineWidth = Math.max(0.8, r * 0.2);
          ctx.beginPath();
          ctx.moveTo(r * 0.5, -r * 0.3); ctx.lineTo(r * 0.9, -r * 0.9); ctx.moveTo(r * 0.5, r * 0.3); ctx.lineTo(r * 0.9, r * 0.9);
          ctx.moveTo(-r * 0.7, -r * 0.3); ctx.lineTo(-r * 1.1, -r * 0.9); ctx.moveTo(-r * 0.7, r * 0.3); ctx.lineTo(-r * 1.1, r * 0.9);
          ctx.stroke();
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.ellipse(0, 0, r * 1.5, r * 0.55, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.ellipse(r * 1.6, 0, r * 0.55, r * 0.4, 0, 0, TAU); ctx.fill();
          break;
        default:
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
      }
      if (coat && coat.patch) {
        ctx.fillStyle = coat.patch;
        for (const [px, py, pr] of [[-0.5, -0.3, 0.38], [0.3, 0.3, 0.34], [-1, 0.25, 0.28], [0.9, -0.2, 0.22]]) { ctx.beginPath(); ctx.arc(px * r, py * r, pr * r, 0, TAU); ctx.fill(); }
      }
      if (sp.spots) {
        ctx.fillStyle = sp.spotColor || (sp.shape === 'deer' ? 'rgba(255,255,255,0.75)' : 'rgba(50,35,20,0.6)');
        for (const [px, py] of SPOTS) { ctx.beginPath(); ctx.arc(px * r, py * r, r * 0.13, 0, TAU); ctx.fill(); }
      }
      this.drawAccessories(ctx, sp.shape, r, Evo.profile && Evo.profile.get().acc[sp.id]);
      ctx.restore();

      // eye / small markers (unrotated)
      ctx.save();
      ctx.globalAlpha = alpha;
      if (a.pregnant) {
        ctx.fillStyle = '#ff7aa8';
        ctx.beginPath(); ctx.arc(x, y - r - 4, 2, 0, TAU); ctx.fill();
      }
      if (a.state === 'mate') {
        ctx.fillStyle = '#ff4d79';
        ctx.font = '10px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('♥', x, y - r - 3);
      }
      if (a.state === 'hunt' && a.huntPhase === 'freeze') {
        ctx.fillStyle = '#ff5a4a';
        ctx.beginPath(); ctx.arc(x, y - r - 4, 1.8, 0, TAU); ctx.fill();
      }
      if (a.state === 'flee') {
        ctx.fillStyle = '#ffd24a';
        ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('!', x, y - r - 3);
      }
      if (a.mature) {
        ctx.fillStyle = a.sex === 'M' ? '#5aa9ff' : '#ff8fb8';
        ctx.fillRect(x - 1, y + r + 2, 2.5, 2.5);
      }
      ctx.restore();
    }
  }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const c = v => Math.max(0, Math.min(255, v + amt));
    return 'rgb(' + c(n >> 16) + ',' + c((n >> 8) & 255) + ',' + c(n & 255) + ')';
  }

  Evo.Renderer = Renderer;
})(typeof window !== 'undefined' ? window : globalThis);
