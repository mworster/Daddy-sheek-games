// Everything that swims in the pond, drawn with canvas shapes.
// Critters.draw(ctx, kind, x, y, size, dir, t): size 1 is about 100px long,
// dir is 1 (facing right) or -1 (facing left), t is time for wiggles.
const Critters = (() => {
  const OUT = '#22375a';

  function shark(g, t) {
    const wag = Math.sin(t * 9) * 4;
    // tail
    g.fillStyle = '#5f86b8';
    g.beginPath(); g.moveTo(-36, -2); g.lineTo(-60, -24 + wag); g.lineTo(-50, 0); g.lineTo(-58, 18 + wag * 0.6); g.lineTo(-36, 4); g.closePath();
    g.fill(); g.stroke();
    // back fin and side fin
    g.beginPath(); g.moveTo(10, -19); g.lineTo(-6, -40); g.lineTo(-16, -16); g.closePath(); g.fill(); g.stroke();
    // body
    const body = new Path2D('M50 2 C46 -18 10 -24 -20 -14 Q-34 -9 -40 -3 L-40 4 Q-30 12 -12 15 C10 20 44 16 50 2 Z');
    g.fill(body);
    g.save(); g.clip(body);
    g.fillStyle = '#f6f3ec'; g.beginPath(); g.ellipse(10, 15, 46, 11, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.ellipse(8, -14, 30, 5, 0, 0, Math.PI * 2); g.fill();
    g.restore();
    g.stroke(body);
    g.fillStyle = '#46699a';
    g.beginPath(); g.moveTo(8, 11); g.lineTo(-6, 26); g.lineTo(-12, 12); g.closePath(); g.fill(); g.stroke();
    // gill marks
    g.strokeStyle = '#46699a'; g.lineWidth = 2;
    for (const gx of [20, 24, 28]) { g.beginPath(); g.moveTo(gx, -8); g.lineTo(gx - 1, 2); g.stroke(); }
    g.strokeStyle = OUT; g.lineWidth = 2.5;
    // eye and smile
    g.fillStyle = '#121a26'; g.beginPath(); g.arc(36, -5, 3.4, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(37, -6.2, 1.2, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(40, 2, 6, 0.3, 1.5); g.stroke();
  }

  function clown(g, t) {
    const wag = Math.sin(t * 10) * 5;
    g.fillStyle = '#ff8c2a';
    g.beginPath(); g.moveTo(-22, 0); g.lineTo(-38, -12 + wag); g.lineTo(-36, 12 + wag); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(0, 0, 26, 15, 0, 0, Math.PI * 2); g.fill();
    g.save(); g.clip();
    g.fillStyle = '#fff';
    for (const sx of [12, -4, -18]) { g.fillRect(sx - 3, -20, 6, 40); }
    g.fillStyle = '#22375a';
    for (const sx of [12, -4, -18]) { g.fillRect(sx - 4.5, -20, 1.5, 40); g.fillRect(sx + 3, -20, 1.5, 40); }
    g.restore();
    g.beginPath(); g.ellipse(0, 0, 26, 15, 0, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#121a26'; g.beginPath(); g.arc(17, -4, 2.6, 0, Math.PI * 2); g.fill();
  }

  function yellowFish(g, t) {
    const wag = Math.sin(t * 8) * 4;
    g.fillStyle = '#ffd84a';
    g.beginPath(); g.moveTo(-14, 0); g.lineTo(-30, -14 + wag); g.lineTo(-30, 14 + wag); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-2, -18); g.quadraticCurveTo(10, -28, 18, -16); g.lineTo(6, -12); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(2, 0, 22, 18, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#121a26'; g.beginPath(); g.arc(13, -4, 2.8, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#e0a800'; g.beginPath(); g.arc(-2, 0, 9, -1, 1); g.stroke(); g.strokeStyle = OUT;
  }

  function crab(g, t) {
    // crabs scuttle sideways, so they never flip
    const step = Math.sin(t * 14) * 3;
    g.strokeStyle = '#a3241c'; g.lineWidth = 3;
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      g.beginPath(); g.moveTo(s * 10, 4 + i * 4); g.lineTo(s * 22, 8 + i * 5 + (i % 2 ? step : -step)); g.lineTo(s * 26, 16 + i * 4); g.stroke();
    }
    g.strokeStyle = OUT; g.lineWidth = 2.5;
    g.fillStyle = '#e8463a';
    for (const s of [-1, 1]) {
      g.beginPath(); g.moveTo(s * 12, -4); g.lineTo(s * 22, -14); g.stroke();
      g.beginPath(); g.ellipse(s * 25, -19, 8, 6, s * 0.5, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(s * 25, -19); g.lineTo(s * 31, -24); g.stroke();
    }
    g.beginPath(); g.ellipse(0, 4, 18, 12, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    for (const s of [-1, 1]) {
      g.beginPath(); g.moveTo(s * 5, -6); g.lineTo(s * 6, -14); g.stroke();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(s * 6, -15, 3.4, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#121a26'; g.beginPath(); g.arc(s * 6, -15, 1.6, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#e8463a';
    }
  }

  function turtle(g, t) {
    const pad = Math.sin(t * 5) * 0.4;
    g.fillStyle = '#86b85a';
    g.save(); g.translate(14, 8); g.rotate(0.5 + pad); g.beginPath(); g.ellipse(6, 0, 12, 5, 0, 0, Math.PI * 2); g.fill(); g.stroke(); g.restore();
    g.save(); g.translate(-16, 8); g.rotate(-0.4 - pad); g.beginPath(); g.ellipse(-4, 0, 9, 4, 0, 0, Math.PI * 2); g.fill(); g.stroke(); g.restore();
    g.beginPath(); g.ellipse(30, -2, 9, 7, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#121a26'; g.beginPath(); g.arc(33, -4, 1.8, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#6f8f3a';
    g.beginPath(); g.moveTo(-26, 4); g.quadraticCurveTo(-24, -22, 0, -22); g.quadraticCurveTo(24, -22, 26, 4); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#4c6326';
    g.beginPath(); g.moveTo(-8, -20); g.lineTo(-12, 3); g.moveTo(8, -20); g.lineTo(12, 3); g.moveTo(-22, -6); g.lineTo(22, -6); g.stroke();
    g.strokeStyle = OUT;
    g.fillStyle = '#d9c27a'; g.fillRect(-26, 3, 52, 4); g.strokeRect(-26, 3, 52, 4);
  }

  function jelly(g, t) {
    g.strokeStyle = '#ffb8e2'; g.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      const x0 = -14 + i * 7;
      g.beginPath(); g.moveTo(x0, 4);
      for (let k = 1; k <= 4; k++) g.lineTo(x0 + Math.sin(t * 4 + i + k) * 3, 4 + k * 7);
      g.stroke();
    }
    g.strokeStyle = OUT; g.lineWidth = 2.5;
    const squish = 1 + Math.sin(t * 4) * 0.08;
    g.fillStyle = 'rgba(255,154,213,0.92)';
    g.beginPath(); g.ellipse(0, 4, 20 * squish, 20 / squish, 0, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.ellipse(-7, -6, 5, 3, -0.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#121a26';
    g.beginPath(); g.arc(-6, -1, 1.8, 0, Math.PI * 2); g.arc(6, -1, 1.8, 0, Math.PI * 2); g.fill();
  }

  function octopus(g, t) {
    g.fillStyle = '#a86bd9';
    g.lineWidth = 2.5;
    for (let i = 0; i < 6; i++) {
      const x0 = -15 + i * 6, w = Math.sin(t * 5 + i) * 6;
      g.beginPath(); g.moveTo(x0 - 3, 4); g.quadraticCurveTo(x0 + w, 18, x0 + w * 1.5, 28); g.quadraticCurveTo(x0 + w + 4, 18, x0 + 3, 4); g.closePath(); g.fill(); g.stroke();
    }
    g.beginPath(); g.ellipse(0, -6, 19, 17, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#c99af0'; g.beginPath(); g.arc(-8, -14, 3, 0, Math.PI * 2); g.arc(7, -16, 2, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff';
    for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 7, -3, 4.4, 0, Math.PI * 2); g.fill(); g.stroke(); }
    g.fillStyle = '#121a26';
    for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 7 + 1, -3, 2, 0, Math.PI * 2); g.fill(); }
  }

  function puffer(g, t) {
    const puff = 1 + Math.max(0, Math.sin(t * 2)) * 0.15;
    g.save(); g.scale(puff, puff);
    g.fillStyle = '#f4da45';
    g.beginPath(); g.moveTo(-18, 0); g.lineTo(-30, -9); g.lineTo(-30, 9); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#b8901a';
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      g.beginPath(); g.moveTo(Math.cos(a) * 18, Math.sin(a) * 18); g.lineTo(Math.cos(a) * 24, Math.sin(a) * 24); g.stroke();
    }
    g.strokeStyle = OUT;
    g.beginPath(); g.arc(0, 0, 19, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#fff3c0'; g.beginPath(); g.ellipse(2, 8, 12, 7, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#121a26'; g.beginPath(); g.arc(9, -5, 3, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(17, 3, 2.5, 0, Math.PI * 2); g.stroke();
    g.restore();
  }

  function star(g, t) {
    g.rotate(t * 0.4);
    g.fillStyle = '#ff9a3c';
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 9 : 22;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#ffd08a';
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / 5; g.beginPath(); g.arc(Math.cos(a) * 11, Math.sin(a) * 11, 2, 0, Math.PI * 2); g.fill(); }
  }

  const KINDS = { shark, clown, yellowFish, crab, turtle, jelly, octopus, puffer, star };
  const NO_FLIP = { crab: 1, jelly: 1, octopus: 1, star: 1 };

  function draw(g, kind, x, y, size, dir, t) {
    g.save();
    g.translate(x, y);
    g.scale(NO_FLIP[kind] ? size : size * (dir < 0 ? -1 : 1), size);
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.strokeStyle = OUT; g.lineWidth = 2.5;
    KINDS[kind](g, t);
    g.restore();
  }

  return { draw, kinds: Object.keys(KINDS).filter(k => k !== 'shark') };
})();
