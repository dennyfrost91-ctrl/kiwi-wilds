/* Race and maze quests. A "course" is a list of checkpoints on the map (world.goal.course); the player's animal has to touch them in order.
   Race: checkpoints across open ground, with optional AI rivals running the same course.
   Maze: walls of water are dug around a start and an exit; ground animals cannot cross them.
   In both, hunger and thirst are switched off so the only thing that matters is the route. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});
  const RACE_R = 34, EXIT_R = 30, GO_RACE = 5, GO_MAZE = 2;
  const R = (a, b) => a + Math.random() * (b - a);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const MAZE_SIZES = [[10, 6], [16, 10], [24, 14]];

  const course = w => (w.goal && w.goal.course) || null;
  const locked = w => { const g = w.goal; return !!(g && g.course && g.go !== undefined && w.time < g.go && g.status === 'active'); };

  // a straight run is clear if a body-width strip along it is dry
  function clearLine(map, a, b) {
    const d = dist(a, b), n = Math.ceil(d / 4), px = -(b.y - a.y) / d * 9, py = (b.x - a.x) / d * 9;
    for (let i = 0; i <= n; i++) {
      const x = a.x + (b.x - a.x) * i / n, y = a.y + (b.y - a.y) * i / n;
      if (map.isWaterAt(x, y) || map.isWaterAt(x + px, y + py) || map.isWaterAt(x - px, y - py)) return false;
    }
    return true;
  }
  // a start and n checkpoints, each a run of 260 to 520 over dry ground
  function racePoints(map, n) {
    const m = 90;
    for (let t = 0; t < 120; t++) {
      const s = map.randomLandPoint(), pts = [];
      if (s.x < m + 120 || s.y < m + 120 || s.x > map.w - m - 120 || s.y > map.h - m - 120) continue;
      let cur = s;
      for (let i = 0; i < n; i++) {
        let nx = null;
        for (let k = 0; k < 40 && !nx; k++) {
          const a = R(0, 6.283), d = R(260, 520), p = { x: cur.x + Math.cos(a) * d, y: cur.y + Math.sin(a) * d };
          if (p.x > m && p.y > m && p.x < map.w - m && p.y < map.h - m && !map.isWaterAt(p.x, p.y) && [s].concat(pts).every(q => dist(q, p) > 170) && clearLine(map, cur, p)) nx = p;
        }
        if (!nx) break;
        pts.push(nx); cur = nx;
      }
      if (pts.length === n) return { start: { x: s.x, y: s.y }, pts };
    }
    const s = map.randomLandPoint();
    return { start: { x: s.x, y: s.y }, pts: Array.from({ length: n }, () => map.randomLandPoint()) };
  }

  // recursive-backtracker maze; cells are 2x2 tiles with 1-tile walls between them
  function carve(cw, ch) {
    const W = cw * 3 + 1, H = ch * 3 + 1, wall = new Uint8Array(W * H).fill(1), seen = new Uint8Array(cw * ch), adj = Array.from({ length: cw * ch }, () => []);
    const open = (tx, ty) => { wall[ty * W + tx] = 0; };
    const cell = (cx, cy) => { for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) open(cx * 3 + 1 + dx, cy * 3 + 1 + dy); };
    const stack = [[0, 0]]; seen[0] = 1; cell(0, 0);
    while (stack.length) {
      const [cx, cy] = stack[stack.length - 1], opts = [];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy; if (nx >= 0 && ny >= 0 && nx < cw && ny < ch && !seen[ny * cw + nx]) opts.push([nx, ny, dx, dy]); }
      if (!opts.length) { stack.pop(); continue; }
      const [nx, ny, dx, dy] = opts[Math.floor(Math.random() * opts.length)];
      seen[ny * cw + nx] = 1; cell(nx, ny);
      if (dx) { const x = (dx > 0 ? cx : nx) * 3 + 3; open(x, cy * 3 + 1); open(x, cy * 3 + 2); }
      else { const y = (dy > 0 ? cy : ny) * 3 + 3; open(cx * 3 + 1, y); open(cx * 3 + 2, y); }
      adj[cy * cw + cx].push(ny * cw + nx); adj[ny * cw + nx].push(cy * cw + cx);
      stack.push([nx, ny]);
    }
    // the exit is the cell furthest along the corridors from the start
    const dd = new Int32Array(cw * ch).fill(-1), q = [0]; dd[0] = 0;
    for (let i = 0; i < q.length; i++) for (const j of adj[q[i]]) if (dd[j] < 0) { dd[j] = dd[q[i]] + 1; q.push(j); }
    let far = 0;
    for (let i = 0; i < dd.length; i++) if (dd[i] > dd[far]) far = i;
    return { W, H, wall, exit: [far % cw, Math.floor(far / cw)], steps: dd[far] };
  }

  function buildMaze(world, size) {
    const map = world.map, t = map.tile, S = MAZE_SIZES[Math.max(0, Math.min(2, (size || 2) - 1))];
    let cw = S[0], ch = S[1];
    while (cw * 3 + 3 > map.cols && cw > 3) cw--;
    while (ch * 3 + 3 > map.rows && ch > 3) ch--;
    const m = carve(cw, ch), ox = Math.floor((map.cols - m.W) / 2), oy = Math.floor((map.rows - m.H) / 2);
    for (let ty = oy - 1; ty <= oy + m.H; ty++) for (let tx = ox - 1; tx <= ox + m.W; tx++) map.removeWater((tx + 0.5) * t, (ty + 0.5) * t);
    for (let ty = 0; ty < m.H; ty++) for (let tx = 0; tx < m.W; tx++) if (m.wall[ty * m.W + tx]) map.addWater((ox + tx + 0.5) * t, (oy + ty + 0.5) * t);
    const at = (cx, cy) => ({ x: (ox + cx * 3 + 2) * t, y: (oy + cy * 3 + 2) * t });
    return { start: at(0, 0), pts: [at(m.exit[0], m.exit[1])], steps: m.steps, box: { x0: ox * t, y0: oy * t, x1: (ox + m.W) * t, y1: (oy + m.H) * t } };
  }

  // called once from the quest's setup: lays the course, moves the player's animals to the start, adds rivals
  function build(world, g, spec) {
    const cs = spec.course || {}, maze = spec.kind === 'maze';
    const c = maze ? buildMaze(world, cs.size) : racePoints(world.map, cs.n || 4);
    g.course = { kind: spec.kind, start: c.start, pts: c.pts, r: maze ? EXIT_R : RACE_R, box: c.box || null, steps: c.steps || 0, carry: !!cs.carry };
    g.cp = 0; g.go = world.time + (maze ? GO_MAZE : GO_RACE); g.rivalWon = false;
    const pid = spec.player.id;
    let k = 0;
    for (const a of world.animals) {
      if (a.sp.id !== pid || a.isEgg || a.dead) continue;
      a.x = c.start.x + R(-12, 12) + (k % 3) * 8; a.y = c.start.y + R(-12, 12) + Math.floor(k / 3) * 8; k++;
    }
    if (!maze) {
      for (let i = 0; i < (cs.carry ? cs.hunters || 3 : 0); i++) {
        const f = 0.1 + Math.random() * 0.8, p = c.pts[0], q = c.pts[1] || p;
        const a = world.spawn(i % 2 ? 'feral_cat' : 'stoat', p.x + (q.x - p.x) * f + R(-60, 60), p.y + (q.y - p.y) * f + R(-60, 60), { adult: true });
        if (a) { a.hunter = true; a.energy = a.maxE * 0.35; }
      }
      for (let i = 0; i < (cs.rivals || 0); i++) {
        const a = world.spawn(pid, c.start.x + R(-30, 30), c.start.y + R(-30, 30), { adult: true });
        if (a) { a.racer = true; a.cp = 0; a.skill = 0.9 + Math.random() * 0.2; a.mateDrive = 0; }
      }
    }
    world.flush();
  }

  // rivals run the course at a steady pace, in place of their own decisions
  function drive(a, dt) {
    const w = a.world, g = w.goal, c = g && g.course;
    if (!c || g.status !== 'active' || w.time < g.go || a.cp >= c.pts.length) return;
    const t = c.pts[a.cp];
    if (dist(a, t) < c.r) {
      a.cp++;
      if (a.cp >= c.pts.length && !(g.cp >= c.pts.length)) { g.rivalWon = true; g.rivalId = a.id; }
      return;
    }
    a.state = 'wander'; a.tgt = null;
    a.moveDir(Math.atan2(t.y - a.y, t.x - a.x), a.spd * Evo.consts.CRUISE * (a.skill || 1), dt);
  }

  // every step: checkpoints are tested here rather than once a second so a fast animal cannot skip one
  function step(world, dt) {
    const g = world.goal, c = g && g.course;
    if (!c || g.status !== 'active') return;
    const me = Evo.player && Evo.player.current(world);
    if (me) {
      me.energy = me.maxE; me.thirst = 0;
      if (world.time >= g.go && g.cp < c.pts.length && dist(me, c.pts[g.cp]) < c.r + me.r) {
        g.cp++;
        if (g.cp >= c.pts.length) g.finishT = world.time - g.go;
        else Evo.events.say(world, c.carry ? 'You picked up the egg! Carry it to the nest and run!' : 'Checkpoint ' + g.cp + ' of ' + c.pts.length + '.', 'good');
      }
    }
    if (c.carry) for (const a of world.animals) if (a.hunter && !a.dead && a.energy < a.maxE * 0.3) a.energy = a.maxE * 0.3;
    for (const a of world.animals) if (a.racer && !a.dead) { a.energy = a.maxE; a.thirst = 0; a.mateDrive = 0; }
  }

  const COMPASS = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
  const bearing = (a, b) => COMPASS[(Math.round(Math.atan2(b.y - a.y, b.x - a.x) / (Math.PI / 4)) + 8) % 8];

  // what the on-screen panel shows (null when this is not a course quest)
  function hud(world) {
    const g = world.goal, c = g && g.course, me = Evo.player && Evo.player.current(world);
    if (!c || !me) return null;
    const tl = g.spec && g.spec.fails.find(f => f.type === 'timer'), n = c.pts.length, done = g.cp >= n;
    const wait = Math.max(0, g.go - world.time), el = Math.max(0, world.time - g.go);
    const nxt = c.pts[Math.min(g.cp, n - 1)];
    let lead = 0, rivals = 0;
    for (const a of world.animals) if (a.racer && !a.dead) { rivals++; lead = Math.max(lead, a.cp || 0); }
    return {
      kind: c.kind, carry: !!c.carry, next: Math.min(g.cp + 1, n), total: n, done, wait, elapsed: el, left: tl ? Math.max(0, tl.secs - el) : null,
      distance: Math.round(dist(me, nxt)), where: bearing(me, nxt), rivals, lead, finishT: g.finishT || 0,
    };
  }

  Evo.course = { build, drive, step, hud, locked, course, MAZE_SIZES };
})(typeof window !== 'undefined' ? window : globalThis);
