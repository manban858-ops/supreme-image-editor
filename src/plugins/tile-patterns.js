/* Tile Patterns: backgrounds that repeat without a seam. */
plugin({
  name: 'Tile Patterns',
  version: '1.0',
  author: 'Supreme',
  about: 'Eleven patterns for backgrounds, wrapping paper and fabrics: Truchet arcs, fish scales, herringbone, Moroccan stars, tartan, hexagons and more.',
  icon: 'layout-grid'
});

const PATTERNS = {
  truchet: 'Truchet arcs', maze: 'Diagonal maze', scales: 'Fish scales', herring: 'Herringbone', star: 'Moroccan stars', tartan: 'Tartan', hex: 'Hexagons', cubes: 'Cubes', memphis: 'Memphis', waves: 'Waves', houndstooth: 'Houndstooth'
};

generator({
  name: 'Tile Pattern',
  controls: {
    kind: { label: 'Pattern', options: Object.entries(PATTERNS), start: 'truchet' },
    size: { label: 'Size', min: 10, max: 400, start: 90 },
    line: { label: 'Thickness', min: 2, max: 60, start: 18 },
    a: { label: 'Background', color: '#12355b' },
    b: { label: 'Color 1', color: '#f4d35e' },
    c: { label: 'Color 2', color: '#ee964b' },
    d: { label: 'Color 3', color: '#f95738' },
    turn: { label: 'Angle', min: -90, max: 90, start: 0 },
    which: { label: 'Shuffle', min: 1, max: 200, start: 3, when: { kind: ['truchet', 'maze', 'memphis', 'hex'] } },
    clear: { label: 'No background', on: false }
  },
  draw(g, set, info) {
    const W = info.width, H = info.height, s = set.size, reach = Math.hypot(W, H) / 2 + s * 2, random = randomFrom(set.which);
    if (!set.clear) { g.fillStyle = set.a; g.fillRect(0, 0, W, H); }
    g.translate(W / 2, H / 2); g.rotate(set.turn * Math.PI / 180);
    g.lineWidth = s * set.line / 100; g.lineCap = 'butt';
    const cols = [set.b, set.c, set.d], n = Math.ceil(reach / s);
    // the same place always gets the same random number, however large the picture is
    const dice = (x, y) => randomFrom(set.which * 131 + x * 7.31 + y * 113.7)();
    DRAW[set.kind](g, s, n, set, cols, dice, random);
  }
});

const each = (n, f) => { for (let y = -n; y <= n; y++) for (let x = -n; x <= n; x++) f(x, y); };
const DRAW = {
  truchet(g, s, n, set, cols, dice) {
    each(n, (x, y) => {
      g.save(); g.translate((x + 0.5) * s, (y + 0.5) * s); if (dice(x, y) < 0.5) g.rotate(Math.PI / 2);
      for (const k of [-1, 1]) { g.strokeStyle = cols[0]; g.beginPath(); g.arc(k * s / 2, k * s / 2, s / 2, (k > 0 ? Math.PI : 0) - 0.01, (k > 0 ? Math.PI * 1.5 : Math.PI / 2) + 0.01); g.stroke(); }
      g.restore();
    });
    if (set.line < 30) each(n, (x, y) => { if (dice(x + 0.3, y) < 0.16) { g.fillStyle = cols[1 + (dice(y, x) < 0.5 ? 0 : 1)]; g.beginPath(); g.arc(x * s, y * s, s * 0.16, 0, 7); g.fill(); } });
  },
  maze(g, s, n, set, cols, dice) {
    g.lineCap = 'round';
    each(n, (x, y) => { const k = dice(x, y); g.strokeStyle = cols[k * 997 % 1 < 0.75 ? 0 : 1]; g.beginPath(); if (k < 0.5) { g.moveTo(x * s, y * s); g.lineTo((x + 1) * s, (y + 1) * s); } else { g.moveTo((x + 1) * s, y * s); g.lineTo(x * s, (y + 1) * s); } g.stroke(); });
  },
  scales(g, s, n, set, cols) {
    for (let y = -n * 2; y <= n * 2 + 2; y++) for (let x = -n; x <= n; x++) {
      const X = (x + (y & 1) / 2) * s, Y = y * s / 4 * 1;
      [[0.5, cols[((x + y) % 3 + 3) % 3]], [0.5 - set.line / 200, set.a], [0.32 - set.line / 400, cols[((x + y + 1) % 3 + 3) % 3]]].forEach(([r, c]) => { if (r <= 0) return; g.fillStyle = c; g.beginPath(); g.arc(X, Y, r * s, 0, 7); g.fill(); });
    }
  },
  herring(g, s, n, set, cols) {
    const w = s / 2, gap = w * set.line / 160, l = w * 3;
    g.rotate(Math.PI / 4);
    // one brick lies, one stands, and the pair repeats along the diagonal
    for (let i = -n * 3; i <= n * 3; i++) for (let j = -n * 2; j <= n * 2; j++) {
      const x = i * w + j * l, y = i * w - j * l;
      if (Math.abs(x) > n * s * 1.5 || Math.abs(y) > n * s * 1.5) continue;
      g.fillStyle = cols[((i % 3) + 3) % 3]; g.fillRect(x + gap / 2, y + gap / 2, l - gap, w - gap);
      g.fillStyle = cols[((i + 1) % 3 + 3) % 3]; g.fillRect(x + gap / 2, y + w + gap / 2, w - gap, l - gap);
    }
  },
  star(g, s, n, set, cols) {
    const R = s / 2, k = Math.SQRT1_2;
    each(n, (x, y) => {
      g.save(); g.translate((x + 0.5) * s, (y + 0.5) * s);
      const star = (r, c) => { g.fillStyle = c; for (const t of [0, Math.PI / 4]) { g.save(); g.rotate(t); g.fillRect(-r * k, -r * k, r * 2 * k, r * 2 * k); g.restore(); } };
      star(R * 0.98, cols[0]); star(R * (0.98 - set.line / 90), set.a); star(R * 0.5, cols[(x + y) & 1 ? 1 : 2]); star(R * 0.22, cols[0]);
      g.restore();
      g.save(); g.translate(x * s, y * s); g.rotate(Math.PI / 4); const q = R * 0.36; g.fillStyle = cols[2]; g.fillRect(-q / 2, -q / 2, q, q); g.restore();
    });
  },
  tartan(g, s, n, set, cols) {
    const bands = [[0, 0.26, cols[0], 0.5], [0.34, 0.06, cols[1], 0.8], [0.48, 0.14, cols[2], 0.55], [0.7, 0.03, cols[0], 0.9], [0.82, 0.03, cols[0], 0.9]], L = n * s * 1.5;
    for (let i = -n; i <= n; i++) for (const [p, w, c, a] of bands) { g.fillStyle = c; g.globalAlpha = a * 0.72; const q = (i + p) * s * 1.6, t = w * s * 1.6 * (0.6 + set.line / 45); g.fillRect(q, -L, t, L * 2); g.fillRect(-L, q, L * 2, t); }
    // fine threads
    g.globalAlpha = 0.1; g.strokeStyle = '#ffffff'; g.lineWidth = s * 0.012; g.beginPath(); const step = s * 0.05;
    for (let i = -3 * L; i < L; i += step) { g.moveTo(i, -L); g.lineTo(i + 2 * L, L); } g.stroke(); g.globalAlpha = 1;
  },
  hex(g, s, n, set, cols, dice) {
    const r = s / 2, w = r * Math.sqrt(3), h = r * 1.5, m = Math.ceil(n * s / h) + 1;
    for (let y = -m; y <= m; y++) for (let x = -m; x <= m; x++) {
      const X = (x + (y & 1) / 2) * w, Y = y * h, k = dice(x, y), q = r * (1 - set.line / 160);
      g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i + Math.PI / 6; g.lineTo(X + Math.cos(a) * q, Y + Math.sin(a) * q); } g.closePath();
      g.fillStyle = cols[Math.floor(k * 3)]; g.globalAlpha = 0.55 + (k * 31 % 1) * 0.45; g.fill();
    }
    g.globalAlpha = 1;
  },
  cubes(g, s, n, set, cols) {
    const r = s / 2, w = r * Math.sqrt(3), h = r * 1.5, m = Math.ceil(n * s / h) + 1, P = (X, Y, i) => { const a = Math.PI / 3 * i + Math.PI / 6; return [X + Math.cos(a) * r, Y + Math.sin(a) * r]; };
    for (let y = -m; y <= m; y++) for (let x = -m; x <= m; x++) { const X = (x + (y & 1) / 2) * w, Y = y * h; [[[3, 4, 5], cols[0]], [[5, 0, 1], cols[1]], [[1, 2, 3], cols[2]]].forEach(([l, c]) => { g.fillStyle = c; g.beginPath(); g.moveTo(X, Y); for (const i of l) g.lineTo(...P(X, Y, i)); g.closePath(); g.fill(); g.strokeStyle = c; g.lineWidth = s * 0.004; g.stroke(); }); }
  },
  memphis(g, s, n, set, cols, dice) {
    g.lineCap = 'round'; g.lineJoin = 'round';
    each(n, (x, y) => {
      const k = dice(x, y), c = cols[Math.floor(k * 97 % 3)], q = s * 0.26;
      g.save(); g.translate((x + 0.5 + (k * 13 % 1 - 0.5) * 0.45) * s, (y + 0.5 + (k * 29 % 1 - 0.5) * 0.45) * s); g.rotate(k * 40); g.strokeStyle = g.fillStyle = c; g.lineWidth = s * set.line / 170; g.beginPath();
      const t = Math.floor(k * 53 % 6);
      if (t === 0) { g.arc(0, 0, q * 0.8, 0, 7); g.stroke(); } else if (t === 1) { g.moveTo(-q, q * 0.7); g.lineTo(0, -q); g.lineTo(q, q * 0.7); g.closePath(); g.stroke(); } else if (t === 2) { for (let i = 0; i < 4; i++) g.lineTo((i - 1.5) * q * 0.8, i & 1 ? q * 0.35 : -q * 0.35); g.stroke(); } else if (t === 3) { g.arc(0, 0, q * 0.42, 0, 7); g.fill(); } else if (t === 4) { g.moveTo(-q * 0.7, 0); g.lineTo(q * 0.7, 0); g.moveTo(0, -q * 0.7); g.lineTo(0, q * 0.7); g.stroke(); } else { g.arc(0, 0, q, 0, Math.PI); g.closePath(); g.fill(); }
      g.restore();
    });
  },
  waves(g, s, n, set, cols) {
    const L = n * s * 1.5, h = s * 0.34; g.lineWidth = Math.max(s * 0.01, h * set.line / 40);
    for (let i = -n * 4; i <= n * 4; i++) { g.strokeStyle = cols[((i % 3) + 3) % 3]; g.beginPath(); for (let x = -L; x <= L; x += s / 14) { const y = i * h + Math.sin(x / s * Math.PI * 2) * s * 0.2; if (x === -L) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); }
  },
  houndstooth(g, s, n, set, cols) {
    // a square with four slanted teeth, two to the right and two downwards
    const q = s / 4;
    g.fillStyle = cols[0];
    each(n, (x, y) => {
      const X = x * s, Y = y * s, shape = (...p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(X + p[i] * q, Y + p[i + 1] * q); g.closePath(); g.fill(); };
      shape(0, 0, 2, 0, 2, 2, 0, 2);
      shape(2, 0, 3, 0, 2, 1); shape(4, 0, 4, 1, 3, 2, 2, 2);
      shape(0, 2, 0, 3, 1, 2); shape(0, 4, 1, 4, 2, 3, 2, 2);
    });
  }
};
