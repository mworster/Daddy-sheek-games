// All the pixel art, drawn in code. Each sprite is a function that says what
// colour a pixel is; a dark outline is added around every shape afterwards.
const Sprites = (() => {
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  function paint(w, h, fn, outline) {
    const c = mk(w, h), g = c.getContext('2d'), px = new Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px[y * w + x] = fn(x + 0.5, y + 0.5) || null;
    const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? null : px[y * w + x];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let col = at(x, y);
      if (!col && outline && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) col = outline;
      if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
    }
    return c;
  }
  function flip(c) {
    const f = mk(c.width, c.height), g = f.getContext('2d');
    g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(c, 0, 0);
    return f;
  }
  const dot = (c, x, y, col, s = 1) => { const g = c.getContext('2d'); g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), s, s); };
  const ell = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;
  const tri = (x, y, a, b, c) => {
    const s = (p, q, r) => (p[0] - r[0]) * (q[1] - r[1]) - (q[0] - r[0]) * (p[1] - r[1]);
    const P = [x, y], d1 = s(P, a, b), d2 = s(P, b, c), d3 = s(P, c, a);
    return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
  };

  // ---- the soft blue shark: blue back, white belly, little black eye ----
  const SHARK = { B: '#5f86b8', L: '#86a8d2', S: '#46699a', W: '#f6f3ec', w: '#dcd8cf', o: '#22375a' };
  // Drawn facing right on a 32x12 plan, stretched to any size. `wag` swings the
  // tail; `open` opens the jaws wide for a bite.
  const JAW = [[23.2, 6.9], [33, 3.6], [33, 11]];
  function shark(w, h, wag = 0, open = false) {
    const c = paint(w, h, (px, py) => {
      const X = (px - 1) * 32 / (w - 2), Y = (py - 1) * 12 / (h - 2), cy = 6.2;
      if (open && tri(X, Y, ...JAW)) {
        // inside the open mouth: a row of white teeth along the top jaw, pink tongue below
        const top = JAW[0][1] + (X - JAW[0][0]) * (JAW[1][1] - JAW[0][1]) / (JAW[1][0] - JAW[0][0]);
        const bot = JAW[0][1] + (X - JAW[0][0]) * (JAW[2][1] - JAW[0][1]) / (JAW[2][0] - JAW[0][0]);
        if (X > 25 && Y < top + 1.1 && Math.floor(X * (w - 2) / 32) % 2 === 0) return '#ffffff';
        if (X > 25 && Y > bot - 1.1 && Math.floor(X * (w - 2) / 32) % 2 === 1) return '#ffffff';
        return Y > (top + bot) / 2 + 0.6 ? '#e0707e' : '#7a2232';
      }
      if (X >= 6 && X <= 31.6) {
        const t = (X - 6) / 25.6;
        let hh = 1.4 + 3.8 * Math.sin(Math.min(1, t * 1.3) * Math.PI / 2);
        if (t > 0.8) hh *= Math.sqrt(Math.max(0, 1 - ((t - 0.8) / 0.205) ** 2));
        if (Math.abs(Y - cy) < hh) {
          if (Y > cy + 0.2 + (1 - t) * 1.1 && t > 0.06) return Y > cy + hh - 0.9 ? SHARK.w : SHARK.W;
          if (Y < cy - hh + 1.2) return SHARK.L;
          if (X > 20.5 && X < 23.6 && Math.abs(X - 21.3) % 1.1 < 0.5 && Y > cy - 1.6 && Y < cy + 0.4) return SHARK.S;
          return SHARK.B;
        }
      }
      if (tri(X, Y, [7.6, 5], [0.6, 0.4 + wag], [4.2, 6.4])) return SHARK.B;
      if (tri(X, Y, [7.6, 7.2], [1.4, 11 + wag * 0.6], [4.2, 6])) return SHARK.S;
      if (tri(X, Y, [12.4, 3.4], [19.6, 3.4], [13, 0.3])) return SHARK.B;
      if (tri(X, Y, [18.4, 8.6], [23.4, 8.6], [17.2, 11.6])) return SHARK.S;
      return null;
    }, SHARK.o);
    // eye and a soft smile
    const ex = 1 + 25.2 * (w - 2) / 32, ey = 1 + 4.9 * (h - 2) / 12, big = w >= 40 ? 2 : 1;
    dot(c, ex, ey, '#121a26', big);
    if (big > 1) dot(c, ex, ey, '#ffffff');
    const my = 1 + 7.7 * (h - 2) / 12;
    if (!open) for (let X = 26.4; X <= 30.4; X += 32 / (w - 2)) dot(c, 1 + X * (w - 2) / 32, my - (X > 29.5 ? 1 : 0) * (h > 12 ? 1 : 0), SHARK.o);
    return c;
  }

  // ---- the frog: a pale lime plush with big soft yellow spots, a wide flat
  // head, stitched eyes and smile, stubby legs, and its white care tag ----
  const FROG = { G: '#c6e597', L: '#dcf1b6', D: '#a3c972', Y: '#f4da45', y: '#f8e88a', W: '#f7f5ee', w: '#d6d3c8', P: '#6b3a1e', o: '#4d7531' };
  const spot = (x, y, list) => list.some(([sx, sy, r]) => Math.hypot(x - sx, y - sy) < r);

  // seen from above, facing up the screen (so you see its back and the tag)
  function frog(jump) {
    const HEAD = [[8, 5, 1.45], [3, 6.2, 1.1], [13, 6, 1.1]], BODY = [[6.6, 11.2, 1.2], [9.6, 12.8, 1]];
    return paint(16, 16, (x, y) => {
      // the care tag, sticking out at the back
      if (x > 7 && x < 10 && y > 14 && y < 16) return y < 15 ? FROG.w : FROG.W;
      for (const ex of [5.2, 10.8]) {
        if (ell(x, y, ex, 2.9, 2.3, 2)) {
          if (Math.hypot(x - ex, y - 2.4) < 0.7) return FROG.P;
          return ell(x, y, ex, 2.7, 1.7, 1.3) ? FROG.W : FROG.G;
        }
      }
      if (ell(x, y, 8, 5.9, 7.4, 3.3)) return spot(x, y, HEAD) ? FROG.Y : y < 4.6 ? FROG.L : FROG.G;
      if (ell(x, y, 8, 11.2, 3.5, 3)) return spot(x, y, BODY) ? FROG.Y : FROG.G;
      const legs = jump
        ? [[2.4, 9.4, 1.1, 1.3], [13.6, 9.4, 1.1, 1.3], [3, 14.2, 1.2, 1.6], [13, 14.2, 1.2, 1.6]]
        : [[2.4, 10.4, 1.3, 1.2], [13.6, 10.4, 1.3, 1.2], [2.6, 13.8, 1.5, 1.4], [13.4, 13.8, 1.5, 1.4]];
      for (const [lx, ly, rx, ry] of legs) if (ell(x, y, lx, ly, rx, ry)) return y > ly + 0.3 ? FROG.Y : FROG.G;
      return null;
    }, FROG.o);
  }

  // A big front-on portrait for the title and the finish.
  function frogFace() {
    const SP = [[22, 12.4, 3.8], [7.6, 17.6, 4.2], [37.4, 14.8, 3.6], [29.6, 21.8, 3.2], [17.8, 28.6, 1.5], [27, 27.6, 1.3], [13.6, 36.4, 2.2], [30.6, 36.8, 2.4], [7.4, 32, 1.4], [36.6, 32, 1.4]];
    const soft = (x, y) => SP.find(([sx, sy, r]) => Math.hypot(x - sx, y - sy) < r);
    return paint(44, 40, (x, y) => {
      for (const [ex, ey, side] of [[15.4, 8.4, 1], [28.4, 8, -1]]) {
        if (ell(x, y, ex, ey, 6, 5)) {
          const wx = ex + 0.3 * side, wy = ey + 0.4;
          if (ell(x, y, wx + 1 * side, wy + 1.2, 0.7, 1.2)) return FROG.P;
          if (ell(x, y, wx, wy, 4.6, 3.6)) return ell(x, y, wx, wy, 3.9, 2.9) ? FROG.W : FROG.w;
          return y < ey - 3 ? FROG.L : FROG.G;
        }
      }
      if (ell(x, y, 22, 17.4, 21, 8)) {
        const sm = Math.round(21.6 - (x - 18) ** 2 / 34);
        if (x > 10 && x < 25.4 && Math.floor(y) === sm) return FROG.P;
        if (Math.floor(x) === 9 && Math.floor(y) === 19) return FROG.P;
        const sp = soft(x, y);
        if (sp) return Math.hypot(x - sp[0], y - sp[1]) > sp[2] - 0.9 ? FROG.y : FROG.Y;
        if (!ell(x, y, 22, 16.6, 19.6, 6.6)) return y > 17 ? FROG.D : FROG.G;
        return y < 12 ? FROG.L : FROG.G;
      }
      const legs = ell(x, y, 16, 28.4, 3.2, 5.6) || ell(x, y, 28, 28.4, 3.2, 5.6);
      const feet = ell(x, y, 15, 35.2, 5.6, 3.2) || ell(x, y, 29, 35.2, 5.6, 3.2);
      const back = ell(x, y, 7.6, 31, 3.6, 3) || ell(x, y, 36.4, 31, 3.6, 3);
      if (legs || feet || back) {
        const sp = soft(x, y);
        if (sp) return FROG.Y;
        if (feet && y > 37) return FROG.y;
        return back ? FROG.D : FROG.G;
      }
      return null;
    }, FROG.o);
  }

  // ---- things to ride ----
  function ring() {
    return paint(16, 16, (x, y) => {
      const d = Math.hypot(x - 8, y - 8);
      if (d > 6.6 || d < 2.8) return null;
      const a = Math.atan2(y - 8, x - 8);
      const stripe = Math.floor(((a + Math.PI) / (Math.PI * 2)) * 8) % 2;
      if (d > 5.4 && y < 8) return stripe ? '#ffb3c3' : '#ffffff';
      return stripe ? '#ff5d7e' : '#f4efe8';
    }, '#8b2840');
  }

  function board() {
    return paint(32, 16, (x, y) => {
      if (!ell(x, y, 16, 8, 14.6, 4.4)) return null;
      if (Math.abs(y - 8) < 0.7 && x > 4 && x < 28) return '#ef476f';
      return y < 6.5 ? '#ffe08a' : '#ffd166';
    }, '#8a5a10');
  }

  // ---- beach traffic to dodge (all drawn driving to the right) ----
  const seg = (x, y, ax, ay, bx, by) => {
    const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(x - ax - t * dx, y - ay - t * dy);
  };
  const wheel = (x, y, cx, cy, r) => {
    const d = Math.hypot(x - cx, y - cy);
    if (d > r) return null;
    return d < r * 0.38 ? '#b9b9b9' : '#2b2b30';
  };

  // a dune buggy: big knobbly wheels, a roll cage and a driver in a helmet
  function buggy(body, frame) {
    return paint(24, 15, (x, y) => {
      const bump = frame ? 0.3 : 0;
      const wh = wheel(x, y, 5.6, 11 + bump, 3.4) || wheel(x, y, 18.6, 11 - bump, 3.4);
      if (wh) return wh;
      if (Math.hypot(x - 12.4, y - 4.2) < 1.9) return y < 4 ? '#ffd23f' : '#e8b48a';     // helmet + face
      if (seg(x, y, 8, 7, 10, 1.4) < 0.6 || seg(x, y, 10, 1.4, 16, 1.4) < 0.6 || seg(x, y, 16, 1.4, 18, 7) < 0.6) return '#3b3b44';
      if (x > 2.4 && x < 22.6 && y > 6.4 && y < 10.2) {
        if (x > 20.4 && y < 7.4) return '#fff3a0';                                        // headlight
        return y < 7.6 ? body.l : body.b;
      }
      if (tri(x, y, [20, 6.5], [23.4, 8.4], [20, 10])) return body.b;
      return null;
    }, '#1e1e28');
  }

  // a lifeguard running with a rescue float: white cap and sunglasses, red
  // shorts, and a rounded orange float with a white band, on a strap
  function guard(frame) {
    const SKIN = '#e3a874', SKIN_D = '#c98b58';
    return paint(16, 16, (x, y) => {
      // the rescue float, held out in front
      if (seg(x, y, 10.6, 8.8, 14.4, 8.8) < 1.6) {
        if (x > 12 && x < 13.2) return '#ffffff';
        return y < 8 ? '#ff8a5c' : '#ff5a1f';
      }
      if (seg(x, y, 7.4, 6.6, 10.2, 8.6) < 0.75) return SKIN;                     // front arm holding it
      // round head: white cap with a peak, hair at the back, sunglasses
      if (y > 0.6 && y < 1.8 && x > 7 && x < 10.2) return '#ffffff';
      if (Math.hypot(x - 6.8, y - 2.6) < 2.1) {
        if (y < 1.8) return '#ffffff';
        if (x < 5.6) return '#7a4a22';
        if (x > 7 && y > 2.2 && y < 3.1) return '#1e1e28';
        return SKIN;
      }
      if (x > 6 && x < 7.6 && y > 4.4 && y < 5.4) return SKIN;                   // neck
      if (ell(x, y, 6.6, 7.6, 2, 2.2)) return SKIN;                              // bare chest
      if (x > 4.6 && x < 8.8 && y > 9.4 && y < 11.4) return '#e63946';           // red shorts
      const legs = frame
        ? [[5.4, 11, 3.2, 15.2], [7.6, 11, 10.2, 14.8]]
        : [[5.8, 11, 5.2, 15.4], [7.2, 11, 7.8, 15.4]];
      for (const [ax, ay, bx, by] of legs) if (seg(x, y, ax, ay, bx, by) < 0.8) return SKIN_D;
      if (seg(x, y, 5.6, 6.2, frame ? 3 : 3.8, frame ? 8.6 : 9.6) < 0.7) return SKIN_D;   // back arm
      if (seg(x, y, 5, 5.4, 10.6, 9.4) < 0.45) return '#2b2b30';                   // the float's strap
      return null;
    }, '#3a1d14');
  }

  // the lifeguard truck: white with a red stripe and a light bar on the roof
  function truck(lights) {
    return paint(34, 16, (x, y) => {
      const wh = wheel(x, y, 8, 12.4, 3.2) || wheel(x, y, 26, 12.4, 3.2);
      if (wh) return wh;
      if (y > 1 && y < 2.6 && x > 19 && x < 27) return (x < 23) === !!lights ? '#ff3b3b' : '#3b8bff';
      if (x > 18 && x < 28.6 && y > 2.6 && y < 7.4) return x > 22.6 && y < 6.2 && x < 27.8 ? '#a8dcff' : '#f4f4f4';
      if (x > 1.6 && x < 32.4 && y > 7 && y < 12.6) {
        if (x > 30.8 && y < 8.6) return '#fff3a0';
        if (y > 9 && y < 10.4) return '#e63946';
        return '#f4f4f4';
      }
      return null;
    }, '#2a2a33');
  }

  function star() {
    return paint(12, 12, (x, y) => {
      const a = Math.atan2(y - 6.2, x - 6), r = Math.hypot(x - 6, y - 6.2);
      const lim = 2.2 + 3.2 * Math.pow(Math.abs(Math.cos((a + Math.PI / 2) * 2.5)), 2);
      if (r > lim) return null;
      return r < 1.6 ? '#fff4b0' : '#ffc933';
    }, '#a8650d');
  }

  // Sizes: baby, regular and big sharks.
  const SIZES = { baby: [18, 8], shark: [30, 12], big: [56, 16] };
  const S = { shark: {}, frog: frog(false), frogJump: frog(true), frogFace: frogFace(), ring: ring(), board: board(), star: star(), traffic: {} };
  for (const k in SIZES) {
    const [w, h] = SIZES[k], right = [shark(w, h, 0), shark(w, h, 1.2)], open = [shark(w, h, 0, true), shark(w, h, 1.2, true)];
    S.shark[k] = { w, h, right, left: right.map(flip), openRight: open, openLeft: open.map(flip) };
  }
  // beach traffic: two animation frames each, both directions
  const BUGGY = { orange: { b: '#ff8c2a', l: '#ffb066' }, lime: { b: '#7bd33a', l: '#a6ec70' }, pink: { b: '#ff5fa2', l: '#ff95c2' } };
  const addT = (name, frames) => { S.traffic[name] = { w: frames[0].width, h: frames[0].height, right: frames, left: frames.map(flip) }; };
  for (const c in BUGGY) addT('buggy-' + c, [buggy(BUGGY[c], 0), buggy(BUGGY[c], 1)]);
  addT('guard', [guard(0), guard(1)]);
  addT('truck', [truck(0), truck(1)]);
  return S;
})();
