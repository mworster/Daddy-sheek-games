// Build a Baby Daddy Sheek: a brick-building kit with an instruction book.
// Click the right loose brick in the tray and it flies onto the model.
(() => {
  const W = 960, H = 600;
  const BOOK = { x: 16, y: 22, w: 288, h: 562 };
  const STAGE = { x: 320, y: 22, w: 624, h: 394 };
  const TRAY = { x: 320, y: 428, w: 624, h: 156 };
  const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

  const cv = document.getElementById('game');
  const ctx = cv.getContext('2d');
  let K = 1;            // device pixels per layout pixel

  // ---------------------------------------------------------------- the kit
  // [x, z, layer, w, d, colour, print]   x runs nose -> tail, z across the body
  const STEPS = [
    { name: 'The belly', bricks: [[2, 1, 0, 4, 2, 'white'], [6, 1, 0, 4, 2, 'white']] },
    { name: 'A big tummy', bricks: [[2, 0, 1, 4, 2, 'white'], [2, 2, 1, 4, 2, 'white'], [6, 0, 1, 4, 2, 'white'], [6, 2, 1, 4, 2, 'white']] },
    { name: 'Chin and flippers', bricks: [[1, 1, 1, 1, 2, 'white'], [10, 1, 1, 1, 2, 'white'], [4, -1, 1, 2, 1, 'blue'], [4, 4, 1, 2, 1, 'blue']] },
    { name: 'Blue sides', bricks: [[3, 0, 2, 4, 2, 'blue'], [3, 2, 2, 4, 2, 'blue'], [7, 0, 2, 4, 2, 'blue'], [7, 2, 2, 4, 2, 'blue']] },
    { name: 'The face', bricks: [[0, 1, 2, 1, 2, 'blue'], [1, 0, 2, 1, 4, 'blue'], [2, 1, 2, 1, 2, 'blue'], [2, 0, 2, 1, 1, 'blue', '-z'], [2, 3, 2, 1, 1, 'blue', '+z']] },
    { name: 'The back', bricks: [[2, 0, 3, 4, 2, 'blue'], [2, 2, 3, 4, 2, 'blue'], [6, 0, 3, 4, 2, 'blue'], [6, 2, 3, 4, 2, 'blue']] },
    { name: 'Head and tail', bricks: [[1, 1, 3, 1, 2, 'blue'], [11, 1, 2, 1, 2, 'blue'], [10, 1, 3, 2, 2, 'blue'], [12, 1, 3, 1, 2, 'blue']] },
    { name: 'Fins!', bricks: [[5, 1, 4, 2, 2, 'blue'], [6, 1, 5, 1, 2, 'blue'], [12, 1, 4, 2, 2, 'blue'], [13, 1, 5, 1, 2, 'blue']] },
  ];
  const typeKey = (b) => b.print ? 'eye' : `${b.color}-${Math.min(b.w, b.d)}x${Math.max(b.w, b.d)}`;
  const canon = (b) => b.print
    ? { w: 1, d: 1, color: b.color, print: '+z' }
    : { w: Math.max(b.w, b.d), d: Math.min(b.w, b.d), color: b.color };

  let plan = [];        // steps -> bricks with state
  let all = [];         // every brick in the plan
  function buildPlan() {
    let id = 0;
    plan = STEPS.map((s, si) => ({
      name: s.name,
      bricks: s.bricks.map(([x, z, l, w, d, color, print]) => ({ id: id++, x, z, l, w, d, color, print, step: si, placed: false, taken: false, dy: 0, flash: 0, drop: -1 })),
    }));
    all = plan.flatMap(s => s.bricks);
  }
  buildPlan();
  const TOTAL = all.length;

  // the point the camera turns around: middle of the finished shark
  const MID = (() => {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, top = 0;
    for (const b of all) { x0 = Math.min(x0, b.x); x1 = Math.max(x1, b.x + b.w); z0 = Math.min(z0, b.z); z1 = Math.max(z1, b.z + b.d); top = Math.max(top, (b.l + 1) * Bricks.VH); }
    return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, y: top / 2 };
  })();

  // ---------------------------------------------------------------- piece pictures
  const imgCache = new Map();
  function pieceImg(p, scale) {
    const k = typeKey(p) + '@' + scale + '@' + K;
    let im = imgCache.get(k);
    if (!im) { im = Bricks.pieceImage(canon(p), scale, K); imgCache.set(k, im); }
    return im;
  }

  // ---------------------------------------------------------------- state
  let state = 'title';  // title -> open -> play -> done
  let clock = 0, stateT = 0;
  let step = 0;
  let tray = [];        // loose pieces
  let flights = [];     // pieces flying from the tray to the model
  let yaw = -0.5, yawVel = 0;
  let idleT = 0, wrongs = 0, calloutFlash = 0;
  let stepDoneT = -1;   // counts up after a step is finished, then the page turns
  let flip = -1;        // page turn progress 0..1, -1 = none
  let confetti = [];
  let hover = null;
  let drag = null;

  function resetKit() {
    buildPlan();
    step = 0; flights = []; confetti = []; idleT = 0; wrongs = 0; stepDoneT = -1; flip = -1;
    // shuffle the loose pieces into a loose grid in the tray
    const cols = 11, rows = 3, cw = TRAY.w / cols, ch = (TRAY.h - 14) / rows;
    const cells = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push([c, r]);
    for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
    tray = all.map((b, i) => {
      const [c, r] = cells[i];
      return {
        key: typeKey(b), src: b, alive: true,
        x: TRAY.x + cw * (c + 0.5) + (Math.random() - 0.5) * 10,
        y: TRAY.y + 16 + ch * (r + 0.5) + (Math.random() - 0.5) * 6,
        wig: 0, spill: 0, delay: i * 0.025, sx: 0, sy: 0,
      };
    });
  }

  function openBox() {
    Sound.init(); Sound.sfx('open'); Sound.music(true);
    resetKit();
    const bx = TRAY.x + TRAY.w / 2, by = TRAY.y + TRAY.h / 2;
    for (const p of tray) { p.sx = bx; p.sy = by; p.spill = 0; }
    state = 'open'; stateT = 0;
  }

  // ---------------------------------------------------------------- views
  function stageView(scaleBoost = 1) {
    return {
      yaw, pitch: 0.6, scale: 27 * scaleBoost,
      cx: STAGE.x + STAGE.w / 2, cy: STAGE.y + STAGE.h / 2 + 22,
      ox: MID.x, oy: MID.y, oz: MID.z,
    };
  }

  function stepBricks(s) { return plan[s] ? plan[s].bricks : []; }
  function stepFinished(s) { return stepBricks(s).every(b => b.placed); }
  function needOf(s) {
    // per piece type: how many this step needs, and how many are already in place
    const m = new Map();
    for (const b of stepBricks(s)) {
      const k = typeKey(b);
      if (!m.has(k)) m.set(k, { key: k, rep: b, total: 0, done: 0, open: 0 });
      const e = m.get(k);
      e.total++; if (b.placed) e.done++; if (!b.taken) e.open++;
    }
    return [...m.values()];
  }

  // ---------------------------------------------------------------- input
  function toLayout(e) {
    const r = cv.getBoundingClientRect();
    return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height];
  }
  const inRect = (x, y, R) => x >= R.x && x < R.x + R.w && y >= R.y && y < R.y + R.h;

  function pieceAt(x, y) {
    for (let i = tray.length - 1; i >= 0; i--) {
      const p = tray[i];
      if (!p.alive || p.spill < 1) continue;
      const im = pieceImg(p.src, 9);
      if (Math.abs(x - p.x) < im.lw / 2 + 3 && Math.abs(y - p.y) < im.lh / 2 + 3) return p;
    }
    return null;
  }

  const BTN = {
    left: { x: STAGE.x + 34, y: STAGE.y + STAGE.h - 34, r: 22 },
    right: { x: STAGE.x + 86, y: STAGE.y + STAGE.h - 34, r: 22 },
    mute: { x: STAGE.x + STAGE.w - 30, y: STAGE.y + 30, r: 18 },
    again: { x: STAGE.x + STAGE.w / 2 - 90, y: STAGE.y + STAGE.h - 62, w: 180, h: 44 },
  };
  const inCircle = (x, y, c) => Math.hypot(x - c.x, y - c.y) <= c.r;

  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    Sound.init();
    const [x, y] = toLayout(e);
    if (inCircle(x, y, BTN.mute)) { Sound.toggleMute(); return; }
    if (inCircle(x, y, BTN.left)) { yawVel -= 3.2; return; }
    if (inCircle(x, y, BTN.right)) { yawVel += 3.2; return; }
    if (state === 'title') { openBox(); return; }
    if (state === 'done') {
      if (stateT > 1.2 && inRect(x, y, BTN.again)) { openBox(); return; }
    }
    if (state === 'play') {
      const p = pieceAt(x, y);
      if (p) { choose(p); return; }
    }
    if (inRect(x, y, STAGE)) {
      drag = { x, yaw0: yaw, id: e.pointerId, moved: 0 };
      cv.setPointerCapture(e.pointerId);
    }
  });
  cv.addEventListener('pointermove', (e) => {
    const [x, y] = toLayout(e);
    if (drag && e.pointerId === drag.id) {
      const nyaw = drag.yaw0 + (x - drag.x) * 0.012;
      yawVel = (nyaw - yaw) * 30;
      yaw = nyaw; drag.moved = Math.max(drag.moved, Math.abs(x - drag.x));
    }
    hover = state === 'play' ? pieceAt(x, y) : null;
    const overBtn = inCircle(x, y, BTN.mute) || inCircle(x, y, BTN.left) || inCircle(x, y, BTN.right) || (state === 'done' && inRect(x, y, BTN.again));
    cv.style.cursor = drag ? 'grabbing' : (hover || overBtn || state === 'title') ? 'pointer' : inRect(x, y, STAGE) ? 'grab' : 'default';
  });
  const endDrag = (e) => { if (drag && e.pointerId === drag.id) drag = null; };
  cv.addEventListener('pointerup', endDrag);
  cv.addEventListener('pointercancel', endDrag);

  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    Sound.init();
    const k = e.key;
    if (k === 'm' || k === 'M') { Sound.toggleMute(); return; }
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') { yawVel -= 3.2; e.preventDefault(); return; }
    if (k === 'ArrowRight' || k === 'd' || k === 'D') { yawVel += 3.2; e.preventDefault(); return; }
    if (k === 'Enter' || k === ' ') {
      e.preventDefault();
      if (state === 'title') openBox();
      else if (state === 'done' && stateT > 1.2) openBox();
      else if (state === 'play') idleT = 99;    // show me which pieces!
    }
  });

  // ---------------------------------------------------------------- building
  function choose(p) {
    if (stepDoneT >= 0 || flip >= 0) return;          // wait for the page to turn
    const target = stepBricks(step).find(b => !b.taken && typeKey(b) === p.key);
    if (!target) {
      p.wig = 0.45; wrongs++; calloutFlash = 1;
      Sound.sfx('boop');
      return;
    }
    Sound.sfx('pick');
    target.taken = true;
    p.alive = false;
    idleT = 0; wrongs = 0;
    flights.push({ p, b: target, t: 0, x0: p.x, y0: p.y });
  }

  const DROP_H = 1.8, FLY_T = 0.42, DROP_T = 0.16;

  function landed(b) {
    b.placed = true; b.dy = 0; b.drop = -1; b.flash = 1;
    Sound.sfx('snap');
    if (stepFinished(step)) { stepDoneT = 0; Sound.sfx('step'); }
  }

  // ---------------------------------------------------------------- update
  function update(dt) {
    clock += dt; stateT += dt;
    if (!drag) {
      yaw += yawVel * dt;
      yawVel *= Math.pow(0.04, dt);
      if (Math.abs(yawVel) < 0.01) yawVel = 0;
    }
    if (state === 'title') yaw += dt * 0.45;
    if (state === 'done') yaw += dt * 0.9;

    calloutFlash = Math.max(0, calloutFlash - dt * 2);
    for (const b of all) if (b.flash > 0) b.flash = Math.max(0, b.flash - dt * 2.2);
    for (const p of tray) if (p.wig > 0) p.wig = Math.max(0, p.wig - dt);

    if (state === 'open') {
      let busy = false;
      for (const p of tray) {
        const before = p.spill;
        p.spill = Math.max(0, Math.min(1, (stateT - p.delay) / 0.45));
        if (before === 0 && p.spill > 0 && Math.random() < 0.35) Sound.sfx('pop');
        if (p.spill < 1) busy = true;
      }
      if (!busy) { state = 'play'; stateT = 0; }
    }

    if (state === 'play') {
      idleT += dt;
      for (const f of flights) {
        f.t += dt / FLY_T;
        if (f.t >= 1) { f.done = true; f.b.drop = 0; f.b.dy = DROP_H; }
      }
      flights = flights.filter(f => !f.done);
      for (const b of all) {
        if (b.drop < 0) continue;
        b.drop += dt / DROP_T;
        b.dy = DROP_H * (1 - Math.min(1, b.drop * b.drop));
        if (b.drop >= 1) landed(b);
      }
      if (stepDoneT >= 0) {
        stepDoneT += dt;
        if (stepDoneT > 0.7) {
          stepDoneT = -1;
          if (step === plan.length - 1) finish();
          else { flip = 0; Sound.sfx('page'); }
        }
      }
      if (flip >= 0) {
        const before = flip;
        flip += dt / 0.55;
        if (before < 0.5 && flip >= 0.5) { step++; idleT = 0; }
        if (flip >= 1) flip = -1;
      }
    }

    if (state === 'done') {
      if (confetti.length < 160 && stateT < 2.5) for (let i = 0; i < 3; i++) confetti.push(newConfetto());
      for (const c of confetti) { c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 40 * dt; c.r += c.vr * dt; }
      confetti = confetti.filter(c => c.y < H + 20);
      if (stateT > 2.5 && confetti.length < 60) confetti.push(newConfetto());
    }
  }

  function finish() {
    state = 'done'; stateT = 0;
    Sound.sfx('win');
    yawVel = 0;
  }

  const CONF_COL = ['#ffd84a', '#ff7aa8', '#7fd6ff', '#9be27a', '#ffffff', '#5f86b8'];
  function newConfetto() {
    return {
      x: STAGE.x + Math.random() * STAGE.w, y: STAGE.y - 10, vx: (Math.random() - 0.5) * 40, vy: 30 + Math.random() * 60,
      r: Math.random() * 6, vr: (Math.random() - 0.5) * 8, c: CONF_COL[Math.floor(Math.random() * CONF_COL.length)], s: 4 + Math.random() * 4,
    };
  }

  // ---------------------------------------------------------------- drawing helpers
  function text(s, x, y, size, color, align = 'left', opts = {}) {
    ctx.font = `${opts.weight || 'bold'} ${size}px ${FONT}`;
    ctx.textAlign = align; ctx.textBaseline = opts.base || 'alphabetic';
    if (opts.outline) { ctx.lineWidth = opts.outlineW || size / 5; ctx.strokeStyle = opts.outline; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y); }
    ctx.fillStyle = color; ctx.fillText(s, x, y);
  }
  function rrect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function drawImg(im, cx, cy, s = 1) {
    ctx.drawImage(im, cx - im.lw * s / 2, cy - im.lh * s / 2, im.lw * s, im.lh * s);
  }

  // ---------------------------------------------------------------- stage
  function drawStage() {
    const S = STAGE;
    ctx.save();
    rrect(S.x, S.y, S.w, S.h, 16); ctx.clip();
    // an underwater play mat
    const g = ctx.createLinearGradient(0, S.y, 0, S.y + S.h);
    g.addColorStop(0, '#bfe9ff'); g.addColorStop(0.6, '#8fd0f2'); g.addColorStop(1, '#6bb8e4');
    ctx.fillStyle = g; ctx.fillRect(S.x, S.y, S.w, S.h);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    for (let i = 0; i < 6; i++) {
      const bx = S.x + ((i * 137 + clock * 12) % S.w), by = S.y + S.h - ((clock * 26 + i * 71) % (S.h + 40));
      ctx.beginPath(); ctx.arc(bx, by, 4 + (i % 3) * 3, 0, Math.PI * 2); ctx.fill();
    }
    // sandy floor
    ctx.fillStyle = '#f3dfa8';
    ctx.beginPath(); ctx.ellipse(S.x + S.w / 2, S.y + S.h + 30, S.w * 0.62, 110, 0, 0, Math.PI * 2); ctx.fill();

    const bob = state === 'done' ? Math.sin(clock * 2.2) * 0.35 : 0;
    const showcase = state === 'title' || state === 'done';    // leave room for the big headline
    const v = stageView(showcase ? 0.82 : 1);
    if (showcase) v.cy += 58;
    v.oy -= bob;

    // shadow on the mat
    const sh = Bricks.project(Bricks.prep({ ...v, oy: MID.y }), MID.x, 0, MID.z);
    ctx.fillStyle = 'rgba(30,70,110,0.18)';
    ctx.beginPath(); ctx.ellipse(sh[0], sh[1] + 10, 210, 46, 0, 0, Math.PI * 2); ctx.fill();

    let model;
    if (state === 'title') model = all.map(b => ({ ...b, grp: 'main', dy: 0, flash: 0 }));
    else model = all.filter(b => b.placed || b.drop >= 0).map(b => b.placed ? b : { ...b, grp: 'drop' + b.id });
    Bricks.render(ctx, v, model);

    // where the next bricks go
    if (state === 'play' && flip < 0 && stepDoneT < 0) {
      const ghosts = stepBricks(step).filter(b => !b.taken);
      if (ghosts.length) Bricks.render(ctx, v, ghosts, { ghost: true, alpha: 0.28 + 0.16 * Math.sin(clock * 5) });
    }

    for (const c of confetti) {
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.r);
      ctx.fillStyle = c.c; ctx.fillRect(-c.s / 2, -c.s / 4, c.s, c.s / 2);
      ctx.restore();
    }
    ctx.restore();

    // frame
    rrect(S.x, S.y, S.w, S.h, 16);
    ctx.lineWidth = 4; ctx.strokeStyle = '#0d2340'; ctx.stroke();

    // spin buttons and the sound button
    spinButton(BTN.left, -1); spinButton(BTN.right, 1);
    muteButton();

    if (state === 'title') {
      text('BUILD A BABY', S.x + S.w / 2, S.y + 62, 38, '#ffffff', 'center', { outline: '#0d2340', outlineW: 8 });
      text('DADDY SHEEK', S.x + S.w / 2, S.y + 108, 50, '#ffd84a', 'center', { outline: '#0d2340', outlineW: 9 });
    }
    if (state === 'done') {
      const a = Math.min(1, stateT * 2), sc = 0.6 + 0.4 * Math.min(1, stateT * 2.5);
      ctx.save(); ctx.globalAlpha = a;
      ctx.translate(S.x + S.w / 2, S.y + 70); ctx.scale(sc, sc);
      text('YOU BUILT', 0, -14, 30, '#ffffff', 'center', { outline: '#0d2340', outlineW: 7 });
      text('BABY DADDY SHEEK!', 0, 30, 44, '#ffd84a', 'center', { outline: '#0d2340', outlineW: 9 });
      ctx.restore();
      if (stateT > 1.2) {
        const B = BTN.again, pulse = 1 + 0.03 * Math.sin(clock * 5);
        ctx.save(); ctx.translate(B.x + B.w / 2, B.y + B.h / 2); ctx.scale(pulse, pulse);
        rrect(-B.w / 2 + 4, -B.h / 2 + 5, B.w, B.h, 12); ctx.fillStyle = '#0d2340'; ctx.fill();
        rrect(-B.w / 2, -B.h / 2, B.w, B.h, 12); ctx.fillStyle = '#ffd84a'; ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = '#0d2340'; ctx.stroke();
        text('BUILD AGAIN', 0, 8, 22, '#0d2340', 'center');
        ctx.restore();
      }
    }
  }

  function roundButton(c) {
    ctx.beginPath(); ctx.arc(c.x + 2, c.y + 3, c.r, 0, Math.PI * 2); ctx.fillStyle = 'rgba(13,35,64,0.5)'; ctx.fill();
    ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fillStyle = '#fff8e6'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#0d2340'; ctx.stroke();
  }
  function spinButton(c, dir) {
    roundButton(c);
    ctx.save(); ctx.translate(c.x, c.y); ctx.scale(dir, 1);
    ctx.lineWidth = 4; ctx.strokeStyle = '#2c4a74'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, 10, Math.PI * 0.85, Math.PI * 2.15); ctx.stroke();
    // arrowhead at the end of the arc
    const ax = Math.cos(Math.PI * 2.15) * 10, ay = Math.sin(Math.PI * 2.15) * 10;
    ctx.fillStyle = '#2c4a74';
    ctx.beginPath(); ctx.moveTo(ax + 6, ay - 2); ctx.lineTo(ax - 4, ay - 4); ctx.lineTo(ax + 1, ay + 6); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function muteButton() {
    const c = BTN.mute;
    roundButton(c);
    ctx.save(); ctx.translate(c.x, c.y);
    ctx.fillStyle = '#2c4a74';
    ctx.beginPath(); ctx.moveTo(-9, -4); ctx.lineTo(-4, -4); ctx.lineTo(2, -9); ctx.lineTo(2, 9); ctx.lineTo(-4, 4); ctx.lineTo(-9, 4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#2c4a74'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    if (Sound.muted) { ctx.beginPath(); ctx.moveTo(5, -5); ctx.lineTo(12, 5); ctx.moveTo(12, -5); ctx.lineTo(5, 5); ctx.stroke(); }
    else { ctx.beginPath(); ctx.arc(3, 0, 6, -0.8, 0.8); ctx.stroke(); ctx.beginPath(); ctx.arc(3, 0, 10, -0.8, 0.8); ctx.stroke(); }
    ctx.restore();
  }

  // ---------------------------------------------------------------- the book
  function drawBook() {
    const B = BOOK;
    // the pages under this one
    for (let i = 3; i >= 1; i--) {
      rrect(B.x + i * 2, B.y + i * 2, B.w, B.h, 10);
      ctx.fillStyle = i === 3 ? '#0d2340' : '#e6dcc4'; ctx.fill();
    }
    ctx.save();
    // turning the page: it folds toward the spine, and `step` moves on half-way through
    if (flip >= 0) {
      const sx = Math.abs(Math.cos(flip * Math.PI));
      ctx.translate(B.x, 0); ctx.scale(Math.max(0.02, sx), 1); ctx.translate(-B.x, 0);
    }
    rrect(B.x, B.y, B.w, B.h, 10);
    ctx.fillStyle = '#fffaf0'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#0d2340'; ctx.stroke();
    ctx.save(); rrect(B.x, B.y, B.w, B.h, 10); ctx.clip();
    if (state === 'title' || state === 'open') drawCover();
    else if (state === 'done') drawLastPage();
    else drawStepPage(step);
    ctx.restore();
    ctx.restore();
    // spiral rings down the spine
    for (let y = B.y + 26; y < B.y + B.h - 10; y += 36) {
      ctx.lineWidth = 4; ctx.strokeStyle = '#8b97a8';
      ctx.beginPath(); ctx.ellipse(B.x + 2, y, 8, 5, 0, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
      ctx.fillStyle = '#1d3f66'; ctx.beginPath(); ctx.arc(B.x + 12, y, 3, 0, Math.PI * 2); ctx.fill();
    }
  }

  function bookModel(bricks, box) {
    if (!bricks.length) return;
    const v = { yaw: -0.5, pitch: 0.6, scale: 10, cx: 0, cy: 0, ox: MID.x, oy: MID.y, oz: MID.z };
    // fit what this page shows, but never bigger than a comfy size
    const bb = Bricks.bounds(v, bricks);
    const s = Math.min(box.w / (bb.x1 - bb.x0), box.h / (bb.y1 - bb.y0), 1.7) * 0.92;
    v.scale *= s;
    const bb2 = Bricks.bounds(v, bricks);
    v.cx = box.x + box.w / 2 - (bb2.x0 + bb2.x1) / 2;
    v.cy = box.y + box.h / 2 - (bb2.y0 + bb2.y1) / 2;
    Bricks.render(ctx, v, bricks);
  }

  function drawCover() {
    const B = BOOK, cx = B.x + B.w / 2;
    ctx.fillStyle = '#5f86b8'; ctx.fillRect(B.x, B.y, B.w, 150);
    text('BUILD A BABY', cx, B.y + 52, 26, '#ffffff', 'center', { outline: '#0d2340', outlineW: 6 });
    text('DADDY SHEEK', cx, B.y + 92, 34, '#ffd84a', 'center', { outline: '#0d2340', outlineW: 7 });
    text('building instructions', cx, B.y + 126, 15, '#e6f0fb', 'center', { weight: 'normal' });
    bookModel(all.map(b => ({ ...b, grp: 'main', dy: 0, flash: 0 })), { x: B.x + 20, y: B.y + 170, w: B.w - 40, h: 200 });
    text(`${STEPS.length} STEPS`, cx, B.y + 420, 22, '#0d2340', 'center');
    text(`${TOTAL} PIECES`, cx, B.y + 450, 22, '#0d2340', 'center');
    if (state === 'title') {
      const a = 0.55 + 0.45 * Math.sin(clock * 4);
      ctx.globalAlpha = a;
      text('click to open the box!', cx, B.y + 520, 18, '#c0392b', 'center');
      ctx.globalAlpha = 1;
    }
  }

  function drawLastPage() {
    const B = BOOK, cx = B.x + B.w / 2;
    text('ALL DONE!', cx, B.y + 60, 36, '#0d2340', 'center');
    bookModel(all, { x: B.x + 20, y: B.y + 100, w: B.w - 40, h: 220 });
    text('Give your new shark', cx, B.y + 380, 18, '#0d2340', 'center', { weight: 'normal' });
    text('a big hug!', cx, B.y + 406, 18, '#0d2340', 'center', { weight: 'normal' });
    // a heart
    const hx = cx, hy = B.y + 462, s = 1 + 0.08 * Math.sin(clock * 6);
    ctx.save(); ctx.translate(hx, hy); ctx.scale(s, s);
    ctx.fillStyle = '#ff7aa8';
    ctx.beginPath(); ctx.moveTo(0, 14);
    ctx.bezierCurveTo(-26, -4, -14, -24, 0, -10); ctx.bezierCurveTo(14, -24, 26, -4, 0, 14); ctx.fill();
    ctx.restore();
  }

  function drawStepPage(s) {
    const B = BOOK;
    // step number
    ctx.beginPath(); ctx.arc(B.x + 50, B.y + 52, 30, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd84a'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#0d2340'; ctx.stroke();
    text(String(s + 1), B.x + 50, B.y + 64, 34, '#0d2340', 'center');
    text(`of ${plan.length}`, B.x + 92, B.y + 44, 15, '#5a6b80', 'left', { weight: 'normal' });
    text(plan[s].name, B.x + 92, B.y + 68, 21, '#0d2340', 'left');

    // the parts box: what this step needs
    const need = needOf(s);
    const bx = B.x + 18, by = B.y + 100, bw = B.w - 36;
    const cellW = bw / 3;
    const rows = Math.ceil(need.length / 3), bh = 18 + rows * 70;
    rrect(bx, by, bw, bh, 10);
    ctx.fillStyle = calloutFlash > 0 ? `rgba(255,216,74,${0.25 + calloutFlash * 0.5})` : '#eef6ff'; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#2c4a74'; ctx.stroke();
    need.forEach((n, i) => {
      const r = Math.floor(i / 3), c = i % 3;
      const rowCount = Math.min(3, need.length - r * 3);
      const x0 = bx + (bw - rowCount * cellW) / 2 + c * cellW + cellW / 2;
      const y0 = by + 10 + r * 70 + 30;
      const im = pieceImg(n.rep, 8);
      const bounce = (state === 'play' && n.done < n.total && idleT > 5) ? Math.sin(clock * 8) * 2 : 0;
      ctx.globalAlpha = n.done >= n.total ? 0.35 : 1;
      drawImg(im, x0, y0 - 6 + bounce, Math.min(1, 70 / im.lw));
      ctx.globalAlpha = 1;
      if (n.done >= n.total) {
        ctx.strokeStyle = '#2e9b46'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x0 - 10, y0 - 4); ctx.lineTo(x0 - 2, y0 + 4); ctx.lineTo(x0 + 14, y0 - 14); ctx.stroke();
      }
      if (n.done < n.total) text(`${n.total - n.done}x`, x0, y0 + 32, 17, '#0d2340', 'center');
    });

    // how it should look after this step: older bricks plain, this step's bricks lit up
    const top = by + bh + 14;
    const box = { x: B.x + 14, y: top, w: B.w - 28, h: B.y + B.h - top - 40 };
    const shown = [];
    for (const b of all) {
      if (b.step < s) shown.push({ ...b, grp: 'main', dy: 0, flash: 0 });
      else if (b.step === s) shown.push({ ...b, grp: 'main', dy: 0, flash: 0.35 + 0.2 * Math.sin(clock * 4) });
    }
    bookModel(shown, box);
    text(`page ${s + 2}`, B.x + B.w / 2, B.y + B.h - 14, 12, '#8899aa', 'center', { weight: 'normal' });
  }

  // ---------------------------------------------------------------- the tray
  function drawTray() {
    const T = TRAY;
    rrect(T.x + 3, T.y + 4, T.w, T.h, 14); ctx.fillStyle = '#0d2340'; ctx.fill();
    rrect(T.x, T.y, T.w, T.h, 14); ctx.fillStyle = '#ffd84a'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#0d2340'; ctx.stroke();
    rrect(T.x + 10, T.y + 10, T.w - 20, T.h - 20, 10); ctx.fillStyle = '#f7c936'; ctx.fill();

    if (state === 'title') {
      // the closed box
      const bw = 220, bh = 104, x = T.x + T.w / 2 - bw / 2, y = T.y + T.h / 2 - bh / 2 + 4;
      const wob = Math.sin(clock * 3) * 0.03;
      ctx.save(); ctx.translate(x + bw / 2, y + bh / 2); ctx.rotate(wob); ctx.translate(-x - bw / 2, -y - bh / 2);
      rrect(x, y, bw, bh, 8); ctx.fillStyle = '#5f86b8'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#0d2340'; ctx.stroke();
      ctx.fillStyle = '#4a6e9e'; ctx.fillRect(x + 2, y + bh - 26, bw - 4, 24);
      text('BABY DADDY SHEEK', x + bw / 2, y + 36, 20, '#ffffff', 'center', { outline: '#0d2340', outlineW: 5 });
      text(`${TOTAL} PIECES`, x + bw / 2, y + 62, 16, '#ffd84a', 'center');
      text('AGES: LITTLE ONES', x + bw / 2, y + bh - 9, 12, '#e6f0fb', 'center', { weight: 'normal' });
      ctx.restore();
      return;
    }

    const hintOn = state === 'play' && idleT > 5 && flip < 0 && stepDoneT < 0;
    const wanted = new Set(needOf(step).filter(n => n.open > 0).map(n => n.key));
    for (const p of tray) {
      if (!p.alive) continue;
      let x = p.x, y = p.y;
      if (state === 'open') {
        const t = p.spill;
        if (t <= 0) continue;
        x = p.sx + (p.x - p.sx) * t;
        y = p.sy + (p.y - p.sy) * t - Math.sin(t * Math.PI) * 70;
      }
      if (p.wig > 0) x += Math.sin(p.wig * 50) * 5 * (p.wig / 0.45);
      const hot = hintOn && wanted.has(p.key);
      if (hot) {
        y += Math.sin(clock * 8 + p.x) * 3;
        ctx.fillStyle = `rgba(255,255,255,${0.45 + 0.3 * Math.sin(clock * 6)})`;
        ctx.beginPath(); ctx.ellipse(x, y + 2, 30, 22, 0, 0, Math.PI * 2); ctx.fill();
      }
      if (p === hover) y -= 3;
      drawImg(pieceImg(p.src, 9), x, y);
    }
    if (state === 'play' && tray.every(p => !p.alive) && flights.length === 0) {
      text('empty!', T.x + T.w / 2, T.y + T.h / 2 + 8, 22, '#b08a10', 'center');
    }
  }

  function drawFlights() {
    const v = stageView();
    for (const f of flights) {
      const b = f.b;
      const to = Bricks.project(Bricks.prep(v), b.x + b.w / 2, b.l * Bricks.VH + DROP_H + Bricks.VH / 2, b.z + b.d / 2);
      const t = f.t, e = t * t * (3 - 2 * t);
      const x = f.x0 + (to[0] - f.x0) * e;
      const y = f.y0 + (to[1] - f.y0) * e - Math.sin(t * Math.PI) * 80;
      const s = 1 + e * (27 / 9 - 1);
      ctx.save(); ctx.globalAlpha = 1 - Math.max(0, t - 0.85) * 4;
      drawImg(pieceImg(f.p.src, 9), x, y, s);
      ctx.restore();
    }
  }

  function draw() {
    ctx.setTransform(K, 0, 0, K, 0, 0);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#2a5a8c'); g.addColorStop(1, '#1d3f66');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    drawStage();
    drawTray();
    drawBook();
    drawFlights();
    if (state === 'play' && step === 0 && placedCount() === 0 && stateT > 1 && flights.length === 0) {
      const a = 0.6 + 0.4 * Math.sin(clock * 4);
      ctx.globalAlpha = a;
      text('click the pieces from step 1!', STAGE.x + STAGE.w / 2 + 40, STAGE.y + STAGE.h - 22, 18, '#ffffff', 'center', { outline: '#0d2340', outlineW: 5 });
      ctx.globalAlpha = 1;
    }
  }
  const placedCount = () => all.reduce((n, b) => n + (b.placed ? 1 : 0), 0);

  // ---------------------------------------------------------------- loop & sizing
  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const fit = Math.min(innerWidth / W, innerHeight / H);
    cv.style.width = Math.floor(W * fit) + 'px';
    cv.style.height = Math.floor(H * fit) + 'px';
    cv.width = Math.round(W * fit * dpr);
    cv.height = Math.round(H * fit * dpr);
    K = cv.width / W;
    imgCache.clear();
  }
  addEventListener('resize', resize);
  resize();

  let last = performance.now();
  function frame(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    requestAnimationFrame(frame);
    try { update(dt); draw(); } catch (e) { console.error(e); }
  }
  requestAnimationFrame(frame);

  // console helpers for testing
  window.BuildSheek = {
    get state() { return state; }, get step() { return step; }, get placed() { return placedCount(); },
    get tray() { return tray; }, choose, openBox,
    // put the next right piece in, as if clicked
    next() { const k = needOf(step).find(n => n.open > 0); if (!k) return false; const p = tray.find(q => q.alive && q.key === k.key); if (p) choose(p); return !!p; },
  };
})();
