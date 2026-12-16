// Reef Hopper: help the frog hop up the beach past the buggies and lifeguards,
// then ride the sharks across the water into the five tide pools.
// Five levels, then you win.
(() => {
  const W = 240, H = 240, T = 16, ROWS = 13, TOP = 16;
  const HOMES = [1, 4, 7, 10, 13].map(c => c * T + 8);
  const WATER = r => r >= 1 && r <= 5, BEACH = r => r >= 7 && r <= 11;
  const HOP = 0.12, LIVES = 5;

  // Lanes are listed top to bottom.
  // water: [kind, size, how many, speed (+ right, - left), bite]
  //   kind 'shark' or 'big': size = sharks swimming nose to tail in a group.
  //     bite 0 = never bites, 1 = every other shark bites, 2 = they all bite.
  //   kind 'ring' (size = rings in a row) or 'board': floaties that never bite.
  // beach: [kind, how many, speed]   kind 'buggy', 'guard' or 'truck'
  const LEVELS = [
    { name: 'SUNNY SHALLOWS', time: 45, look: 'day',
      water: [['big', 1, 3, 20, 0], ['shark', 2, 3, -24, 0], ['ring', 3, 3, 16], ['shark', 2, 3, -18, 0], ['big', 1, 3, 22, 0]],
      beach: [['guard', 3, -18], ['buggy', 2, 26], ['guard', 2, -22], ['buggy', 2, -20], ['guard', 3, 16]] },
    { name: 'KELP COAST', time: 42, look: 'kelp',
      water: [['big', 1, 3, 20, 0], ['shark', 2, 3, -22, 1], ['board', 1, 3, 22], ['shark', 2, 3, -19, 0], ['big', 1, 3, 24, 1]],
      beach: [['buggy', 2, -24], ['truck', 1, 17], ['guard', 3, -25], ['buggy', 2, 22], ['guard', 3, -17]] },
    { name: 'CORAL COVE', time: 40, look: 'coral',
      water: [['shark', 2, 3, -30, 1], ['big', 1, 3, 30, 1], ['ring', 2, 3, -24], ['shark', 2, 3, 34, 1], ['big', 1, 3, -24, 2]],
      beach: [['guard', 3, -14], ['buggy', 3, 32], ['truck', 2, -22], ['guard', 3, 36], ['buggy', 2, -26]] },
    { name: 'SUNSET SWELLS', time: 38, look: 'sunset',
      water: [['big', 1, 3, 34, 2], ['shark', 2, 3, -36, 1], ['board', 1, 3, 30], ['shark', 2, 3, -30, 2], ['big', 2, 2, 32, 1]],
      beach: [['truck', 2, 26], ['guard', 4, -40], ['buggy', 3, 18], ['buggy', 3, -34], ['truck', 1, 30]] },
    { name: 'MOONLIT BAY', time: 36, look: 'night',
      water: [['shark', 2, 3, 40, 2], ['big', 1, 3, -36, 1], ['ring', 2, 3, 34], ['shark', 2, 3, -34, 2], ['big', 1, 3, 30, 2]],
      beach: [['buggy', 3, -38], ['guard', 4, 20], ['truck', 2, -30], ['buggy', 4, 44], ['guard', 3, -32]] },
  ];
  const BUGGY_COLS = ['orange', 'lime', 'pink'];
  const SHARK_GAP = 3;

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  function fit() {
    let s = Math.min(innerWidth / W, innerHeight / H);
    if (s >= 2) s = Math.floor(s);
    canvas.style.width = Math.floor(W * s) + 'px';
    canvas.style.height = Math.floor(H * s) + 'px';
  }
  addEventListener('resize', fit); fit();

  let state = 'title', stateT = 0, paused = false, clock = 0;
  let level = 0, score = 0, levelScore = 0, lives = LIVES, hi = +(localStorage.getItem('reefhopper.hi') || 0);
  let lanes = [], homes = [], bg = null, frog = null, queued = null, popups = [], fx = [], star = null, starT = 0, newHi = false;
  const LV = () => LEVELS[level];

  // ---------- building a level ----------
  const MARGIN = 80, SPAN = W + MARGIN * 2;
  const isShark = kind => kind === 'shark' || kind === 'big';
  function widthOf(kind, size) {
    if (isShark(kind)) return size * Sprites.shark[kind].w + (size - 1) * SHARK_GAP;
    if (kind === 'ring') return size * T;
    if (kind === 'board') return 32;
    return Sprites.traffic[kind === 'buggy' ? 'buggy-orange' : kind].w;
  }
  function makeLane(row, kind, size, count, speed, bite) {
    const w = widthOf(kind, size), gap = SPAN / count, items = [];
    for (let i = 0; i < count; i++) {
      // each shark in a group gets its own bite timing, so a school doesn't all snap at once
      const sharks = [];
      for (let k = 0; k < size; k++) sharks.push({ bites: bite === 2 || (bite === 1 && (i + k) % 2 === 0), phase: Math.random() });
      items.push({ x: i * gap + Math.random() * gap * 0.3 - MARGIN, w, sharks, look: BUGGY_COLS[(row + i) % 3], phase: Math.random() });
    }
    return { row, kind, size, speed, items };
  }
  function beginLevel(i) {
    level = i; levelScore = score;
    const L = LV();
    lanes = [];
    L.water.forEach(([k, s, n, sp, b], j) => lanes.push(makeLane(1 + j, k, s, n, sp, b || 0)));
    L.beach.forEach(([k, n, sp], j) => lanes.push(makeLane(7 + j, k, 1, n, sp, 0)));
    homes = [false, false, false, false, false];
    star = null; starT = 8;
    bg = buildBackground(L.look);
    respawn();
    setState('intro');
    Sound.music(true);
  }
  function respawn() {
    frog = { x: 7 * T + 8, row: 12, drawRow: 12, best: 12, face: 0, hop: null, dead: null, time: LV().time, tick: 6 };
    queued = null;
  }
  function setState(s) { state = s; stateT = 0; }

  // ---------- the scenery ----------
  function seeded(n) { let s = n; return () => (s = (s * 9301 + 49297) % 233280) / 233280; }
  function buildBackground(look) {
    const c = document.createElement('canvas'); c.width = W; c.height = ROWS * T;
    const g = c.getContext('2d'), r = seeded(look.length * 31 + 7);
    const px = (x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
    // the reef along the top, with five tide pools
    px(0, 0, '#d9826a', W, T);
    for (let i = 0; i < 70; i++) {
      const cols = look === 'coral' ? ['#ff7aa2', '#ffb347', '#b67cff', '#ff5e5e', '#ffe066'] : ['#ff8fab', '#ffa65c', '#a86bd9', '#f7c873'];
      const x = r() * W, y = r() * T, col = cols[Math.floor(r() * cols.length)];
      px(x, y, col, 2, 2); px(x + 1, y - 1, col);
    }
    for (let x = 0; x < W; x += 3) px(x, T - 1, '#a85a48');
    for (const hx of HOMES) {
      for (let y = 1; y < T; y++) for (let x = -7; x <= 7; x++) {
        const d = Math.hypot(x / 7.5, (y - 8.5) / 7.5);
        if (d < 1) px(hx + x, y, d > 0.84 ? '#f1d79b' : d > 0.66 ? '#7fe0e6' : '#2fa7b8');
      }
    }
    // open water, a little deeper toward the reef
    px(0, T, '#1f6fb2', W, 5 * T);
    px(0, T, '#1b62a0', W, 2 * T);
    if (look === 'kelp') for (let i = 0; i < 16; i++) {
      const x = r() * W, y0 = T + 10 + r() * 4.5 * T;
      for (let k = 0; k < 9; k++) px(x + Math.sin(k * 0.8) * 1.4, y0 - k, k % 3 ? '#1d5f86' : '#24708f');
    }
    if (look === 'coral') for (let i = 0; i < 20; i++) {
      const x = r() * W, y = T + 3 + r() * (5 * T - 6), col = ['#3f7fc0', '#4a72b8', '#3a8ab8'][i % 3];
      px(x, y, col, 2, 2); px(x - 1, y - 1, col); px(x + 2, y - 1, col);
    }
    // wet sand at the water's edge (safe to stand on)
    px(0, 6 * T, '#d8bd85', W, T);
    for (let i = 0; i < 26; i++) px(r() * W, 6 * T + 3 + r() * 10, ['#fff7e6', '#f7b2c0', '#c4a56c'][i % 3], i % 4 ? 1 : 2, 1);
    // the dry beach, where the buggies and lifeguards go
    px(0, 7 * T, '#f0d79f', W, 5 * T);
    for (let row = 7; row <= 11; row++) {
      // tyre tracks along each lane
      for (const ty of [4, 11]) for (let x = 0; x < W; x++) if ((x + row * 7) % 5 < 3) px(x, row * T + ty, '#e2c68a');
    }
    for (let i = 0; i < 60; i++) px(r() * W, 7 * T + r() * 5 * T, ['#fff3d6', '#dcbf84', '#f7b2c0'][i % 3]);
    if (look === 'kelp') for (let i = 0; i < 10; i++) {          // washed-up seaweed
      const x = r() * W, y = 7 * T + 2 + r() * (5 * T - 4);
      for (let k = 0; k < 6; k++) px(x + k, y + Math.round(Math.sin(k)), '#3f8f4f');
    }
    if (look === 'coral') for (let i = 0; i < 14; i++) {         // shells
      const x = r() * W, y = 7 * T + 2 + r() * (5 * T - 4), col = ['#ff9fb8', '#ffffff', '#ffc78a'][i % 3];
      px(x, y, col, 2, 1); px(x + 0.5, y - 1, col);
    }
    // the dunes at the start, with beach grass
    px(0, 12 * T, '#f6e2b2', W, T);
    for (let i = 0; i < 30; i++) px(r() * W, 12 * T + 3 + r() * 11, i % 2 ? '#e2c588' : '#fff3d6');
    for (let i = 0; i < 9; i++) {
      const x = 34 + i * 19 + r() * 6, y = 12 * T + 12;
      px(x, y - 4, '#7aa64a', 1, 4); px(x - 2, y - 3, '#8cbc55', 1, 3); px(x + 2, y - 3, '#6a9440', 1, 3);
    }
    // a sandcastle and a bucket to start from
    const cx = 214, cy = 12 * T + 14;
    px(cx - 7, cy - 6, '#d9b26a', 14, 6); px(cx - 7, cy - 9, '#d9b26a', 3, 3); px(cx - 1, cy - 11, '#d9b26a', 3, 5); px(cx + 4, cy - 9, '#d9b26a', 3, 3);
    px(cx, cy - 15, '#8a5a2b', 1, 4); px(cx + 1, cy - 15, '#ef476f', 3, 2); px(cx - 2, cy - 3, '#9c7a3e', 3, 3);
    px(18, cy - 7, '#3fa7e0', 7, 7); px(17, cy - 8, '#2a7fb0', 9, 1); px(19, cy - 10, '#2a7fb0', 1, 2); px(23, cy - 10, '#2a7fb0', 1, 2); px(20, cy - 11, '#2a7fb0', 3, 1);
    return c;
  }

  // waves, foam and sparkles that move every frame
  function drawWater() {
    const t = clock;
    ctx.fillStyle = '#4c95d6';
    for (let r = 1; r <= 5; r++) for (let i = 0; i < 9; i++) {
      const x = ((i * 53 + r * 37 + t * (r % 2 ? 9 : -7)) % (W + 20) + W + 20) % (W + 20) - 10;
      ctx.fillRect(Math.round(x), TOP + r * T + 4 + ((i * 5) % 9), 6, 1);
    }
    // foam washing up on the wet sand
    ctx.fillStyle = '#ffffff';
    const wash = Math.round(Math.max(0, Math.sin(t * 1.3)) * 3);
    for (let x = 0; x < W; x += 6) {
      const o = Math.round(Math.sin(t * 2 + x * 0.3) * 1.2);
      if ((x / 6 + Math.floor(t * 2)) % 3) ctx.fillRect(x + o, TOP + 6 * T - 1, 4, 1);
      if ((x / 6) % 2) ctx.fillRect(x + o, TOP + 6 * T + wash, 3, 1);
    }
  }

  // ---------- moving lanes ----------
  // a biting shark keeps its mouth shut for a while, snaps it open and shut as a
  // warning, then bites for about a second
  function biteState(sh) {
    if (!sh.bites) return 'calm';
    const p = (clock * 0.24 + sh.phase) % 1;
    return p < 0.58 ? 'calm' : p < 0.76 ? 'warn' : 'bite';
  }
  // the sharks in a group, with where each one is
  function sharksOf(ln, it) {
    const sw = Sprites.shark[ln.kind].w;
    return it.sharks.map((sh, k) => ({ sh, x: it.x + k * (sw + SHARK_GAP), w: sw }));
  }
  function updateLanes(dt) {
    for (const ln of lanes) for (const it of ln.items) {
      it.x += ln.speed * dt;
      if (ln.speed > 0 && it.x > W + MARGIN) it.x -= SPAN;
      if (ln.speed < 0 && it.x + it.w < -MARGIN) it.x += SPAN;
    }
  }
  const laneAt = row => lanes.find(l => l.row === row);
  // Seats: the spots in the water the frog can sit on. A big shark has three
  // (tail, body, head), a smaller shark one, each swim ring one, a surfboard two.
  // Offsets are from the shark's tail end.
  const SEATS = { big: [14, 29, 43], shark: [16] };
  function seatsOf(ln) {
    const out = [];
    for (const it of ln.items) {
      if (isShark(ln.kind)) {
        for (const s of sharksOf(ln, it)) for (const o of SEATS[ln.kind]) out.push({ x: ln.speed > 0 ? s.x + o : s.x + s.w - o, it, sh: s.sh });
      } else if (ln.kind === 'ring') for (let k = 0; k < ln.size; k++) out.push({ x: it.x + k * T + 8, it });
      else for (const o of [8, 24]) out.push({ x: it.x + o, it });
    }
    return out;
  }
  const nearest = (list, x) => list.sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0] || null;
  // what the frog is sitting on in the water: { ln, bite } or null for a splash
  function support(x, row) {
    const ln = laneAt(row);
    if (!ln) return null;
    const s = nearest(seatsOf(ln).filter(s => Math.abs(s.x - x) < 7), x);
    return s ? { ln, bite: !!s.sh && biteState(s.sh) === 'bite' } : null;
  }
  function hazardHit(x, row) {
    const ln = laneAt(row);
    if (!ln) return false;
    const pad = ln.kind === 'guard' ? 3 : 2;
    return ln.items.some(it => x + 5 > it.x + pad && x - 5 < it.x + it.w - pad);
  }

  function drawLanes() {
    for (const ln of lanes) {
      const y0 = TOP + ln.row * T, dir = ln.speed > 0 ? 'right' : 'left';
      ln.items.forEach((it, i) => {
        const x = Math.round(it.x);
        if (x > W || x + it.w < 0) return;
        if (ln.kind === 'board') ctx.drawImage(Sprites.board, x, y0 + Math.round(Math.sin(clock * 3 + i) * 0.6));
        else if (ln.kind === 'ring') for (let k = 0; k < ln.size; k++) ctx.drawImage(Sprites.ring, x + k * T, y0 + Math.round(Math.sin(clock * 3 + i + k) * 0.8));
        else if (isShark(ln.kind)) {
          const S = Sprites.shark[ln.kind];
          for (const s of sharksOf(ln, it)) {
            const st = biteState(s.sh), f = Math.floor(clock * 4 + i) % 2;
            const open = st === 'bite' || (st === 'warn' && Math.floor(clock * 7) % 2 === 0);
            const shake = st === 'bite' ? Math.round(Math.sin(clock * 40)) : 0;
            ctx.drawImage(S[open ? (dir === 'right' ? 'openRight' : 'openLeft') : dir][f], Math.round(s.x) + shake, y0 + Math.round((T - S.h) / 2));
          }
        } else {
          const tr = Sprites.traffic[ln.kind === 'buggy' ? 'buggy-' + it.look : ln.kind];
          const f = Math.floor(clock * (ln.kind === 'guard' ? 8 : 10) + i) % 2;
          const by = y0 + Math.round((T - tr.h) / 2) + (ln.kind === 'buggy' && f ? -1 : 0);
          ctx.drawImage(tr[dir][f], x, by);
          if (ln.kind !== 'guard') {
            // a puff of sand kicked up behind
            ctx.fillStyle = '#fff3d6';
            const bx = dir === 'right' ? x - 2 : x + tr.w + 1;
            for (let k = 0; k < 3; k++) {
              const o = (clock * 30 + k * 4) % 10, px = bx + (dir === 'right' ? -o : o);
              ctx.fillRect(Math.round(px), y0 + 11 - Math.round(o / 4), 2 - (o > 6 ? 1 : 0), 1);
            }
          }
        }
      });
    }
  }

  // ---------- the frog ----------
  const DIRS = { up: [0, -1, 0], down: [0, 1, 2], left: [-1, 0, 3], right: [1, 0, 1] };
  function homeAt(x) { return HOMES.findIndex(h => Math.abs(h - x) < 10); }
  function hop(dir) {
    if (state !== 'play' || paused || frog.dead) return;
    if (frog.hop) { queued = dir; return; }
    const [dx, dy, face] = DIRS[dir];
    frog.face = face;
    let nx = frog.x + dx * T, nr = frog.row + dy;
    if (nr > ROWS - 1) { Sound.sfx('bonk'); return; }
    nx = Math.max(8, Math.min(W - 8, nx));
    if (!WATER(nr)) nx = Math.round((nx - 8) / T) * T + 8;
    if (nr === 0) {
      const h = homeAt(nx);
      if (h < 0 || homes[h]) { Sound.sfx('bonk'); return; }
      nx = HOMES[h];
    }
    // on the water the frog jumps from seat to seat
    let seat = null;
    if (WATER(nr)) {
      const seats = seatsOf(laneAt(nr));
      if (dy === 0) {
        // sideways: the next seat that way, on this shark or the next shark in its group
        seat = nearest(seats.filter(s => (s.x - frog.x) * dx > 4 && Math.abs(s.x - frog.x) < 38), frog.x);
      } else seat = nearest(seats.filter(s => Math.abs(s.x - nx) < 12), nx);
      if (seat) nx = seat.x;
    }
    if (nx === frog.x && nr === frog.row) return;
    frog.hop = { fx: frog.x, fr: frog.row, tx: nx, tr: nr, t: 0, seat: seat && { it: seat.it, off: seat.x - seat.it.x } };
    Sound.sfx('hop');
  }

  function updateFrog(dt) {
    const f = frog;
    if (f.dead) {
      f.dead.t += dt;
      if (f.dead.kind === 'swept') f.x += f.dead.drift * dt;
      if (f.dead.t > 1.4) {
        lives--;
        if (lives <= 0) { setState('over'); Sound.sfx('over'); Sound.music(false); }
        else respawn();
      }
      return;
    }
    f.time -= dt;
    if (f.time < f.tick && f.time > 0) { f.tick = Math.floor(f.time); Sound.sfx('tick'); }
    if (f.time <= 0) return die('time');
    if (f.hop) {
      const h = f.hop; h.t = Math.min(1, h.t + dt / HOP);
      if (h.seat) h.tx = h.seat.it.x + h.seat.off;      // the seat keeps swimming while we're in the air
      f.x = h.fx + (h.tx - h.fx) * h.t; f.drawRow = h.fr + (h.tr - h.fr) * h.t;
      const row = h.t < 0.5 ? h.fr : h.tr;
      if (BEACH(row) && hazardHit(f.x, row)) return die('boop');
      if (h.t >= 1) {
        f.x = h.tx; f.row = h.tr; f.drawRow = f.row; f.hop = null;
        land();
        if (state === 'play' && !f.dead && queued) { const q = queued; queued = null; hop(q); }
      }
      return;
    }
    if (WATER(f.row)) {
      const on = support(f.x, f.row);
      if (!on) return die('splash');
      if (on.bite) return die('chomp');
      f.x += on.ln.speed * dt;
      if (f.x < 3 || f.x > W - 3) return die('swept', on.ln.speed);
    }
    if (BEACH(f.row) && hazardHit(f.x, f.row)) die('boop');
  }

  function land() {
    const f = frog;
    if (f.row === 0) return reachHome(homeAt(f.x));
    if (f.row < f.best) { f.best = f.row; addScore(10); }
    if (WATER(f.row)) {
      const on = support(f.x, f.row);
      if (!on) die('splash');
      else if (on.bite) die('chomp');
    }
  }

  const SAY = { boop: 'BOOP!', splash: 'SPLASH!', swept: 'WHOOSH!', time: 'TOO SLOW!', chomp: 'CHOMP!' };
  function die(kind, drift = 0) {
    frog.dead = { kind, t: 0, drift };
    frog.hop = null; queued = null;
    Sound.sfx({ boop: 'boop', splash: 'splash', swept: 'whoosh', chomp: 'chomp' }[kind] || 'bonk');
    popup(SAY[kind], frog.x, TOP + frog.row * T - 4, '#ffffff');
  }

  // every 5000 points earns another frog
  const EXTRA_LIFE = 5000, MAX_LIVES = 9;
  function addScore(n) {
    const before = Math.floor(score / EXTRA_LIFE);
    score += n;
    if (Math.floor(score / EXTRA_LIFE) > before && lives < MAX_LIVES) {
      lives++;
      popup('+1 FROG!', 44, TOP + ROWS * T - 6, '#7fe0e6');
      Sound.sfx('life');
    }
  }

  function reachHome(h) {
    homes[h] = true;
    const bonus = 50 + Math.floor(frog.time) * 10;
    addScore(bonus);
    popup('+' + bonus, HOMES[h], TOP + 4, '#ffe066');
    if (star && star.home === h) { addScore(200); popup('STAR +200', HOMES[h], TOP + 14, '#ffd23f'); Sound.sfx('star'); star = null; }
    Sound.sfx('home');
    for (let i = 0; i < 14; i++) spark(HOMES[h], TOP + 8);
    if (homes.every(Boolean)) {
      addScore(1000);
      lives = Math.min(MAX_LIVES, lives + 1);
      setState('clear');
      Sound.sfx('clear');
      frog = null;
    } else respawn();
  }

  // ---------- little effects ----------
  function popup(text, x, y, color) { popups.push({ text, x, y, t: 0, color }); }
  function spark(x, y) {
    const a = Math.random() * Math.PI * 2, s = 20 + Math.random() * 40;
    fx.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20, t: 0, life: 0.6 + Math.random() * 0.4, col: ['#ffe066', '#ffffff', '#7fe0e6', '#ff8fab'][Math.floor(Math.random() * 4)] });
  }
  function updateFx(dt) {
    for (const p of popups) p.t += dt;
    popups = popups.filter(p => p.t < 1.1);
    for (const p of fx) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt; }
    fx = fx.filter(p => p.t < p.life);
  }

  function updateStar(dt) {
    if (star) { star.t -= dt; if (star.t <= 0) star = null; return; }
    starT -= dt;
    if (starT <= 0) {
      const free = homes.map((h, i) => h ? -1 : i).filter(i => i >= 0);
      if (free.length) star = { home: free[Math.floor(Math.random() * free.length)], t: 6 };
      starT = 9 + Math.random() * 6;
    }
  }

  // ---------- drawing the game ----------
  function drawFrogAt(x, y, face, jump, alpha = 1, spin = 0, scale = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(face * Math.PI / 2 + spin);
    if (scale !== 1) ctx.scale(scale, scale);
    ctx.drawImage(jump ? Sprites.frogJump : Sprites.frog, -8, -8);
    ctx.restore();
  }

  function drawFrog() {
    const f = frog;
    if (!f) return;
    const y = TOP + f.drawRow * T + 8;
    if (f.dead) {
      const d = f.dead, k = d.t / 1.4;
      if (d.kind === 'splash') {
        ctx.strokeStyle = '#ffffff';
        for (let i = 0; i < 3; i++) {
          const rr = (d.t * 22 + i * 5) % 16;
          ctx.globalAlpha = Math.max(0, 1 - rr / 16);
          ctx.beginPath(); ctx.ellipse(Math.round(f.x) + 0.5, y + 0.5, rr, rr * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.globalAlpha = 1;
        if (d.t < 0.25) drawFrogAt(f.x, y, f.face, true, 1 - d.t * 4);
      } else if (d.kind === 'swept') {
        drawFrogAt(f.x, y, f.face, false, Math.max(0, 1 - k * 1.5), d.t * 6);
      } else {
        drawFrogAt(f.x, y, f.face, true, Math.max(0, 1 - k), d.t * 10, Math.max(0.3, 1 - k * 0.6));
        for (let i = 0; i < 4; i++) {
          const a = d.t * 6 + i * Math.PI / 2;
          ctx.fillStyle = '#ffe066';
          const sx = Math.round(f.x + Math.cos(a) * 9), sy = Math.round(y - 6 + Math.sin(a) * 4);
          ctx.fillRect(sx - 1, sy, 3, 1); ctx.fillRect(sx, sy - 1, 1, 3);
        }
      }
      return;
    }
    const lift = f.hop ? Math.round(Math.sin(f.hop.t * Math.PI) * 3) : 0;
    if (lift) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(Math.round(f.x) - 4, y + 5, 8, 2); }
    drawFrogAt(f.x, y - lift, f.face, !!f.hop);
  }

  function drawHomes() {
    homes.forEach((full, i) => {
      if (full) drawFrogAt(HOMES[i], TOP + 9, 2, false);
    });
    if (star) {
      const b = Math.round(Math.sin(clock * 6));
      if (star.t > 1.5 || Math.floor(clock * 10) % 2) ctx.drawImage(Sprites.star, HOMES[star.home] - 6, TOP + 3 + b);
    }
  }

  function drawTint(look) {
    if (look === 'sunset') { ctx.fillStyle = 'rgba(255,120,50,0.18)'; ctx.fillRect(0, TOP, W, ROWS * T); }
    if (look === 'night') {
      ctx.fillStyle = 'rgba(8,16,60,0.45)'; ctx.fillRect(0, TOP, W, ROWS * T);
      // headlights on the buggies and trucks light up the sand ahead of them
      ctx.globalCompositeOperation = 'lighter';
      for (const ln of lanes) if (ln.kind === 'buggy' || ln.kind === 'truck') for (const it of ln.items) {
        const hx = ln.speed > 0 ? it.x + it.w + 8 : it.x - 8, hy = TOP + ln.row * T + 8;
        const g = ctx.createRadialGradient(hx, hy, 1, hx, hy, 16);
        g.addColorStop(0, 'rgba(255,240,170,0.5)'); g.addColorStop(1, 'rgba(255,240,170,0)');
        ctx.fillStyle = g; ctx.fillRect(hx - 16, hy - 16, 32, 32);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  const TXT = { color: '#ffffff', shadow: '#061528' };
  const pad = (n, k = 6) => String(n).padStart(k, '0');
  function drawHud() {
    ctx.fillStyle = '#0d2340'; ctx.fillRect(0, 0, W, TOP); ctx.fillRect(0, TOP + ROWS * T, W, H - TOP - ROWS * T);
    Font.draw(ctx, 'SCORE ' + pad(score), 4, 5, TXT);
    Font.draw(ctx, 'HI ' + pad(Math.max(hi, score)), W - 4, 5, { color: '#ffe066', shadow: '#061528' }, 'right');
    const by = TOP + ROWS * T + 4;
    for (let i = 0; i < Math.min(lives, 7); i++) ctx.drawImage(Sprites.frog, 2 + i * 11, by - 3, 10, 10);
    Font.draw(ctx, 'LV ' + (level + 1) + '/5', 84, by + 1, TXT);
    if (frog && state === 'play') {
      const k = Math.max(0, frog.time / LV().time), w = 78;
      Font.draw(ctx, 'TIME', 130, by + 1, TXT);
      ctx.fillStyle = '#061528'; ctx.fillRect(156, by + 1, w + 2, 7);
      ctx.fillStyle = k > 0.5 ? '#5bd75b' : k > 0.25 ? '#ffd23f' : '#ff5d5d';
      ctx.fillRect(157, by + 2, Math.round(w * k), 5);
    }
  }

  function banner(lines, y = 92) {
    const h = lines.length * 12 + 10;
    ctx.fillStyle = 'rgba(6,21,40,0.85)'; ctx.fillRect(16, y, W - 32, h);
    ctx.fillStyle = '#ffe066'; ctx.fillRect(16, y, W - 32, 1); ctx.fillRect(16, y + h - 1, W - 32, 1);
    lines.forEach((l, i) => {
      const [text, color] = Array.isArray(l) ? l : [l, '#ffffff'];
      Font.draw(ctx, text, W / 2, y + 7 + i * 12, { color, shadow: '#000000' }, 'center');
    });
  }

  function drawPlay() {
    ctx.drawImage(bg, 0, TOP);
    drawWater();
    drawHomes();
    drawLanes();
    drawTint(LV().look);
    drawFrog();
    for (const p of fx) { ctx.fillStyle = p.col; ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); }
    for (const p of popups) Font.draw(ctx, p.text, p.x, p.y - p.t * 14, { color: p.color, shadow: '#061528' }, 'center');
    drawHud();
    if (state === 'intro') banner([['LEVEL ' + (level + 1), '#ffe066'], LV().name, 'GET READY!'].concat(level === 0 ? [['HOP ON THE SHARKS TO CROSS', '#7fe0e6']] : level === 1 ? [['SOME SHARKS BITE NOW!', '#ff8fab'], ['RIDE THEM WITH MOUTHS SHUT', '#7fe0e6']] : []));
    if (state === 'clear') banner([['REEF CLEARED!', '#ffe066'], 'BONUS +1000', ['+1 FROG', '#7fe0e6']]);
    if (state === 'over') banner([['OH NO!', '#ff8fab'], 'OUT OF FROGS', 'ENTER - TRY THIS LEVEL AGAIN', ['ESC - TITLE', '#9fb7d6']], 80);
    if (paused) banner([['PAUSED', '#ffe066'], 'P TO KEEP PLAYING']);
  }

  // ---------- title and the finish ----------
  function drawSea(t) {
    const sky = ['#7fd3ff', '#9fdeff', '#bfe9ff', '#ffe6b8'];
    sky.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, i * 24, W, 24); });
    ctx.fillStyle = '#fff2a8'; ctx.beginPath(); ctx.arc(196, 34, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a8fd6'; ctx.fillRect(0, 96, W, H - 96);
    ctx.fillStyle = '#1f6fb2'; ctx.fillRect(0, 150, W, H - 150);
    ctx.fillStyle = '#ffffff';
    for (let x = 0; x < W; x += 8) ctx.fillRect(x + Math.round(Math.sin(t * 2 + x) * 2), 96 + Math.round(Math.sin(t * 3 + x * 0.2)), 5, 1);
    ctx.fillStyle = '#5aa8e6';
    for (let i = 0; i < 18; i++) ctx.fillRect(((i * 41 + t * 10) % (W + 10)) - 5, 110 + (i * 23) % 120, 7, 1);
  }

  function drawTitle() {
    const t = clock;
    drawSea(t);
    Font.draw(ctx, 'REEF', W / 2, 14, { scale: 3, rows: ['#fff6c8', '#ffe066', '#ffd23f', '#ffc21a', '#ffad0a', '#ff9500', '#ff7f00'], outline: '#0d2340', shadow: '#0d2340' }, 'center');
    Font.draw(ctx, 'HOPPER', W / 2, 42, { scale: 3, rows: ['#d8ffd0', '#a8f5a0', '#7fe07a', '#5bd75b', '#43c043', '#33a83a', '#2a9031'], outline: '#0d2340', shadow: '#0d2340' }, 'center');
    Font.draw(ctx, 'A DADDY SHEEK GAME', W / 2, 72, { color: '#0d2340' }, 'center');
    ctx.drawImage(Sprites.frogFace, 14, 100 + Math.round(Math.abs(Math.sin(t * 3)) * -6), 88, 80);
    const sx = 112 + Math.round(Math.sin(t) * 6);
    ctx.drawImage(Sprites.shark.big.left[Math.floor(t * 3) % 2], sx, 122 + Math.round(Math.sin(t * 1.5) * 3), 112, 32);
    if (Math.floor(t * 2) % 2 === 0) Font.draw(ctx, 'PRESS ENTER OR TAP TO PLAY', W / 2, 186, { color: '#ffffff', shadow: '#061528' }, 'center');
    Font.draw(ctx, 'HOP WITH ARROWS, WASD OR SWIPE', W / 2, 202, { color: '#bfe9ff', shadow: '#061528' }, 'center');
    Font.draw(ctx, 'M SOUND   P PAUSE   HI ' + pad(hi), W / 2, 216, { color: '#bfe9ff', shadow: '#061528' }, 'center');
  }

  const parade = [['big', 186, 0.6, 1], ['shark', 146, -0.9, 0.5], ['baby', 172, 1.3, 0.2], ['shark', 200, -0.7, 0.8], ['baby', 126, -1.1, 0.4]];
  let confetti = [];
  function drawWin() {
    const t = clock;
    drawSea(t);
    for (const [k, y, sp, ph] of parade) {
      const s = Sprites.shark[k], span = W + s.w * 2;
      const x = (((t * sp * 50 + ph * span) % span) + span) % span - s.w;
      ctx.drawImage(s[sp > 0 ? 'right' : 'left'][Math.floor(t * 4) % 2], Math.round(x), y + Math.round(Math.sin(t * 2 + ph * 6) * 3));
    }
    ctx.drawImage(Sprites.frogFace, W / 2 - 44, 68 - Math.round(Math.abs(Math.sin(t * 4)) * 10), 88, 80);
    if (Math.random() < 0.6) confetti.push({ x: Math.random() * W, y: -4, v: 20 + Math.random() * 30, c: ['#ffe066', '#ff8fab', '#7fe0e6', '#5bd75b', '#ffffff'][Math.floor(Math.random() * 5)] });
    for (const c of confetti) { c.y += c.v / 60; ctx.fillStyle = c.c; ctx.fillRect(Math.round(c.x + Math.sin(c.y * 0.1) * 3), Math.round(c.y), 2, 2); }
    confetti = confetti.filter(c => c.y < H);
    Font.draw(ctx, 'YOU DID IT!', W / 2, 12, { scale: 2, rows: ['#fff6c8', '#ffe066', '#ffd23f', '#ffc21a', '#ffad0a', '#ff9500', '#ff7f00'], outline: '#0d2340' }, 'center');
    Font.draw(ctx, 'EVERY TIDE POOL IS SAFE', W / 2, 36, { color: '#0d2340' }, 'center');
    Font.draw(ctx, 'SCORE ' + pad(score), W / 2, 50, { color: '#0d2340' }, 'center');
    if (newHi && Math.floor(t * 3) % 2) Font.draw(ctx, 'NEW HIGH SCORE!', W / 2, 160, { color: '#ffe066', shadow: '#061528' }, 'center');
    Font.draw(ctx, 'PRESS ENTER TO PLAY AGAIN', W / 2, 224, { color: '#ffffff', shadow: '#061528' }, 'center');
  }

  // ---------- the loop ----------
  function saveHi() {
    if (score > hi) { hi = score; newHi = true; try { localStorage.setItem('reefhopper.hi', String(hi)); } catch (e) {} }
  }

  function update(dt) {
    clock += dt; stateT += dt;
    if (paused) return;
    if (state === 'intro' || state === 'play' || state === 'clear' || state === 'over') { updateLanes(dt); updateFx(dt); }
    if (state === 'intro' && stateT > 2.2) setState('play');
    if (state === 'play') { updateStar(dt); updateFrog(dt); }
    if (state === 'over') saveHi();
    if (state === 'clear' && stateT > 3) {
      if (level + 1 < LEVELS.length) beginLevel(level + 1);
      else { newHi = false; saveHi(); setState('win'); Sound.music(false); Sound.sfx('win'); confetti = []; }
    }
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    if (state === 'title') drawTitle();
    else if (state === 'win') drawWin();
    else drawPlay();
  }

  function confirm() {
    Sound.init();
    if (state === 'title') { score = 0; lives = LIVES; newHi = false; beginLevel(0); }
    else if (state === 'over') { score = levelScore; lives = LIVES; beginLevel(level); }
    else if (state === 'win' && stateT > 1.5) setState('title');
  }
  function back() {
    if (state === 'over' || state === 'win' || paused) { paused = false; Sound.music(false); setState('title'); }
    else if (state === 'play') paused = true;
  }

  const KEYS = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  addEventListener('keydown', e => {
    Sound.init();
    if (KEYS[e.code]) { e.preventDefault(); if (!e.repeat) hop(KEYS[e.code]); return; }
    if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); confirm(); }
    else if (e.code === 'Escape') back();
    else if (e.code === 'KeyP' && (state === 'play' || paused)) paused = !paused;
    else if (e.code === 'KeyM') Sound.toggleMute();
  });

  // Touch: swipe to hop, or tap on the side of the frog you want to go.
  let touch = null;
  canvas.addEventListener('pointerdown', e => { e.preventDefault(); touch = { x: e.clientX, y: e.clientY }; Sound.init(); });
  canvas.addEventListener('pointerup', e => {
    e.preventDefault();
    if (!touch) return;
    const dx = e.clientX - touch.x, dy = e.clientY - touch.y; touch = null;
    if (state !== 'play' || paused) { if (paused) paused = false; else confirm(); return; }
    let ax = dx, ay = dy;
    if (Math.hypot(dx, dy) < 16) {
      const r = canvas.getBoundingClientRect(), s = r.width / W;
      ax = (e.clientX - r.left) / s - frog.x; ay = (e.clientY - r.top) / s - (TOP + frog.row * T + 8);
    }
    hop(Math.abs(ax) > Math.abs(ay) ? (ax > 0 ? 'right' : 'left') : (ay > 0 ? 'down' : 'up'));
  });
  addEventListener('blur', () => { if (state === 'play') paused = true; });

  let last = performance.now();
  function frame(now) {
    // the first frame can be stamped a hair before `last`, so never let time run backwards
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    requestAnimationFrame(frame);
    try { update(dt); draw(); } catch (e) { console.error(e); }
  }
  requestAnimationFrame(frame);

  // for testing in the browser console
  window.ReefHopper = { get state() { return state; }, get frog() { return frog; }, get lanes() { return lanes; }, get homes() { return homes; }, beginLevel, hop, get score() { return score; }, set score(v) { score = v; }, get lives() { return lives; }, set lives(v) { lives = v; } };
})();
