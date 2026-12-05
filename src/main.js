/* App bootstrap and fixed-timestep game loop. */
(function (G) {
  const Evo = G.Evo;
  const BUDGET_MS = 14;

  // each mode keeps its own world, spawn switches and camera; only the active world runs
  const spawnCfg = {
    sandbox: Evo.params.spawn,
    tycoon: { global: true, species: {}, plants: { grass: true } },
  };

  const app = {
    mode: 'sandbox',
    worlds: { sandbox: new Evo.World(Evo.params), tycoon: null },
    cams: {},
    world: null,
    paused: false,
    stepOnce: false,
    speed: 1,
    selected: null,
    follow: false,
    reset(scenario) {
      this.world.reset(this.mode === 'tycoon' ? { mode: 'tycoon' } : scenario && scenario !== 'free' ? { scenario } : undefined);
      this.selected = null;
      this.renderer.setWorld(this.world);
      this.fit();
    },
    setMode(mode) {
      if (mode === this.mode) return;
      this.cams[this.mode] = Object.assign({}, this.renderer.cam);
      Evo.params.spawn = spawnCfg[mode];
      if (!this.worlds[mode]) this.worlds[mode] = new Evo.World(Evo.params, { mode });
      this.mode = mode;
      this.world = this.worlds[mode];
      if (this.world.sizeId !== Evo.params.size) Evo.setSize(this.world.sizeId);
      this.selected = null;
      this.follow = false;
      this.renderer.setWorld(this.world);
      this.fit();
      if (this.cams[mode]) { Object.assign(this.renderer.cam, this.cams[mode]); this.renderer.clampCam(); }
      this.ui.syncMode();
    },
    fit() {
      const main = document.getElementById('main');
      const w = Math.max(320, main.clientWidth);
      const h = Math.max(380, window.innerHeight - 330);
      this.renderer.resize(w, h);
    },
  };

  app.world = app.worlds.sandbox;
  app.renderer = new Evo.Renderer(document.getElementById('view'), app.world);
  const give = Number(new URLSearchParams(G.location ? G.location.search : '').get('give')); // testing: index.html?give=1000 adds Mauri to the signed-in account
  if (give > 0 && give <= 100000 && Evo.profile) { Evo.profile.earn(give); G.history.replaceState(null, '', G.location.pathname); }
  app.ui = new Evo.UI(app);
  app.fit();
  app.renderer.fitView();
  window.addEventListener('resize', () => app.fit());
  Evo.app = app;
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(ev, e => { if (Evo.sound) Evo.sound.unlock(); if (Evo.music && !(e.target.closest && e.target.closest('#musicBar'))) Evo.music.unlock(); });

  let last = performance.now(), acc = 0;
  function frame(now) {
    const delta = Math.min(0.1, (now - last) / 1000);
    last = now;
    const dt = Evo.params.dt;
    if (app.online) acc = 0;
    else if (app.stepOnce) { app.world.step(dt); app.stepOnce = false; }
    else if (!app.paused) {
      acc += delta * app.speed;
      const t0 = performance.now();
      while (acc >= dt) {
        app.world.step(dt);
        acc -= dt;
        if (performance.now() - t0 > BUDGET_MS) { acc = 0; break; }
      }
    } else acc = 0;
    if (app.follow && app.selected && !app.selected.dead) app.renderer.centerOn(app.selected.x, app.selected.y);
    if (!app.paused && Evo.sound) { const c = app.renderer.cam; Evo.sound.update(app.world, delta, { x: c.x, y: c.y, zoom: c.zoom, w: app.renderer.cssW, h: app.renderer.cssH }); }
    app.renderer.draw(app.ui.viewFlags());
    app.ui.update(now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})(typeof window !== 'undefined' ? window : globalThis);
