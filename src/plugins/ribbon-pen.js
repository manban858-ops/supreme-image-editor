/* Ribbon Pen: a line that looks like a tube, a ribbon or a rainbow. */
plugin({
  name: 'Ribbon Pen',
  version: '1.0',
  author: 'Supreme',
  about: 'Draws shiny tubes, folded ribbons, rainbows and neon with one stroke. Write a word with it and you have a title.',
  icon: 'spline'
});

tool({
  name: 'Ribbon Pen',
  icon: 'spline',
  reach: 30,
  controls: {
    kind: { label: 'Kind', options: [['tube', 'Shiny tube'], ['ribbon', 'Ribbon'], ['rainbow', 'Rainbow'], ['neon', 'Neon']], start: 'tube' },
    second: { label: 'Second color', color: '#ff7ab8', when: { kind: ['tube', 'ribbon'] } },
    change: { label: 'Length until the second color', min: 0, max: 3000, start: 700, tip: '0: only the foreground color', when: { kind: ['tube', 'ribbon'] } },
    smooth: { label: 'Smooth', min: 0, max: 95, start: 70 }
  },
  start(g, stroke) { stroke.pen = null; stroke.way = 0; },
  draw(g, from, to, stroke, set) {
    // the pen follows the hand a little behind, which makes the line smooth
    const k = 1 - set.smooth / 100, p = stroke.pen || (stroke.pen = { x: from.x, y: from.y }), n = Math.max(1, Math.ceil(Math.hypot(to.x - p.x, to.y - p.y) / 3));
    for (let i = 0; i < n; i++) {
      const q = { x: p.x + (to.x - p.x) * Math.max(0.03, k / Math.sqrt(n)), y: p.y + (to.y - p.y) * Math.max(0.03, k / Math.sqrt(n)) };
      line(g, stroke, set, p, q, to.pressure);
    }
  },
  end(g, stroke, set) {
    // the pen catches up with the last point
    const last = stroke.points[stroke.points.length - 1], p = stroke.pen;
    if (!p || !last) return;
    for (let i = 0; i < 400 && Math.hypot(last.x - p.x, last.y - p.y) > 0.8; i++) line(g, stroke, set, p, { x: p.x + (last.x - p.x) * 0.12, y: p.y + (last.y - p.y) * 0.12 }, last.pressure);
  }
});

// one step of the line. It is painted from piece to piece, so later parts lie on top of earlier ones
function line(g, stroke, set, p, q, pressure) {
  const dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy), steps = Math.max(1, Math.ceil(l / Math.max(0.8, stroke.size * 0.05)));
  for (let i = 1; i <= steps; i++) {
    const x = p.x + dx * i / steps, y = p.y + dy * i / steps, r = stroke.size / 2 * (0.35 + 0.65 * pressure);
    stroke.way += l / steps;
    if (l > 0.01) { const a = Math.atan2(dy, dx); stroke.angle = stroke.angle == null ? a : stroke.angle + Math.atan2(Math.sin(a - stroke.angle), Math.cos(a - stroke.angle)) * 0.25; }
    const t = set.change ? (1 - Math.cos(stroke.way / set.change * Math.PI)) / 2 : 0;
    const a = rgb(stroke.color), b = rgb(set.second), c = [0, 1, 2].map((j) => mix(a[j], b[j], t));
    if (set.kind === 'tube') {
      const f = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r);
      f.addColorStop(0, hex(c.map((v) => mix(v, 255, 0.75)))); f.addColorStop(0.35, hex(c)); f.addColorStop(0.85, hex(c.map((v) => v * 0.62))); f.addColorStop(1, hex(c.map((v) => v * 0.48)));
      g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    } else if (set.kind === 'neon') {
      g.globalAlpha = 0.05; g.fillStyle = stroke.color; for (const k of [1.6, 1.15, 0.8]) { g.beginPath(); g.arc(x, y, r * k, 0, 7); g.fill(); }
      g.globalAlpha = 0.5; g.fillStyle = hex(rgb(stroke.color).map((v) => mix(v, 255, 0.8))); g.beginPath(); g.arc(x, y, r * 0.24, 0, 7); g.fill(); g.globalAlpha = 1;
    } else {
      // held like a wide pen at 45 degrees; the light changes with the direction
      const w = set.kind === 'ribbon' ? -Math.PI / 4 : (stroke.angle || 0) + Math.PI / 2, lx = Math.cos(w) * r, ly = Math.sin(w) * r, light = Math.sin((stroke.angle || 0) - Math.PI / 4), o = stroke.edge || [x, y, lx, ly];
      const parts = set.kind === 'rainbow' ? 7 : 1;
      for (let j = 0; j < parts; j++) {
        const s = 1 - 2 * j / parts, e = 1 - 2 * (j + 1) / parts;
        g.fillStyle = set.kind === 'rainbow' ? hex(hsl(j * 42, 88, 57)) : hex(c.map((v) => clamp(v * (0.8 + light * 0.3), 0, 255)));
        g.strokeStyle = g.fillStyle; g.lineWidth = 0.7; g.beginPath(); g.moveTo(o[0] + o[2] * s, o[1] + o[3] * s); g.lineTo(x + lx * s, y + ly * s); g.lineTo(x + lx * e, y + ly * e); g.lineTo(o[0] + o[2] * e, o[1] + o[3] * e); g.closePath(); g.fill(); g.stroke();
      }
      if (set.kind === 'ribbon') { g.strokeStyle = hex(c.map((v) => v * 0.6)); g.lineWidth = Math.max(0.6, r * 0.05); for (const s of [1, -1]) { g.beginPath(); g.moveTo(o[0] + o[2] * s, o[1] + o[3] * s); g.lineTo(x + lx * s, y + ly * s); g.stroke(); } }
      stroke.edge = [x, y, lx, ly];
    }
  }
  p.x = q.x; p.y = q.y;
}
