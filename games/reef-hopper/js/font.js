// 5x7 bitmap font with optional per-row gradient, outline and drop shadow.
const Font = (() => {
  const RAW = {
    'A': '01110 10001 10001 11111 10001 10001 10001',
    'B': '11110 10001 10001 11110 10001 10001 11110',
    'C': '01110 10001 10000 10000 10000 10001 01110',
    'D': '11110 10001 10001 10001 10001 10001 11110',
    'E': '11111 10000 10000 11110 10000 10000 11111',
    'F': '11111 10000 10000 11110 10000 10000 10000',
    'G': '01110 10001 10000 10111 10001 10001 01111',
    'H': '10001 10001 10001 11111 10001 10001 10001',
    'I': '01110 00100 00100 00100 00100 00100 01110',
    'J': '00111 00010 00010 00010 00010 10010 01100',
    'K': '10001 10010 10100 11000 10100 10010 10001',
    'L': '10000 10000 10000 10000 10000 10000 11111',
    'M': '10001 11011 10101 10101 10001 10001 10001',
    'N': '10001 10001 11001 10101 10011 10001 10001',
    'O': '01110 10001 10001 10001 10001 10001 01110',
    'P': '11110 10001 10001 11110 10000 10000 10000',
    'Q': '01110 10001 10001 10001 10101 10010 01101',
    'R': '11110 10001 10001 11110 10100 10010 10001',
    'S': '01111 10000 10000 01110 00001 00001 11110',
    'T': '11111 00100 00100 00100 00100 00100 00100',
    'U': '10001 10001 10001 10001 10001 10001 01110',
    'V': '10001 10001 10001 10001 10001 01010 00100',
    'W': '10001 10001 10001 10101 10101 10101 01010',
    'X': '10001 10001 01010 00100 01010 10001 10001',
    'Y': '10001 10001 01010 00100 00100 00100 00100',
    'Z': '11111 00001 00010 00100 01000 10000 11111',
    '0': '01110 10001 10011 10101 11001 10001 01110',
    '1': '00100 01100 00100 00100 00100 00100 01110',
    '2': '01110 10001 00001 00010 00100 01000 11111',
    '3': '11110 00001 00001 01110 00001 00001 11110',
    '4': '00010 00110 01010 10010 11111 00010 00010',
    '5': '11111 10000 11110 00001 00001 10001 01110',
    '6': '00110 01000 10000 11110 10001 10001 01110',
    '7': '11111 00001 00010 00100 01000 01000 01000',
    '8': '01110 10001 10001 01110 10001 10001 01110',
    '9': '01110 10001 10001 01111 00001 00010 01100',
    '.': '00000 00000 00000 00000 00000 01100 01100',
    ',': '00000 00000 00000 00000 01100 00100 01000',
    '!': '00100 00100 00100 00100 00100 00000 00100',
    '?': '01110 10001 00001 00010 00100 00000 00100',
    '-': '00000 00000 00000 11111 00000 00000 00000',
    '/': '00001 00010 00010 00100 01000 01000 10000',
    ':': '00000 01100 01100 00000 01100 01100 00000',
    "'": '00100 00100 01000 00000 00000 00000 00000',
    '(': '00010 00100 01000 01000 01000 00100 00010',
    ')': '01000 00100 00010 00010 00010 00100 01000',
    '+': '00000 00100 00100 11111 00100 00100 00000',
    '%': '11001 11010 00010 00100 01000 01011 10011',
    '>': '01000 00100 00010 00001 00010 00100 01000',
    '<': '00010 00100 01000 10000 01000 00100 00010',
    '*': '00000 10101 01110 11111 01110 10101 00000',
    '=': '00000 00000 11111 00000 11111 00000 00000',
    '#': '01010 11111 01010 01010 01010 11111 01010',
    ' ': '00000 00000 00000 00000 00000 00000 00000',
  };
  const GLYPHS = {};
  for (const k in RAW) GLYPHS[k] = RAW[k].split(' ');

  const cache = new Map();
  const PAD = 1; // cells of padding for outline/shadow

  function textWidth(text, scale = 1) {
    return Math.max(1, text.length * 6 - 1) * scale;
  }

  // opts: { scale, color, rows (7 colors top->bottom), outline, shadow }
  function sprite(text, opts = {}) {
    text = String(text).toUpperCase();
    const key = text + '|' + JSON.stringify(opts);
    if (cache.has(key)) return cache.get(key);

    const scale = opts.scale || 1;
    const gw = Math.max(1, text.length * 6 - 1), gh = 7;
    const W = gw + PAD * 2 + 1, H = gh + PAD * 2 + 1;
    const t = new Uint8Array(W * H), o = new Uint8Array(W * H);

    for (let i = 0; i < text.length; i++) {
      const g = GLYPHS[text[i]] || GLYPHS[' '];
      for (let r = 0; r < 7; r++)
        for (let c = 0; c < 5; c++)
          if (g[r][c] === '1') t[(r + PAD) * W + i * 6 + c + PAD] = 1;
    }
    const at = (a, x, y) => (x >= 0 && y >= 0 && x < W && y < H) ? a[y * W + x] : 0;

    if (opts.outline) {
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          if (t[y * W + x]) continue;
          for (let dy = -1; dy <= 1 && !o[y * W + x]; dy++)
            for (let dx = -1; dx <= 1; dx++)
              if (at(t, x + dx, y + dy)) { o[y * W + x] = 1; break; }
        }
    }

    const c = document.createElement('canvas'); c.width = W * scale; c.height = H * scale; const ctx = c.getContext('2d');
    const cell = (x, y, col) => { ctx.fillStyle = col; ctx.fillRect(x * scale, y * scale, scale, scale); };

    if (opts.shadow) {
      for (let y = 1; y < H; y++)
        for (let x = 1; x < W; x++)
          if ((at(t, x - 1, y - 1) || at(o, x - 1, y - 1)) && !t[y * W + x] && !o[y * W + x])
            cell(x, y, opts.shadow);
    }
    if (opts.outline)
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (o[y * W + x]) cell(x, y, opts.outline);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++)
        if (t[y * W + x]) cell(x, y, opts.rows ? opts.rows[y - PAD] : (opts.color || '#fff'));

    const s = { canvas: c, off: PAD * scale };
    cache.set(key, s);
    return s;
  }

  // x,y = top-left of the glyphs (or top-center when align === 'center').
  function draw(ctx, text, x, y, opts = {}, align = 'left') {
    const s = sprite(text, opts);
    const scale = opts.scale || 1;
    if (align === 'center') x -= Math.floor(textWidth(String(text), scale) / 2);
    else if (align === 'right') x -= textWidth(String(text), scale);
    ctx.drawImage(s.canvas, Math.round(x) - s.off, Math.round(y) - s.off);
  }

  return { draw, sprite, textWidth };
})();
