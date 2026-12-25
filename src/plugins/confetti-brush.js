/* Confetti Brush: sprays hearts, stars, leaves, snowflakes and other small shapes. */
plugin({
  name: 'Confetti Brush',
  version: '1.0',
  author: 'Supreme',
  about: 'Sprays small shapes along your line: confetti, hearts, stars, leaves, snowflakes, bubbles, petals or music notes, in the colors you like.',
  icon: 'party-popper'
});

tool({
  name: 'Confetti Brush',
  icon: 'party-popper',
  about: 'The size of the brush is how wide it sprays.',
  reach: 120,
  controls: {
    shape: { label: 'Shape', options: [['confetti', 'Confetti'], ['heart', 'Hearts'], ['star', 'Stars'], ['leaf', 'Leaves'], ['snow', 'Snowflakes'], ['bubble', 'Bubbles'], ['petal', 'Petals'], ['note', 'Music notes']], start: 'confetti' },
    colors: { label: 'Colors', options: [['party', 'Party'], ['autumn', 'Autumn'], ['spring', 'Spring'], ['winter', 'Winter'], ['own', 'Foreground and background']], start: 'party' },
    big: { label: 'Size of the shapes', min: 3, max: 200, start: 22 },
    many: { label: 'How many', min: 1, max: 100, start: 35 },
    mixed: { label: 'Different sizes', min: 0, max: 100, start: 60 }
  },
  draw(g, from, to, stroke, set) {
    const random = stroke.random, list = set.colors === 'own' ? [stroke.color, stroke.back] : COLORS[set.colors];
    // how far the pen has to move until the next shape falls
    const step = Math.max(1.5, set.big * 26 / (set.many + 4)), length = Math.hypot(to.x - from.x, to.y - from.y);
    stroke.rest = (stroke.rest == null ? step : stroke.rest) + length;
    while (stroke.rest >= step) {
      stroke.rest -= step;
      const t = length ? 1 - Math.min(1, stroke.rest / length) : 1, a = random() * Math.PI * 2, r = Math.sqrt(random()) * stroke.size / 2 * to.pressure;
      const s = set.big * (1 - set.mixed / 100 * random() * 0.8), c = list[Math.floor(random() * list.length)];
      g.save(); g.translate(mix(from.x, to.x, t) + Math.cos(a) * r, mix(from.y, to.y, t) + Math.sin(a) * r);
      g.rotate(set.shape === 'note' ? (random() - 0.5) * 0.7 : random() * Math.PI * 2);
      g.fillStyle = g.strokeStyle = c; SHAPES[set.shape](g, s, random, c); g.restore();
    }
  }
});

const COLORS = {
  party: ['#ff4d6d', '#ffb703', '#3a86ff', '#06d6a0', '#8338ec', '#fb5607', '#ff8fab'],
  autumn: ['#c1440e', '#e07a1f', '#f2b134', '#8a3b12', '#a5712b', '#6b8e23', '#d9582b'],
  spring: ['#ffb3c6', '#ff8fab', '#fde2e4', '#b7e4c7', '#74c69d', '#fff1a8', '#cdb4db'],
  winter: ['#ffffff', '#e3f2fd', '#bbdefb', '#90caf9', '#cfe8ff']
};

const SHAPES = {
  confetti(g, s, random) {
    const flat = 0.25 + random() * 0.75;                  // turned towards us or away
    if (random() < 0.25) { g.beginPath(); g.ellipse(0, 0, s * 0.36, s * 0.36 * flat, 0, 0, 7); g.fill(); return; }
    if (random() < 0.2) { g.lineWidth = s * 0.14; g.beginPath(); for (let i = 0; i <= 14; i++) g.lineTo((i / 14 - 0.5) * s * 1.6, Math.sin(i * 1.1) * s * 0.2); g.stroke(); return; }
    g.fillRect(-s * 0.5, -s * 0.28 * flat, s, s * 0.56 * flat);
  },
  heart(g, s) { g.beginPath(); g.moveTo(0, s * 0.45); g.bezierCurveTo(-s * 0.75, -s * 0.05, -s * 0.42, -s * 0.58, 0, -s * 0.2); g.bezierCurveTo(s * 0.42, -s * 0.58, s * 0.75, -s * 0.05, 0, s * 0.45); g.fill(); },
  star(g, s) { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? s * 0.23 : s * 0.56, a = i * Math.PI / 5 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); },
  leaf(g, s, random, c) {
    g.beginPath(); g.moveTo(0, -s * 0.6); g.bezierCurveTo(s * 0.45, -s * 0.25, s * 0.35, s * 0.3, 0, s * 0.5); g.bezierCurveTo(-s * 0.35, s * 0.3, -s * 0.45, -s * 0.25, 0, -s * 0.6); g.fill();
    g.strokeStyle = hex(rgb(c).map((v) => v * 0.68)); g.lineWidth = s * 0.045; g.beginPath(); g.moveTo(0, -s * 0.45); g.lineTo(0, s * 0.72);
    for (const y of [-0.2, 0, 0.2]) { g.moveTo(0, s * (y + 0.12)); g.lineTo(s * 0.2, s * y); g.moveTo(0, s * (y + 0.12)); g.lineTo(-s * 0.2, s * y); } g.stroke();
  },
  snow(g, s) {
    g.lineWidth = s * 0.07; g.beginPath();
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, x = Math.cos(a), y = Math.sin(a), p = (r, t) => [Math.cos(a) * r - Math.sin(a) * t, Math.sin(a) * r + Math.cos(a) * t]; g.moveTo(0, 0); g.lineTo(x * s * 0.55, y * s * 0.55); for (const r of [0.28, 0.42]) for (const d of [-1, 1]) { g.moveTo(...p(s * r, 0)); g.lineTo(...p(s * (r + 0.11), s * 0.12 * d)); } }
    g.stroke();
  },
  bubble(g, s, random, c) {
    g.globalAlpha = 0.18; g.beginPath(); g.arc(0, 0, s * 0.5, 0, 7); g.fill();
    g.globalAlpha = 0.85; g.lineWidth = s * 0.05; g.beginPath(); g.arc(0, 0, s * 0.48, 0, 7); g.stroke();
    g.fillStyle = '#ffffff'; g.rotate(-0.8); g.beginPath(); g.ellipse(0, -s * 0.3, s * 0.13, s * 0.06, 0, 0, 7); g.fill();
  },
  petal(g, s) { g.beginPath(); g.moveTo(0, s * 0.5); g.bezierCurveTo(-s * 0.5, s * 0.1, -s * 0.32, -s * 0.5, -s * 0.07, -s * 0.46); g.lineTo(0, -s * 0.36); g.lineTo(s * 0.07, -s * 0.46); g.bezierCurveTo(s * 0.32, -s * 0.5, s * 0.5, s * 0.1, 0, s * 0.5); g.fill(); },
  note(g, s, random) {
    const two = random() < 0.4, head = (x) => { g.save(); g.translate(x, s * 0.4); g.rotate(-0.4); g.beginPath(); g.ellipse(0, 0, s * 0.17, s * 0.12, 0, 0, 7); g.fill(); g.restore(); g.fillRect(x + s * 0.11, -s * 0.5, s * 0.05, s * 0.9); };
    head(-s * 0.15);
    if (two) { head(s * 0.35); g.fillRect(-s * 0.04, -s * 0.5, s * 0.55, s * 0.13); } else { g.beginPath(); g.moveTo(s * 0.01, -s * 0.5); g.quadraticCurveTo(s * 0.08, -s * 0.25, s * 0.3, -s * 0.12); g.quadraticCurveTo(s * 0.12, -s * 0.14, s * 0.01, -s * 0.24); g.fill(); }
  }
};
