/* Lightning: a bolt with branches and glow, drawn from one corner to the other. */
plugin({
  name: 'Lightning',
  version: '1.0',
  author: 'Supreme',
  about: 'Bolts of lightning with branches and a glow. Every number is another strike. Lies on a layer of its own, so it goes over any photo.',
  icon: 'cloud-lightning'
});

generator({
  name: 'Lightning',
  controls: {
    which: { label: 'Which strike', min: 1, max: 999, start: 7 },
    bolts: { label: 'Bolts', min: 1, max: 6, start: 1 },
    x1: { label: 'From (sideways)', min: 0, max: 100, start: 34 },
    y1: { label: 'From (down)', min: -10, max: 100, start: -4 },
    x2: { label: 'To (sideways)', min: 0, max: 100, start: 62 },
    y2: { label: 'To (down)', min: 0, max: 110, start: 92 },
    wild: { label: 'Zigzag', min: 0, max: 100, start: 45 },
    branches: { label: 'Branches', min: 0, max: 100, start: 55 },
    thick: { label: 'Thickness', min: 5, max: 100, start: 28 },
    glow: { label: 'Glow', min: 0, max: 100, start: 60 },
    tint: { label: 'Color of the glow', color: '#5b8cff' },
    core: { label: 'Color of the bolt', color: '#ffffff' },
    night: { label: 'Dark sky behind it', on: false }
  },
  draw(g, set, info) {
    const W = info.width, H = info.height, u = Math.min(W, H) / 100, random = randomFrom(set.which);
    if (set.night) {
      const sky = g.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#0b1026'); sky.addColorStop(0.7, '#1b2246'); sky.addColorStop(1, '#2c2d4f');
      g.fillStyle = sky; g.fillRect(0, 0, W, H);
    }
    const lines = [];
    for (let i = 0; i < set.bolts; i++) {
      const off = i ? (random() - 0.5) * 60 : 0;
      strike([(set.x1 + off * 0.6) / 100 * W, set.y1 / 100 * H], [(set.x2 + off) / 100 * W, set.y2 / 100 * H], set.thick / 100 * u * (i ? 1.1 : 2), 0);
    }

    // a line is broken in the middle again and again, each time a little to the side
    function strike(a, b, width, depth) {
      let p = [a, b], far = Math.hypot(b[0] - a[0], b[1] - a[1]) * (0.06 + set.wild / 100 * 0.22);
      while (far > u * 0.35 && p.length < 2000) {
        const q = [p[0]];
        for (let i = 1; i < p.length; i++) {
          const [x, y] = p[i - 1], [X, Y] = p[i], l = Math.hypot(X - x, Y - y) || 1, d = (random() - 0.5) * 2 * far, t = 0.35 + random() * 0.3;
          q.push([mix(x, X, t) - (Y - y) / l * d, mix(y, Y, t) + (X - x) / l * d], p[i]);
        }
        p = q; far *= 0.52;
      }
      lines.push({ p, width });
      if (depth > 2) return;
      const all = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let i = 2; i < p.length - 2; i++) {
        if (random() > set.branches / 100 * (depth ? 0.09 : 0.14) * 60 / p.length * 1.6) continue;
        const rest = 1 - i / p.length, angle = Math.atan2(p[i + 1][1] - p[i - 1][1], p[i + 1][0] - p[i - 1][0]) + (random() < 0.5 ? -1 : 1) * (0.3 + random() * 0.7), l = all * rest * (0.25 + random() * 0.45);
        if (l > u * 4) strike(p[i], [p[i][0] + Math.cos(angle) * l, p[i][1] + Math.sin(angle) * l], width * (0.35 + random() * 0.25), depth + 1);
      }
    }

    // each piece gets thinner towards its end
    const paint = (color, more, least) => {
      g.strokeStyle = color; g.lineCap = 'round'; g.lineJoin = 'round';
      for (const { p, width } of lines) {
        const parts = 6, n = p.length - 1;
        for (let k = 0; k < parts; k++) {
          const s = Math.floor(n * k / parts), e = Math.floor(n * (k + 1) / parts);
          if (e <= s) continue;
          g.lineWidth = Math.max(least, width * (1 - k / parts * 0.75) * more);
          g.beginPath(); g.moveTo(p[s][0], p[s][1]);
          for (let i = s + 1; i <= e; i++) g.lineTo(p[i][0], p[i][1]);
          g.stroke();
        }
      }
    };
    const thin = 0.7 / info.scale;
    if (set.glow) {
      // a glow is soft anyway, so it is painted small and enlarged, which is much quicker
      const k = Math.min(1, 520 / Math.max(W, H)), c = newCanvas(W * k, H * k), all = g;
      for (const [soft, strength, more] of [[9, 0.55, 7], [3.6, 0.7, 4], [1.2, 0.9, 2.2]]) {
        g = c.getContext('2d');
        g.save(); g.clearRect(0, 0, c.width, c.height);
        g.filter = `blur(${Math.max(0.5, soft * u * k * (0.5 + set.glow / 100)).toFixed(1)}px)`;
        g.scale(k, k); paint(set.tint, more, thin * 2); g.restore();
        g = all;
        g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = strength * set.glow / 100; g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, W, H); g.restore();
      }
    }
    paint(set.core, 1, thin);
  }
});
