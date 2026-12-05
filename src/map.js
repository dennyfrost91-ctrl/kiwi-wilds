/* Terrain: water tiles, grass (with a type per tile) and standing plants of several species. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});
  const MUSH_PER_TILE = 4;
  const PCELL = 80; // plant spatial-grid cell size
  const WOODY = { tree: 1, shrub: 1, conifer: 1, palm: 1 };
  const FOREST_FLOOR = 3; // index of the 'litter' grass type

  class TileMap {
    constructor(params, opts) {
      this.p = params;
      this.sparse = !!(opts && opts.sparse); // tycoon: bare land, you plant it yourself
      this.tile = params.tile;
      this.cols = Math.floor(params.worldW / params.tile);
      this.rows = Math.floor(params.worldH / params.tile);
      this.w = this.cols * this.tile;
      this.h = this.rows * this.tile;
      const n = this.cols * this.rows;
      this.water = new Uint8Array(n);
      this.grass = new Float32Array(n);
      this.grassType = new Uint8Array(n);
      this.forest = new Uint8Array(n); // 1 = tile inside a forest (cover for animals, darker floor)
      this.biome = new Uint8Array(n); // index into Evo.biomes (0 = lowland, 1 = forest, ...)
      this.features = []; // special places: { id, x, y, kind } (caves, logs, boulders)
      this.nextFeatureId = 1;
      this.waterDist = new Uint8Array(n);
      this.distDirty = true;
      this.distTimer = 0;
      this.plantGrid = new Array(n).fill(null);
      this.mush = new Map();
      this.plants = [];
      this.plantCount = {};
      for (const id of Evo.plantIds) this.plantCount[id] = 0;
      this.pgc = Math.ceil(this.w / PCELL);
      this.pgr = Math.ceil(this.h / PCELL);
      this.pcells = Array.from({ length: this.pgc * this.pgr }, () => []);
      this.nextPlantId = 1;
      this.time = 0;
      this.grassTick = 0;
      this.regrow = Float32Array.from(Evo.grassTypes.map(g => g.regrow));
      this.waterDirty = true;
      this.grassVersion = 0; // renderer redraw hint
      this.terrainVersion = 0;
      this.shore = [];
      this.generate();
    }

    idx(tx, ty) { return ty * this.cols + tx; }
    inBounds(tx, ty) { return tx >= 0 && ty >= 0 && tx < this.cols && ty < this.rows; }

    generate() {
      const { cols, rows } = this;
      // lakes: a few noisy blobs
      const k = this.p.areaScale || 1;
      const lakes = Math.round((16 + Math.random() * 5) * k);
      for (let i = 0; i < lakes; i++) {
        const cx = 8 + Math.random() * (cols - 16);
        const cy = 6 + Math.random() * (rows - 12);
        const r = 1.5 + Math.random() * 2.8;
        const wob = Math.random() * 6.28;
        const reach = r * 1.5 + 2;
        for (let ty = Math.max(0, Math.floor(cy - reach)); ty <= Math.min(rows - 1, Math.ceil(cy + reach)); ty++) {
          for (let tx = Math.max(0, Math.floor(cx - reach)); tx <= Math.min(cols - 1, Math.ceil(cx + reach)); tx++) {
            const dx = tx - cx, dy = (ty - cy) * 1.2;
            const a = Math.atan2(dy, dx);
            const rr = r * (1 + 0.28 * Math.sin(a * 3 + wob) + 0.15 * Math.sin(a * 5 + wob * 2));
            if (dx * dx + dy * dy < rr * rr) this.water[this.idx(tx, ty)] = 1;
          }
        }
      }
      for (let i = 0; i < this.grass.length; i++) this.grass[i] = 0.5 + Math.random() * 0.5;
      this.paintGrassTypes();
      if (!this.sparse) this.generateBiomes();
      this.waterDirty = true;
      this.ensureWaterDist();
      if (!this.sparse) this.seedBiomes();

      // plant groves of mixed species, then scattered singles
      const shore = this.getShore();
      if (!this.sparse) this.generateForests();
      const groves = this.sparse ? 0 : Math.round(9 * k);
      for (let g = 0; g < groves; g++) {
        let cx = Math.random() * this.w, cy = Math.random() * this.h;
        if (g === 0 && shore.length) { const s = shore[Math.floor(Math.random() * shore.length)]; cx = s.x + 50; cy = s.y; } // starting grove beside a lake
        const n = 5 + Math.floor(Math.random() * 5);
        for (let i = 0; i < n; i++) {
          const a = Math.random() * 6.28, d = Math.random() * 110;
          this.seedRandom(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
        }
      }
      for (let i = 0; i < (this.sparse ? 0 : 40 * k); i++) this.seedRandom(Math.random() * this.w, Math.random() * this.h);
      this.waterDirty = true;
      this.terrainVersion++;
      if (!this.sparse) this.generateFeatures();
    }

    // forest types: a canopy mix (id, weight) over an understory of ferns and shrubs
    static forestTypes() {
      const under = [['ponga', 3], ['kawakawa', 2], ['supplejack', 2], ['kiekie', 1], ['mahoe', 1], ['hinau', 0.5], ['kohekohe', 0.5], ['hangehange', 0.6], ['five_finger', 0.5], ['lancewood', 0.4], ['native_clematis', 0.5], ['pate', 0.5], ['nz_flax_lily', 0.4], ['bush_lawyer', 0.5], ['native_orchid', 0.3], ['bracket_fungus', 0.6], ['ghost_fungus', 0.4], ['sky_blue_mushroom', 0.3], ['coral_fungus', 0.4], ['bird_nest_fungus', 0.4], ['wood_ear', 0.4], ['puffball', 0.3], ['fly_agaric', 0.2]];
      return [
        { name: 'podocarp', canopy: [['rimu', 3], ['totara', 2], ['matai', 1.5], ['kahikatea', 2], ['pukatea', 0.6], ['northern_rata', 0.6]], under },
        { name: 'beech', canopy: [['red_beech', 3], ['silver_beech', 3]], under: [['ponga', 3], ['kawakawa', 2], ['supplejack', 1], ['bracket_fungus', 0.6], ['sky_blue_mushroom', 0.4], ['coral_fungus', 0.4]] },
        { name: 'kauri', canopy: [['kauri', 3], ['rimu', 1], ['tawa', 1.5]], under },
        { name: 'broadleaf', canopy: [['tawa', 3], ['karaka', 1.5], ['kowhai', 1], ['rimu', 1]], under },
        { name: 'coastal', canopy: [['pohutukawa', 3], ['karaka', 1.5], ['nikau', 2]], under: [['harakeke', 1], ['kawakawa', 1.5], ['ti_kouka', 1]] },
      ];
    }

    pickWeighted(list) {
      const ok = list.filter(e => Evo.plants[e[0]]);
      let tot = 0;
      for (const e of ok) tot += e[1];
      let r = Math.random() * tot;
      for (const e of ok) { r -= e[1]; if (r <= 0) return e[0]; }
      return ok.length ? ok[0][0] : null;
    }

    // dense stands of trees on a forest floor, one forest type each
    generateForests() {
      const { cols, rows } = this, types = TileMap.forestTypes();
      const count = Math.round(5 * (this.p.areaScale || 1));
      for (let f = 0; f < count; f++) {
        const ft = types[Math.floor(Math.random() * types.length)];
        const r = 4 + Math.random() * 5, wob = Math.random() * 6.28;
        const cx = r + Math.random() * (cols - 2 * r), cy = r + Math.random() * (rows - 2 * r);
        const reach = Math.ceil(r * 1.5) + 1;
        for (let ty = Math.max(0, Math.floor(cy - reach)); ty <= Math.min(rows - 1, Math.ceil(cy + reach)); ty++) {
          for (let tx = Math.max(0, Math.floor(cx - reach)); tx <= Math.min(cols - 1, Math.ceil(cx + reach)); tx++) {
            const dx = tx - cx, dy = ty - cy;
            const rr = r * (1 + 0.3 * Math.sin(Math.atan2(dy, dx) * 3 + wob) + 0.15 * Math.sin(Math.atan2(dy, dx) * 5 + wob * 2));
            const d2 = dx * dx + dy * dy;
            if (d2 >= rr * rr) continue;
            const i = this.idx(tx, ty);
            if (this.water[i] || this.biome[i] > 1) continue;
            this.forest[i] = 1;
            this.biome[i] = 1;
            this.grassType[i] = FOREST_FLOOR;
            const density = 0.62 - 0.3 * (d2 / (rr * rr));
            if (this.plantGrid[i] || Math.random() > density) continue;
            for (let tries = 0; tries < 4; tries++) {
              const id = this.pickWeighted(Math.random() < 0.7 ? ft.canopy : ft.under);
              const sp = id && Evo.plants[id];
              if (!sp || !this.habitatOk(sp, (tx + 0.5) * this.tile, (ty + 0.5) * this.tile)) continue;
              const v = this.addPlant((tx + 0.5) * this.tile, (ty + 0.5) * this.tile, id);
              if (v) { v.fruit = Math.random() * sp.maxFruit; v.age = Math.random() * v.life * 0.8; }
              break;
            }
          }
        }
      }
    }

    forestAt(x, y) {
      const tx = Math.floor(x / this.tile), ty = Math.floor(y / this.tile);
      return this.inBounds(tx, ty) && this.forest[ty * this.cols + tx] === 1;
    }

    // weighted-random plant of a species that suits the spot
    seedRandom(x, y) {
      const tx = Math.floor(x / this.tile), ty = Math.floor(y / this.tile);
      const here = this.inBounds(tx, ty) ? Evo.biomes[this.biome[this.idx(tx, ty)]].id : 'lowland';
      const ids = Evo.plantIds.filter(id => Evo.plants[id].weight > 0 && (!Evo.plants[id].biomes || Evo.plants[id].biomes.indexOf(here) >= 0));
      if (!ids.length) return null;
      for (let tries = 0; tries < 6; tries++) {
        let tot = 0;
        for (const id of ids) tot += Evo.plants[id].weight;
        let r = Math.random() * tot, pick = ids[0];
        for (const id of ids) { r -= Evo.plants[id].weight; if (r <= 0) { pick = id; break; } }
        if (!this.habitatOk(Evo.plants[pick], x, y)) continue;
        const v = this.addPlant(x, y, pick);
        if (v) { v.fruit = Math.random() * v.sp.maxFruit; v.age = Math.random() * v.life * 0.8; }
        return v;
      }
      return null;
    }

    // ---------------- biomes ----------------
    biomeAt(x, y) {
      const tx = Math.floor(x / this.tile), ty = Math.floor(y / this.tile);
      return this.inBounds(tx, ty) ? this.biome[ty * this.cols + tx] : 0;
    }

    // land tiles (not water) of one biome, rebuilt whenever the terrain changes
    biomeTiles(bi) {
      if (!this._bt || this._btV !== this.terrainVersion || this._btN !== this.biome.length) {
        this._bt = Evo.biomes.map(() => []);
        for (let i = 0; i < this.biome.length; i++) if (!this.water[i]) this._bt[this.biome[i]].push(i);
        this._btV = this.terrainVersion; this._btN = this.biome.length;
      }
      return this._bt[bi];
    }

    // a random spot inside any of the listed biome indices (null if none exist on this map)
    randomBiomePoint(list) {
      let tot = 0;
      const ts = [];
      for (const bi of list) { const t = this.biomeTiles(bi); if (t.length) { ts.push(t); tot += t.length; } }
      if (!tot) return null;
      let r = Math.random() * tot, t = ts[0];
      for (const c of ts) { if (r < c.length) { t = c; break; } r -= c.length; }
      const i = t[Math.floor(Math.random() * t.length)];
      return { x: ((i % this.cols) + Math.random()) * this.tile, y: (Math.floor(i / this.cols) + Math.random()) * this.tile };
    }

    // roughly the closest spot in one of the listed biomes, found by sampling
    nearBiomePoint(x, y, list, samples) {
      let best = null, bd = Infinity;
      for (const bi of list) {
        const t = this.biomeTiles(bi);
        if (!t.length) continue;
        for (let s = 0; s < (samples || 20); s++) {
          const i = t[Math.floor(Math.random() * t.length)];
          const px = ((i % this.cols) + 0.5) * this.tile, py = (Math.floor(i / this.cols) + 0.5) * this.tile;
          const d = (px - x) * (px - x) + (py - y) * (py - y);
          if (d < bd) { bd = d; best = { x: px, y: py }; }
        }
      }
      return best;
    }

    setBiomeTile(i, b) {
      this.biome[i] = b.index;
      this.forest[i] = b.id === 'forest' ? 1 : 0;
      if (b.grass) this.grassType[i] = Evo.grassTypes.findIndex(g => g.id === b.grass);
      const v = this.plantGrid[i];
      if (v && v.sp.biomes && v.sp.biomes.indexOf(b.id) < 0) this.removePlant(v);
    }

    // chance of a plant on a tile that belongs to this biome
    seedBiomeTile(i, b) {
      if (this.plantGrid[i] || this.water[i] || Math.random() > b.density) return;
      const tx = i % this.cols, ty = Math.floor(i / this.cols), x = (tx + 0.5) * this.tile, y = (ty + 0.5) * this.tile;
      let id = null;
      if (b.id === 'forest') {
        const types = TileMap.forestTypes(), ft = types[Math.floor(Math.random() * types.length)];
        id = this.pickWeighted(Math.random() < 0.7 ? ft.canopy : ft.under);
      } else if (b.plants) id = this.pickWeighted(b.plants);
      else { this.seedRandom(x, y); return; }
      const sp = id && Evo.plants[id];
      if (!sp || !this.habitatOk(sp, x, y)) return;
      const v = this.addPlant(x, y, id);
      if (v) { v.fruit = Math.random() * sp.maxFruit; v.age = Math.random() * v.life * 0.8; }
    }

    // paint a biome in a disc of rad tiles (a wobbly blob when wob is given); returns the tiles changed
    paintBiome(x, y, rad, id, opts) {
      opts = opts || {};
      const b = Evo.biomes[Evo.biomeIndex[id]];
      if (!b) return 0;
      const { cols, rows } = this, cx = x / this.tile, cy = y / this.tile;
      const reach = Math.ceil(rad * 1.5) + 1;
      let lowType = -1;
      if (!b.grass) {
        const ok = Evo.grassTypes.filter(g => g.weight > 0 && g.id !== 'litter');
        let r = Math.random() * ok.reduce((s, g) => s + g.weight, 0);
        for (const g of ok) { r -= g.weight; if (r <= 0) { lowType = Evo.grassTypes.indexOf(g); break; } }
        if (lowType < 0) lowType = 0;
      }
      const tiles = [];
      for (let ty = Math.max(0, Math.floor(cy - reach)); ty <= Math.min(rows - 1, Math.ceil(cy + reach)); ty++) {
        for (let tx = Math.max(0, Math.floor(cx - reach)); tx <= Math.min(cols - 1, Math.ceil(cx + reach)); tx++) {
          const dx = tx + 0.5 - cx, dy = ty + 0.5 - cy;
          let rr = rad;
          if (opts.wob !== undefined) { const a = Math.atan2(dy, dx); rr = rad * (1 + 0.3 * Math.sin(a * 3 + opts.wob) + 0.15 * Math.sin(a * 5 + opts.wob * 2)); }
          if (dx * dx + dy * dy > rr * rr) continue;
          const i = ty * cols + tx;
          if (this.water[i] || this.biome[i] === b.index) continue;
          this.setBiomeTile(i, b);
          if (lowType >= 0) this.grassType[i] = lowType;
          tiles.push(i);
        }
      }
      if (opts.pools && b.pools && tiles.length > 6) {
        const n = 1 + Math.floor(rad / 2);
        for (let k = 0; k < n; k++) {
          const c = tiles[Math.floor(Math.random() * tiles.length)], px = c % cols, py = Math.floor(c / cols), pr = 0.9 + Math.random() * 0.9;
          for (let yy = Math.floor(py - 2); yy <= py + 2; yy++) for (let xx = Math.floor(px - 2); xx <= px + 2; xx++) {
            if (!this.inBounds(xx, yy) || (xx - px) * (xx - px) + (yy - py) * (yy - py) > pr * pr) continue;
            const j = yy * cols + xx;
            this.water[j] = 1;
            if (this.plantGrid[j]) this.removePlant(this.plantGrid[j]);
            for (const m of (this.mush.get(j) || []).slice()) this.removePlant(m);
          }
        }
        this.waterDirty = true; this.distDirty = true;
      }
      if (opts.seed) { this.ensureWaterDist(); for (const i of tiles) this.seedBiomeTile(i, b); }
      if (tiles.length) { this.terrainVersion++; this.grassVersion++; }
      return tiles.length;
    }

    // world generation: patches of the special biomes (before forests, which keep out of them)
    generateBiomes() {
      const k = this.p.areaScale || 1, { cols, rows } = this;
      const plan = [['alpine', 1, 5, 9], ['wetland', 1.5, 3, 5], ['dunes', 1.5, 4, 6], ['scrub', 2, 4, 7], ['thermal', 0.5, 3, 4.5]];
      this.waterDirty = true;
      const shore = this.getShore();
      for (const [id, per, r0, r1] of plan) {
        const n = Math.max(1, Math.round(per * k));
        for (let c = 0; c < n; c++) {
          let x = (4 + Math.random() * (cols - 8)) * this.tile, y = (4 + Math.random() * (rows - 8)) * this.tile;
          if ((id === 'dunes' || (id === 'wetland' && Math.random() < 0.6)) && shore.length) { const s = shore[Math.floor(Math.random() * shore.length)]; x = s.x; y = s.y; }
          this.paintBiome(x, y, r0 + Math.random() * (r1 - r0), id, { wob: Math.random() * 6.28, pools: id === 'wetland' });
        }
      }
    }

    // ---------------- special features ----------------
    addFeature(x, y, kind) {
      if (!Evo.featureKinds[kind]) return null;
      const [tx, ty] = this.tileOf(x, y);
      if (!this.inBounds(tx, ty) || this.water[this.idx(tx, ty)]) return null;
      for (const f of this.features) if (Math.hypot(f.x - x, f.y - y) < 26) return null;
      const f = { id: this.nextFeatureId++, kind, x, y };
      this.features.push(f);
      return f;
    }

    removeFeatureAt(x, y, r) {
      let best = null, bd = r * r;
      for (const f of this.features) { const d = (f.x - x) * (f.x - x) + (f.y - y) * (f.y - y); if (d < bd) { bd = d; best = f; } }
      if (!best) return false;
      this.features.splice(this.features.indexOf(best), 1);
      best.gone = true;
      return true;
    }

    // nearest feature of a kind the animal can use, within r
    featureFor(sp, x, y, r, skip) {
      let best = null, bd = r * r;
      for (const f of this.features) {
        if (skip && skip(f)) continue;
        const d = (f.x - x) * (f.x - x) + (f.y - y) * (f.y - y);
        if (d < bd && Evo.featureFits(sp, f.kind)) { bd = d; best = f; }
      }
      return best;
    }

    generateFeatures() {
      for (const kind in Evo.featureKinds) {
        const k = Evo.featureKinds[kind], tiles = [];
        for (const b of k.biomes) for (const i of this.biomeTiles(Evo.biomeIndex[b])) tiles.push(i);
        const n = Math.round(tiles.length / k.per);
        for (let c = 0; c < n; c++) {
          const i = tiles[Math.floor(Math.random() * tiles.length)];
          this.addFeature(((i % this.cols) + 0.5) * this.tile + (Math.random() - 0.5) * 10, (Math.floor(i / this.cols) + 0.5) * this.tile + (Math.random() - 0.5) * 10, kind);
        }
      }
    }

    // plants for the special biomes, once the water distances are known
    seedBiomes() {
      for (let i = 0; i < this.biome.length; i++) {
        const bi = this.biome[i];
        if (bi > 1) this.seedBiomeTile(i, Evo.biomes[bi]);
      }
    }

    // multiplicatively-weighted Voronoi patches of grass types
    // (optionally only the tiles in [x0,x1) x [y0,y1), used when the map grows)
    paintGrassTypes(x0, y0, x1, y1) {
      const types = Evo.grassTypes, part = x0 !== undefined;
      if (!part) { x0 = 0; y0 = 0; x1 = this.cols; y1 = this.rows; }
      const n = part ? Math.max(1, Math.round((x1 - x0) * (y1 - y0) / 104)) : Math.round(22 * (this.p.areaScale || 1));
      const seeds = [];
      let tot = 0;
      for (const t of types) tot += t.weight;
      for (let i = 0; i < n; i++) {
        let r = Math.random() * tot, type = 0;
        for (let j = 0; j < types.length; j++) { r -= types[j].weight; if (r <= 0) { type = j; break; } }
        seeds.push({ x: x0 + Math.random() * (x1 - x0), y: y0 + Math.random() * (y1 - y0), type, m: 0.75 + Math.random() * 0.6 });
      }
      for (let ty = y0; ty < y1; ty++) {
        for (let tx = x0; tx < x1; tx++) {
          let best = 0, bd = Infinity;
          for (const s of seeds) {
            const d = ((s.x - tx) * (s.x - tx) + (s.y - ty) * (s.y - ty)) * s.m;
            if (d < bd) { bd = d; best = s.type; }
          }
          this.grassType[ty * this.cols + tx] = best;
        }
      }
    }

    // add land on the right and/or bottom; everything already placed keeps its position
    grow(addCols, addRows) {
      const oc = this.cols, orows = this.rows, nc = oc + addCols, nr = orows + addRows, n = nc * nr;
      const widen = (Arr, old, fill) => {
        const a = new Arr(n);
        if (fill) a.fill(fill);
        for (let ty = 0; ty < orows; ty++) a.set(old.subarray(ty * oc, (ty + 1) * oc), ty * nc);
        return a;
      };
      this.water = widen(Uint8Array, this.water);
      this.grass = widen(Float32Array, this.grass);
      this.grassType = widen(Uint8Array, this.grassType);
      this.forest = widen(Uint8Array, this.forest);
      this.biome = widen(Uint8Array, this.biome);
      this.waterDist = widen(Uint8Array, this.waterDist, 255);
      for (let ty = 0; ty < nr; ty++) {
        for (let tx = ty < orows ? oc : 0; tx < nc; tx++) this.grass[ty * nc + tx] = 0.5 + Math.random() * 0.5;
      }
      this.cols = nc; this.rows = nr;
      this.w = nc * this.tile; this.h = nr * this.tile;
      this.plantGrid = new Array(n).fill(null);
      this.mush = new Map();
      for (const v of this.plants) {
        if (v.sp.mushroom) { const k = v.ty * nc + v.tx, l = this.mush.get(k) || []; l.push(v); this.mush.set(k, l); }
        else this.plantGrid[v.ty * nc + v.tx] = v;
      }
      this.pgc = Math.ceil(this.w / PCELL);
      this.pgr = Math.ceil(this.h / PCELL);
      this.pcells = Array.from({ length: this.pgc * this.pgr }, () => []);
      for (const v of this.plants) {
        const cx = Math.min(this.pgc - 1, Math.floor(v.x / PCELL)), cy = Math.min(this.pgr - 1, Math.floor(v.y / PCELL));
        v.cell = cy * this.pgc + cx;
        this.pcells[v.cell].push(v);
      }
      if (addCols) this.paintGrassTypes(oc, 0, nc, nr);
      if (addRows) this.paintGrassTypes(0, orows, oc, nr);
      this.waterDirty = true; this.distDirty = true;
      this.terrainVersion++;
      this.grassVersion++;
    }

    // tiles from the nearest water (BFS), capped; used for wet/dry plant habitat
    ensureWaterDist() {
      if (!this.distDirty) return;
      this.distDirty = false;
      const { cols, rows, water } = this, d = this.waterDist, n = cols * rows;
      const q = new Int32Array(n);
      let head = 0, tail = 0;
      for (let i = 0; i < n; i++) { if (water[i]) { d[i] = 0; q[tail++] = i; } else d[i] = 255; }
      while (head < tail) {
        const i = q[head++], nd = d[i] + 1;
        if (nd > 60) continue;
        const tx = i % cols;
        if (tx > 0 && d[i - 1] > nd) { d[i - 1] = nd; q[tail++] = i - 1; }
        if (tx < cols - 1 && d[i + 1] > nd) { d[i + 1] = nd; q[tail++] = i + 1; }
        if (i >= cols && d[i - cols] > nd) { d[i - cols] = nd; q[tail++] = i - cols; }
        if (i < n - cols && d[i + cols] > nd) { d[i + cols] = nd; q[tail++] = i + cols; }
      }
    }

    // fungi that need a host: a rotting log, or a plant (an id, or 'group:name') within two tiles
    hostNear(sp, x, y) {
      for (const n of sp.needs) {
        if (n === 'log') { for (const f of this.features) if (f.kind === 'log' && Math.hypot(f.x - x, f.y - y) < 40) return true; continue; }
        const tx = Math.floor(x / this.tile), ty = Math.floor(y / this.tile);
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
          if (!this.inBounds(tx + dx, ty + dy)) continue;
          const v = this.plantGrid[this.idx(tx + dx, ty + dy)];
          if (v && (n.startsWith('group:') ? v.sp.group === n.slice(6) : v.sp.id === n)) return true;
        }
      }
      return false;
    }

    habitatOk(sp, x, y) {
      if (sp.needs && !this.hostNear(sp, x, y)) return false;
      const tx = Math.floor(x / this.tile), ty = Math.floor(y / this.tile);
      if (!this.inBounds(tx, ty)) return false;
      if (sp.biomes && sp.biomes.indexOf(Evo.biomes[this.biome[this.idx(tx, ty)]].id) < 0) return false;
      if (sp.habitat === 'any') return true;
      const d = this.waterDist[this.idx(tx, ty)];
      return sp.habitat === 'wet' ? d <= 6 : d >= 4;
    }

    tileOf(x, y) { return [Math.floor(x / this.tile), Math.floor(y / this.tile)]; }

    isWaterAt(x, y) {
      const tx = Math.floor(x / this.tile), ty = Math.floor(y / this.tile);
      if (!this.inBounds(tx, ty)) return true; // out of bounds is a wall
      return this.water[this.idx(tx, ty)] === 1;
    }

    addWater(x, y) {
      const [tx, ty] = this.tileOf(x, y);
      if (!this.inBounds(tx, ty)) return false;
      const i = this.idx(tx, ty);
      if (this.water[i]) return false;
      this.water[i] = 1;
      const v = this.plantGrid[i];
      if (v) this.removePlant(v);
      for (const m of (this.mush.get(i) || []).slice()) this.removePlant(m);
      this.waterDirty = true; this.distDirty = true;
      this.terrainVersion++;
      return true;
    }

    removeWater(x, y) {
      const [tx, ty] = this.tileOf(x, y);
      if (!this.inBounds(tx, ty)) return false;
      const i = this.idx(tx, ty);
      if (!this.water[i]) return false;
      this.water[i] = 0;
      this.waterDirty = true; this.distDirty = true;
      this.terrainVersion++;
      return true;
    }

    // water tiles with a land neighbour: places an animal can stand to drink
    getShore() {
      if (this.waterDirty) {
        this.shore = [];
        const { cols, rows, tile } = this;
        for (let ty = 0; ty < rows; ty++) {
          for (let tx = 0; tx < cols; tx++) {
            if (!this.water[this.idx(tx, ty)]) continue;
            const land =
              (tx > 0 && !this.water[this.idx(tx - 1, ty)]) ||
              (tx < cols - 1 && !this.water[this.idx(tx + 1, ty)]) ||
              (ty > 0 && !this.water[this.idx(tx, ty - 1)]) ||
              (ty < rows - 1 && !this.water[this.idx(tx, ty + 1)]);
            if (land) this.shore.push({ x: (tx + 0.5) * tile, y: (ty + 0.5) * tile });
          }
        }
        this.waterDirty = false;
      }
      return this.shore;
    }

    // box (optional, from Evo.economy.fenceBox) limits every find* below to a fenced enclosure via box.has(x, y)
    findWater(x, y, r, box) {
      const shore = this.getShore();
      let best = null, bd = r * r;
      for (let i = 0; i < shore.length; i++) {
        const s = shore[i];
        if (box && !box.has(s.x, s.y)) continue;
        const dx = s.x - x, dy = s.y - y, d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = s; }
      }
      return best;
    }

    // best plant of a food kind (optionally only some species) with enough stock within r;
    // richer plants count as closer (distance / energy)
    findPlant(x, y, r, minFruit, food, only, box, avoid) {
      const gc = this.pgc, gr = this.pgr;
      const cx0 = Math.max(0, Math.floor((x - r) / PCELL)), cx1 = Math.min(gc - 1, Math.floor((x + r) / PCELL));
      const cy0 = Math.max(0, Math.floor((y - r) / PCELL)), cy1 = Math.min(gr - 1, Math.floor((y + r) / PCELL));
      const r2 = r * r;
      let best = null, bs = Infinity;
      for (let cy = cy0; cy <= cy1; cy++) {
        for (let cx = cx0; cx <= cx1; cx++) {
          const cell = this.pcells[cy * gc + cx];
          for (let i = 0; i < cell.length; i++) {
            const v = cell[i], sp = v.sp;
            if (v.fruit < minFruit || sp.food !== food) continue;
            if (only && only.indexOf(sp.id) < 0) continue;
            if (avoid && avoid[sp.id]) continue;
            if (box && !box.has(v.x, v.y)) continue;
            const dx = v.x - x, dy = v.y - y, d = dx * dx + dy * dy;
            if (d > r2) continue;
            const sc = d / (sp.energy * sp.energy);
            if (sc < bs) { bs = sc; best = v; }
          }
        }
      }
      return best;
    }

    // best tile with grass >= minGrass within r; gw[type] weights how appealing each grass type is
    // (0 = ignored). Returns an object with x, y, i and w, or null.
    // wet = look at water tiles instead (aquatic food shares the grass array)
    findGrass(x, y, r, minGrass, gw, box, wet) {
      const t = this.tile;
      const tx0 = Math.max(0, Math.floor((x - r) / t)), tx1 = Math.min(this.cols - 1, Math.floor((x + r) / t));
      const ty0 = Math.max(0, Math.floor((y - r) / t)), ty1 = Math.min(this.rows - 1, Math.floor((y + r) / t));
      let best = -1, bs = Infinity, bw = 1;
      const r2 = r * r;
      for (let ty = ty0; ty <= ty1; ty++) {
        const cy = (ty + 0.5) * t, dy = cy - y;
        for (let tx = tx0; tx <= tx1; tx++) {
          const i = ty * this.cols + tx;
          if (!!this.water[i] !== !!wet || this.grass[i] < minGrass) continue;
          const w = gw ? gw[this.grassType[i]] : 1;
          if (w <= 0) continue;
          if (box && !box.has((tx + 0.5) * t, cy)) continue;
          const dx = (tx + 0.5) * t - x, d = dx * dx + dy * dy;
          if (d > r2) continue;
          const sc = d / (w * w);
          if (sc < bs) { bs = sc; best = i; bw = w; }
        }
      }
      if (best < 0) return null;
      const tx = best % this.cols, ty = (best - tx) / this.cols;
      return { x: (tx + 0.5) * t, y: (ty + 0.5) * t, i: best, w: bw };
    }

    addPlant(x, y, spId) {
      const sp = Evo.plants[spId || 'supplejack'];
      if (!sp) return null;
      const [tx, ty] = this.tileOf(x, y);
      if (!this.inBounds(tx, ty)) return null;
      const i = this.idx(tx, ty);
      const mush = !!sp.mushroom;
      if (this.water[i] || (!mush && this.plantGrid[i])) return null;
      if (mush && (this.mush.get(i) || []).length >= MUSH_PER_TILE) return null;
      const jit = mush ? this.tile * 0.8 : 0;
      const v = {
        id: this.nextPlantId++, sp, x: (tx + 0.5) * this.tile + (Math.random() - 0.5) * jit, y: (ty + 0.5) * this.tile + (Math.random() - 0.5) * jit, tx, ty,
        fruit: 0.5, age: 0, life: sp.life * (0.6 + Math.random() * 0.8),
      };
      if (mush) { const l = this.mush.get(i) || []; l.push(v); this.mush.set(i, l); } else this.plantGrid[i] = v;
      this.plants.push(v);
      this.plantCount[sp.id]++;
      const cx = Math.min(this.pgc - 1, Math.floor(v.x / PCELL)), cy = Math.min(this.pgr - 1, Math.floor(v.y / PCELL));
      v.cell = cy * this.pgc + cx;
      this.pcells[v.cell].push(v);
      return v;
    }

    removePlant(v) {
      if (v.dead) return;
      v.dead = true;
      const i = this.idx(v.tx, v.ty);
      if (v.sp.mushroom) { const l = this.mush.get(i); if (l) { const q = l.indexOf(v); if (q >= 0) l.splice(q, 1); } }
      else if (this.plantGrid[i] === v) this.plantGrid[i] = null;
      this.plantCount[v.sp.id]--;
      let k = this.plants.indexOf(v);
      if (k >= 0) this.plants.splice(k, 1);
      const c = this.pcells[v.cell];
      k = c.indexOf(v);
      if (k >= 0) c.splice(k, 1);
    }

    // nearest tree or shrub (for hollows and tree nests)
    findTree(x, y, r, box) {
      const gc = this.pgc, gr = this.pgr;
      const cx0 = Math.max(0, Math.floor((x - r) / PCELL)), cx1 = Math.min(gc - 1, Math.floor((x + r) / PCELL));
      const cy0 = Math.max(0, Math.floor((y - r) / PCELL)), cy1 = Math.min(gr - 1, Math.floor((y + r) / PCELL));
      let best = null, bd = r * r;
      for (let cy = cy0; cy <= cy1; cy++) {
        for (let cx = cx0; cx <= cx1; cx++) {
          const cell = this.pcells[cy * gc + cx];
          for (let i = 0; i < cell.length; i++) {
            const v = cell[i];
            if (!WOODY[v.sp.shape]) continue;
            if (box && !box.has(v.x, v.y)) continue;
            const dx = v.x - x, dy = v.y - y, d = dx * dx + dy * dy;
            if (d < bd) { bd = d; best = v; }
          }
        }
      }
      return best;
    }

    plantNear(x, y, r) {
      let best = null, bd = r * r;
      for (const v of this.plants) {
        const dx = v.x - x, dy = v.y - y, d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = v; }
      }
      return best;
    }

    nearestLand(x, y) {
      for (let r = 1; r < 30; r++) {
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * 6.283;
          const nx = x + Math.cos(a) * r * this.tile, ny = y + Math.sin(a) * r * this.tile;
          if (!this.isWaterAt(nx, ny)) return { x: nx, y: ny };
        }
      }
      return { x: this.w / 2, y: this.h / 2 };
    }

    inLake(x, y) {
      const tx = Math.floor(x / this.tile), ty = Math.floor(y / this.tile);
      return this.inBounds(tx, ty) && this.water[this.idx(tx, ty)] === 1;
    }

    // is the straight line between two points all water? (a fish cannot cross land)
    swimLink(x0, y0, x1, y1) {
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (this.tile * 0.5));
      for (let k = 1; k <= n; k++) if (!this.inLake(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n)) return false;
      return true;
    }

    nearestWater(x, y) {
      if (this.inLake(x, y)) return { x, y };
      for (let r = 1; r < 30; r++) {
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * 6.283, nx = x + Math.cos(a) * r * this.tile, ny = y + Math.sin(a) * r * this.tile;
          if (this.inLake(nx, ny)) return { x: nx, y: ny };
        }
      }
      return null;
    }

    randomWaterPoint() {
      for (let i = 0; i < 200; i++) {
        const x = Math.random() * this.w, y = Math.random() * this.h;
        if (this.inLake(x, y)) return { x, y };
      }
      const sh = this.getShore();
      return sh.length ? sh[Math.floor(Math.random() * sh.length)] : null;
    }

    randomLandPoint() {
      for (let i = 0; i < 50; i++) {
        const x = Math.random() * this.w, y = Math.random() * this.h;
        if (!this.isWaterAt(x, y)) return { x, y };
      }
      return { x: this.w / 2, y: this.h / 2 };
    }

    // growth multiplier of a plant species this moment (masting years boom, others are quiet)
    mastFactor(sp) {
      const m = sp.mast;
      if (!m) return 1;
      return (this.time % m.every) < m.length ? m.boost : m.off;
    }

    update(dt) {
      const p = this.p;
      const spawnOk = p.spawn.global;
      this.time += dt;
      if (this.distDirty) { this.distTimer += dt; if (this.distTimer > 1) { this.distTimer = 0; this.ensureWaterDist(); } }
      let pdt = dt; // big maps grow their plants in bigger, rarer steps
      if (this.plants.length > 10000) { this.plantAcc = (this.plantAcc || 0) + dt; this.plantN = (this.plantN || 0) + 1; if (this.plantN % 4) pdt = 0; else { pdt = this.plantAcc; this.plantAcc = 0; } }
      const base = pdt / Math.max(1, p.fruitGrowTime);
      const cap = Math.max(1, p.maxPlants);
      const total = this.plants.length;
      const mast = {};
      const dying = [];
      const fx = this.fx, gr = fx && fx.grow, seedK = fx ? fx.seed : 1;
      for (let i = 0; pdt > 0 && i < this.plants.length; i++) {
        const v = this.plants[i], sp = v.sp;
        if (v.fruit < sp.maxFruit) {
          let mm = 1;
          if (sp.mast) { if (mast[sp.id] === undefined) mast[sp.id] = this.mastFactor(sp); mm = mast[sp.id]; }
          v.fruit = Math.min(sp.maxFruit, v.fruit + base * sp.grow * mm * (gr ? gr[sp.food] || 1 : 1));
        }
        if (!spawnOk) continue;
        v.age += pdt;
        if (v.age > v.life) { dying.push(v); continue; }
        if (v.fruit >= sp.maxFruit * 0.75 && total < cap && p.plantSpread > 0 && p.spawn.plants[sp.id] !== false &&
          this.plantCount[sp.id] < cap * 0.22 && Math.random() < 0.0035 * p.plantSpread * sp.spread * seedK * pdt) {
          const a = Math.random() * 6.283, d = sp.seedDist[0] + Math.random() * (sp.seedDist[1] - sp.seedDist[0]);
          const nx = v.x + Math.cos(a) * d, ny = v.y + Math.sin(a) * d;
          if (this.habitatOk(sp, nx, ny)) this.addPlant(nx, ny, sp.id);
        }
      }
      for (const v of dying) this.removePlant(v);
      // grass regrows in batches, each type at its own pace
      this.grassTick += dt;
      if (this.grassTick >= 0.5) {
        const dg = this.grassTick * 0.007 * p.grassRegrow * (gr ? gr.grass : 1);
        this.grassTick = 0;
        if (spawnOk && p.spawn.plants.grass !== false && dg > 0) {
          const g = this.grass, gt = this.grassType, rg = this.regrow;
          for (let i = 0; i < g.length; i++) if (g[i] < 1) g[i] = Math.min(1, g[i] + dg * rg[gt[i]]);
        }
        this.grassVersion++;
      }
    }
  }

  Evo.TileMap = TileMap;
})(typeof window !== 'undefined' ? window : globalThis);
