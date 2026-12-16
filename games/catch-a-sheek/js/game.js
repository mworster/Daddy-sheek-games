// Catch a Baby Daddy Sheek: tap the shark in the pond as many times as you can
// in 20 seconds. Only Isaac gets to keep the sheeks.
(() => {
  const W = 800, H = 600;
  const CX = 400, CY = 326, R = 250;            // the pond
  const GAME_TIME = 20;
  const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
  const BEST_KEY = 'catchsheek.best';

  const cv = document.getElementById('game');
  const ctx = cv.getContext('2d');
  const nameBox = document.getElementById('nameBox');
  const nameForm = document.getElementById('nameForm');
  const nameInput = document.getElementById('nameInput');
  let K = 1;

  // ---------------------------------------------------------------- state
  let state = 'title';      // title -> count -> play -> timesup -> name -> result
  let stateT = 0, clock = 0;
  let caught = 0, timeLeft = GAME_TIME, lastTick = 6, lastCount = -1;
  let critters = [], shark = null, spawnIn = 0, flyers = [], popups = [], splashes = [];
  let result = null;        // { name, isaac, got }
  let best = +(localStorage.getItem(BEST_KEY) || 0);
  let confetti = [];

  const rand = (a, b) => a + Math.random() * (b - a);
  function inPond(margin) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * (R - margin);
    return [CX + Math.cos(a) * r, CY + Math.sin(a) * r];
  }

  // ---------------------------------------------------------------- the pond's residents
  const CRITTER_MIX = ['clown', 'clown', 'yellowFish', 'yellowFish', 'crab', 'crab', 'turtle', 'jelly', 'jelly', 'octopus', 'puffer', 'star', 'star'];
  const SPEED = { clown: 70, yellowFish: 60, crab: 35, turtle: 30, jelly: 18, octopus: 28, puffer: 40, star: 10 };
  const SIZE = { clown: 0.9, yellowFish: 0.85, crab: 0.9, turtle: 0.95, jelly: 0.9, octopus: 0.9, puffer: 0.85, star: 0.85 };
  function makeCritters() {
    critters = CRITTER_MIX.map(kind => {
      const [x, y] = inPond(50);
      return { kind, x, y, heading: rand(0, Math.PI * 2), speed: SPEED[kind] * rand(0.8, 1.2), size: SIZE[kind], turn: rand(0.5, 2), t0: rand(0, 10), jump: 0 };
    });
  }

  function newShark() {
    const [x, y] = inPond(80);
    shark = { x, y, heading: rand(0, Math.PI * 2), size: 0.9, turn: 0.5, pop: 0, dash: 0 };
    splashes.push({ x, y, t: 0 });
    Sound.sfx('splash');
  }
  const sharkSpeed = () => Math.min(240, 100 + caught * 9);

  function swim(c, dt, speed, margin, turnEvery) {
    c.turn -= dt;
    const dx = c.x - CX, dy = c.y - CY, d = Math.hypot(dx, dy);
    if (d > R - margin) {
      // too close to the bank: turn back toward the middle
      c.heading = Math.atan2(-dy, -dx) + rand(-0.6, 0.6);
      c.turn = turnEvery[0];
    } else if (c.turn <= 0) {
      c.heading += rand(-1.3, 1.3);
      c.turn = rand(turnEvery[0], turnEvery[1]);
    }
    c.x += Math.cos(c.heading) * speed * dt;
    c.y += Math.sin(c.heading) * speed * dt;
  }

  function resetRound() {
    caught = 0; timeLeft = GAME_TIME; lastTick = 6; lastCount = -1;
    flyers = []; popups = []; splashes = []; confetti = []; result = null;
    makeCritters();
    newShark();
  }
  makeCritters();
  newShark();

  function setState(s) { state = s; stateT = 0; }

  // ---------------------------------------------------------------- input
  function toLayout(e) {
    const r = cv.getBoundingClientRect();
    return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height];
  }
  const AGAIN = { x: W / 2 - 110, y: 500, w: 220, h: 56 };
  const inRect = (x, y, b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

  function sharkHit(x, y) {
    if (!shark || shark.pop < 0.5) return false;
    // a generous oval around the shark, so little fingers don't miss
    const rx = 62 * shark.size + 10, ry = 34 * shark.size + 12;
    return ((x - shark.x) / rx) ** 2 + ((y - shark.y) / ry) ** 2 <= 1;
  }

  function tap(x, y) {
    Sound.init();
    if (state === 'title') { start(); return; }
    if (state === 'result') { if (stateT > 1 && inRect(x, y, AGAIN)) start(); return; }
    if (state !== 'play') return;
    if (sharkHit(x, y)) { catchShark(); return; }
    for (const c of critters) {
      if (Math.hypot(x - c.x, y - c.y) < 34 * c.size) { c.jump = 0.35; Sound.sfx('boop'); return; }
    }
  }

  function catchShark() {
    caught++;
    const dir = Math.cos(shark.heading) >= 0 ? 1 : -1;
    flyers.push({ x: shark.x, y: shark.y, dir, vx: rand(-160, 160), vy: -760, rot: 0, spin: rand(-7, 7), size: shark.size, t: 0 });
    popups.push({ text: '+1', x: shark.x, y: shark.y - 30, t: 0 });
    Sound.sfx('catch');
    shark = null;
    spawnIn = 0.35;
  }

  function start() {
    Sound.init(); Sound.music(true);
    resetRound();
    setState('count');
  }

  cv.addEventListener('pointerdown', (e) => { e.preventDefault(); const [x, y] = toLayout(e); tap(x, y); });
  cv.addEventListener('pointermove', (e) => {
    const [x, y] = toLayout(e);
    const pointy = state === 'title' || (state === 'play' && sharkHit(x, y)) || (state === 'result' && inRect(x, y, AGAIN));
    cv.style.cursor = pointy ? 'pointer' : 'default';
  });
  addEventListener('keydown', (e) => {
    if (!nameBox.hidden) return;                 // typing a name
    if (e.key === 'm' || e.key === 'M') { Sound.toggleMute(); return; }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (state === 'title' || (state === 'result' && stateT > 1)) start();
    }
  });

  // ---------------------------------------------------------------- the name check
  function askName() {
    setState('name');
    nameInput.value = '';
    nameBox.hidden = false;
    setTimeout(() => nameInput.focus(), 30);
  }
  nameForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = nameInput.value.trim().slice(0, 20);
    if (!name) { nameInput.focus(); return; }
    nameBox.hidden = true;
    nameInput.blur();
    const isaac = name.toLowerCase() === 'isaac';
    result = { name, isaac, got: isaac ? caught : 0 };
    if (isaac && caught > best) { best = caught; try { localStorage.setItem(BEST_KEY, String(best)); } catch (err) {} }
    Sound.music(false);
    Sound.sfx(isaac ? 'win' : 'sad');
    setState('result');
  });

  // ---------------------------------------------------------------- update
  function update(dt) {
    clock += dt; stateT += dt;

    for (const c of critters) {
      swim(c, dt, c.speed, 46, [1, 3]);
      if (c.jump > 0) c.jump = Math.max(0, c.jump - dt);
    }

    if (shark) {
      shark.pop = Math.min(1, shark.pop + dt / 0.25);
      shark.dash = Math.max(0, shark.dash - dt);
      if (state === 'play' && shark.dash === 0 && Math.random() < dt * 0.35) shark.dash = 0.5;   // a sudden zoom now and then
      const sp = (state === 'play' ? sharkSpeed() : 70) * (shark.dash > 0 ? 1.8 : 1);
      swim(shark, dt, sp, 70, [0.6, 1.5]);
    } else if (state === 'play' || state === 'count' || state === 'title') {
      spawnIn -= dt;
      if (spawnIn <= 0) newShark();
    }

    for (const f of flyers) { f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy -= 200 * dt; f.rot += f.spin * dt; }
    flyers = flyers.filter(f => f.y > -200 && f.t < 3);
    for (const p of popups) p.t += dt;
    popups = popups.filter(p => p.t < 0.9);
    for (const s of splashes) s.t += dt;
    splashes = splashes.filter(s => s.t < 0.7);

    if (state === 'count') {
      const n = Math.floor(stateT / 0.7);
      if (n > lastCount) { lastCount = n; Sound.sfx(n >= 3 ? 'go' : 'count'); }
      if (stateT >= 2.8) setState('play');
    }
    if (state === 'play') {
      timeLeft = Math.max(0, timeLeft - dt);
      const sec = Math.ceil(timeLeft);
      if (sec < lastTick && sec <= 5 && sec > 0) { lastTick = sec; Sound.sfx('tick'); }
      if (timeLeft <= 0) { setState('timesup'); Sound.sfx('end'); }
    }
    if (state === 'timesup' && stateT > 1.4) askName();

    if (state === 'result' && result && result.isaac) {
      if (stateT < 3 && confetti.length < 160) for (let i = 0; i < 3; i++) confetti.push(newConfetto());
      if (stateT >= 3 && Math.random() < 0.3) confetti.push(newConfetto());
    }
    for (const c of confetti) { c.x += c.vx * dt; c.y += c.vy * dt; c.r += c.vr * dt; }
    confetti = confetti.filter(c => c.y < H + 20);
  }
  const CONF = ['#ffd84a', '#ff7aa8', '#7fd6ff', '#9be27a', '#ffffff', '#5f86b8'];
  function newConfetto() {
    return { x: rand(0, W), y: -10, vx: rand(-30, 30), vy: rand(80, 150), r: rand(0, 6), vr: rand(-6, 6), c: CONF[Math.floor(Math.random() * CONF.length)], s: rand(5, 9) };
  }

  // ---------------------------------------------------------------- drawing helpers
  function text(s, x, y, size, color, align = 'center', outline = '#0d2340', ow = size / 5) {
    ctx.font = `bold ${size}px ${FONT}`;
    ctx.textAlign = align; ctx.textBaseline = 'middle';
    if (outline) { ctx.lineWidth = ow; ctx.strokeStyle = outline; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y); }
    ctx.fillStyle = color; ctx.fillText(s, x, y);
  }
  function rrect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function panel(x, y, w, h) {
    rrect(x + 5, y + 6, w, h, 18); ctx.fillStyle = 'rgba(13,35,64,0.6)'; ctx.fill();
    rrect(x, y, w, h, 18); ctx.fillStyle = 'rgba(255,248,230,0.95)'; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#0d2340'; ctx.stroke();
  }
  function button(b, label) {
    const s = 1 + 0.03 * Math.sin(clock * 5);
    ctx.save(); ctx.translate(b.x + b.w / 2, b.y + b.h / 2); ctx.scale(s, s);
    rrect(-b.w / 2 + 4, -b.h / 2 + 5, b.w, b.h, 14); ctx.fillStyle = '#0d2340'; ctx.fill();
    rrect(-b.w / 2, -b.h / 2, b.w, b.h, 14); ctx.fillStyle = '#ffd84a'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#0d2340'; ctx.stroke();
    text(label, 0, 2, 26, '#0d2340', 'center', null);
    ctx.restore();
  }

  // ---------------------------------------------------------------- the pond
  const scenery = (() => {
    let s = 7; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    const tufts = [], rocks = [], pads = [], reeds = [];
    for (let i = 0; i < 90; i++) tufts.push([r() * W, r() * H]);
    for (let i = 0; i < 14; i++) { const a = r() * Math.PI * 2; rocks.push([CX + Math.cos(a) * (R + 14), CY + Math.sin(a) * (R + 14), 8 + r() * 10]); }
    for (let i = 0; i < 7; i++) { const a = r() * Math.PI * 2, d = R - 30 - r() * 30; pads.push([CX + Math.cos(a) * d, CY + Math.sin(a) * d, 16 + r() * 10, r() * 6]); }
    for (let i = 0; i < 6; i++) { const a = Math.PI * (0.15 + i * 0.13); reeds.push([CX + Math.cos(a + 2.2) * (R + 30), CY + Math.sin(a + 2.2) * (R + 30)]); }
    return { tufts, rocks, pads, reeds };
  })();

  function drawPond() {
    ctx.fillStyle = '#5fae4e'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#4e9a40'; ctx.lineWidth = 2;
    for (const [x, y] of scenery.tufts) { ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.lineTo(x, y - 6); ctx.lineTo(x + 3, y); ctx.stroke(); }
    // sandy bank
    ctx.fillStyle = '#e9d39a'; ctx.beginPath(); ctx.arc(CX, CY, R + 24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d8bd7e'; ctx.beginPath(); ctx.arc(CX, CY, R + 8, 0, Math.PI * 2); ctx.fill();
    // water
    const g = ctx.createRadialGradient(CX - 60, CY - 70, 30, CX, CY, R);
    g.addColorStop(0, '#9fe3f5'); g.addColorStop(0.7, '#4fb3dd'); g.addColorStop(1, '#2f8fc8');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(CX, CY, R, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#2a6f9e'; ctx.stroke();
    // ripples
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const k = ((clock * 0.25 + i / 3) % 1), rr = 20 + k * 90;
      ctx.globalAlpha = 1 - k;
      ctx.beginPath(); ctx.ellipse(CX + 70 - i * 90, CY - 40 + i * 70, rr, rr * 0.6, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // lily pads
    for (const [x, y, rr, a] of scenery.pads) {
      ctx.fillStyle = '#57b649';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, rr, a + 0.4, a + Math.PI * 2 - 0.1); ctx.closePath(); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#2f7a2a'; ctx.stroke();
    }
    for (const [x, y, rr] of scenery.rocks) {
      ctx.fillStyle = '#9aa3ad'; ctx.beginPath(); ctx.ellipse(x, y, rr, rr * 0.75, 0, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#5d6670'; ctx.stroke();
      ctx.fillStyle = '#c3cad1'; ctx.beginPath(); ctx.ellipse(x - rr * 0.3, y - rr * 0.25, rr * 0.35, rr * 0.2, 0, 0, Math.PI * 2); ctx.fill();
    }
    for (const [x, y] of scenery.reeds) {
      for (let k = -1; k <= 1; k++) {
        ctx.strokeStyle = '#3d8a34'; ctx.lineWidth = 3;
        const sway = Math.sin(clock * 1.5 + x) * 3;
        ctx.beginPath(); ctx.moveTo(x + k * 6, y); ctx.quadraticCurveTo(x + k * 7, y - 30, x + k * 8 + sway, y - 52); ctx.stroke();
        ctx.fillStyle = '#8a5a2b'; ctx.beginPath(); ctx.ellipse(x + k * 8 + sway, y - 52, 3.5, 9, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function drawSwimmers() {
    ctx.save();
    ctx.beginPath(); ctx.arc(CX, CY, R - 2, 0, Math.PI * 2); ctx.clip();
    for (const c of critters) {
      const dir = Math.cos(c.heading) >= 0 ? 1 : -1;
      const hop = c.jump > 0 ? Math.sin(c.jump / 0.35 * Math.PI) * 14 : 0;
      Critters.draw(ctx, c.kind, c.x, c.y - hop, c.size, dir, clock + c.t0);
    }
    for (const s of splashes) {
      ctx.strokeStyle = `rgba(255,255,255,${1 - s.t / 0.7})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, 20 + s.t * 90, 10 + s.t * 45, 0, 0, Math.PI * 2); ctx.stroke();
    }
    if (shark) {
      const dir = Math.cos(shark.heading) >= 0 ? 1 : -1;
      const s = shark.size * (shark.pop < 1 ? 0.3 + 0.7 * shark.pop : 1);
      Critters.draw(ctx, 'shark', shark.x, shark.y, s, dir, clock);
    }
    ctx.restore();
    // caught sharks fly up and away, out of the pond
    for (const f of flyers) {
      ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot);
      Critters.draw(ctx, 'shark', 0, 0, f.size * (1 + f.t * 0.6), f.dir, clock * 2);
      ctx.restore();
    }
    for (const p of popups) {
      ctx.globalAlpha = 1 - p.t / 0.9;
      text(p.text, p.x, p.y - p.t * 60, 40, '#ffd84a', 'center', '#0d2340', 7);
      ctx.globalAlpha = 1;
    }
  }

  function drawHud() {
    // sheeks caught, top left
    rrect(16, 14, 176, 58, 14); ctx.fillStyle = 'rgba(255,248,230,0.95)'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#0d2340'; ctx.stroke();
    Critters.draw(ctx, 'shark', 64, 44, 0.42, 1, clock);
    const bump = popups.length ? 1 + 0.25 * (1 - popups[popups.length - 1].t / 0.9) : 1;
    ctx.save(); ctx.translate(140, 44); ctx.scale(bump, bump);
    text('× ' + caught, 0, 0, 30, '#0d2340', 'center', null);
    ctx.restore();
    // the timer, top right: a pie that runs down
    const tx = W - 56, ty = 50, k = timeLeft / GAME_TIME, low = timeLeft <= 5;
    ctx.beginPath(); ctx.arc(tx, ty, 36, 0, Math.PI * 2); ctx.fillStyle = '#fff8e6'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.arc(tx, ty, 32, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); ctx.closePath();
    ctx.fillStyle = low ? '#ff6b6b' : '#7fd6ff'; ctx.fill();
    ctx.beginPath(); ctx.arc(tx, ty, 36, 0, Math.PI * 2); ctx.lineWidth = 3; ctx.strokeStyle = '#0d2340'; ctx.stroke();
    const pulse = low ? 1 + 0.12 * Math.max(0, Math.sin(clock * 12)) : 1;
    ctx.save(); ctx.translate(tx, ty); ctx.scale(pulse, pulse);
    text(String(Math.ceil(timeLeft)), 0, 2, 30, '#ffffff', 'center', '#0d2340', 6);
    ctx.restore();
  }

  function drawTitle() {
    panel(140, 150, 520, 270);
    text('CATCH A', W / 2, 200, 40, '#ffffff', 'center', '#0d2340', 8);
    text('BABY DADDY SHEEK', W / 2, 252, 52, '#ffd84a', 'center', '#0d2340', 9);
    text('Tap the shark as many times', W / 2, 310, 24, '#0d2340', 'center', null);
    text(`as you can in ${GAME_TIME} seconds!`, W / 2, 340, 24, '#0d2340', 'center', null);
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(clock * 4);
    text('TAP TO START', W / 2, 388, 28, '#c0392b', 'center', null);
    ctx.globalAlpha = 1;
    if (best > 0) text(`Isaac's best: ${best}`, W / 2, 448, 20, '#ffffff', 'center', '#0d2340', 5);
  }

  function drawCount() {
    const n = Math.floor(stateT / 0.7), k = (stateT % 0.7) / 0.7;
    const label = n >= 3 ? 'GO!' : String(3 - n);
    ctx.save(); ctx.translate(W / 2, CY); ctx.scale(1.6 - k * 0.6, 1.6 - k * 0.6);
    ctx.globalAlpha = 1 - k * 0.5;
    text(label, 0, 0, 120, n >= 3 ? '#9be27a' : '#ffffff', 'center', '#0d2340', 14);
    ctx.restore();
  }

  function drawResult() {
    ctx.fillStyle = 'rgba(13,35,64,0.25)'; ctx.fillRect(0, 0, W, H);
    panel(110, 96, 580, 380);
    const r = result;
    if (r.isaac) {
      text('ISAAC GETS', W / 2, 150, 40, '#ffffff', 'center', '#0d2340', 8);
      const pop = Math.min(1, stateT * 3);
      ctx.save(); ctx.translate(W / 2, 232); ctx.scale(0.5 + 0.5 * pop, 0.5 + 0.5 * pop);
      text(String(r.got), 0, 0, 100, '#ffd84a', 'center', '#0d2340', 12);
      ctx.restore();
      text(r.got === 1 ? 'BABY DADDY SHEEK!' : 'BABY DADDY SHEEKS!', W / 2, 310, 36, '#5f86b8', 'center', '#0d2340', 7);
      // the sheeks he caught, popping in one by one
      const shown = Math.min(r.got, Math.floor(stateT * 12), 24);
      for (let i = 0; i < shown; i++) {
        const col = i % 12, row = Math.floor(i / 12);
        Critters.draw(ctx, 'shark', 170 + col * 42, 368 + row * 34, 0.3, i % 2 ? -1 : 1, clock + i);
      }
      if (r.got > 24) text(`+${r.got - 24} more`, W / 2, 440, 18, '#0d2340', 'center', null);
      else text(`Isaac's best: ${best}`, W / 2, 448, 20, '#0d2340', 'center', null);
    } else {
      const shown = r.name.length > 14 ? r.name.slice(0, 14) + '…' : r.name;
      text(`Sorry, ${shown}!`, W / 2, 150, 40, '#ffffff', 'center', '#0d2340', 8);
      text('You don\'t get any', W / 2, 212, 30, '#0d2340', 'center', null);
      text('baby daddy sheeks', W / 2, 250, 30, '#0d2340', 'center', null);
      text('because you\'re not Isaac.', W / 2, 288, 30, '#0d2340', 'center', null);
      text('0', W / 2, 360, 80, '#ff6b6b', 'center', '#0d2340', 10);
      // a shark swimming away with all the sheeks
      const sx = 160 + ((stateT * 90) % 520);
      Critters.draw(ctx, 'shark', sx, 440, 0.4, 1, clock);
    }
    if (stateT > 1) button(AGAIN, 'PLAY AGAIN');
  }

  function draw() {
    ctx.setTransform(K, 0, 0, K, 0, 0);
    drawPond();
    drawSwimmers();
    if (state === 'play' || state === 'count' || state === 'timesup') drawHud();
    if (state === 'title') drawTitle();
    if (state === 'count') drawCount();
    if (state === 'timesup') {
      const s = Math.min(1, stateT * 4);
      ctx.save(); ctx.translate(W / 2, CY); ctx.scale(s, s);
      text("TIME'S UP!", 0, 0, 80, '#ff6b6b', 'center', '#0d2340', 12);
      ctx.restore();
    }
    if (state === 'result') drawResult();
    for (const c of confetti) {
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.r);
      ctx.fillStyle = c.c; ctx.fillRect(-c.s / 2, -c.s / 4, c.s, c.s / 2);
      ctx.restore();
    }
  }

  // ---------------------------------------------------------------- loop & sizing
  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const fit = Math.min(innerWidth / W, innerHeight / H);
    cv.style.width = Math.floor(W * fit) + 'px';
    cv.style.height = Math.floor(H * fit) + 'px';
    cv.width = Math.round(W * fit * dpr);
    cv.height = Math.round(H * fit * dpr);
    K = cv.width / W;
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
  window.CatchSheek = {
    get state() { return state; }, get caught() { return caught; }, get shark() { return shark; },
    get timeLeft() { return timeLeft; }, set timeLeft(v) { timeLeft = v; }, get result() { return result; }, start,
  };
})();
