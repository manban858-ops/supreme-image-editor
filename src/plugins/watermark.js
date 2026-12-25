/* Watermark: your name over the picture, once or all over it. */
plugin({
  name: 'Watermark',
  version: '1.0',
  author: 'Supreme',
  about: 'Puts your name or a © note over the picture: in a corner, across the middle or tiled all over. It remembers what you typed for the next picture.',
  icon: 'stamp'
});

generator({
  name: 'Watermark',
  controls: {
    text: { label: 'Text', text: '© ' + new Date().getFullYear() + ' Your name', lines: 2 },
    place: { label: 'Where', options: [['tile', 'All over'], ['cross', 'Across the middle'], ['br', 'Bottom right'], ['bl', 'Bottom left'], ['tr', 'Top right'], ['tl', 'Top left'], ['bar', 'Bar at the bottom']], start: 'tile' },
    size: { label: 'Size', min: 1, max: 30, start: 4, step: 0.5 },
    see: { label: 'Strength', min: 2, max: 100, start: 28 },
    turn: { label: 'Angle', min: -90, max: 90, start: -30, when: { place: ['tile', 'cross'] } },
    gap: { label: 'Distance', min: 100, max: 500, start: 190, when: { place: 'tile' } },
    color: { label: 'Color', color: '#ffffff' },
    edge: { label: 'Dark outline', on: true, tip: 'Keeps it readable on light and dark places' },
    font: { label: 'Letters', options: [['Inter, "Segoe UI", Arial, sans-serif', 'Plain'], ['Georgia, "Times New Roman", serif', 'Serif'], ['"Courier New", monospace', 'Typewriter']], start: 'Inter, "Segoe UI", Arial, sans-serif' }
  },
  draw(g, set, info) {
    const W = info.width, H = info.height, size = Math.min(W, H) * set.size / 100, lines = set.text.split('\n'), high = size * 1.25;
    g.font = `600 ${size}px ${set.font}`;
    g.lineWidth = size * 0.07; g.lineJoin = 'round'; g.textBaseline = 'middle';
    const wide = Math.max(1, ...lines.map((l) => g.measureText(l).width));
    const write = (x, y, align) => {
      g.textAlign = align;
      lines.forEach((l, i) => {
        const Y = y + (i - (lines.length - 1) / 2) * high;
        if (set.edge) { g.strokeStyle = 'rgba(0, 0, 0, 0.55)'; g.strokeText(l, x, Y); }
        g.fillStyle = set.color; g.fillText(l, x, Y);
      });
    };
    g.globalAlpha = set.see / 100;

    if (set.place === 'tile' || set.place === 'cross') {
      g.translate(W / 2, H / 2); g.rotate(set.turn * Math.PI / 180);
      if (set.place === 'cross') return write(0, 0, 'center');
      const dx = wide + size * set.gap / 60, dy = high * lines.length * set.gap / 80, far = Math.hypot(W, H) / 2, n = Math.ceil(far / dy), m = Math.ceil(far / dx) + 1;
      // every second row starts half a step later
      for (let y = -n; y <= n; y++) for (let x = -m; x <= m; x++) write((x + (y & 1) / 2) * dx, y * dy, 'center');
      return;
    }
    const pad = size * 0.9, tall = high * lines.length;
    if (set.place === 'bar') {
      g.fillStyle = '#000000'; g.fillRect(0, H - tall - pad, W, tall + pad); g.globalAlpha = Math.min(1, set.see / 100 + 0.35);
      return write(W / 2, H - (tall + pad) / 2, 'center');
    }
    write(set.place[1] === 'r' ? W - pad : pad, set.place[0] === 'b' ? H - pad - tall / 2 + high * 0.1 : pad + tall / 2, set.place[1] === 'r' ? 'right' : 'left');
  }
});
