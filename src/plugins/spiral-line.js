/* Spiral Portrait: the whole picture as one single line that gets thicker where it is dark. */
plugin({
  name: 'One-Line Portrait',
  version: '1.0',
  author: 'Supreme',
  about: 'Draws the picture with one single line: a spiral or waves that get thicker, or swing wider, where the picture is dark. Great for shirts and laser cutters.',
  icon: 'snail'
});

filter({
  name: 'One-Line Portrait',
  controls: {
    form: { label: 'Line', options: [['spiral', 'Spiral'], ['rows', 'Waves in rows'], ['round', 'Waves in rings']], start: 'spiral' },
    turns: { label: 'Turns or rows', min: 15, max: 200, start: 62 },
    thick: { label: 'Thickest', min: 20, max: 130, start: 92 },
    thin: { label: 'Thinnest', min: 0, max: 40, start: 7 },
    contrast: { label: 'Contrast', min: 0, max: 100, start: 40 },
    invert: { label: 'Light line on dark', on: false },
    ink: { label: 'Line color', color: '#15171c' },
    paper: { label: 'Paper', color: '#fbfaf6' },
    clear: { label: 'No paper', on: false }
  },
  run(image, set, info) {
    const w = image.width, h = image.height, soft = image.blur(Math.min(w, h) / set.turns * 0.3), f = 1 + set.contrast / 100 * 2;
    // how dark the picture is at a place, 0 to 1
    const dark = (x, y) => {
      const p = soft.get(x, y), v = mix(255, p[0] * 0.299 + p[1] * 0.587 + p[2] * 0.114, p[3] / 255), t = clamp(((v - 128) * f + 128) / 255, 0, 1);
      return x < 0 || y < 0 || x >= w || y >= h ? 0 : set.invert ? t : 1 - t;
    };
    const c = newCanvas(w, h), g = c.getContext('2d');
    if (!set.clear) { g.fillStyle = set.paper; g.fillRect(0, 0, w, h); }
    g.fillStyle = g.strokeStyle = set.ink; g.lineJoin = g.lineCap = 'round';
    const cx = w / 2, cy = h / 2, R = Math.hypot(w, h) / 2;

    if (set.form === 'spiral') {
      // both edges of the line are collected, then the line is filled in one go
      const gap = Math.min(w, h) / 2 / set.turns * 1.02, one = [], two = [];
      for (let a = 0, r = 0; r < R; a += Math.min(0.12, 1.6 / Math.max(r, 1)), r = gap * a / (Math.PI * 2)) {
        const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r, t = gap / 2 * mix(set.thin, set.thick, dark(x, y)) / 100;
        one.push([x + Math.cos(a) * t, y + Math.sin(a) * t]); two.push([x - Math.cos(a) * t, y - Math.sin(a) * t]);
      }
      g.beginPath(); one.forEach((p) => g.lineTo(p[0], p[1])); two.reverse().forEach((p) => g.lineTo(p[0], p[1])); g.closePath(); g.fill();
      return c;
    }
    const gap = Math.min(w, h) / set.turns, fine = Math.max(0.5, gap * (0.1 + set.thin / 260));
    g.lineWidth = fine; g.beginPath();
    let phase = 0;
    if (set.form === 'rows') {
      for (let y = gap / 2, row = 0; y < h; y += gap, row++) {
        for (let k = 0; k <= w; k += 0.8) { const x = row % 2 ? w - k : k, d = dark(x, y); phase += (0.16 + d * 1.5) * 4 / gap; g.lineTo(x, y + Math.sin(phase) * gap * 0.5 * d * set.thick / 100); }
      }
    } else {
      for (let a = 0, r = gap; r < R; a += Math.min(0.1, 0.9 / Math.max(r, 1)), r = gap + gap * a / (Math.PI * 2)) {
        const d = dark(cx + Math.cos(a) * r, cy + Math.sin(a) * r); phase += (0.16 + d * 1.5) * 4 / gap;
        const q = r + Math.sin(phase) * gap * 0.5 * d * set.thick / 100; g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q);
      }
    }
    g.stroke();
    return c;
  }
});
