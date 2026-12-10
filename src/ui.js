/* DOM controls: playback, camera, tools, sliders, spawn toggles, species panel, inspector. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});
  const $ = id => document.getElementById(id);
  const SPEEDS = [1, 2, 5, 10, 20, 50];
  const FOOD_W = 1100;
  const BOTH = ["sandbox", "tycoon"];
  const TOOLS = [
    { id: "inspect", label: "Inspect", modes: BOTH, hint: "Click an animal to see its genes, a plant to see what it is and who eats it, or a home to look inside it. Drag empty ground to pan, wheel to zoom." },
    { id: "add", label: "Add animal", modes: ["sandbox"], hint: "Click to place the chosen species (adult). Drag for several. Right-drag pans." },
    { id: "eco", label: "Add ecosystem", modes: ["sandbox"], hint: "Pick one of 5 ecosystems, then click to paint its land and fill it with its animals." },
    { id: "buy", label: "Place purchase", modes: ["tycoon"], hint: "Pick something in the shop (or Place from your inventory), then click inside an enclosure. Plants can be dragged. Right-drag pans." },
    { id: "plot", label: "Buy enclosure", modes: ["tycoon"], hint: "Click a shaded plot to buy it as a new enclosure (the price is on the plot; each one costs more than the last). It gets a fence and a small pond. Right-drag pans." },
    { id: "expand", label: "Expand enclosure", modes: ["tycoon"], hint: "Click one of your enclosures to select it, then click a green plot touching it to add that plot (it costs more the bigger the enclosure gets). Joined plots share one fence and animals roam all of it. Right-drag pans." },
    { id: "delenc", label: "Delete enclosure", modes: ["tycoon"], hint: "Click one of your enclosures to delete it. Its animals go to your inventory and you get part of what its plots cost back. You cannot delete your only enclosure. Right-drag pans." },
    { id: "traps", label: "Traps", modes: BOTH, hint: "Pest control. Stoats and cats are too quick to catch by hand, and rats and mice hide in cover, so only traps and bait get them. Every few catches earn Mauri (bounty cash in the zoo). Pick what to do, then click the map. Traps kill stoats, cats, rats and hedgehogs that wander close, then need resetting; bait stations poison rats, mice and possums. Right-drag pans." },
    { id: "water", label: "Add water", modes: BOTH, hint: "Click or drag to paint water (free). Right-drag pans." },
    { id: "biome", label: "Paint biome", modes: BOTH, hint: "Click or drag to paint the chosen biome (free). Plants that do not suit it die back, and animals prefer to stay in their own biome. Right-drag pans." },
    { id: "feature", label: "Add feature", modes: BOTH, hint: "Click to place a cave, rotting log or boulder pile where suited animals like to make their homes. Remove deletes them. Right-drag pans." },
    { id: "plant", label: "Add plant", modes: ["sandbox"], hint: "Click to plant the chosen species. Drag for several. Right-drag pans." },
    { id: "event", label: "Events", modes: ["sandbox"], hint: "Pick an event and click the map. Fires, 1080 drops and planting happen where you click. Right-drag pans." },
    { id: "remove", label: "Remove", modes: BOTH, hint: "Click/drag to remove animals, plants, or water (no refund). Right-drag pans.", hintZoo: "Click an animal or plant to put it in your inventory (eggs cannot be stored). Water is just removed. Right-drag pans." },
  ];

  const EVENT_HINTS = {
    stoats: 'A few stoats, weasels or ferrets arrive at the edge of the map.', rats: 'Ship and Norway rats arrive at the edge.', cats: 'Feral cats arrive at the edge.',
    mast: 'Trees drop huge seed crops. Rodents and stoats boom afterwards.', fire: 'A wildfire starts where you click. It burns plants and grass and drives animals away.',
    storm: 'Rain, wind and lightning. Hard on eggs.', drought: 'Plants stop growing and animals get thirsty.', heat: 'Animals get thirsty.', cold: 'Snow: plants stop growing and animals burn more energy.',
    poison: 'An aerial 1080 drop where you click. It kills most rats, mice, possums, rabbits and stoats in a wide circle, and a few native birds. In scenarios you only get a few.',
    disease: 'Hits one common species.', planting: 'Volunteers plant native trees where you click.',
  };

  class UI {
    constructor(app) {
      this.app = app;
      this.tool = 'inspect';
      this.dragging = false;
      this.panning = false;
      this.lastPaint = null;
      this.lastPanel = 0;
      this.lastShop = 0;
      this.home = null;
      this.homeWorld = null;
      this.homeSel = null;
      this.plantSel = null;
      this.buildPlayback();
      this.buildTools();
      this.buildSpawn();
      this.buildSpeciesPanel();
      this.buildSliders();
      this.buildShop();
      this.buildFood();
      this.buildSanct();
      this.buildRanger();
      this.buildDone();
      this.buildCreator();
      this.buildAccounts();
      this.buildMenu();
      this.buildOnline();
      this.buildMail();
      this.buildSlots();
      this.buildSearch();
      this.buildHome();
      this.buildEnv();
      this.bindCanvas();
      this.syncMode();
    }

    buildPlayback() {
      const app = this.app;
      const R = () => app.renderer, cx = () => R().cssW / 2, cy = () => R().cssH / 2;
      $('btnPause').onclick = () => this.togglePause();
      $('btnStep').onclick = () => { app.paused = true; this.syncPause(); app.stepOnce = true; };
      $('btnReset').onclick = () => {
        if (app.mode === "tycoon" && app.world.eco.started && !confirm("Restart your zoo? Your money, animals and inventory will be lost.")) return;
        app.reset($('scenarioSel') ? $('scenarioSel').value : undefined);
        this.syncMode();
      };
      const sizeSel = $('mapSize');
      for (const id in Evo.sizes) if (!Evo.sizes[id].hidden) { const o = document.createElement('option'); o.value = id; o.textContent = Evo.sizes[id].label; sizeSel.appendChild(o); }
      sizeSel.value = Evo.params.size;
      sizeSel.onchange = () => {
        const w = app.world, progress = w.eco ? w.eco.started : w.time > 30;
        if (progress && !confirm("Changing the map size restarts this world. Continue?")) { sizeSel.value = Evo.params.size; return; }
        Evo.setSize(sizeSel.value);
        this.syncSliders();
        app.reset();
        this.syncMode();
      };
      this.buildMusic();
      $('btnSave').onclick = () => this.save();
      $('btnLoad').onclick = () => this.load();
      $('btnMode').onclick = () => app.setMode(app.mode === "tycoon" ? "sandbox" : "tycoon");
      if (Evo.tutorial) $('btnTutor').onclick = () => Evo.tutorial.start();
      $('chkVision').onchange = e => { Evo.params.showVision = e.target.checked; };
      $('startSpecies').onchange = e => { Evo.params.startSpecies = e.target.value; };
      $('zoomIn').onclick = () => R().zoomAt(cx(), cy(), 1.5);
      $('zoomOut').onclick = () => R().zoomAt(cx(), cy(), 1 / 1.5);
      $('zoomFit').onclick = () => { this.setFollow(false); R().fitView(); };
      $('chkFollow').onchange = e => { app.follow = e.target.checked; };
      const box = $('speedBtns');
      this.speedBtns = SPEEDS.map(s => {
        const b = document.createElement('button');
        b.textContent = s + '×';
        b.onclick = () => { app.speed = s; this.syncSpeed(); };
        box.appendChild(b);
        return b;
      });
      window.addEventListener('keydown', e => {
        if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS') { e.preventDefault(); this.save(); return; }
        if (e.code === 'Escape' && this.creatorOpen) { this.toggleCreator(false); return; }
        if (e.code === 'Escape' && this.doneOpen) { this.toggleDone(false); return; }
        if (e.code === 'Escape' && this.sanctOpen) { this.toggleSanct(false); return; }
        if (e.code === 'Escape' && this.food.open) { this.toggleFood(false); return; }
        if (e.code === 'Escape' && this.home) { this.closeHome(); return; }
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;
        if (e.key === '/') { e.preventDefault(); $('animalSearch').focus(); return; }
        const step = 60, P = Evo.player;
        if (app.maniaOn && P && !e.ctrlKey && !e.metaKey && !e.altKey) {
          if (P.MOVE.includes(e.code)) { e.preventDefault(); P.keys.add(e.code); this.sendMove(); return; }
          const mc = e.code === 'KeyE' ? 'eat' : e.code === 'KeyQ' ? 'drink' : e.code === 'KeyR' ? 'call' : '';
          if (mc) { e.preventDefault(); if (!e.repeat) Evo.net.send({ t: 'cmd', name: mc }); return; }
        }
        if (P && P.active(app.world) && !e.ctrlKey && !e.metaKey && !e.altKey) {
          if (P.MOVE.includes(e.code)) { e.preventDefault(); P.keys.add(e.code); return; }
          const cmd = e.code === 'KeyE' ? 'eat' : e.code === 'KeyQ' ? 'drink' : e.code === 'KeyR' ? 'call' : '';
          if (cmd) { e.preventDefault(); if (!e.repeat && !app.paused) { const r = P.command(app.world, cmd); this.toast(r.text, r.ok ? 'good' : 'warn'); } return; }
        }
        if (e.code === 'Space') { e.preventDefault(); this.togglePause(); }
        else if (e.code === "KeyF") this.toggleFood();
        else if (e.code === "KeyM") app.setMode(app.mode === "tycoon" ? "sandbox" : "tycoon");
        else if (e.code === 'ArrowLeft' || e.code === 'KeyA') R().panPx(step, 0);
        else if (e.code === 'ArrowRight' || e.code === 'KeyD') R().panPx(-step, 0);
        else if (e.code === 'ArrowUp' || e.code === 'KeyW') R().panPx(0, step);
        else if (e.code === 'ArrowDown' || e.code === 'KeyS') R().panPx(0, -step);
        else if (e.key === '+' || e.key === '=') R().zoomAt(cx(), cy(), 1.25);
        else if (e.key === '-') R().zoomAt(cx(), cy(), 1 / 1.25);
        else if (e.key === '0' && !app.ecoOn) R().fitView();
      });
      window.addEventListener('keyup', e => { if (Evo.player) { Evo.player.keys.delete(e.code); if (app.maniaOn) this.sendMove(); } });
      window.addEventListener('blur', () => { if (Evo.player) { Evo.player.keys.clear(); if (app.maniaOn) this.sendMove(); } });
      this.syncSpeed();
    }

    // ---------- animal search: type part of a name, pick a suggestion, every animal of it is ringed on the map ----------
    buildSearch() {
      const S = Evo.search, st = this.search = { ids: null, key: null, label: '', list: [], sel: 0, idx: -1 };
      const input = $('animalSearch'), box = $('searchSuggest');
      const hide = () => box.classList.remove('open');
      const rows = [];
      const render = () => {
        const q = input.value, res = S.match(q, S.loadHistory());
        st.list = res; st.sel = 0; rows.length = 0;
        box.innerHTML = '';
        if (!q.trim() && !res.length) { hide(); return; }
        if (!res.length) {
          const none = document.createElement('div');
          none.className = 'sgNone'; none.textContent = 'No animal matches "' + q.trim() + '"';
          box.appendChild(none); box.classList.add('open'); return;
        }
        if (!q.trim()) {
          const head = document.createElement('div');
          head.className = 'sgHead'; head.textContent = 'Recent searches';
          box.appendChild(head);
        }
        res.forEach((r, i) => {
          const row = document.createElement('div');
          row.className = 'sg' + (i === 0 ? ' on' : '');
          row.innerHTML = '<span class="sw"></span><span class="nm"></span><span class="tag"></span>';
          row.querySelector('.sw').style.background = r.entry.color;
          row.querySelector('.nm').textContent = r.entry.label;
          row.querySelector('.tag').textContent = r.recent && q.trim() ? 'searched before' : '';
          row.onmousedown = e => { e.preventDefault(); this.chooseSearch(r.entry); };
          box.appendChild(row);
          rows.push(row);
        });
        box.classList.add('open');
      };
      const move = d => {
        if (!st.list.length) return;
        st.sel = (st.sel + d + st.list.length) % st.list.length;
        rows.forEach((r, i) => r.classList.toggle('on', i === st.sel));
      };
      input.oninput = render;
      input.onfocus = render;
      input.onblur = hide;
      input.onkeydown = e => {
        if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
        else if (e.key === 'Enter') {
          e.preventDefault();
          const r = st.list[st.sel];
          if (r) this.chooseSearch(r.entry); else $('searchInfo').textContent = input.value.trim() ? 'No animal matches' : '';
        } else if (e.key === 'Escape') {
          if (box.classList.contains('open')) hide(); else this.clearSearch();
          if (input.blur) input.blur();
        }
      };
      $('searchNext').onclick = () => this.searchNext();
      $('searchClear').onclick = () => this.clearSearch();
    }

    chooseSearch(entry) {
      const st = this.search;
      Evo.search.record(entry.key);
      st.key = entry.key; st.ids = new Set(entry.ids); st.label = entry.label; st.idx = -1;
      $('animalSearch').value = entry.label;
      $('searchSuggest').classList.remove('open');
      this.updateSearchInfo();
    }

    clearSearch() {
      const st = this.search;
      st.ids = null; st.key = null; st.idx = -1;
      $('animalSearch').value = '';
      $('searchSuggest').classList.remove('open');
      this.updateSearchInfo();
    }

    foundAnimals() {
      const ids = this.search.ids;
      return ids ? this.app.world.animals.filter(a => !a.dead && !a.isEgg && ids.has(a.sp.id)) : [];
    }

    updateSearchInfo() {
      const st = this.search, found = this.foundAnimals().length;
      $('searchInfo').textContent = !st.ids ? '' : found ? found + ' found' : 'none alive right now';
      $('searchNext').style.display = $('searchClear').style.display = st.ids ? '' : 'none';
    }

    // centre the map on the next matching animal and select it
    searchNext() {
      const list = this.foundAnimals();
      if (!list.length) { this.updateSearchInfo(); return; }
      const st = this.search;
      st.idx = (st.idx + 1) % list.length;
      const a = list[st.idx];
      this.setFollow(false);
      this.app.renderer.centerOn(a.x, a.y);
      this.app.selected = a;
      this.updateInspect();
    }

    // ---------- look inside a home ----------
    buildHome() {
      $('btnLeaveHome').onclick = () => this.closeHome();
      // pointerdown, because the inspector text is rebuilt every few frames and would swallow a full click
      $('inspect').addEventListener('pointerdown', e => {
        if (e.target && e.target.dataset && e.target.dataset.look) {
          e.preventDefault();
          const a = this.app.selected;
          const s = a ? a.shelter : this.homeSel;
          if (s && !s.gone && Evo.homes.built(s)) this.openHome(s);
        }
      });
    }

    // looking inside a home also inspects the home (and drops the animal selection)
    openHome(s) {
      this.homeSel = s; this.app.selected = null; this.updateInspect();
      this.home = s;
      this.homeWorld = this.app.world;
      this.dragging = false; this.panning = false;
      $('stage').classList.add('inside');
      $('btnLeaveHome').style.display = 'block';
    }

    closeHome(msg) {
      this.home = null;
      this.homeWorld = null;
      $('stage').classList.remove('inside');
      $('btnLeaveHome').style.display = '';
      if (msg) this.saveMsg(msg);
    }

    checkHome() {
      const h = this.home;
      if (!h) return;
      if (this.homeWorld !== this.app.world) this.closeHome();
      else if (h.gone) this.closeHome('That home crumbled away');
    }

    // ---------- food chain window ----------
    buildFood() {
      const fs = this.food = { open: false, by: 'group', living: false, hover: null, selected: null, graph: null, last: 0 };
      const cv = $('foodCanvas');
      $('btnFood').onclick = () => this.toggleFood();
      $('foodClose').onclick = () => this.toggleFood(false);
      $('foodModal').onclick = e => { if (e.target === $('foodModal')) this.toggleFood(false); };
      $('foodBy').onchange = e => { fs.by = e.target.value; fs.selected = fs.hover = null; this.refreshFood(true); };
      $('foodLiving').onchange = e => { fs.living = e.target.checked; this.refreshFood(true); };
      const pos = e => {
        const r = cv.getBoundingClientRect ? cv.getBoundingClientRect() : { left: 0, top: 0, width: cv.width || 1 };
        const k = (cv.width || r.width || 1) / (r.width || 1);
        return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k };
      };
      cv.onmousemove = e => {
        if (!fs.graph) return;
        const p = pos(e), n = Evo.foodweb.nodeAt(fs.graph, p.x, p.y), key = n ? n.key : null;
        if (key !== fs.hover) { fs.hover = key; cv.style.cursor = key ? 'pointer' : 'default'; this.refreshFood(false); }
      };
      cv.onmouseleave = () => { if (fs.hover) { fs.hover = null; this.refreshFood(false); } };
      cv.onclick = e => {
        if (!fs.graph) return;
        const p = pos(e), n = Evo.foodweb.nodeAt(fs.graph, p.x, p.y);
        fs.selected = n && n.key !== fs.selected ? n.key : null;
        this.refreshFood(false);
      };
    }

    // ---------- zoo complete, endless mode, sanctuary prestige ----------
    // ---------- Quest Creator: answer the questions, press Create, and the quest is built and started ----------
    // ---------- accounts: gamertag + picture, two codes to sign in ----------
    buildAccounts() {
      if (!Evo.accounts || !$('accountModal')) return;
      const open = v => { $('accountModal').classList.toggle('open', v); if (v) this.accountHome(); };
      $('btnAccount').onclick = () => open(true);
      $('accountClose').onclick = () => open(false);
      $('accountModal').onclick = e => { if (e.target === $('accountModal')) open(false); };
      this.accountButton();
    }
    buildMenu() {
      if (!$('menuModal')) return;
      const me = Evo.accounts && Evo.accounts.current(), close = () => $('menuModal').classList.remove('open');
      $('menuHi').textContent = me ? 'Welcome, ' + me.tag + '!' : 'Sign in or make an account to save your progress.';
      $('menuPlay').onclick = () => { close(); if (Evo.tutorial && !Evo.tutorial.seen()) Evo.tutorial.start(); };
      $('menuOnline').onclick = () => { close(); $('btnOnline').click(); };
      $('menuAccount').onclick = () => { close(); $('btnAccount').click(); };
      $('menuModal').classList.add('open');
    }
    // ---------- mailbox: news and rewards from the creators, and a way to send them requests ----------
    buildMail() {
      if (!Evo.net || !$('mailModal')) return;
      const open = v => { $('mailModal').classList.toggle('open', v); if (v) this.mailOpen(); };
      $('btnMail').onclick = () => open(true);
      $('menuMail').onclick = () => { $('menuModal').classList.remove('open'); open(true); };
      $('mailClose').onclick = () => open(false);
      $('mailModal').onclick = e => { if (e.target === $('mailModal')) open(false); };
    }
    mailOpen() {
      const body = $('mailBody'), me = Evo.accounts && Evo.accounts.current(), N = Evo.net;
      body.innerHTML = '';
      if (!me) { body.appendChild(this.qel('div', 'Sign in or make an account first to get mail.', 'msg')); return; }
      const note = this.qel('div', 'Opening your mailbox...', 'msg'); body.appendChild(note);
      this.mailNote = note; this.mailMarked = false;
      const addr = this.serverAddress || (/^https?:$/.test(location.protocol) ? location.host : 'localhost:3000');
      const ask = () => N.send({ t: 'mail', tag: me.tag });
      if (N.open()) ask();
      else N.connect(addr, this.onlineHandlers(me, this.qel('div'), () => {}, { value: '' })).then(ask, () => { note.textContent = 'Could not reach the server. Is it running?'; });
    }
    mailShow(msgs) {
      const body = $('mailBody'), me = Evo.accounts.current(), N = Evo.net;
      if (!me || !$('mailModal').classList.contains('open')) return;
      body.innerHTML = '';
      if (!msgs.length) body.appendChild(this.qel('div', 'No mail yet.', 'msg'));
      for (const m of msgs) {
        const row = this.qel('div', '', 'letter' + (m.read ? '' : ' new'));
        row.appendChild(this.qel('small', new Date(m.ts).toLocaleDateString()));
        row.appendChild(this.qel('div', m.text));
        if (m.quest) {
          const q = this.qel('button', 'Add this quest');
          q.onclick = () => { const d = Evo.quests.decode(m.quest), r = d.ok ? Evo.quests.add(d.spec) : d; this.toast(r.ok ? 'Quest added to My quests!' : r.errors[0], r.ok ? 'good' : 'warn'); };
          row.appendChild(q);
        }
        if (m.reward) {
          const b = this.qel('button', m.claimed ? 'Reward taken' : 'Claim ' + m.reward + ' Mauri'); b.disabled = m.claimed;
          b.onclick = () => N.send({ t: 'mailclaim', tag: me.tag, id: m.id }); row.appendChild(b);
        }
        body.appendChild(row);
      }
      const unread = msgs.filter(m => !m.read).map(m => m.id);
      if (unread.length && !this.mailMarked) { this.mailMarked = true; N.send({ t: 'mailread', tag: me.tag, ids: unread }); }
      const ask = this.qel('button', 'Request features or send quests to the creators'), box = this.qel('textarea'), send = this.qel('button', 'Send');
      const mine = Evo.quests.list(), pick = this.qsel([['No quest attached', '']].concat(mine.map(q => [q.spec.name, q.id])), '', () => {});
      pick.title = 'Attach a quest from your quest creator'; pick.style.display = 'none';
      box.maxLength = 500; box.placeholder = 'Write your idea or quest. Only the creators can read it.'; box.style.display = send.style.display = 'none';
      ask.onclick = () => { box.style.display = send.style.display = ''; pick.style.display = mine.length ? '' : 'none'; box.focus(); };
      send.onclick = () => {
        const q = mine.find(x => x.id === pick.value);
        if (!box.value.trim() && !q) return;
        N.send({ t: 'request', tag: me.tag, text: box.value, quest: q ? Evo.quests.encode(q.spec) : '' });
        box.value = ''; box.style.display = send.style.display = pick.style.display = 'none';
      };
      for (const e of [ask, pick, box, send]) body.appendChild(e);
    }
    accountButton() { const me = Evo.accounts.current(); $('btnAccount').textContent = me ? me.tag : 'Account'; }
    // ---------- multiplayer: connect to a server, make or join a room by its code ----------
    buildOnline() {
      if (!Evo.net || !$('onlineModal')) return;
      const open = v => { $('onlineModal').classList.toggle('open', v); if (v) this.onlineHome(''); };
      $('btnOnline').onclick = () => open(true);
      $('onlineClose').onclick = () => open(false);
      $('onlineModal').onclick = e => { if (e.target === $('onlineModal')) open(false); };
      $('onlineLeave').onclick = () => this.leaveOnline();
      $('onlineChat').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && $('onlineChat').value.trim()) { Evo.net.chat($('onlineChat').value); $('onlineChat').value = ''; } };
    }
    onlineHome(msg) {
      const body = $('onlineBody'), me = Evo.accounts && Evo.accounts.current(), N = Evo.net;
      body.innerHTML = '';
      if (!me) { body.appendChild(this.qel('div', 'Sign in or make an account first. Your gamertag is your name on the server.', 'msg')); return; }
      if (!this.serverAddress) this.serverAddress = /^https?:$/.test(location.protocol) ? location.host : 'localhost:3000';
      const input = (ph, v) => { const i = this.qel('input'); i.type = 'text'; i.placeholder = ph; if (v) i.value = v; return i; };
      const addr = input('Server address', this.serverAddress), code = input('Join code'), pass = input('Room password (optional)');
      code.maxLength = 5;
      const note = this.qel('div', msg, 'msg'), list = this.qel('div');
      const fail = e => { note.textContent = e.message || e.reason || 'Something went wrong'; };
      const go = what => { this.serverAddress = addr.value; return N.connect(addr.value, this.onlineHandlers(me, list, fail, pass)).then(what, fail); };
      let have = []; try { have = JSON.parse(G.localStorage.getItem('evo.mania.' + me.tag)) || []; } catch (e) { have = []; }
      const kiwis = ['brown_kiwi', 'little_spotted_kiwi', 'great_spotted_kiwi', 'rowi', 'tokoeka'], mine = kiwis.concat(have.filter(x => !kiwis.includes(x) && Evo.species[x]));
      this.maniaPick = mine.includes(this.maniaPick) ? this.maniaPick : mine[0];
      const pick = this.qsel(mine.map(x => [Evo.species[x].name, x]), this.maniaPick, v => { this.maniaPick = v; });
      const big = this.qel('button', 'Big servers (Be-a-Mania, VS. Valley, Multi-Ecosystem)'); big.onclick = () => go(() => N.servers());
      const find = this.qel('button', 'Find rooms'); find.onclick = () => go(() => N.list());
      const mk = mode => { const b = this.qel('button', 'Make a ' + (mode === 'coop' ? 'co-op' : 'versus') + ' room'); b.onclick = () => go(() => N.create(me.tag + "'s forest", mode, pass.value)); return b; };
      const jb = this.qel('button', 'Join with code'); jb.onclick = () => go(() => N.join(code.value.trim().toUpperCase(), me.tag, pass.value));
      for (const e of [this.qel('div', "Server address (the host's computer)"), addr, big, this.qel('div', 'Your animal in Be-a-Mania:'), pick, find, list, mk('coop'), mk('versus'), pass, code, jb, note]) body.appendChild(e);
    }
    onlineHandlers(me, list, fail, pass) {
      const N = Evo.net, app = this.app;
      return {
        rooms: m => {
          list.innerHTML = '';
          for (const r of m.rooms) {
            const row = this.qel('div', '', 'room');
            row.appendChild(this.qel('span', (r.locked ? '[lock] ' : '') + r.name + ' (' + (r.mode === 'coop' ? 'co-op' : 'versus') + ') ' + r.players + '/' + r.max + '  ' + r.code));
            const j = this.qel('button', 'Join'); j.onclick = () => N.join(r.code, me.tag, pass.value); row.appendChild(j); list.appendChild(row);
          }
          if (!m.rooms.length) list.textContent = 'No rooms yet. Make one!';
        },
        servers: m => {
          list.innerHTML = '';
          for (const s of m.servers) {
            const row = this.qel('div', '', 'room');
            row.appendChild(this.qel('span', s.name + ': ' + s.players + ' playing. ' + s.blurb));
            const j = this.qel('button', s.full ? 'Full' : 'Join'); j.disabled = s.full; j.onclick = () => N.joinServer(s.id, me.tag, this.maniaPick); row.appendChild(j); list.appendChild(row);
          }
        },
        you: m => { if (app.online) { app.selected = app.world.get(m.id) || null; app.follow = true; } },
        say: m => this.toast(m.text, m.ok ? 'good' : 'warn'),
        achievement: m => { const u = m.unlock.replace(/_/g, ' '); this.toast('Achievement: ' + m.name + '! You unlocked the ' + u + '.', 'good'); this.onlineSay('Achievement: ' + m.name + ' (unlocked ' + u + ')'); },
        progress: m => {
          try { G.localStorage.setItem('evo.mania.' + me.tag, JSON.stringify(m.unlocked)); } catch (e) { /* storage blocked */ }
          const next = m.all.filter(a => !m.done.includes(a.id)).slice(0, 2).map(a => a.name + ' (' + a.text + ')').join(', ');
          this.onlineSay('Achievements ' + m.done.length + '/' + m.all.length + '. Next: ' + (next || 'you have them all!'));
        },
        mail: m => this.mailShow(m.msgs),
        claimed: m => { if (m.reward && Evo.profile) { Evo.profile.earn(m.reward); this.toast('You got ' + m.reward + ' Mauri!', 'good'); } },
        sent: () => this.toast('Sent to the creators. Thank you!', 'good'),
        created: m => N.join(m.room.code, me.tag, pass.value),
        snapshot: m => {
          if (app.online && m.refresh) {
            const sel = app.selected && app.selected.id;
            N.refresh(app.world, m.data);
            app.selected = sel ? app.world.get(sel) || null : null;
          } else this.enterOnline(m);
        },
        pos: m => { if (app.online) N.applyPos(app.world, m); },
        players: m => this.onlineRoster(m),
        chat: m => this.onlineSay(m.from + ': ' + m.text),
        over: m => this.onlineOver(m.over, me.tag),
        error: m => { fail(m); if (app.online) this.toast(m.reason, 'warn'); },
        reconnecting: n => this.onlineSay('Lost the server. Trying again (' + n + ')...'),
        close: () => { if (app.online) { this.onlineSay('The server closed. Press Leave to play alone.'); } },
      };
    }
    // the server's world replaces the sandbox; from now on the server steps it and we only draw
    enterOnline(m) {
      const app = this.app;
      if (!app.online) this.prevSize = Evo.params.size;
      const old = app.worlds.sandbox;
      try { app.worlds.sandbox = app.world = Evo.net.worldFrom(m.data); } catch (e) { app.worlds.sandbox = app.world = old; $('onlineBody').appendChild(this.qel('div', 'Could not load that world: ' + e.message, 'msg')); return; }
      if (!app.online) app.localWorld = old;
      app.maniaOn = m.room.server === 'mania';
      app.ecoOn = m.room.server === 'eco';
      $('zoomFit').style.display = app.ecoOn ? 'none' : '';
      clearInterval(this.viewTimer);
      if (app.ecoOn) { this.viewTimer = setInterval(() => { const c = app.renderer.cam; Evo.net.send({ t: 'view', x: c.x, y: c.y }); }, 500); }
      app.online = true; app.roomCode = m.room.code; app.selected = null; app.follow = false; app.paused = false;
      app.renderer.setWorld(app.world); app.fit();
      this.syncMode();
      if (app.ecoOn && m.view) app.renderer.centerOn(m.view.x, m.view.y);
      $('onlineModal').classList.remove('open');
      $('onlinePanel').classList.add('open'); $('onlineLog').innerHTML = '';
      $('btnOnline').textContent = 'Room ' + m.room.code;
      this.onlineSay('You joined ' + m.room.name + ' (' + (app.maniaOn ? 'you are an animal! ' + Evo.player.CONTROLS : m.room.mode === 'coop' ? 'co-op: everyone shares this forest' : 'versus: your own forest, best one wins') + ').');
    }
    sendMove() { const P = Evo.player, d = P.dir(); Evo.net.send({ t: 'move', x: d.x, y: d.y, sprint: P.keys.has('ShiftLeft') || P.keys.has('ShiftRight') }); }
    onlineSay(text) { const log = $('onlineLog'); log.appendChild(this.qel('div', text)); while (log.children.length > 40) log.removeChild(log.firstChild); log.scrollTop = log.scrollHeight; }
    onlineRoster(m) {
      const left = m.room.left;
      $('onlinePlayers').textContent = (m.room.mode === 'versus' ? 'Versus' + (left !== null ? ' - ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') + ' left' : '') + '\n' + m.board.map((b, i) => (i + 1) + '. ' + b.tag + ' ' + b.score).join('\n') : 'Co-op (' + m.players.length + ')\n' + m.players.slice(0, 12).join('\n') + (m.players.length > 12 ? '\n+' + (m.players.length - 12) + ' more' : ''));
    }
    onlineOver(over, me) {
      if (this.overShown) return;
      this.overShown = true;
      this.onlineSay('Round over! Winner: ' + over.winner + '. ' + over.board.map(b => b.tag + ' ' + b.score).join(', '));
      const n = over.rewards && over.rewards[me], paid = 'evo.paid.' + this.app.roomCode;
      const store = G.localStorage;
      if (n && Evo.profile && !(store && store.getItem(paid))) { Evo.profile.earn(n); if (store) store.setItem(paid, '1'); this.onlineSay('You earned ' + n + ' Mauri.'); }
    }
    leaveOnline() {
      const app = this.app;
      Evo.net.leave(); Evo.net.close();
      app.maniaOn = false; app.ecoOn = false; clearInterval(this.viewTimer); $('zoomFit').style.display = '';
      if (Evo.player) Evo.player.keys.clear();
      if (this.prevSize && Evo.params.size !== this.prevSize) Evo.setSize(this.prevSize);
      if (app.online) { app.online = false; app.worlds.sandbox = app.world = app.localWorld; app.selected = null; app.renderer.setWorld(app.world); app.fit(); this.syncMode(); }
      this.overShown = false;
      $('onlinePanel').classList.remove('open');
      $('btnOnline').textContent = 'Multiplayer';
    }
    avatar(animal, size) { const c = this.qel('canvas'); c.width = c.height = size; Evo.accounts.drawAvatar(c, animal); return c; }
    accountHome() {
      const A = Evo.accounts, body = $('accountBody'), me = A.current();
      body.innerHTML = '';
      if (me) {
        body.appendChild(this.avatar(me.animal, 96));
        body.appendChild(this.qel('div', me.tag, 'tag'));
        const cs = A.codes();
        body.appendChild(this.qel('div', 'Your codes: ' + cs[0] + '   ' + cs[1], 'codes'));
        const nc = this.qel('button', 'Make new codes'); nc.title = 'The old codes stop working'; nc.onclick = () => { A.codes(true); this.accountHome(); };
        body.appendChild(nc);
        const mv = this.qel('button', 'Move account to another address'); mv.title = 'Copy this text, then paste it under Sign in on the other address';
        mv.onclick = () => { const t = this.qel('textarea'); t.readOnly = true; t.value = Evo.accounts.exportAccount(); mv.replaceWith(t); t.select(); };
        body.appendChild(mv);
        const b = this.qel('button', 'Sign out'); b.onclick = () => { A.signOut(); location.reload(); };
        body.appendChild(b); return;
      }
      const s = this.qel('button', 'Make an account'), i = this.qel('button', 'Sign in');
      s.onclick = () => this.accountSignUp(A.draft()); i.onclick = () => this.accountSignIn();
      body.appendChild(this.qrow(s, i));
    }
    accountSignUp(dr) {
      const A = Evo.accounts, body = $('accountBody');
      body.innerHTML = '';
      body.appendChild(this.avatar(dr.animal, 96));
      const re = this.qel('button', 'Reload'); re.title = 'New words, same number';
      re.onclick = () => this.accountSignUp(A.reroll(dr));
      body.appendChild(this.qrow(this.qel('span', A.tagOf(dr), 'tag'), re));
      const more = this.qel('button', dr.locked ? 'Pick a different animal' : 'Want to be more specific?');
      more.onclick = () => {
        const sel = this.qsel(Object.keys(A.ANIMALS).sort().map(t => [t, t]), dr.animal, v => this.accountSignUp(A.pickAnimal(dr, v)));
        sel.title = 'Pick your animal';
        more.replaceWith(sel);
      };
      body.appendChild(more);
      const go = this.qel('button', 'Create account'), err = this.qel('div', '', 'note');
      go.onclick = () => {
        const r = A.create(dr);
        if (!r.ok) { err.textContent = r.errors[0]; return; }
        this.accountButton(); body.innerHTML = '';
        body.appendChild(this.qel('div', 'Welcome, ' + r.tag + '! Write down your two codes. They are shown only once.'));
        body.appendChild(this.qel('div', r.codes[0] + '   ' + r.codes[1], 'codes'));
        const ok = this.qel('button', 'I saved them'); ok.onclick = () => location.reload();
        body.appendChild(ok);
      };
      body.appendChild(go); body.appendChild(err);
    }
    accountSignIn() {
      const body = $('accountBody'), f = (ph) => { const e = this.qel('input'); e.placeholder = ph; return e; };
      body.innerHTML = '';
      const t = f('Gamertag, like TipsyTuatara2343'), c1 = f('Code 1'), c2 = f('Code 2'), err = this.qel('div', '', 'note'), go = this.qel('button', 'Sign in');
      go.onclick = () => {
        const r = Evo.accounts.signIn(t.value, c1.value, c2.value);
        if (!r.ok) { err.textContent = r.errors[0]; return; }
        location.reload();
      };
      for (const e of [t, c1, c2, go, err]) body.appendChild(e);
      const tc = this.qel('textarea'); tc.placeholder = 'Or paste a transfer code from your other address';
      const mv = this.qel('button', 'Bring my account here');
      mv.onclick = () => { const r = Evo.accounts.importAccount(tc.value); if (!r.ok) { err.textContent = r.errors[0]; return; } location.reload(); };
      body.appendChild(tc); body.appendChild(mv);
    }

    buildCreator() {
      this.creatorOpen = false; this.cr = null;
      if (!Evo.quests) return;
      $('creatorClose').onclick = () => this.toggleCreator(false);
      $('creatorModal').onclick = e => { if (e.target === $('creatorModal')) this.toggleCreator(false); };
      $('btnCreator').onclick = () => this.toggleCreator(true);
      $('creatorBack').onclick = () => this.creatorBack();
      $('creatorNext').onclick = () => this.creatorNext();
    }

    // the Quest Board: 10 quest cards; click one to read it, then Start
    fillBoard(fresh) {
      const box = $('questBoard');
      if (!box || !Evo.board) return;
      if (fresh || !this.boardCards) { this.boardSeed = Math.floor(Math.random() * 1e9); this.boardCards = Evo.board.draw(this.boardSeed); this.boardPick = null; }
      box.innerHTML = '';
      const wins = Evo.profile ? Evo.profile.get().wins : {};
      for (const q of this.boardCards) {
        const c = this.qel('div', '', 'qcard' + (this.boardPick === q ? ' sel' : ''));
        c.appendChild(this.qel('b', (wins[q.id] ? '✓ ' : '') + q.name));
        c.appendChild(this.qel('div', q.themeName + ' · ' + '★'.repeat(q.stars) + '☆'.repeat(5 - q.stars) + ' · ' + q.reward + ' Mauri', 'note'));
        c.onclick = () => { this.boardPick = q; this.fillBoard(); };
        box.appendChild(c);
      }
      const info = $('boardInfo');
      info.innerHTML = '';
      const q = this.boardPick;
      if (!q) { info.textContent = 'Click a quest to read it.'; return; }
      info.appendChild(this.qel('div', Evo.quests.summary(q.spec).join('. ') + '.'));
      const b = this.qel('button', 'Start this quest');
      b.onclick = () => { this.app.reset(Evo.board.register(q.i)); this.syncMode(); };
      info.appendChild(b);
    }

    // the scenario list: built-in quests, then the ones you made
    fillScenarios() {
      this.fillBoard();
      const ss = $('scenarioSel'), keep = ss.value;
      ss.innerHTML = '';
      for (const s of Evo.goals.list()) { const o = document.createElement('option'); o.value = s.id; o.textContent = s.name; ss.appendChild(o); }
      const QP = Evo.questpack, grp = (label, items) => {
        const og = document.createElement('optgroup'); og.label = label;
        for (const it of items) { const o = document.createElement('option'); o.value = it.id; o.textContent = it.name; if (it.locked) o.disabled = true; og.appendChild(o); }
        ss.appendChild(og);
      };
      if (QP) {
        const info = e => ({ id: e.id, name: e.spec.name });
        const d = QP.registerDaily();
        grp('Daily challenge' + (d.streak > 0 ? ' (streak ' + d.streak + ')' : ''), [{ id: d.id, name: d.name + (d.done ? ' (done)' : '') }]);
        grp('Campaign: ' + QP.CAMPAIGN_NAME, QP.CAMPAIGN.map(e => ({ id: e.id, name: e.spec.name + (QP.unlocked(e.stage) ? (Evo.profile.get().wins[e.id] ? ' (won)' : '') : ' (locked)'), locked: !QP.unlocked(e.stage) })));
        grp('More rescues', QP.RESCUES.map(info));
        grp('Challenges', QP.CHALLENGES.map(info));
      }
      const mine = Evo.quests ? Evo.quests.list() : [];
      if (mine.length) {
        const og = document.createElement('optgroup'); og.label = 'My quests';
        for (const q of mine) { Evo.quests.register(q.spec); const o = document.createElement('option'); o.value = q.id; o.textContent = q.spec.name; og.appendChild(o); }
        ss.appendChild(og);
      }
      if (keep) ss.value = keep;
    }

    toggleCreator(open) {
      if (!Evo.quests) return;
      this.creatorOpen = open === undefined ? !this.creatorOpen : open;
      $('creatorModal').classList.toggle('open', this.creatorOpen);
      if (this.creatorOpen) this.creatorHome(); else this.creatorCancel();
    }

    creatorCancel() { if (this.cr && this.cr.timers) this.cr.timers.forEach(clearTimeout); this.cr = null; }

    qel(tag, text, cls) { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; }
    qrow(...kids) { const r = this.qel('div', '', 'qrow'); for (const k of kids) r.appendChild(typeof k === 'string' ? this.qel('span', k) : k); return r; }
    qnum(a, key, min, max, step) {
      const e = this.qel('input'); e.type = 'number'; e.min = min; e.max = max; e.step = step || 1; e.value = a[key];
      e.oninput = () => { a[key] = Number(e.value); };
      return e;
    }
    qchk(a, key, label) {
      const l = this.qel('label', '', 'chk'), c = this.qel('input');
      c.type = 'checkbox'; c.checked = !!a[key]; c.onchange = () => { a[key] = c.checked; };
      l.appendChild(c); l.appendChild(this.qel('span', ' ' + label));
      return l;
    }
    qsel(options, value, onchange) {
      const s = this.qel('select');
      for (const [label, v] of options) { const o = this.qel('option', label); o.value = String(v); s.appendChild(o); }
      s.value = String(value); s.onchange = () => onchange(s.value);
      return s;
    }

    creatorHome() {
      const Q = Evo.quests;
      this.creatorCancel();
      this.cr = { screen: 'home', step: 0, a: Q.defaults() };
      const body = $('creatorBody'); body.innerHTML = '';
      $('creatorErr').textContent = ''; $('creatorBack').style.display = 'none'; $('creatorNext').style.display = 'none';
      body.appendChild(this.qel('h4', 'Make your own quest'));
      body.appendChild(this.qel('div', 'Answer three questions in your own words and press Create. It is free and needs no sign-in. Make a rescue mission, a race, a maze, or natives versus pests. You check the result before it starts. It is kept in this browser, and you can share it as a code.'));
      const go = this.qel('button', 'Create a new quest'); go.onclick = () => this.creatorAsk();
      const form = this.qel('button', 'Ecosystem quest form'); form.onclick = () => this.creatorStep(0);
      body.appendChild(this.qrow(go, form));
      const mine = Q.list();
      body.appendChild(this.qel('h4', 'My quests (' + mine.length + ')'));
      const list = this.qel('div', '', 'qlist');
      if (!mine.length) list.appendChild(this.qel('div', 'Nothing here yet.', 'note'));
      const code = this.qel('textarea'); code.placeholder = 'Paste a quest code here (starts with EVQ1:)';
      this.cr.code = code;
      for (const q of mine) {
        const d = Q.difficulty(q.spec), row = this.qel('div', '', 'qitem');
        const play = this.qel('button', 'Play'), share = this.qel('button', 'Share'), del = this.qel('button', 'Delete');
        play.onclick = () => this.creatorLaunch(q.id);
        share.onclick = () => this.creatorShare(q.id);
        del.onclick = () => { Q.remove(q.id); this.fillScenarios(); this.creatorHome(); };
        row.appendChild(this.qel('b', q.spec.name + (q.spec.kind ? ' (' + q.spec.kind + ')' : ''))); row.appendChild(this.qel('span', '\u2605'.repeat(d) + '\u2606'.repeat(5 - d)));
        row.appendChild(play); row.appendChild(share); row.appendChild(del);
        list.appendChild(row);
      }
      body.appendChild(list);
      body.appendChild(this.qel('h4', 'Import a quest'));
      body.appendChild(code);
      const imp = this.qel('button', 'Import'); imp.onclick = () => this.creatorImport();
      body.appendChild(this.qrow(imp));
    }

    creatorShare(id) {
      const q = Evo.quests.list().find(x => x.id === id);
      if (!q || !this.cr) return;
      const code = Evo.quests.encode(q.spec);
      this.cr.code.value = code;
      let copied = false;
      try { if (navigator.clipboard) { navigator.clipboard.writeText(code); copied = true; } } catch (e) { copied = false; }
      $('creatorErr').textContent = copied ? 'Code copied. It is also in the box below.' : 'Copy the code from the box below.';
      return code;
    }

    creatorImport() {
      const Q = Evo.quests, r = Q.decode(this.cr && this.cr.code ? this.cr.code.value : '');
      if (!r.ok) { $('creatorErr').textContent = r.errors.join(' '); return r; }
      const a = Q.add(r.spec);
      if (!a.ok) { $('creatorErr').textContent = a.errors.join(' '); return a; }
      this.fillScenarios(); this.creatorHome();
      $('creatorErr').textContent = 'Added "' + r.spec.name + '" to My quests.';
      return a;
    }

    // the three typed questions: read offline for free; Claude is an optional extra
    creatorAsk() {
      const Q = Evo.quests, cr = this.cr; if (!cr) return;
      cr.screen = 'ask'; cr.t = cr.t || { name: '', about: '', rules: '' };
      const body = $('creatorBody'); body.innerHTML = '';
      $('creatorErr').textContent = '';
      const field = (title, key, tag, hint) => {
        body.appendChild(this.qel('h4', title));
        const e = this.qel(tag); if (tag === 'input') e.type = 'text';
        e.maxLength = key === 'name' ? 40 : 400; e.value = cr.t[key]; e.placeholder = hint; e.oninput = () => { cr.t[key] = e.value; };
        body.appendChild(e);
      };
      field('1. What is the name of your quest?', 'name', 'input', 'e.g. Kakapo Comeback');
      field('2. What is your quest about?', 'about', 'textarea', 'e.g. Save the kakapo from stoats and rats. I play as a kakapo and have to raise a chick.');
      field('3. Does your quest have any rules? If so, what are they?', 'rules', 'textarea', 'e.g. No 1080 poison, traps only, three years to do it. Or leave blank.');
      body.appendChild(this.qel('div', 'Free and works offline. Name the animals (kiwi, kakapo, stoat...), say what should happen, and add rules like "no 1080" or "traps only". Try "a race as a weka against 3 rivals", "a big maze, 4 minutes", or "natives vs stoats". You can check the result before it starts.', 'note'));
      const ai = this.qel('div', '', 'qkey');
      if (Q.apiKey()) {
        const row = this.qel('label'), box = this.qel('input'); box.type = 'checkbox'; box.checked = !!cr.useAI;
        box.onchange = () => { cr.useAI = box.checked; };
        row.appendChild(box); row.appendChild(this.qel('span', ' Let Claude read my answers (uses your own API credit)'));
        const forget = this.qel('button', 'Forget key'); forget.onclick = () => { Q.setApiKey(''); cr.useAI = false; this.creatorAsk(); };
        ai.appendChild(this.qrow(row, forget));
      } else if (cr.showKey) {
        ai.appendChild(this.qel('div', 'Optional, for people who already have a Claude API key from console.anthropic.com. It stays in this browser and each quest costs a tiny amount of your credit. Most people can skip this.', 'note'));
        const k = this.qel('input'); k.type = 'password'; k.placeholder = 'sk-ant-...';
        const save = this.qel('button', 'Save key');
        save.onclick = () => {
          const v = k.value.trim();
          if (!/^sk-ant-/.test(v)) { $('creatorErr').textContent = 'That does not look like a key. It should start with sk-ant-.'; return; }
          Q.setApiKey(v); cr.useAI = true; cr.showKey = false; this.creatorAsk();
        };
        cr.keyBox = k; ai.appendChild(this.qrow(k, save));
      } else {
        const more = this.qel('button', 'I have a Claude API key (optional)'); more.onclick = () => { cr.showKey = true; this.creatorAsk(); };
        ai.appendChild(more);
      }
      body.appendChild(ai);
      $('creatorBack').style.display = ''; $('creatorNext').style.display = '';
      $('creatorNext').textContent = 'Create my quest'; $('creatorNext').disabled = false;
    }

    async creatorThink() {
      const Q = Evo.quests, cr = this.cr; if (!cr || cr.busy) return null;
      let r = null, note = '';
      if (cr.useAI && Q.apiKey()) {
        cr.busy = true; $('creatorNext').disabled = true; $('creatorErr').textContent = 'Claude is reading your quest...';
        r = await Q.fromText(cr.t, this.creatorFetch ? { fetch: this.creatorFetch } : {});
        cr.busy = false; $('creatorNext').disabled = false;
        if (this.cr !== cr) return r;
        if (r.needKey) { Q.setApiKey(''); cr.useAI = false; }
        if (!r.ok) { note = 'Claude could not read it (' + r.errors.join(' ') + ') so I used the free reader instead.'; r = null; }
      }
      if (!r) r = Q.parseText(cr.t);
      if (!r.ok) { $('creatorErr').textContent = r.errors.join(' '); return r; }
      this.creatorReview(r.spec, (r.notes || []).concat(note ? [note] : []));
      return r;
    }

    creatorReview(spec, notes) {
      const Q = Evo.quests, cr = this.cr; cr.screen = 'review'; cr.spec = spec;
      const body = $('creatorBody'); body.innerHTML = '';
      $('creatorErr').textContent = '';
      const d = Q.difficulty(spec);
      body.appendChild(this.qel('h4', 'Is this your quest?'));
      body.appendChild(this.qel('div', spec.name + '   ' + '★'.repeat(d) + '☆'.repeat(5 - d)));
      const sum = this.qel('div', '', 'qsum');
      for (const s of Q.summary(spec)) sum.appendChild(this.qel('div', '• ' + s));
      body.appendChild(sum);
      for (const n of notes || []) body.appendChild(this.qel('div', n, 'note'));
      body.appendChild(this.qel('div', 'Winning it the first time pays ' + Q.reward(spec) + ' Mauri (custom quests pay at most ' + Evo.profile.QUEST_DAILY_CAP + ' a day in total). If it is not right, go Back and change your answers.', 'note'));
      $('creatorBack').style.display = ''; $('creatorNext').style.display = '';
      $('creatorNext').textContent = 'Start my quest';
    }

    creatorBack() {
      const cr = this.cr; if (!cr) return;
      if (cr.screen === 'review') return this.creatorAsk();
      if (cr.screen === 'ask') return this.creatorHome();
      if (cr.screen !== 'step') return;
      if (cr.step > 0) this.creatorStep(cr.step - 1); else this.creatorHome();
    }

    creatorNext() {
      const Q = Evo.quests, cr = this.cr;
      if (cr && cr.screen === 'ask') return this.creatorThink();
      if (cr && cr.screen === 'review') return this.creatorSubmit(cr.spec);
      if (!cr || cr.screen !== 'step') return;
      const err = Q.checkStep(Q.STEPS[cr.step].id, cr.a);
      if (err) { $('creatorErr').textContent = err; return; }
      if (cr.step < Q.STEPS.length - 1) this.creatorStep(cr.step + 1); else this.creatorSubmit();
    }

    creatorStep(i) {
      const Q = Evo.quests, cr = this.cr, st = Q.STEPS[i];
      cr.screen = 'step'; cr.step = i;
      $('creatorErr').textContent = '';
      const body = $('creatorBody'); body.innerHTML = '';
      body.appendChild(this.qel('div', 'Question ' + (i + 1) + ' of ' + Q.STEPS.length, 'note'));
      body.appendChild(this.qel('h4', st.title));
      this.creatorQuestion(st.id, body, cr.a);
      $('creatorBack').style.display = ''; $('creatorNext').style.display = '';
      $('creatorNext').textContent = i === Q.STEPS.length - 1 ? 'Create my quest' : 'Next';
    }

    creatorQuestion(id, body, a) {
      const Q = Evo.quests;
      if (id === 'name') {
        const t = this.qel('input'); t.type = 'text'; t.maxLength = 40; t.value = a.name; t.placeholder = 'e.g. Kōkako Comeback';
        t.oninput = () => { a.name = t.value; };
        const d = this.qel('textarea'); d.maxLength = 240; d.value = a.desc; d.placeholder = 'Optional: one or two sentences about the quest';
        d.oninput = () => { a.desc = d.value; };
        body.appendChild(this.qrow('Name', t)); body.appendChild(d);
      } else if (id === 'focus') {
        const s = this.qel('select');
        for (const g of Evo.groups) {
          const og = this.qel('optgroup'); og.label = g.name;
          for (const sid of g.species) if (!Evo.goals.PESTS.has(sid)) { const o = this.qel('option', Evo.species[sid].name); o.value = sid; og.appendChild(o); }
          if (og.children.length) s.appendChild(og);
        }
        s.value = a.focus; s.onchange = () => { a.focus = s.value; };
        body.appendChild(this.qrow('Animal', s));
        body.appendChild(this.qrow('You start with', this.qnum(a, 'startN', 1, 60), 'of them (1 to 60)'));
        body.appendChild(this.qrow(this.qchk(a, 'play', 'Play as one of them yourself')));
        body.appendChild(this.qrow(this.qchk(a, 'heir', 'If you die, carry on as one of your young')));
        body.appendChild(this.qel('div', 'You steer one animal with the keyboard: find food and water, avoid predators, and raise a family.', 'note'));
      } else if (id === 'goals') {
        body.appendChild(this.qel('div', 'Pick everything you have to do to win.', 'note'));
        if (a.play) {
          body.appendChild(this.qel('div', 'Your own goals as the animal:', 'note'));
          body.appendChild(this.qrow(this.qchk(a, 'pMature', 'Grow up to an adult')));
          body.appendChild(this.qrow(this.qchk(a, 'pMeals', 'Eat'), this.qnum(a, 'pMealsN', 1, 300), 'meals'));
          body.appendChild(this.qrow(this.qchk(a, 'pKids', 'Have'), this.qnum(a, 'pKidsN', 1, 60), 'young of your own'));
          body.appendChild(this.qrow(this.qchk(a, 'pKills', 'Catch'), this.qnum(a, 'pKillsN', 1, 100), 'prey'));
          body.appendChild(this.qel('div', 'Quest-wide goals:', 'note'));
        }
        body.appendChild(this.qrow(this.qchk(a, 'grow', 'Grow it to'), this.qnum(a, 'growN', 1, 300)));
        body.appendChild(this.qrow(this.qchk(a, 'keep', 'Keep at least'), this.qnum(a, 'keepMin', 1, 300), 'alive for', this.qnum(a, 'keepYears', 0.25, 10, 0.25), 'years'));
        body.appendChild(this.qrow(this.qchk(a, 'wipe', 'Wipe out every pest')));
        body.appendChild(this.qrow(this.qchk(a, 'native', 'Keep'), this.qnum(a, 'nativePct', 10, 90, 5), '% of native species common'));
        body.appendChild(this.qrow(this.qchk(a, 'traps', 'Catch'), this.qnum(a, 'trapsN', 1, 500), 'pests with traps and bait'));
        body.appendChild(this.qrow(this.qchk(a, 'noDrops', 'Use no 1080 drops')));
      } else if (id === 'pests') {
        const presets = [['None', {}], ['A few', { stoat: 2, ship_rat: 4 }], ['A lot', { stoat: 4, feral_cat: 2, ship_rat: 8, brushtail_possum: 4, house_mouse: 4 }]];
        const pr = this.qrow('Quick pick:');
        for (const [label, p] of presets) { const b = this.qel('button', label); b.onclick = () => { a.pests = Object.assign({}, p); this.creatorStep(this.cr.step); }; pr.appendChild(b); }
        body.appendChild(pr);
        for (const pid of Q.PEST_CHOICES) {
          const w = { n: a.pests[pid] || 0 }, n = this.qnum(w, 'n', 0, 60);
          n.oninput = () => { a.pests[pid] = Number(n.value) || 0; };
          body.appendChild(this.qrow(this.qel('span', Evo.species[pid].name), n));
        }
      } else this.creatorQuestion2(id, body, a);
    }

    creatorQuestion2(id, body, a) {
      const Q = Evo.quests;
      if (id === 'world') {
        body.appendChild(this.qrow(this.qchk(a, 'base', 'Start with the full forest of animals (untick for an empty forest with only your animals)')));
        body.appendChild(this.qrow('Storms, fires and other events:', this.qsel(Q.EVENT_LEVELS, a.events, v => { a.events = Number(v); })));
        body.appendChild(this.qrow(this.qchk(a, 'noInvade', 'No new pest invasions arrive')));
      } else if (id === 'rules') {
        body.appendChild(this.qrow('1080 drops you start with:', this.qsel([['None', 0], ['1', 1], ['2', 2], ['3', 3], ['5', 5], ['Unlimited', -1]], a.drops, v => { a.drops = Number(v); })));
        body.appendChild(this.qrow('Traps:', this.qsel([['Normal (a few, more each year)', 'normal'], ['Set my own stock', 'custom']], a.trapStock, v => { a.trapStock = v; }), 'traps', this.qnum(a, 'trapN', 0, 40), 'bait stations', this.qnum(a, 'baitN', 0, 40)));
        body.appendChild(this.qrow('Time limit in years (0 = none):', this.qnum(a, 'timeLimit', 0, 10, 0.25)));
        body.appendChild(this.qrow(this.qchk(a, 'handBlock', 'Pests can only be removed with traps and bait, not by hand')));
      } else if (id === 'review') {
        const v = Q.validate(Q.fromAnswers(a));
        if (!v.ok) { body.appendChild(this.qel('div', v.errors.join(' '))); return; }
        const d = Q.difficulty(v.spec);
        body.appendChild(this.qel('div', v.spec.name + '   ' + '\u2605'.repeat(d) + '\u2606'.repeat(5 - d)));
        const sum = this.qel('div', '', 'qsum');
        for (const s of Q.summary(v.spec)) sum.appendChild(this.qel('div', '\u2022 ' + s));
        body.appendChild(sum);
        body.appendChild(this.qel('div', 'Winning it the first time pays ' + Q.reward(v.spec) + ' Mauri (custom quests pay at most ' + Evo.profile.QUEST_DAILY_CAP + ' a day in total).', 'note'));
        body.appendChild(this.qel('div', 'Press Create and your quest is built and starts.', 'note'));
      }
    }

    creatorSubmit(spec) {
      const Q = Evo.quests, cr = this.cr, v = Q.validate(spec || Q.fromAnswers(cr.a));
      if (!v.ok) { $('creatorErr').textContent = v.errors.join(' '); return { ok: false }; }
      const r = Q.add(v.spec);
      if (!r.ok) { $('creatorErr').textContent = r.errors.join(' '); return r; }
      Q.register(v.spec); this.fillScenarios();
      cr.screen = 'making'; cr.timers = [];
      const body = $('creatorBody'); body.innerHTML = '';
      $('creatorErr').textContent = ''; $('creatorBack').style.display = 'none'; $('creatorNext').style.display = 'none';
      body.appendChild(this.qel('h4', 'Creating \u201c' + v.spec.name + '\u201d\u2026'));
      const box = this.qel('div', '', 'qmake'), steps = ['Growing the forest', 'Placing your animals', 'Releasing the pests', 'Writing your goals', 'Ready!'];
      steps.forEach((t, i) => { const d = this.qel('div', '\u2022 ' + t); box.appendChild(d); cr.timers.push(setTimeout(() => d.classList.add('on'), 250 + i * 450)); });
      body.appendChild(box);
      cr.timers.push(setTimeout(() => this.creatorLaunch(r.id), 250 + steps.length * 450 + 200));
      return { ok: true, id: r.id };
    }

    creatorLaunch(id) {
      const q = Evo.quests.list().find(x => x.id === id);
      if (!q) { this.toast('That quest is not saved any more.', 'warn'); return false; }
      this.toggleCreator(false);
      Evo.quests.register(q.spec); this.fillScenarios();
      $('scenarioSel').value = id;
      if (this.app.mode === 'tycoon') this.app.setMode('sandbox');
      this.app.reset(id);
      this.syncMode();
      this.toast('Quest started: ' + q.spec.name, 'good');
      return true;
    }

    buildDone() {
      const D = Evo.endgame;
      this.doneOpen = false;
      if (!D) return;
      $('doneClose').onclick = () => this.toggleDone(false);
      $('doneModal').onclick = e => { if (e.target === $('doneModal')) this.toggleDone(false); };
      $('btnEndgame').onclick = () => this.toggleDone(true);
      $('doneEndless').onclick = () => {
        const r = D.startEndless(this.app.world);
        if (!r.ok) this.toast(r.reason, 'warn');
        this.refreshDone();
      };
      $('donePrestige').onclick = () => {
        const w = this.app.world, c = D.canPrestige(w);
        if (!c.ok) { this.toast(c.reason, 'warn'); return; }
        if (!confirm('Found a sanctuary? Your zoo restarts, and you keep a permanent income and starting cash bonus.')) return;
        const r = D.prestige(w);
        this.toggleDone(false);
        this.app.reset();
        this.syncMode();
        this.updateMauri();
        this.toast('Sanctuary level ' + r.level + '! +' + r.gain + ' Mauri', 'good');
      };
    }

    toggleDone(open) {
      if (!Evo.endgame) return;
      this.doneOpen = open === undefined ? !this.doneOpen : open;
      $('doneModal').classList.toggle('open', this.doneOpen);
      if (this.doneOpen) this.refreshDone();
    }

    refreshDone() {
      const D = Evo.endgame, w = this.app.world, g = D.goal(w);
      if (!g) return;
      const qz = $('quizBox'), quizing = !!(Evo.quiz && qz && !g.quizDone);
      if (qz) qz.style.display = quizing ? '' : 'none';
      for (const id of ['doneStats', 'doneBtns', 'doneNote']) $(id).style.display = quizing ? 'none' : '';
      if (quizing) { $('doneTitle').textContent = 'Zoo complete: quiz time!'; this.quizI = 0; this.quizScore = 0; this.renderQuiz(g); return; }
      const P = Evo.profile, master = D.isMaster(g), lv = P ? P.prestigeLevel() : 0;
      $('doneTitle').textContent = master ? 'Master Zookeeper' : 'Zoo complete';
      const lines = ['Rating: ' + g.rating, 'Earned $' + Math.floor(w.eco.earned) + ' in total', 'Conservation score: ' + D.score(w), 'Animals released into the wild: ' + (g.rel || 0),
        'Master Zookeeper steps: ' + (g.master || []).length + ' / ' + D.MASTER.length, 'Sanctuary level: ' + lv + (lv ? ' (+' + Math.round(lv * P.PRESTIGE_INCOME * 100) + '% income, +$' + lv * P.PRESTIGE_CASH + ' starting cash)' : '')];
      if (g.endless) lines.push('Endless mode: year ' + (1 + Math.floor(D.endlessYears(w))) + ', score ' + (g.escore || 0) + ' (best ' + (g.ebest || Evo.goals.best('endless')) + ')');
      $('doneStats').textContent = lines.join(String.fromCharCode(10));
      $('doneEndless').textContent = g.endless ? 'Endless mode is on' : 'Start endless mode';
      $('doneEndless').disabled = !!g.endless;
      $('donePrestige').textContent = 'Found a sanctuary (level ' + (lv + 1) + ')';
      $('donePrestige').disabled = !D.canPrestige(w).ok;
      $('doneNote').textContent = master ? 'Founding a sanctuary restarts your zoo with a permanent bonus.' : 'Finish the Master Zookeeper goals (see Goals) to found a sanctuary. Release native animals from your inventory to help.';
    }

    renderQuiz(g) {
      const box = $('quizBox'), Q = Evo.quiz.QUESTIONS, q = Q[this.quizI];
      box.innerHTML = '';
      box.appendChild(this.qel('div', 'Question ' + (this.quizI + 1) + ' of ' + Q.length, 'note'));
      box.appendChild(this.qel('p', q.q));
      const info = this.qel('div', '', 'msg'), btns = [];
      q.a.forEach((txt, i) => {
        const b = this.qel('button', txt); btns.push(b);
        b.onclick = () => {
          const ok = Evo.quiz.check(this.quizI, i); if (ok) this.quizScore++;
          btns.forEach((x, j) => { x.disabled = true; if (j === q.right) x.style.outline = '2px solid #5c5'; });
          if (!ok) b.style.outline = '2px solid #c55';
          info.textContent = (ok ? 'Right! ' : 'Not quite. ') + q.fact;
          const nx = this.qel('button', this.quizI + 1 < Q.length ? 'Next' : 'Finish');
          nx.onclick = () => { if (this.quizI + 1 < Q.length) { this.quizI++; this.renderQuiz(g); } else { g.quizDone = true; g.quizScore = this.quizScore; this.toast('Quiz done: ' + this.quizScore + ' / ' + Q.length, 'good'); this.refreshDone(); } };
          box.appendChild(nx);
        };
        box.appendChild(b);
      });
      box.appendChild(info);
    }

    // shown in the goals panel once the ladder is done; the first time it opens by itself
    updateEndgame(w) {
      const g = Evo.endgame && Evo.endgame.goal(w), btn = $('btnEndgame');
      const show = !!(g && g.complete);
      if (btn.style.display !== (show ? '' : 'none')) btn.style.display = show ? '' : 'none';
      if (show && g.showDone) { g.showDone = false; this.toggleDone(true); }
      else if (this.doneOpen && !show) this.toggleDone(false);
    }

    // ---------- ranger ----------
    buildRanger() {
      $('btnRanger').onclick = () => {
        const R = Evo.ranger, w = this.app.world;
        const r = R.get(w) ? R.dismiss(w) : R.hire(w);
        if (!r.ok) this.toast(r.reason, 'warn');
        this.updateRanger();
      };
      const sel = $('rangerJob');
      if (Evo.ranger && sel) {
        for (const [id, name] of Evo.ranger.JOBS) { const o = document.createElement('option'); o.value = id; o.textContent = name; sel.appendChild(o); }
        sel.onchange = () => { const r = Evo.ranger.setJob(this.app.world, sel.value); if (!r.ok) this.toast(r.reason, 'warn'); };
      }
      this.updateRanger();
    }

    updateRanger() {
      const R = Evo.ranger, w = this.app.world;
      if (!R) { $('btnRanger').style.display = 'none'; return; }
      const r = R.get(w);
      let t = r ? 'Dismiss ranger (' + r.done + ' reset, ' + (r.caught || 0) + ' caught, ' + (r.fed || 0) + ' fed)' : w.eco ? 'Hire ranger ($' + R.HIRE + ')' : R.unlocked() ? 'Hire ranger' : 'Ranger (locked)';
      if ($('btnRanger').textContent !== t) $('btnRanger').textContent = t;
      const sel = $('rangerJob');
      if (sel) { sel.style.display = r ? '' : 'none'; if (r && sel.value !== (r.job || 'all')) sel.value = r.job || 'all'; }
    }

    // ---------- sanctuary shop (Mauri) ----------
    buildSanct() {
      const P = Evo.profile;
      this.sanctOpen = false;
      if (!P) { $('btnSanct').style.display = 'none'; return; }
      P.applyLook();
      $('btnSanct').onclick = () => this.toggleSanct();
      $('sanctClose').onclick = () => this.toggleSanct(false);
      $('sanctModal').onclick = e => { if (e.target === $('sanctModal')) this.toggleSanct(false); };
      this.lockStarters();
      this.updateMauri();
    }

    toggleSanct(open) {
      if (!Evo.profile) return;
      this.sanctOpen = open === undefined ? !this.sanctOpen : open;
      $('sanctModal').classList.toggle('open', this.sanctOpen);
      if (this.sanctOpen) this.refreshSanct();
    }

    updateMauri() {
      const P = Evo.profile;
      if (!P) return;
      const t = '◆ ' + P.mauri() + ' Mauri';
      if ($('btnSanct').textContent !== t) $('btnSanct').textContent = t;
    }

    // founding kiwi other than the brown kiwi must be unlocked in the Sanctuary Shop
    lockStarters() {
      const P = Evo.profile;
      if (!P) return;
      for (const sel of [$('startSpecies'), $('tycoonStart')]) {
        for (const o of sel.querySelectorAll('option')) {
          const locked = !P.startUnlocked(o.value);
          o.disabled = locked;
          if (o.dataset.base === undefined) o.dataset.base = o.textContent;
          o.textContent = o.dataset.base + (locked ? ' (locked: Sanctuary Shop)' : '');
        }
        if (!P.startUnlocked(sel.value)) { sel.value = 'brown_kiwi'; if (sel === $('startSpecies')) Evo.params.startSpecies = 'brown_kiwi'; }
      }
    }

    refreshSanct() {
      const P = Evo.profile, box = $('sanctList');
      $('sanctBal').textContent = '◆ ' + P.mauri() + ' Mauri';
      box.innerHTML = '';
      const A = Evo.achievements, got = A ? A.LIST.filter(a => A.done(a.id)).length : 0;
      const cats = [['sandbox', 'Sandbox'], ['zoo', 'Zoo'], ['look', 'Look and feel']];
      for (const [cat, title] of cats) {
        const h = document.createElement('h4'); h.textContent = title; box.appendChild(h);
        for (const it of P.CATALOG.filter(c => c.cat === cat)) {
          const row = document.createElement('div'), owned = P.owns(it.id);
          row.className = 'sanctRow' + (owned ? ' owned' : '');
          row.innerHTML = '<span class="n"></span><span class="d"></span><button></button>';
          row.querySelector('.n').textContent = it.name;
          row.querySelector('.d').textContent = it.desc + (it.req && !P.owns(it.req) ? ' (needs the one above)' : '');
          const b = row.querySelector('button');
          const kind = it.id.split('_')[0], name = it.id.slice(kind.length + 1), cos = kind === 'theme' || kind === 'skin';
          if (owned && cos) {
            const on = kind === 'theme' ? P.get().theme === name : P.get().skins[P.SKINS[name].sp] === name;
            b.textContent = on ? 'Remove' : 'Use';
            b.onclick = () => { if (kind === 'skin') P.equip(kind, name, on); else P.equip('theme', on ? '' : name); this.refreshSanct(); };
          } else if (owned) { b.textContent = 'Unlocked'; b.disabled = true; }
          else {
            b.textContent = it.cost + ' Mauri';
            b.classList.toggle('broke', P.mauri() < it.cost);
            b.onclick = () => {
              const r = P.buy(it.id);
              if (!r.ok) this.toast(r.reason, 'warn');
              else { if (cos) P.equip(kind, name); this.lockStarters(); this.updateMauri(); }
              this.refreshSanct();
            };
          }
          box.appendChild(row);
        }
      }
      if (!A) return;
      const ah = document.createElement('h4'); ah.textContent = 'Achievements (' + got + '/' + A.LIST.length + ')'; box.appendChild(ah);
      for (const a of A.LIST) {
        const row = document.createElement('div'), d = A.done(a.id);
        row.className = 'sanctRow' + (d ? ' owned' : '');
        row.innerHTML = '<span class="n"></span><span class="d"></span><button disabled></button>';
        row.querySelector('.n').textContent = a.name;
        row.querySelector('.d').textContent = a.desc;
        row.querySelector('button').textContent = d ? 'Done' : '+' + a.mauri + ' Mauri';
        box.appendChild(row);
      }
    }

    toggleFood(open) {
      const fs = this.food;
      fs.open = open === undefined ? !fs.open : open;
      $('foodModal').classList.toggle('open', fs.open);
      if (fs.open) this.refreshFood(true);
    }

    // rebuild = recount the world and re-layout; otherwise just repaint (hover / selection changed)
    refreshFood(rebuild) {
      const fs = this.food, cv = $('foodCanvas'), fw = Evo.foodweb;
      if (!fs.open) return;
      if (rebuild === 'live' && fs.graph) {
        fw.updateCounts(fs.graph, this.app.world);
        fs.last = performance.now ? performance.now() : 0;
      } else if (rebuild || !fs.graph) {
        const W = FOOD_W, g = fw.build(this.app.world, { by: fs.by, living: fs.living }), H = fw.layout(g, W);
        if (cv.width !== W) cv.width = W;
        if (cv.height !== H) cv.height = H;
        cv.style.width = W + 'px'; cv.style.height = H + 'px';
        fs.graph = g;
        fs.last = performance.now ? performance.now() : 0;
      }
      fw.draw(cv.getContext('2d'), fs.graph, { hover: fs.hover, selected: fs.selected });
      const key = fs.hover || fs.selected, d = key && fw.describe(fs.graph, key), info = $('foodInfo');
      const sig = d ? key + '|' + d.pop : '';
      if (info.dataset.sig === sig && info.dataset.set) return;
      info.dataset.sig = sig; info.dataset.set = '1';
      if (!d) { info.innerHTML = 'Hover or click a circle to see what it eats and what eats it. Circle size is how many are alive; the ring colour shows native (green), introduced (yellow) or invasive (red).'; return; }
      const list = a => (a.length ? a.join(', ') : 'nothing');
      const badge = d.status ? '<span class="badge ' + (d.status === 'mixed' ? 'introduced' : d.status) + '">' + (d.status === 'mixed' ? 'mixed origins' : Evo.facts.LABEL[d.status]) + '</span> ' : '';
      info.innerHTML = '<b>' + d.name + '</b> ' + badge + (d.kind === 'res' ? '' : '(' + d.pop + (d.kind === 'plant' ? ' growing)' : ' alive)')) +
        (d.kind === 'grp' ? '<div class="small">' + d.members.join(', ') + '</div>' : '') +
        (d.kind === 'plant' ? '' : '<div><span class="eat">Eats:</span> ' + list(d.eats) + '</div>') + '<div><span class="eaten">Eaten by:</span> ' + list(d.eatenBy) + '</div>';
    }

    // ---------- save / load (one slot per mode, kept in this browser) ----------
    // an account can keep several named worlds per mode; signed out there is just the one slot
    scoped(k) { return Evo.accounts ? Evo.accounts.scope(k) : k; }
    saveKey() { return this.scoped('evo.save.' + this.app.mode + (this.slot ? '.' + this.slot : '')); }
    slotList() {
      try { const l = JSON.parse(localStorage.getItem(this.scoped('evo.slots.' + this.app.mode)) || '[]'); return Array.isArray(l) ? l.filter(x => typeof x === 'string') : []; } catch (e) { return []; }
    }
    setSlots(l) { try { localStorage.setItem(this.scoped('evo.slots.' + this.app.mode), JSON.stringify(l)); } catch (e) { /* storage full or blocked */ } }
    buildSlots() {
      if (!$('saveSlot')) return;
      this.slot = '';
      $('saveSlot').onchange = () => { this.slot = $('saveSlot').value; this.refreshSaveButtons(); };
      $('btnNewSlot').onclick = () => {
        const name = String(prompt('Name your new world:') || '').trim().replace(/[^\w ]/g, '').slice(0, 20);
        if (!name) return;
        const l = this.slotList();
        if (!l.includes(name)) this.setSlots(l.concat(name));
        this.slot = name; this.save(); this.refreshSlots();
      };
      $('btnDelSlot').onclick = () => {
        if (!this.slot || !confirm('Delete the world "' + this.slot + '"?')) return;
        try { localStorage.removeItem(this.saveKey()); } catch (e) { /* blocked */ }
        this.setSlots(this.slotList().filter(n => n !== this.slot));
        this.slot = ''; this.refreshSlots(); this.refreshSaveButtons();
      };
      this.refreshSlots();
    }
    refreshSlots() {
      const me = Evo.accounts && Evo.accounts.current(), sel = $('saveSlot');
      for (const id of ['saveSlot', 'btnNewSlot', 'btnDelSlot']) $(id).style.display = me ? '' : 'none';
      if (!me) this.slot = '';
      sel.innerHTML = '';
      for (const n of [''].concat(this.slotList())) { const o = document.createElement('option'); o.value = n; o.textContent = n || 'Main world'; sel.appendChild(o); }
      sel.value = this.slot; $('btnDelSlot').disabled = !this.slot;
    }

    buildMusic() {
      const M = Evo.music;
      if (!M) { $('musicBar').style.display = 'none'; return; }
      const sync = i => {
        $('btnMPlay').innerHTML = (i.playing ? '&#10074;&#10074;' : '&#9654;') + ' Music';
        $('musicName').textContent = i.track ? i.track.name + ' · ' + i.track.style : '';
      };
      M.onChange(sync); sync(M.current());
      $('btnMPlay').onclick = () => M.toggle();
      $('btnMNext').onclick = () => M.next();
      $('btnMPrev').onclick = () => M.prev();
      const sel = $('musicFilter');
      sel.innerHTML = M.styles.map(x => '<option value="' + x + '">' + (x === 'All' ? 'All music' : x) + '</option>').join('');
      sel.value = M.getFilter();
      sel.onchange = () => M.setFilter(sel.value);
    }
    saveMsg(text, err) {
      const el = $("saveMsg");
      el.textContent = text;
      el.classList.toggle("err", !!err);
    }

    saveInfo() {
      let text = null;
      try { text = localStorage.getItem(this.saveKey()); } catch (e) { return null; }
      if (!text) return null;
      const m = /"savedAt":(\d+)/.exec(text.slice(0, 200));
      return { text, at: m ? +m[1] : 0 };
    }

    refreshSaveButtons() {
      const info = this.saveInfo();
      $("btnLoad").disabled = !info;
      if (info && info.at) this.saveMsg("Last saved " + new Date(info.at).toLocaleTimeString());
      else this.saveMsg(info ? "" : "No save yet");
    }

    save() {
      const app = this.app;
      try {
        localStorage.setItem(this.saveKey(), Evo.save.pack(app.world));
        this.refreshSaveButtons();
        this.saveMsg("Saved " + new Date().toLocaleTimeString());
      } catch (e) {
        this.saveMsg("Could not save: " + (e && e.name === "QuotaExceededError" ? "browser storage is full" : e.message), true);
      }
    }

    load() {
      const app = this.app, info = this.saveInfo();
      if (!info) { this.refreshSaveButtons(); return; }
      if (!confirm("Load your last save? Current progress in this mode will be replaced.")) return;
      try {
        const data = Evo.save.unpack(info.text);
        if (data.mode !== app.mode) throw new Error("that save belongs to the other mode");
        const cam = Object.assign({}, app.renderer.cam);
        Evo.save.restore(app.world, data);
        this.syncSliders();
        app.selected = null;
        app.follow = false;
        $("chkFollow").checked = false;
        app.renderer.setWorld(app.world);
        Object.assign(app.renderer.cam, cam);
        app.renderer.clampCam();
        this.syncMode();
        this.saveMsg("Loaded save from " + new Date(info.at).toLocaleTimeString());
      } catch (e) {
        this.saveMsg("Could not load: " + e.message, true);
      }
    }

    setFollow(on) { this.app.follow = on; $('chkFollow').checked = on; }
    togglePause() { this.app.paused = !this.app.paused; this.syncPause(); }
    syncPause() {
      $('btnPause').textContent = this.app.paused ? 'Resume' : 'Pause';
      $('btnPause').classList.toggle('on', this.app.paused);
    }
    syncSpeed() { this.speedBtns.forEach((b, i) => b.classList.toggle('on', SPEEDS[i] === this.app.speed)); }

    buildTools() {
      const box = $('toolBtns');
      this.toolBtns = {};
      for (const t of TOOLS) {
        const b = document.createElement('button');
        b.textContent = t.label;
        b.onclick = () => this.setTool(t.id);
        box.appendChild(b);
        this.toolBtns[t.id] = b;
      }
      const fill = (sel, groups, origin) => {
        for (const g of groups) {
          const og = document.createElement('optgroup');
          og.label = g.name;
          for (const id of g.species) {
            const o = document.createElement('option');
            o.value = id; o.textContent = Evo.species[id].name + (origin ? ' (' + Evo.facts.LABEL[Evo.facts.animal(id).status].toLowerCase() + ')' : '');
            og.appendChild(o);
          }
          sel.appendChild(og);
        }
      };
      for (const pg of Evo.plantGroups) {
        const og = document.createElement('optgroup');
        og.label = pg.name;
        for (const id of Evo.plantIds) {
          if (Evo.plants[id].group !== pg.id) continue;
          const o = document.createElement('option');
          o.value = id; o.textContent = Evo.plants[id].name + ' (' + Evo.facts.LABEL[Evo.facts.plant(id).status].toLowerCase() + ')';
          og.appendChild(o);
        }
        $('addPlant').appendChild(og);
      }
      for (const b of Evo.biomes) {
        const o = document.createElement('option');
        o.value = b.id; o.textContent = b.name;
        $('biomeSel').appendChild(o);
      }
      for (const k in Evo.featureKinds) {
        const o = document.createElement('option');
        o.value = k; o.textContent = Evo.featureKinds[k].name;
        $('featureSel').appendChild(o);
      }
      $('biomeSel').onchange = $('featureSel').onchange = $('addEco').onchange = () => this.setTool(this.tool);
      for (const e of Evo.ecosystems.list) {
        const o = document.createElement('option');
        o.value = e.id; o.textContent = e.name;
        $('addEco').appendChild(o);
      }
      fill($('addSpecies'), Evo.groups, true);
      fill($('traitSpecies'), Evo.groups);
      fill($('startSpecies'), Evo.groups.filter(g => g.id === 'kiwi'));
      $('startSpecies').value = Evo.params.startSpecies;
      $('traitSpecies').value = Evo.params.startSpecies;
      this.setTool('inspect');
    }

    // what the traps tool costs or has in stock right now
    trapHint() {
      const w = this.app.world, T = Evo.traps, st = w.goal && w.goal.stock;
      if (w.eco) return 'Trap $' + T.KINDS.trap.cost + ', bait station $' + T.KINDS.bait.cost + ', reset $' + T.KINDS.trap.service + '. Each pest caught pays $' + T.BOUNTY + '.';
      return st ? 'In stock: ' + st.trap + ' traps, ' + st.bait + ' bait stations (you earn more each year).' : 'Free play: unlimited.';
    }

    setTool(id) {
      this.tool = id;
      for (const k in this.toolBtns) this.toolBtns[k].classList.toggle('on', k === id);
      const td = TOOLS.find(t => t.id === id);
      $('toolHint').textContent = (this.app.mode === 'tycoon' && td.hintZoo) || td.hint;
      $('addSpecies').style.display = id === 'add' ? '' : 'none';
      $('addEco').style.display = id === 'eco' ? '' : 'none';
      if (id === 'eco') $('toolHint').textContent += ' ' + Evo.ecosystems.get($('addEco').value).text;
      $('addPlant').style.display = id === 'plant' ? '' : 'none';
      $('biomeSel').style.display = id === 'biome' ? '' : 'none';
      $('featureSel').style.display = id === 'feature' ? '' : 'none';
      $('eventSel').style.display = id === 'event' ? '' : 'none';
      $('trapSel').style.display = id === 'traps' ? '' : 'none';
      if (id === 'traps') $('toolHint').textContent += ' ' + this.trapHint();
      if (id === 'event') $('toolHint').textContent += ' ' + (EVENT_HINTS[$('eventSel').value] || '');
      if (id === 'biome') $('toolHint').textContent += ' ' + Evo.biomes[Evo.biomeIndex[$('biomeSel').value]].text;
      if (id === 'feature') $('toolHint').textContent += ' ' + Evo.featureKinds[$('featureSel').value].text;
    }

    // switch the whole interface between sandbox and tycoon
    syncMode() {
      const app = this.app, tycoon = app.mode === "tycoon";
      this.syncSliders();
      document.body.classList.toggle("tycoon", tycoon);
      $("btnMode").textContent = tycoon ? "Mode: Zoo" : "Mode: Sandbox";
      $("btnReset").textContent = tycoon ? "Restart zoo" : "Reset world";
      for (const t of TOOLS) this.toolBtns[t.id].style.display = t.modes.indexOf(app.mode) >= 0 ? "" : "none";
      this.setTool(TOOLS.find(t => t.id === this.tool).modes.indexOf(app.mode) < 0 ? "inspect" : this.tool);
      this.lastPaint = null;
      this.syncShop();
      if (this.slot !== undefined) { if (this.slotMode !== app.mode) this.slot = ''; this.slotMode = app.mode; this.refreshSlots(); }
      this.refreshSaveButtons();
      this.lastPanel = 0;
      this.updateInspect();
    }

    // ---------- seasons, events and goals ----------
    buildEnv() {
      const app = this.app;
      $('chkSeasons').checked = Evo.params.seasonal;
      $('chkSeasons').onchange = e => { Evo.params.seasonal = e.target.checked; };
      for (const id in Evo.events.DEFS) {
        const d = Evo.events.DEFS[id];
        if (d.eco) continue;
        const o = document.createElement('option');
        o.value = id; o.textContent = d.name;
        $('eventSel').appendChild(o);
      }
      $('eventSel').onchange = () => this.setTool(this.tool);
      const ss = $('scenarioSel'), show = () => { const s = Evo.goals.SCENARIOS[ss.value]; $('scenarioDesc').textContent = s ? s.desc : ''; };
      this.fillScenarios();
      ss.onchange = show;
      show();
      $('btnScenario').onclick = () => { app.reset(ss.value); this.syncMode(); };
      if ($('btnBoardReload')) $('btnBoardReload').onclick = () => this.fillBoard(true);
      this.logWorld = null; this.logSeen = 0; this.goalRef = null; this.lastGoal = 0;
    }

    toast(text, kind) {
      const box = $('toasts');
      if (!box) return;
      for (const c of box.children) if (c.textContent === text) return;
      const d = document.createElement('div');
      d.className = 'toast ' + (kind || 'info'); d.textContent = text;
      box.appendChild(d);
      while (box.children.length > 4) box.removeChild(box.firstChild);
      setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 7000);
    }

    updateEnv(now) {
      const w = this.app.world, env = w.env;
      if (!env) return;
      if (this.logWorld !== w) { this.logWorld = w; this.logSeen = env.logId; }
      if (env.logId < this.logSeen) this.logSeen = env.logId;
      for (const l of env.log) if (l.id > this.logSeen) { this.logSeen = l.id; this.toast(l.text, l.kind); }
      if (now - this.lastGoal < 400) return;
      this.lastGoal = now;
      const g = w.goal;
      if (!g) return;
      if (this.goalStatus !== g.status) { this.goalStatus = g.status; if (g.status === 'won') this.fillScenarios(); }
      if (this.goalRef !== g) {
        this.goalRef = g;
        if (g.id !== 'zoo') { $('scenarioSel').value = g.id; $('scenarioDesc').textContent = (Evo.goals.SCENARIOS[g.id] || {}).desc || ''; }
      }
      const zoo = g.id === 'zoo', sc = Evo.goals.SCENARIOS[g.id];
      const tag = g.status === 'won' ? ' (won)' : g.status === 'lost' ? ' (failed)' : '';
      $('goalHead').textContent = zoo ? (w.eco.started ? (g.complete ? (Evo.endgame.isMaster(g) ? 'Master Zookeeper' : 'Zoo complete') + ' · ' : '') + 'Zoo rating: ' + g.rating : 'Start your zoo to unlock goals') : (g.id === 'free' ? 'Free play' : ((sc || g.spec || {}).name || g.id) + tag);
      $('goalBar').style.display = g.id === 'free' ? 'none' : '';
      $('goalFill').style.width = Math.round(100 * Math.max(0, Math.min(1, g.progress || 0))) + '%';
      $('goalLines').innerHTML = (g.lines || []).map(l => '<div class="goalLine' + (l.ok ? ' ok' : '') + '">' + (l.ok ? '&#10003; ' : '&#9675; ') + l.text + '</div>').join('');
      this.updateEndgame(w);
      const bits = [];
      if (zoo && g.complete) bits.push('Conservation ' + (g.cscore || 0));
      if (zoo && g.endless) bits.push('Endless score ' + (g.escore || 0) + ' (best ' + (g.ebest || 0) + ')');
      if (g.id !== 'free') bits.push('Score ' + g.score + (g.best ? ' (best ' + g.best + ')' : Evo.goals.best(g.id) ? ' (best ' + Evo.goals.best(g.id) + ')' : ''));
      if (!zoo && g.drops >= 0) bits.push('1080 drops left: ' + g.drops);
      $('goalFoot').textContent = bits.join(' · ');
    }

    // ---------- tycoon shop ----------
    buildShop() {
      const E = Evo.economy, sel = $("tycoonStart");
      for (const id of Evo.groups.find(g => g.id === "kiwi").species) {
        const o = document.createElement("option");
        o.value = id; o.textContent = Evo.species[id].name + " (+$" + E.adultRate(id).toFixed(2) + "/s each)";
        sel.appendChild(o);
      }
      sel.value = Evo.params.startSpecies;
      $("btnTycoonStart").onclick = () => {
        const w = this.app.world, R = this.app.renderer;
        if (!E.start(w, sel.value, $("tycoonDiff").value)) return;
        const r = E.plotRect(w, w.eco.plots[0]);
        R.cam.zoom = Math.max(R.minZoom, Math.min(R.cssW / (E.PLOT_W + 60), R.cssH / (E.PLOT_H + 60)));
        R.centerOn((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2);
        this.expandSel = null;
        this.setTool("inspect");
        this.syncShop();
      };
      this.shopTab = "animals";
      this.shopItem = null;
      this.shopRows = [];
      $("tabAnimals").onclick = () => { this.shopTab = "animals"; this.syncShop(); };
      $("tabPlants").onclick = () => { this.shopTab = "plants"; this.syncShop(); };
      $("tabInv").onclick = () => { this.shopTab = "inv"; this.syncShop(); };
      $("btnBuyPlot").onclick = () => { this.setTool("plot"); $("shopMsg").textContent = ""; this.refreshShop(); };
      $("btnDelEnc").onclick = () => { this.setTool("delenc"); $("shopMsg").textContent = ""; this.refreshShop(); };
      $("btnExpand").onclick = () => { this.setTool("expand"); $("shopMsg").textContent = ""; this.refreshShop(); };
      const bank = fn => { const r = fn(this.app.world); $("shopMsg").textContent = r.ok ? "" : r.reason; this.refreshShop(); };
      $("btnBorrow").onclick = () => bank(E.borrow);
      $("btnRepay").onclick = () => bank(E.repay);

      const addRow = (parent, kind, id, name, color, price, inc) => {
        const row = document.createElement("div");
        row.className = "shopItem";
        const info = Evo.facts[kind](id);
        row.innerHTML = '<span class="sw"></span><span class="nm"></span><span class="inc"></span><span class="price"></span>' + this.badgeHtml(info);
        row.querySelector(".sw").style.background = color;
        row.querySelector(".nm").textContent = name;
        row.querySelector(".inc").textContent = inc;
        row.querySelector(".price").textContent = "$" + price;
        row.title = Evo.facts.tip(info);
        row.onmouseenter = () => this.showDesc({ kind, id });
        row.onmouseleave = () => this.showDesc(this.shopItem);
        row.onclick = () => {
          this.shopItem = { kind, id };
          this.setTool("buy");
          this.refreshShop();
        };
        parent.appendChild(row);
        this.shopRows.push({ el: row, kind, id, price });
      };
      const animals = document.createElement("div");
      animals.id = "shopAnimals";
      for (const g of Evo.groups) {
        const det = document.createElement("details");
        det.open = g.id === "kiwi";
        const sum = document.createElement("summary");
        sum.className = "grpHead";
        sum.innerHTML = '<span class="sw"></span><span class="nm"></span>';
        sum.querySelector(".sw").style.background = g.color;
        sum.querySelector(".nm").textContent = g.name;
        det.appendChild(sum);
        for (const id of g.species) {
          const sp = Evo.species[id], r = E.adultRate(id);
          addRow(det, "animal", id, sp.name, sp.color, E.animalPrice(id), "+$" + r.toFixed(2) + "/s, feed $" + E.feedCost(id).toFixed(3));
        }
        animals.appendChild(det);
      }
      const plants = document.createElement("div");
      plants.id = "shopPlants";
      for (const pg of Evo.plantGroups) {
        const h = document.createElement("h4");
        h.textContent = pg.name;
        plants.appendChild(h);
        for (const id of Evo.plantIds) {
          const sp = Evo.plants[id];
          if (sp.group === pg.id) addRow(plants, "plant", id, sp.name, sp.color || "#5a8a4a", E.plantPrice(id), "");
        }
      }
      $("shopList").append(animals, plants);
    }

    // ---------- inventory: removed animals and plants, kept until placed again or sold ----------
    invSig() {
      const eco = this.app.world.eco;
      return eco ? eco.inv.map(it => it.kind[0] + it.id).join(",") : "";
    }

    renderInv() {
      const w = this.app.world, eco = w.eco, box = $("shopInv"), E = Evo.economy;
      this.invSigSeen = this.invSig();
      box.textContent = "";
      if (!eco) return;
      const stacks = {};
      for (const it of eco.inv) {
        const key = it.kind + ":" + it.id;
        (stacks[key] = stacks[key] || { kind: it.kind, id: it.id, n: 0 }).n++;
      }
      const list = Object.keys(stacks).map(k => stacks[k]).sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "animal" ? -1 : 1) || a.id.localeCompare(b.id));
      if (!list.length) {
        const p = document.createElement("p");
        p.className = "note";
        p.textContent = "Your inventory is empty. Use the Remove tool on an animal or plant to keep it here. There is room for any number of items.";
        box.appendChild(p);
        return;
      }
      for (const s of list) {
        const sp = s.kind === "animal" ? Evo.species[s.id] : Evo.plants[s.id];
        const row = document.createElement("div");
        row.className = "shopItem invItem";
        row.innerHTML = '<span class="sw"></span><span class="nm"></span><span class="inc"></span>' +
          '<button class="bPlace">Place</button><button class="bSell"></button><button class="bAll">Sell all</button><button class="bRel" title="Release one into the wild forest">Release</button>';
        const canRel = s.kind === "animal" && Evo.endgame && Evo.goals.isNative(s.id) && !sp.aquatic;
        row.querySelector(".bRel").style.display = canRel ? "" : "none";
        row.querySelector(".bRel").onclick = () => {
          const r = Evo.endgame.release(w, s.id);
          $("shopMsg").textContent = r.ok ? r.name + " released into the wild" + (r.mauri ? ". +" + r.mauri + " Mauri" : "") : r.reason;
          if (r.ok) this.updateMauri();
          this.refreshShop();
        };
        row.querySelector(".sw").style.background = sp.color || "#5a8a4a";
        row.querySelector(".nm").textContent = sp.name;
        row.querySelector(".inc").textContent = "x" + s.n;
        const val = E.sellValue(s.kind, s.id, this.app.world);
        row.querySelector(".bSell").textContent = "Sell $" + val;
        row.querySelector(".bAll").title = "Sell all " + s.n + " for $" + val * s.n;
        row.onmouseenter = () => this.showDesc({ kind: s.kind, id: s.id });
        row.onmouseleave = () => this.showDesc(this.shopItem);
        row.querySelector(".bPlace").onclick = () => {
          this.shopItem = { kind: s.kind, id: s.id, inv: true };
          this.setTool("buy");
          $("shopMsg").textContent = "Click inside one of your enclosures to place " + sp.name + ".";
          this.refreshShop();
        };
        const sell = all => {
          const n = E.sellInventory(w, s.kind, s.id, all);
          $("shopMsg").textContent = n ? "Sold " + n + " " + sp.name + " for $" + n * val : "";
          if (this.shopItem && this.shopItem.inv && this.shopItem.kind === s.kind && this.shopItem.id === s.id && !E.invCount(w, s.kind, s.id)) this.shopItem = null;
          this.refreshShop();
        };
        row.querySelector(".bSell").onclick = () => sell(false);
        row.querySelector(".bAll").onclick = () => sell(true);
        box.appendChild(row);
      }
    }

    viewFlags() {
      return { selected: this.app.selected, showVision: Evo.params.showVision, plotMode: this.tool === "plot", expandMode: this.tool === "expand", expandSel: this.tool === "expand" && this.expandSel != null ? this.expandSel : -1, hover: this.hover || null, highlight: this.search.ids, interior: this.home, homeSel: this.homeSel, plantSel: this.plantSel };
    }

    removeSpecies(id) {
      const w = this.app.world;
      if (w.eco && w.eco.started) {
        const n = Evo.economy.stashSpecies(w, id);
        $("shopMsg").textContent = n ? "Moved " + n + " " + Evo.species[id].name + " to your inventory" : "";
        this.refreshShop();
      } else if (Evo.traps.WARY.has(id) || Evo.traps.HIDERS.has(id)) {
        const left = [...w.animals, ...w.pending].filter(a => a.sp.id === id && Evo.traps.manualBlock(w, a));
        for (const a of [...w.animals, ...w.pending]) if (a.sp.id === id && !Evo.traps.manualBlock(w, a)) w.removeAnimal(a);
        if (left.length) this.toast(left.length + " " + Evo.species[id].name.toLowerCase() + " could not be caught by hand. Use traps.", 'warn');
      } else w.removeAll(id);
    }


    syncShop() {
      if (this.app.mode !== "tycoon") return;
      const started = this.app.world.eco.started;
      $("shopStart").style.display = started ? "none" : "";
      $("shopMain").style.display = started ? "" : "none";
      $("shopAnimals").style.display = this.shopTab === "animals" ? "" : "none";
      $("shopPlants").style.display = this.shopTab === "plants" ? "" : "none";
      $("tabAnimals").classList.toggle("on", this.shopTab === "animals");
      $("shopInv").style.display = this.shopTab === "inv" ? "" : "none";
      $("tabPlants").classList.toggle("on", this.shopTab === "plants");
      $("tabInv").classList.toggle("on", this.shopTab === "inv");
      $("shopMsg").textContent = "";
      this.refreshShop();
    }

    refreshShop() {
      const w = this.app.world, eco = w.eco;
      if (!eco) return;
      for (const r of this.shopRows) {
        r.el.classList.toggle("broke", eco.money < r.price);
        r.el.classList.toggle("sel", !!this.shopItem && !this.shopItem.inv && this.shopItem.kind === r.kind && this.shopItem.id === r.id);
      }
      this.showDesc(this.shopItem);
      const encP = Evo.economy.enclosurePrice(w), selEnc = this.expandSel != null && Evo.economy.plotsOf(w, this.expandSel).length ? this.expandSel : eco.enc[0], expP = Evo.economy.expandPrice(w, selEnc);
      $("btnBuyPlot").textContent = "Buy enclosure ($" + encP + ")";
      $("btnBuyPlot").classList.toggle("broke", eco.money < encP);
      $("btnDelEnc").textContent = "Delete enclosure (" + Math.round(Evo.economy.cfg(w).refund * 100) + "% of cost back)";
      $("btnExpand").textContent = "Expand enclosure ($" + expP + " for the next plot)";
      $("btnExpand").classList.toggle("broke", eco.money < expP);
      $("tabInv").textContent = "Inventory (" + eco.inv.length + ")";
      if (this.invSigSeen !== this.invSig()) this.renderInv();
      let kiwis = 0;
      for (const a of w.animals) if (a.sp.group === "kiwi" && !a.dead) kiwis++;
      $("shopInfo").textContent = "Enclosures: " + Evo.economy.enclosureCount(w) + " (" + eco.plots.length + " plots) · kiwi: " + kiwis + " · animals: " + w.animals.length + " · earned $" + Math.floor(eco.earned) + " · spent $" + Math.floor(eco.spent);
      this.renderFinance(w, eco);
      this.renderUpgrades(w, eco);
    }

    // zoo upgrades: one button each, rebuilt only when something changes
    renderUpgrades(w, eco) {
      const U = Evo.upgrades, box = $("upgList"), ids = Object.keys(U.UPGRADES);
      const sig = ids.map(id => (U.has(w, id) ? "o" : eco.money >= U.UPGRADES[id].cost ? "y" : "n")).join("");
      if (box.dataset.sig === sig) return;
      box.dataset.sig = sig;
      box.innerHTML = "";
      for (const id of ids) {
        const u = U.UPGRADES[id], b = document.createElement("button"), own = U.has(w, id);
        b.textContent = own ? u.name + " (built)" : u.name + " $" + u.cost;
        b.title = u.desc;
        b.disabled = own;
        b.classList.toggle("broke", !own && eco.money < u.cost);
        b.onclick = () => { const r = U.buy(w, id); if (!r.ok) this.toast(r.reason, "warn"); box.dataset.sig = ""; };
        box.appendChild(b);
      }
    }

    // income against running costs, with the species that are crowded (extra animals earn less)
    renderFinance(w, eco) {
      const E = Evo.economy, f = (n, d) => (n < 0 ? "-" : "") + "$" + Math.abs(n).toFixed(d === undefined ? 2 : d), el = $("shopFin");
      const lines = ["Income " + f(eco.rate) + "/s · upkeep " + f(eco.upkeep) + "/s · net " + (eco.net >= 0 ? "+" : "") + f(eco.net) + "/s"];
      const crowded = Object.keys(eco.bySp || {}).filter(id => eco.bySp[id].n > E.DIM_K && Evo.species[id]).map(id => Evo.species[id].name + " x" + eco.bySp[id].n);
      if (crowded.length) lines.push("Crowded (extra animals earn less): " + crowded.slice(0, 3).join(", "));
      const moods = Object.keys(eco.mood || {}).map(id => eco.mood[id]);
      if (moods.length) {
        const bad = moods.filter(m => m.note), avg = moods.reduce((s, m) => s + m.m, 0) / moods.length;
        lines.push("Visitors: " + (avg >= 1.05 ? "delighted" : avg >= 0.95 ? "content" : "unimpressed") + " (x" + avg.toFixed(2) + ")" + (bad.length ? " - " + (bad.some(m => m.note === "crowded") ? "crowded enclosures" : "bare enclosures") : ""));
      }
      if (eco.net < 0) lines.push("Running at a loss: sell animals you cannot afford to feed.");
      if (eco.money < 0) lines.push("In debt: below -$" + E.DEBT_LIMIT + " collectors take your priciest animals.");
      el.textContent = lines.join("\n");
      el.classList.toggle("loss", eco.net < 0 || eco.money < 0);
      $("loanInfo").textContent = "Loan $" + Math.round(eco.loan || 0) + " (max $" + E.loanLimit(w) + ")";
      this.drawFinGraph(eco);
    }

    drawFinGraph(eco) {
      const c = $("finGraph"), g = c.getContext("2d"), h = eco.hist || [], W = c.width, H = c.height;
      g.clearRect(0, 0, W, H);
      if (h.length < 2) return;
      let mx = 0.5;
      for (const p of h) mx = Math.max(mx, p[1], p[2]);
      const line = (i, col) => {
        g.beginPath();
        h.forEach((p, k) => { const x = k / (h.length - 1) * (W - 2) + 1, y = H - 3 - p[i] / mx * (H - 8); k ? g.lineTo(x, y) : g.moveTo(x, y); });
        g.strokeStyle = col; g.lineWidth = 1.5; g.stroke();
      };
      line(1, "#7ad17a"); line(2, "#ff8a7a");
      g.fillStyle = "#aab7c4"; g.font = "9px sans-serif"; g.fillText("income (green) vs upkeep (red), last 10 min", 4, 9);
    }

    badgeHtml(info) {
      return info ? '<span class="badge ' + info.status + '">' + Evo.facts.LABEL[info.status] + '</span>' : "";
    }

    factHtml(info) {
      if (!info) return "";
      return '<span class="badge ' + info.status + '">' + Evo.facts.LABEL[info.status] + '</span><div class="factText">' + info.text + '</div>';
    }

    showDesc(it) {
      const box = $("shopDesc");
      if (!it) { box.textContent = "Hover or pick something to read about it."; return; }
      const sp = it.kind === "animal" ? Evo.species[it.id] : Evo.plants[it.id];
      box.innerHTML = '<span class="nm"></span>' + this.factHtml(Evo.facts[it.kind](it.id));
      box.querySelector(".nm").textContent = sp.name;
    }

    buildSpawn() {
      const p = Evo.params;
      const g = $('spGlobal');
      g.checked = p.spawn.global;
      g.onchange = () => { p.spawn.global = g.checked; };
      const box = $('plantToggles');
      const items = [['grass', 'Grass']];
      for (const pg of Evo.plantGroups) { items.push(['', pg.name]); for (const id of Evo.plantIds) if (Evo.plants[id].group === pg.id) items.push([id, Evo.plants[id].name]); }
      for (const [key, label] of items) {
        if (!key) { const h = document.createElement('div'); h.className = 'note'; h.textContent = label; box.appendChild(h); continue; }
        const l = document.createElement('label');
        l.className = 'chk';
        const c = document.createElement('input');
        c.type = 'checkbox'; c.checked = p.spawn.plants[key] !== false;
        c.onchange = () => { p.spawn.plants[key] = c.checked; };
        l.append(c, label);
        box.appendChild(l);
      }
    }

    buildSpeciesPanel() {
      const box = $('speciesPanel');
      this.rows = {};
      this.groupCt = {};
      for (const g of Evo.groups) {
        const det = document.createElement('details');
        det.open = g.id === 'kiwi';
        const sum = document.createElement('summary');
        sum.className = 'grpHead';
        sum.innerHTML = '<span class="sw"></span><span class="nm"></span><span class="ct">0</span>';
        sum.querySelector('.sw').style.background = g.color;
        sum.querySelector('.nm').textContent = g.name;
        this.groupCt[g.id] = sum.querySelector('.ct');
        det.appendChild(sum);
        for (const id of g.species) {
          const sp = Evo.species[id];
          const row = document.createElement('div');
          row.className = 'spRow';
          row.innerHTML = '<span class="sw"></span><span class="nm"></span><span class="ct">0</span><button>Remove all</button>' +
            '<span class="tr">' + this.badgeHtml(Evo.facts.animal(id)) + ' <span class="trs"></span></span><label class="tg"><input type="checkbox" checked> spawns</label><span class="wear"></span>';
          row.querySelector('.sw').style.background = sp.color;
          row.querySelector('.nm').textContent = sp.name;
          row.title = Evo.facts.tip(Evo.facts.animal(id));
          row.querySelector('button').onclick = () => this.removeSpecies(id);
          const cb = row.querySelector('input');
          cb.onchange = () => { Evo.params.spawn.species[id] = cb.checked; };
          const wr = row.querySelector('.wear');
          for (const slot of Evo.profile.SLOTS) {
            const sel = document.createElement('select'); sel.title = 'Wear a ' + slot;
            sel.onchange = () => { Evo.profile.wear(id, slot, sel.value); };
            wr.appendChild(sel); this.wearSel = this.wearSel || []; this.wearSel.push({ sel, id, slot });
          }
          det.appendChild(row);
          this.rows[id] = { ct: row.querySelector('.ct'), tr: row.querySelector('.trs') };
        }
        box.appendChild(det);
      }
    }

    // refill the hat / suit / back pickers with what is owned
    refreshWear() {
      const P = Evo.profile, w = P.get().acc;
      for (const e of this.wearSel || []) {
        const have = Object.keys(P.ACC).filter(k => P.ACC[k].slot === e.slot && P.owns('acc_' + k)), cur = (w[e.id] || {})[e.slot] || '';
        const key = e.slot + ':' + have.join();
        if (e.key !== key) { e.key = key; e.sel.innerHTML = ''; const o0 = document.createElement('option'); o0.value = ''; o0.textContent = '(no ' + e.slot + ')'; e.sel.appendChild(o0); for (const k of have) { const o = document.createElement('option'); o.value = k; o.textContent = P.ACC[k].nm; e.sel.appendChild(o); } }
        e.sel.style.display = have.length ? '' : 'none';
        if (e.sel.value !== cur && document.activeElement !== e.sel) e.sel.value = cur;
      }
    }

    buildSliders() {
      const box = $('sliders');
      for (const d of Evo.sliderDefs) {
        const row = document.createElement('div');
        row.className = 'sliderRow';
        const lab = document.createElement('label'); lab.textContent = d.label;
        const inp = document.createElement('input');
        inp.type = 'range'; inp.min = d.min; inp.max = d.max; inp.step = d.step; inp.value = Evo.params[d.key];
        const out = document.createElement('output');
        const show = () => { out.textContent = +(+inp.value).toFixed(3); };
        inp.oninput = () => { Evo.params[d.key] = +inp.value; show(); };
        show();
        (this.sliderEls = this.sliderEls || {})[d.key] = { inp, show };
        row.append(lab, inp, out);
        box.appendChild(row);
      }
    }

    syncSliders() {
      for (const k in this.sliderEls) { const e = this.sliderEls[k]; e.inp.value = Evo.params[k]; e.show(); }
      $('mapSize').value = Evo.params.size;
    }

    // ---------- canvas interaction ----------
    worldPos(e) {
      const r = $('view').getBoundingClientRect();
      return this.app.renderer.screenToWorld(e.clientX - r.left, e.clientY - r.top);
    }

    clickHome(e) {
      const r = $('view').getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      let best = null, bd = Infinity;
      for (const h of this.app.renderer.interiorSlots || []) {
        const d = Math.hypot(h.x - x, h.y - y);
        if (d < Math.max(h.r, 12) && d < bd) { bd = d; best = h.a; }
      }
      if (best && !best.isEgg) { this.app.selected = best; this.homeSel = null; this.updateInspect(); }
    }

    bindCanvas() {
      const c = $('view'), R = () => this.app.renderer;
      c.addEventListener('contextmenu', e => e.preventDefault());
      c.addEventListener('wheel', e => {
        e.preventDefault();
        if (this.home) return;
        const r = c.getBoundingClientRect();
        R().zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0015));
      }, { passive: false });
      c.addEventListener('pointerdown', e => {
        if (this.home) { this.clickHome(e); return; }
        c.setPointerCapture(e.pointerId);
        this.lastX = e.clientX; this.lastY = e.clientY;
        if (e.button === 1 || e.button === 2) { this.panning = true; return; }
        this.dragging = true;
        this.lastPaint = null;
        if (!this.useTool(this.worldPos(e), true)) { this.dragging = false; this.panning = true; }
      });
      c.addEventListener('pointerleave', () => { this.hover = null; });
      c.addEventListener('pointermove', e => {
        if (this.home) { this.hover = null; return; }
        this.hover = this.worldPos(e);
        if (this.panning) {
          R().panPx(e.clientX - this.lastX, e.clientY - this.lastY);
          this.setFollow(false);
        } else if (this.dragging) this.useTool(this.worldPos(e), false);
        this.lastX = e.clientX; this.lastY = e.clientY;
      });
      const up = () => { this.dragging = false; this.panning = false; };
      c.addEventListener('pointerup', up);
      c.addEventListener('pointercancel', up);
    }

    // returns false when an inspect click hit nothing (so the drag pans the map instead)
    useTool(pos, first) {
      const w = this.app.world, m = w.map, t = this.tool;
      const hit = Math.max(12, 10 / this.app.renderer.cam.zoom);
      if (t === 'inspect') {
        if (!first) return true;
        const an = w.nearestAnimal(pos.x, pos.y, hit);
        let sh = null, sd = Math.max(10, 9 / this.app.renderer.cam.zoom);
        for (const s of w.shelters) { if (!Evo.homes.built(s)) continue; const d = Math.hypot(s.x - pos.x, s.y - pos.y); if (d < sd) { sd = d; sh = s; } }
        if (sh) { this.openHome(sh); return true; }
        this.app.selected = an || null;
        this.homeSel = null;
        this.plantSel = an ? null : m.plantNear(pos.x, pos.y, Math.max(10, 9 / this.app.renderer.cam.zoom)) || null;
        this.updateInspect();
        return !!this.app.selected || !!this.plantSel;
      }
      if (this.app.online) return this.sendOnline(t, pos, first);
      if (t === "plot") {
        if (!first) return true;
        const res = Evo.economy.buyEnclosure(w, pos.x, pos.y);
        $("shopMsg").textContent = res.ok ? "Enclosure bought. Use Place purchase to fill it." : res.reason;
        if (res.ok) { w.flush(); this.setTool("inspect"); }
        this.refreshShop();
        return true;
      }
      if (t === "expand") {
        if (!first) return true;
        const E = Evo.economy, idx = E.plotIndexAt(w, pos.x, pos.y), msg = $("shopMsg");
        if (idx >= 0 && E.owns(w, idx)) {
          this.expandSel = E.encIdOf(w, idx);
          msg.textContent = "Enclosure selected (" + E.plotsOf(w, this.expandSel).length + " plots). Click a green plot beside it to add it.";
        } else if (this.expandSel == null || !E.plotsOf(w, this.expandSel).length) {
          msg.textContent = "Click one of your enclosures first.";
        } else {
          const res = E.expandEnclosure(w, this.expandSel, pos.x, pos.y);
          if (res.ok) { w.flush(); msg.textContent = "Enclosure expanded. Keep clicking plots beside it to grow it more."; }
          else msg.textContent = res.reason;
        }
        this.refreshShop();
        return true;
      }
      if (t === "delenc") {
        if (!first) return true;
        const E = Evo.economy, idx = E.plotIndexAt(w, pos.x, pos.y), msg = $("shopMsg");
        const id = idx >= 0 ? E.encIdOf(w, idx) : -1;
        if (id < 0) msg.textContent = "Click one of your enclosures to delete it.";
        else if (E.enclosureCount(w) <= 1) msg.textContent = "You cannot delete your only enclosure.";
        else if (confirm("Delete this enclosure (" + E.plotsOf(w, id).length + " plot(s))? Its animals go to your inventory and you get $" + E.refundFor(w, id) + " back.")) {
          const res = E.deleteEnclosure(w, id);
          if (this.expandSel === id) this.expandSel = null;
          msg.textContent = res.ok ? "Enclosure deleted: +$" + res.refund + ", " + res.moved + " animal(s) moved to your inventory." : res.reason;
        }
        this.refreshShop();
        return true;
      }
      if (t === "buy") {
        const it = this.shopItem, E = Evo.economy;
        if (!it) { $("shopMsg").textContent = "Pick something in the shop first."; return false; }
        if (!first && it.kind === "animal") return true;
        if (!first && this.lastPaint && Math.hypot(pos.x - this.lastPaint.x, pos.y - this.lastPaint.y) < 20) return true;
        this.lastPaint = pos;
        const res = it.inv ? E.placeFromInventory(w, it.kind, it.id, pos.x, pos.y) :
          it.kind === "animal" ? E.buyAnimal(w, it.id, pos.x, pos.y) : E.buyPlant(w, it.id, pos.x, pos.y);
        if (res.ok) {
          w.flush(); $("shopMsg").textContent = "";
          if (it.inv && !E.invCount(w, it.kind, it.id)) { this.shopItem = null; $("shopMsg").textContent = "That was the last one in your inventory."; }
        }
        else $("shopMsg").textContent = res.reason;
        if (E.gameOver(w)) $("shopMsg").textContent = "Game over: no kiwi left and not enough money for another (debt counts). Press Restart zoo.";
        this.refreshShop();
        return true;
      }
      if (t === 'traps') {
        if (!first) return true;
        const T = Evo.traps, act = $('trapSel').value;
        let r;
        if (act === 'trap' || act === 'bait') r = T.place(w, act, pos.x, pos.y);
        else {
          const d = T.nearest(w, pos.x, pos.y, Math.max(18, 14 / this.app.renderer.cam.zoom));
          r = d ? (act === 'service' ? T.service(w, d.id) : T.remove(w, d.id)) : { ok: false, reason: 'Click on a trap or bait station' };
        }
        if (!r.ok) this.toast(r.reason, 'warn');
        $('toolHint').textContent = (TOOLS.find(x => x.id === 'traps').hint) + ' ' + this.trapHint();
        return true;
      }
      if (t === 'event') {
        if (!first) return true;
        const r = Evo.events.trigger(w, $('eventSel').value, pos);
        if (!r.ok) this.toast(r.msg, 'warn');
        w.flush();
        return true;
      }
      const minGap = t === 'eco' ? 150 : t === 'add' ? 36 : t === 'plant' ? 20 : t === 'biome' ? 14 : t === 'feature' ? 30 : 8;
      if (!first && this.lastPaint && Math.hypot(pos.x - this.lastPaint.x, pos.y - this.lastPaint.y) < minGap) return true;
      this.lastPaint = pos;
      if (t === 'eco') {
        const r = Evo.ecosystems.place(w, $('addEco').value, pos.x, pos.y);
        if (!r.ok) this.toast(r.reason, 'warn');
      } else if (t === 'add') {
        const why = Evo.goals.canPlace(w, $('addSpecies').value);
        if (why) { this.toast(why, 'warn'); return true; }
        w.spawn($('addSpecies').value, pos.x, pos.y, { adult: true });
      } else if (t === 'water') {
        let changed = false;
        const k = m.tile;
        for (const [dx, dy] of [[0, 0], [k, 0], [-k, 0], [0, k], [0, -k]]) changed = m.addWater(pos.x + dx, pos.y + dy) || changed;
        if (changed) this.evictSwimmers();
      } else if (t === 'biome') {
        m.paintBiome(pos.x, pos.y, 2.5, $('biomeSel').value, { seed: !w.eco });
      } else if (t === 'feature') {
        m.addFeature(pos.x, pos.y, $('featureSel').value);
      } else if (t === 'plant') {
        m.addPlant(pos.x, pos.y, $('addPlant').value);
      } else if (t === 'remove') {
        const a = w.nearestAnimal(pos.x, pos.y, hit), zoo = w.eco && w.eco.started;
        if (a && zoo) {
          const res = Evo.economy.stashAnimal(w, a);
          $("shopMsg").textContent = res.ok ? res.name + " moved to your inventory" : res.reason;
          w.flush();
          if (res.ok && this.app.selected === a) this.app.selected = null;
          this.refreshShop();
          return true;
        }
        const why = a ? (!zoo && Evo.goals.canRemove(w, a)) || Evo.traps.manualBlock(w, a) : null;
        if (why) { this.toast(why, 'warn'); return true; }
        if (a) {
          w.removeAnimal(a);
          w.flush();
          if (this.app.selected === a) this.app.selected = null;
          return true;
        }
        const v = m.plantNear(pos.x, pos.y, hit);
        if (v && zoo) { const r = Evo.economy.stashPlant(w, v); $("shopMsg").textContent = r.name + " moved to your inventory"; this.refreshShop(); return true; }
        if (v) { m.removePlant(v); return true; }
        if (m.removeFeatureAt(pos.x, pos.y, hit + 6)) return true;
        m.removeWater(pos.x, pos.y);
      }
      return true;
    }

    // online, tools send the choice to the server instead of changing the world here
    sendOnline(t, pos, first) {
      const sel = { add: 'addSpecies', eco: 'addEco', plant: 'addPlant', biome: 'biomeSel', feature: 'featureSel', event: 'eventSel', traps: 'trapSel' };
      const single = t === 'traps' || t === 'event';
      if (single && !first) return true;
      const gap = t === 'eco' ? 150 : t === 'add' ? 36 : t === 'plant' ? 20 : t === 'biome' ? 14 : t === 'feature' ? 30 : 8;
      if (!first && this.lastPaint && Math.hypot(pos.x - this.lastPaint.x, pos.y - this.lastPaint.y) < gap) return true;
      this.lastPaint = pos;
      Evo.net.act(t === 'eco' ? 'ecosystem' : t, sel[t] ? $(sel[t]).value : '', pos.x, pos.y);
      return true;
    }

    evictSwimmers() {
      const w = this.app.world;
      for (const a of w.animals) {
        if (a.dead || a.carriedBy) continue;
        if (w.map.isWaterAt(a.x, a.y)) {
          const l = w.map.nearestLand(a.x, a.y);
          a.x = l.x; a.y = l.y; a.tgt = null;
        }
      }
    }

    // ---------- per-frame panel refresh ----------
    // play-as-an-animal quests: follow the animal you steer and show its needs
    updatePlayer(now) {
      const w = this.app.world, P = Evo.player, box = $('playHud');
      const h = P && P.active(w) ? P.hud(w) : null;
      if (!h) { if (box.innerHTML) box.innerHTML = ''; box.style.display = 'none'; this.playId = 0; return; }
      const me = P.current(w);
      if (this.playId !== me.id) {
        const first = !this.playId;
        this.playId = me.id; this.app.selected = me; this.homeSel = null; this.setFollow(true); this.updateInspect();
        this.toast(first ? 'You are a ' + h.name.toLowerCase() + '. ' + P.CONTROLS : 'You play on as one of your young.', 'good');
      }
      if (now - (this.hudAt || 0) < 100) return;
      this.hudAt = now;
      const bar = (label, v, cls) => '<div class="ph-row"><span>' + label + '</span><div class="ph-bar"><i class="' + cls + '" style="width:' + Math.round(v * 100) + '%"></i></div></div>';
      box.style.display = 'block';
      const ch = Evo.course ? Evo.course.hud(w) : null;
      if (ch) {
        const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
        const maze = ch.kind === 'maze';
        let top = ch.wait > 0 ? 'Get ready: <em>' + Math.ceil(ch.wait) + '</em>' : ch.done ? 'Finished in <em>' + clock(ch.finishT) + '</em>' : maze ? 'Find the exit' : ch.carry ? (ch.next === 1 ? 'Find the egg' : 'Carry the egg to the nest') : 'Checkpoint <em>' + ch.next + '</em> of ' + ch.total;
        let more = '';
        if (ch.wait <= 0 && !ch.done) more += '<div>' + (maze ? 'Exit' : 'Next') + ': ' + ch.distance + ' px ' + ch.where + '</div>';
        if (ch.wait <= 0 && !ch.done) more += '<div>Time: ' + clock(ch.elapsed) + (ch.left !== null ? ' (' + clock(ch.left) + ' left)' : '') + '</div>';
        if (ch.rivals) more += '<div>Rivals: ' + ch.rivals + (ch.lead ? ', best is at checkpoint ' + ch.lead : '') + '</div>';
        box.innerHTML = '<b>' + h.name + '</b> <span class="ph-course">' + (maze ? 'maze' : ch.carry ? 'egg run' : 'race') + '</span><div>' + top + '</div>' + more +
          bar('Stamina', h.stamina, 's') + '<div class="ph-keys">Move: WASD or arrows. Shift: sprint.</div>';
        return;
      }
      box.innerHTML = '<b>' + h.name + '</b> (' + h.sex + (h.mature ? '' : ', young') + (h.gen > 1 ? ', generation ' + h.gen : '') + ')' + (h.state ? ' <em>' + h.state + '</em>' : '') +
        bar('Energy', h.energy, 'e') + bar('Thirst', h.thirst, 't') + bar('Stamina', h.stamina, 's') + (h.mature ? bar('Mate drive', h.mate, 'm') : '') +
        '<div class="ph-keys">' + P.CONTROLS + '</div>';
    }

    update(now) {
      this.checkHome();
      const w = this.app.world;
      const day = Math.floor(w.time / w.p.dayLength) + 1;
      const night = w.daylight() < 0.35;
      if (w.eco) {
        const e = w.eco;
        $("money").textContent = e.started ? "$" + Math.floor(e.money) + "  (" + (e.net >= 0 ? "+" : "-") + "$" + Math.abs(e.net).toFixed(2) + "/s)" : "$" + Math.floor(e.money);
        $("money").classList.toggle("loss", e.started && (e.net < 0 || e.money < 0));
        if (e.started && now - this.lastShop > 400) { this.lastShop = now; this.refreshShop(); }
      }
      let when = 'Day ' + day;
      if (w.p.seasonal) { const c = Evo.seasons.clock(w); when = 'Year ' + c.year + ' · ' + c.name + ' · ' + (w.fx.weather !== 'clear' ? Evo.events.WEATHER[w.fx.weather].name + ' · ' : '') + 'Day ' + c.day; }
      $('clock').textContent = when + (night ? ' (night)' : '') + ' · ' + Math.floor(w.time) + 's · ' + w.animals.length + ' animals';
      this.updateEnv(now);
      this.updatePlayer(now);
      this.updateMauri();
      this.updateRanger();
      if (this.food.open && now - this.food.last > 500) this.refreshFood('live');
      if (now - this.lastPanel < 250) return;
      this.lastPanel = now;
      this.updateSearchInfo();
      this.refreshWear();
      const stats = w.traitStats();
      const gtot = {};
      for (const g of Evo.groups) gtot[g.id] = 0;
      for (const id of Evo.speciesIds) {
        const s = stats[id], r = this.rows[id];
        r.ct.textContent = s.n;
        gtot[Evo.species[id].group] += s.n;
        r.tr.textContent = s.n ? 'vision ' + Math.round(s.vision) + ' · speed ' + Math.round(s.speed) : '—';
      }
      for (const g of Evo.groups) this.groupCt[g.id].textContent = gtot[g.id];
      this.updateInspect();
      const hist = w.historyLive(stats);
      Evo.graph.drawPopulation($('gpop'), hist, $('popMode').value);
      Evo.graph.drawTraits($('gtrait'), hist, $('traitSpecies').value);
    }

    updateHomeInspect(s, box) {
      const w = this.app.world, I = Evo.interior, d = I.describe(w, s);
      const mem = {};
      for (const id of s.members) { const m = w.get(id); if (m && !m.dead) mem[m.sp.name] = (mem[m.sp.name] || 0) + 1; }
      const lives = Object.keys(mem).map(k => mem[k] + ' × ' + k).join(', ') || 'nobody right now';
      const first = s.members.length ? w.get(s.members[0]) : null;
      const row = (k, v) => '<tr><td>' + k + '</td><td>' + v + '</td></tr>';
      box.innerHTML = '<table>' +
        row('Home', d.name) +
        row('Lives here', lives) +
        row('Inside now', d.inside.length ? d.inside.map(a => a.isEgg ? 'egg' : a.sp.name + ' #' + a.id).join(', ') : 'nobody') +
        row('Room for', s.share + (s.share === 1 ? ' animal' : ' animals')) +
        row('Protection', s.safe ? 'closed in: sleepers are hidden from predators' : 'open: sleepers can be spotted') +
        row('Age', Math.round(d.age) + 's' + (s.members.length ? '' : ' (empty, will crumble)')) +
        '</table>' + (this.home === s ? '' : '<div><a href="#" class="lookLink" data-look="1">look inside</a></div>') +
        '<div class="factText">' + I.fact(s.kind, first && first.sp.id) + '</div>';
    }

    updatePlantInspect(v, box) {
      const w = this.app.world, m = w.map;
      if (v.dead || m.plants.indexOf(v) < 0) { this.plantSel = null; box.textContent = 'That plant is gone.'; return; }
      const sp = v.sp, info = Evo.facts.plant(sp.id), pc = x => Math.round(x * 100) + '%';
      const bar = (x, col) => '<div class="bar"><i style="width:' + pc(Math.max(0, Math.min(1, x))) + ';background:' + col + '"></i></div>';
      const row = (k, x) => '<tr><td>' + k + '</td><td>' + x + '</td></tr>';
      const part = { fruit: 'fruit', foliage: 'leaves and shoots', seed: 'seeds', trap: 'insects it catches' }[sp.food] || sp.food;
      const age = v.age / v.life, stage = age < 0.15 ? 'seedling' : age < 0.7 ? 'mature' : age < 0.9 ? 'old' : 'near the end of its life';
      const biomes = (sp.biomes || []).map(id => Evo.biomes[Evo.biomeIndex[id]].name.toLowerCase()).join(', ');
      const toxicTo = (sp.toxic || []).map(t => { const g = Evo.groups.find(x => x.id === t); return (g ? g.name : Evo.species[t] ? Evo.species[t].name : t).toLowerCase(); }).join(', ');
      const habitat = { wet: 'wet ground near water', dry: 'drier ground away from water', any: 'any ground' }[sp.habitat] || sp.habitat;
      const eaters = Evo.facts.plantEaters(sp.id), shown = eaters.slice(0, 10).join(', ');
      const here = Evo.biomes[m.biomeAt(v.x, v.y)].name.toLowerCase();
      box.innerHTML = '<table>' +
        row('Plant', sp.name + ' #' + v.id) +
        row('Origin', info ? '<span class="badge ' + info.status + '">' + Evo.facts.LABEL[info.status] + '</span>' : '—') +
        row('Kind', ({ tree: 'tree', conifer: 'conifer', palm: 'palm', fern: 'fern', flax: 'flax or sedge', vine: 'vine', shrub: 'shrub' })[sp.shape] || sp.shape) +
        row('Age', Math.round(v.age) + 's / ' + Math.round(v.life) + 's (' + stage + ')' + bar(age, '#c9a45a')) +
        row('Ripe ' + part, pc(v.fruit / sp.maxFruit) + bar(v.fruit / sp.maxFruit, '#7bd46a')) +
        (sp.needs ? row('Grows on or near', sp.needs.map(n => n === 'log' ? 'rotting logs' : n.startsWith('group:') ? n.slice(6) : (Evo.plants[n] ? Evo.plants[n].name.toLowerCase() : n)).join(', ')) : '') +
        (toxicTo ? row('Poisonous to', '<span style="color:#e0705a">' + toxicTo + '</span>') : '') +
        row('Food value', (sp.energy >= 1.2 ? 'rich' : sp.energy >= 0.7 ? 'good' : 'low') + ' (' + sp.energy.toFixed(2) + ')') +
        row('Grows in', biomes + '; ' + habitat) +
        row('Grows best', Evo.seasons.growText(sp)) +
        row('Growing in', here + ' (' + m.plantCount[sp.id] + ' of this plant on the map)') +
        row('Eaten by', eaters.length ? shown + (eaters.length > 10 ? ' and ' + (eaters.length - 10) + ' more' : '') + ' (their ' + part + ')' : 'nothing yet') +
        (sp.mast ? row('Masting', 'drops huge seed crops in some years, feeding booms of rats and stoats') : '') +
        row('Spreading', v.fruit >= sp.maxFruit * 0.75 ? 'ripe enough to seed new plants' : 'not ripe enough to seed yet') +
        '</table>' + '<div class="factText">' + (info ? info.text : '') + '</div>';
    }

    updateInspect() {
      const a = this.app.selected, box = $('inspect');
      const hs = this.homeSel;
      if (a || hs) this.plantSel = null;
      else if (this.plantSel) { this.updatePlantInspect(this.plantSel, box); return; }
      if (hs && (hs.gone || this.app.world.shelters.indexOf(hs) < 0)) this.homeSel = null;
      else if (hs && !a) { this.updateHomeInspect(hs, box); return; }
      if (!a) { box.textContent = 'Pick the Inspect tool and click an animal, a plant or a home.'; return; }
      if (a.dead) { box.textContent = 'That animal is gone.'; return; }
      const sp = a.sp, g = a.genes, b = sp.genes;
      const pc = v => Math.round(v * 100) + '%';
      const bar = (v, col) => '<div class="bar"><i style="width:' + pc(Math.max(0, Math.min(1, v))) + ';background:' + col + '"></i></div>';
      const gene = k => {
        const d = Math.round((g[k] / b[k] - 1) * 100);
        return g[k].toFixed(2) + ' <span style="color:#7e8d9c">(' + (d >= 0 ? '+' : '') + d + '%)</span>';
      };
      const row = (k, v) => '<tr><td>' + k + '</td><td>' + v + '</td></tr>';
      box.innerHTML = '<table>' +
        row('Species', sp.name + ' #' + a.id + ' (' + (a.sex === 'M' ? 'male' : 'female') + ')') +
        row('Age', a.world.eco && a.mature ? 'adult (does not age)' : Math.round(a.age) + 's / ' + sp.lifespan + 's' + (a.mature ? '' : ' (young)')) +
        row('State', a.huntLabel() + (a.pregnant ? ' · pregnant' : '') + (a.orphan ? ' · orphan' : '')) +
        (sp.hunt ? row('Hunting', sp.hunt.text) : '') +
        row('Energy', pc(a.energy / a.maxE) + bar(a.energy / a.maxE, '#7bd46a')) +
        row('Thirst', pc(a.thirst) + bar(a.thirst, '#5aa9ff')) +
        row('Mating drive', pc(a.mateDrive) + bar(a.mateDrive, '#ff7aa8')) +
        row('Breeds', Evo.seasons.breedText(sp)) +
        row('Vision', gene('vision')) + row('Speed', gene('speed')) + row('Size', gene('size')) +
        row('Metabolism', gene('metabolism')) + row('Fertility', gene('repro')) +
        row('Home', a.shelter ? Evo.homes.label(a.shelter) + (Evo.homes.built(a.shelter) ? ' <a href="#" class="lookLink" data-look="1">look inside</a>' : '') : sp.shelter ? 'none yet' : 'beds down in the open') +
        row('Origin', '<span class="badge ' + Evo.facts.animal(sp.id).status + '">' + Evo.facts.LABEL[Evo.facts.animal(sp.id).status] + '</span>') +
        row('Generation', a.generation) +
        row('Parent / young', (a.parentId ? '#' + a.parentId : '—') + ' / ' + a.youngIds.length) +
        '</table>' + '<div class="factText">' + Evo.facts.animal(sp.id).text + '</div>';
    }
  }

  Evo.UI = UI;
})(typeof window !== 'undefined' ? window : globalThis);
