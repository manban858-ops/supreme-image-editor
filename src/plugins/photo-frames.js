/* Photo Frames: a frame on a layer of its own, with a clear middle for the picture below. */
plugin({
  name: 'Photo Frames',
  version: '1.0',
  author: 'Supreme',
  about: 'Eight frames that go around the whole picture: instant photo, film strip, passe-partout, wood, torn paper, stamp edge, brush edge and tape.',
  icon: 'frame'
});

generator({
  name: 'Photo Frame',
  controls: {
    kind: { label: 'Frame', options: [['instant', 'Instant photo'], ['film', 'Film strip'], ['mat', 'Passe-partout'], ['wood', 'Wood'], ['torn', 'Torn paper'], ['stamp', 'Postage stamp'], ['brush', 'Brush edge'], ['tape', 'Taped to the page']], start: 'instant' },
    width: { label: 'Width', min: 1, max: 25, start: 6 },
    color: { label: 'Color', color: '#f6f3ea' },
    second: { label: 'Second color', color: '#8a5a32', when: { kind: ['wood', 'mat', 'tape'] } },
    out: { label: 'Around the stamp', color: '#66788a', when: { kind: 'stamp' } },
    shadow: { label: 'Shadow', min: 0, max: 100, start: 45 },
    which: { label: 'Another one', min: 1, max: 200, start: 5, when: { kind: ['torn', 'brush', 'wood', 'tape'] } }
  },
  draw(g, set, info) {
    const W = info.width, H = info.height, w = Math.min(W, H) * set.width / 100, random = randomFrom(set.which);
    FRAMES[set.kind](g, set, W, H, w, random, info);
  }
});

// paints everything outside of the opening that open() describes, with a shadow that falls into it
function around(g, set, W, H, w, color, open) {
  g.save();
  if (set.shadow) { g.shadowColor = `rgba(0, 0, 0, ${set.shadow / 110})`; g.shadowBlur = w * 0.5; g.shadowOffsetY = w * 0.09; }
  const far = w * 4 + 40;
  g.beginPath(); g.rect(-far, -far, W + far * 2, H + far * 2); open(); g.fillStyle = color; g.fill('evenodd');
  g.restore();
}

const FRAMES = {
  instant(g, set, W, H, w) {
    around(g, set, W, H, w, set.color, () => g.rect(w, w, W - w * 2, H - w * 4.6));
    g.fillStyle = 'rgba(0, 0, 0, 0.05)'; g.fillRect(w, H - w * 3.6, W - w * 2, w * 0.05);
  },
  film(g, set, W, H, w) {
    const dark = '#121212', up = W >= H, band = w * 1.5;
    g.fillStyle = dark;
    if (up) { g.fillRect(0, 0, W, band); g.fillRect(0, H - band, W, band); } else { g.fillRect(0, 0, band, H); g.fillRect(W - band, 0, band, H); }
    const l = up ? W : H, n = Math.max(4, Math.round(l / (band * 0.62))), step = l / n;
    g.fillStyle = set.color;
    for (let i = 0; i < n; i++) for (const side of [0, 1]) {
      const a = (i + 0.5) * step - step * 0.25, b = (side ? (up ? H : W) - band : 0) + band * 0.28;
      g.beginPath(); if (up) g.roundRect(a, b, step * 0.5, band * 0.44, step * 0.09); else g.roundRect(b, a, band * 0.44, step * 0.5, step * 0.09); g.fill();
    }
  },
  mat(g, set, W, H, w) {
    around(g, set, W, H, w, set.color, () => g.rect(w * 1.9, w * 1.9, W - w * 3.8, H - w * 3.8));
    // the cut edge of the cardboard, and the wooden strip outside
    g.strokeStyle = '#ffffff'; g.lineWidth = w * 0.09; g.strokeRect(w * 1.9, w * 1.9, W - w * 3.8, H - w * 3.8);
    around(g, set, W, H, w, set.second, () => g.rect(w * 0.6, w * 0.6, W - w * 1.2, H - w * 1.2));
  },
  wood(g, set, W, H, w, random) {
    const [h, s, l] = toHsl(rgb(set.second));
    // four boards, cut at an angle where they meet
    const boards = [[[0, 0], [W, 0], [W - w, w], [w, w]], [[W, 0], [W, H], [W - w, H - w], [W - w, w]], [[W, H], [0, H], [w, H - w], [W - w, H - w]], [[0, H], [0, 0], [w, w], [w, H - w]]];
    boards.forEach((p, i) => {
      g.save(); g.beginPath(); p.forEach((q) => g.lineTo(q[0], q[1])); g.closePath(); g.fillStyle = hex(hsl(h, s, l + (i % 2 ? -5 : 3))); g.fill(); g.clip();
      const flat = i % 2 === 0, long = flat ? W : H, base = i === 1 ? W - w : i === 2 ? H - w : 0;
      for (let k = 0; k < 46; k++) {
        const o = base + random() * w, a = random() * 6, bend = w * 0.05 * random();
        g.strokeStyle = hex(hsl(h, s, l + (random() - 0.6) * 22)); g.globalAlpha = 0.28; g.lineWidth = w * (0.006 + random() * 0.03); g.beginPath();
        for (let t = 0; t <= long; t += long / 24) { const y = o + Math.sin(t / long * 5 + a) * bend; if (flat) g.lineTo(t, y); else g.lineTo(y, t); }
        g.stroke();
      }
      g.restore();
    });
    around(g, set, W, H, w, 'rgba(0, 0, 0, 0)', () => {});
    const inner = (o, c, t) => { g.strokeStyle = c; g.lineWidth = t; g.strokeRect(w * o, w * o, W - w * o * 2, H - w * o * 2); };
    inner(0.97, 'rgba(0, 0, 0, 0.45)', w * 0.07); inner(0.08, 'rgba(255, 255, 255, 0.22)', w * 0.05);
    if (set.shadow) { g.save(); g.beginPath(); g.rect(w, w, W - w * 2, H - w * 2); g.clip(); g.shadowColor = `rgba(0, 0, 0, ${set.shadow / 100})`; g.shadowBlur = w * 0.6; g.strokeStyle = '#000000'; g.lineWidth = w * 0.02; g.strokeRect(w, w, W - w * 2, H - w * 2); g.strokeRect(w, w, W - w * 2, H - w * 2); g.restore(); }
  },
  torn(g, set, W, H, w, random) {
    const seed = random() * 1000;
    const edge = (deep) => () => rough(g, W, H, w * deep, (t, k) => (noise(t / w * 1.1, k * 9, seed) - 0.5) * w * 0.7 + (noise(t / w * 5, k * 9, seed + 4) - 0.5) * w * 0.2 + (noise(t / w * 19, k * 9, seed + 8) - 0.5) * w * 0.08);
    around(g, set, W, H, w, hex(rgb(set.color).map((v) => v * 0.93)), edge(1.12));
    around(g, Object.assign({}, set, { shadow: set.shadow * 0.4 }), W, H, w, set.color, edge(0.92));
  },
  stamp(g, set, W, H, w) {
    around(g, set, W, H, w, set.color, () => g.rect(w * 1.2, w * 1.2, W - w * 2.4, H - w * 2.4));
    g.save(); g.fillStyle = set.out; g.beginPath();
    const r = w * 0.27, a = Math.max(3, Math.round(W / (r * 3))), b = Math.max(3, Math.round(H / (r * 3)));
    for (let i = 0; i <= a; i++) for (const y of [0, H]) { g.moveTo(i * W / a + r, y); g.arc(i * W / a, y, r, 0, 7); }
    for (let i = 0; i <= b; i++) for (const x of [0, W]) { g.moveTo(x + r, i * H / b); g.arc(x, i * H / b, r, 0, 7); }
    g.fill(); g.restore();
  },
  brush(g, set, W, H, w, random) {
    // many strokes of a wide brush around the opening
    const seed = random() * 999;
    around(g, Object.assign({}, set, { shadow: 0 }), W, H, w, set.color, () => rough(g, W, H, w, (t, k) => (noise(t / w * 0.7, k * 5, seed) - 0.5) * w * 1.1));
    g.strokeStyle = set.color; g.lineCap = 'butt';
    for (let i = 0; i < 260; i++) {
      const side = i % 4, long = side % 2 ? H : W, t = random() * long, d = w * (0.75 + random() * 0.65), l = w * (0.6 + random() * 2.6);
      g.globalAlpha = 0.35 + random() * 0.6; g.lineWidth = w * (0.02 + random() * 0.1); g.beginPath();
      const at = (s, o) => (side === 0 ? [s, o] : side === 1 ? [W - o, s] : side === 2 ? [s, H - o] : [o, s]);
      g.moveTo(...at(t - l / 2, d)); g.quadraticCurveTo(...at(t, d + (random() - 0.5) * w * 0.3), ...at(t + l / 2, d + (random() - 0.5) * w * 0.2)); g.stroke();
    }
    g.globalAlpha = 1;
  },
  tape(g, set, W, H, w, random) {
    around(g, set, W, H, w, set.color, () => g.rect(w, w, W - w * 2, H - w * 2));
    for (const [x, y, a] of [[w, w, -0.75], [W - w, w, 0.75], [w, H - w, 0.75], [W - w, H - w, -0.75]]) {
      const l = w * 3.6, h = w * 1.15; g.save(); g.translate(x, y); g.rotate(a + (random() - 0.5) * 0.2); g.globalAlpha = 0.72; g.fillStyle = set.second; g.beginPath();
      // the ends are cut with a zigzag
      const n = 7; g.moveTo(-l / 2, -h / 2); for (let i = 0; i <= n; i++) g.lineTo(l / 2 - (i % 2 ? w * 0.12 : 0), -h / 2 + h * i / n); for (let i = n; i >= 0; i--) g.lineTo(-l / 2 + (i % 2 ? w * 0.12 : 0), -h / 2 + h * i / n);
      g.closePath(); g.fill(); g.globalAlpha = 0.16; g.fillStyle = '#ffffff'; g.fillRect(-l / 2, -h * 0.32, l, h * 0.2); g.restore();
    }
  }
};

// an opening with an uneven edge; shift(t, side) moves the edge in or out
function rough(g, W, H, w, shift) {
  const step = Math.max(1, w * 0.035);
  g.moveTo(w, w);
  for (let x = w; x < W - w; x += step) g.lineTo(x, w + shift(x, 1));
  for (let y = w; y < H - w; y += step) g.lineTo(W - w + shift(y, 2), y);
  for (let x = W - w; x > w; x -= step) g.lineTo(x, H - w + shift(x, 3));
  for (let y = H - w; y > w; y -= step) g.lineTo(w + shift(y, 4), y);
  g.closePath();
}
