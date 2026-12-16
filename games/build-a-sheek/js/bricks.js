// A tiny 3D brick renderer for canvas: orthographic camera, painter-sorted unit
// cells, outlines only where one brick meets another, and round studs on top.
// A brick is { x, z, l, w, d, color, print?, dy?, grp? }:
//   x/z = stud position, l = layer, w x d = size in studs, dy = lift for drops.
const Bricks = (() => {
  const VH = 1.2;                 // brick height, in stud widths
  const STUD_R = 0.3, STUD_H = 0.2;
  const COLORS = {
    blue:  { base: '#5f86b8', edge: '#2c4a74' },
    white: { base: '#f1efe8', edge: '#8a877d' },
    ghost: { base: '#ffe36e', edge: '#b88a00' },
  };
  const LIGHT = (() => { const v = [-0.45, 1, 0.75], l = Math.hypot(...v); return v.map(a => a / l); })();

  const shadeCache = new Map();
  function shade(hex, f) {
    const k = hex + f.toFixed(2);
    let s = shadeCache.get(k);
    if (!s) {
      const n = parseInt(hex.slice(1), 16);
      const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f))));
      s = `rgb(${c[0]},${c[1]},${c[2]})`;
      shadeCache.set(k, s);
    }
    return s;
  }

  // faces of a unit cell: normal, corners (unit coords, y in cell heights), and
  // for each edge (corner i -> i+1) the direction to the cell across that edge
  const X = [1, 0, 0], NX = [-1, 0, 0], Y = [0, 1, 0], NY = [0, -1, 0], Z = [0, 0, 1], NZ = [0, 0, -1];
  const FACES = [
    { key: '+y', n: Y,  c: [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]], e: [NZ, X, Z, NX] },
    { key: '+x', n: X,  c: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], e: [NZ, Y, Z, NY] },
    { key: '-x', n: NX, c: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]], e: [Z, Y, NZ, NY] },
    { key: '+z', n: Z,  c: [[0, 0, 1], [0, 1, 1], [1, 1, 1], [1, 0, 1]], e: [NX, Y, X, NY] },
    { key: '-z', n: NZ, c: [[1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 0]], e: [X, Y, NX, NY] },
  ];
  for (const f of FACES) f.light = 0.62 + 0.45 * Math.max(0, f.n[0] * LIGHT[0] + f.n[1] * LIGHT[1] + f.n[2] * LIGHT[2]);

  // view = { yaw, pitch, scale, cx, cy, ox, oy, oz }  (o* = world point at screen centre)
  function prep(v) { v.c = Math.cos(v.yaw); v.s = Math.sin(v.yaw); v.cp = Math.cos(v.pitch); v.sp = Math.sin(v.pitch); return v; }
  function project(v, x, y, z) {
    x -= v.ox; y -= v.oy; z -= v.oz;
    const rx = x * v.c - z * v.s, rz = x * v.s + z * v.c;
    return [v.cx + rx * v.scale, v.cy - y * v.scale * v.cp + rz * v.scale * v.sp, rz * v.cp + y * v.sp];
  }
  const faceSeen = (v, n) => (n[0] * v.s + n[2] * v.c) * v.cp + n[1] * v.sp > 0.001;

  const key = (x, l, z) => x + ',' + l + ',' + z;
  function cellsOf(b) {
    const out = [];
    for (let i = 0; i < b.w; i++) for (let j = 0; j < b.d; j++) out.push([b.x + i, b.l, b.z + j]);
    return out;
  }

  // draw a list of bricks.  opts: { alpha, ghost, outline }
  function render(ctx, view, bricks, opts = {}) {
    const v = prep(view);
    // occupancy per group: bricks in the same group hide each other's touching faces
    const groups = new Map();
    for (const b of bricks) {
      const g = b.grp || 'main';
      if (!groups.has(g)) groups.set(g, new Map());
      const m = groups.get(g);
      for (const c of cellsOf(b)) m.set(key(c[0], c[1], c[2]), b);
    }
    const items = [];
    for (const b of bricks) {
      const occ = groups.get(b.grp || 'main'), dy = b.dy || 0;
      for (const [x, l, z] of cellsOf(b)) {
        const y = l * VH + dy;
        const cd = project(v, x + 0.5, y + VH / 2, z + 0.5)[2];
        items.push({ d: cd, f: () => drawCell(ctx, v, b, occ, x, l, z, y, opts) });
        if (!occ.has(key(x, l + 1, z))) {
          const sd = project(v, x + 0.5, y + VH * 1.5, z + 0.5)[2];
          items.push({ d: sd, f: () => drawStud(ctx, v, b, x, y + VH, z, opts) });
        }
      }
    }
    items.sort((a, b) => a.d - b.d);
    ctx.save();
    if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (const it of items) it.f();
    ctx.restore();
  }

  function palette(b, opts) {
    const p = COLORS[b.color] || COLORS.blue;
    if (opts.ghost) return { base: p.base, edge: COLORS.ghost.edge, lift: 1.15 };
    const lift = b.flash ? 1 + 0.35 * b.flash : 1;
    return { base: p.base, edge: p.edge, lift };
  }

  function drawCell(ctx, v, b, occ, x, l, z, y, opts) {
    const pal = palette(b, opts);
    ctx.lineWidth = Math.max(1, v.scale * 0.045);
    for (const f of FACES) {
      if (!faceSeen(v, f.n)) continue;
      if (occ.has(key(x + f.n[0], l + f.n[1], z + f.n[2]))) continue;
      const pts = f.c.map(c => project(v, x + c[0], y + c[1] * VH, z + c[2]));
      ctx.fillStyle = shade(pal.base, f.light * pal.lift);
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < 4; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath(); ctx.fill();
      // a hair of the fill colour on the edge hides seams between cells of one brick
      ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1; ctx.stroke();
      ctx.lineWidth = Math.max(1, v.scale * 0.045);
      if (b.print && b.print === f.key) drawEye(ctx, pts);
      // outlines: skip an edge only where the same brick carries on, flat, past it
      ctx.strokeStyle = pal.edge;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const e = f.e[i];
        const nx = x + e[0], nl = l + e[1], nz = z + e[2];
        const same = occ.get(key(nx, nl, nz)) === b && !occ.has(key(nx + f.n[0], nl + f.n[1], nz + f.n[2]));
        if (same) continue;
        const a = pts[i], c = pts[(i + 1) % 4];
        ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]);
      }
      ctx.stroke();
    }
  }

  // a printed eye on a side face: black oval with a shine, mapped onto the face
  function drawEye(ctx, pts) {
    const [p0, p1, , p3] = pts;           // p0->p3 runs along the face, p0->p1 runs up it
    ctx.save();
    ctx.transform(p3[0] - p0[0], p3[1] - p0[1], p1[0] - p0[0], p1[1] - p0[1], p0[0], p0[1]);
    ctx.fillStyle = '#16233a';
    ctx.beginPath(); ctx.ellipse(0.5, 0.52, 0.26, 0.26 / VH, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(0.42, 0.64, 0.08, 0.08 / VH, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawStud(ctx, v, b, x, y, z, opts) {
    const pal = palette(b, opts);
    const p0 = project(v, x + 0.5, y, z + 0.5), p1 = project(v, x + 0.5, y + STUD_H, z + 0.5);
    const rx = STUD_R * v.scale, ry = rx * v.sp;
    ctx.lineWidth = Math.max(1, v.scale * 0.04);
    ctx.fillStyle = shade(pal.base, 0.86 * pal.lift);
    ctx.beginPath();
    ctx.ellipse(p0[0], p0[1], rx, ry, 0, 0, Math.PI);
    ctx.lineTo(p1[0] - rx, p1[1]);
    ctx.ellipse(p1[0], p1[1], rx, ry, 0, Math.PI, Math.PI * 2);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = pal.edge; ctx.stroke();
    ctx.fillStyle = shade(pal.base, 1.12 * pal.lift);
    ctx.beginPath(); ctx.ellipse(p1[0], p1[1], rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // a little shine
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.ellipse(p1[0] - rx * 0.3, p1[1] - ry * 0.25, rx * 0.32, ry * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  }

  // screen box of a set of bricks in a view
  function bounds(view, bricks) {
    const v = prep(view);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const b of bricks) {
      const yb = b.l * VH + (b.dy || 0), yt = yb + VH + STUD_H;
      for (const [x, z] of [[b.x, b.z], [b.x + b.w, b.z], [b.x, b.z + b.d], [b.x + b.w, b.z + b.d]])
        for (const y of [yb, yt]) {
          const p = project(v, x, y, z);
          x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]);
        }
    }
    return { x0, y0, x1, y1 };
  }

  // a single loose brick drawn into its own canvas (for the tray and the book)
  function pieceImage(piece, scale, pxRatio) {
    const b = { x: 0, z: 0, l: 0, w: piece.w, d: piece.d, color: piece.color, print: piece.print };
    const view = { yaw: 0.55, pitch: 0.62, scale: scale * pxRatio, cx: 0, cy: 0, ox: 0, oy: 0, oz: 0 };
    const bb = bounds(view, [b]);
    const pad = 3 * pxRatio;
    const cv = document.createElement('canvas');
    cv.width = Math.ceil(bb.x1 - bb.x0 + pad * 2); cv.height = Math.ceil(bb.y1 - bb.y0 + pad * 2);
    view.cx = pad - bb.x0; view.cy = pad - bb.y0;
    render(cv.getContext('2d'), view, [b]);
    cv.lw = cv.width / pxRatio; cv.lh = cv.height / pxRatio;   // size in layout pixels
    return cv;
  }

  return { VH, render, project, prep, bounds, pieceImage, COLORS };
})();
