/* Contact Sheet: all layers side by side on one page, with their names. */
plugin({
  name: 'Contact Sheet',
  version: '1.0',
  author: 'Supreme',
  about: 'Puts every layer next to each other on a new page, with its name below. For comparing versions, picking photos, or printing an overview.',
  icon: 'images'
});

command({
  name: 'Contact sheet from the layers',
  about: 'Hidden layers are left out. The sheet opens as a new page, nothing is changed here.',
  controls: {
    columns: { label: 'Columns', min: 1, max: 12, start: 4 },
    width: { label: 'Width of the page', min: 600, max: 6000, start: 2400, step: 50 },
    shape: { label: 'Boxes', options: [['1', 'Square'], ['1.5', '3:2'], ['0.75', '3:4'], ['1.7778', '16:9']], start: '1.5' },
    gap: { label: 'Space between', min: 0, max: 20, start: 5 },
    fill: { label: 'Fill the boxes', on: false, tip: 'Cuts off what doesn’t fit, instead of leaving empty edges' },
    names: { label: 'Write the names', on: true },
    numbers: { label: 'Number them', on: true },
    paper: { label: 'Paper', color: '#ffffff' },
    ink: { label: 'Text', color: '#2a2d36' }
  },
  async run(app, set) {
    const list = app.layers.filter((l) => l.visible && l.kind !== 'folder' && l.kind !== 'adjustment').reverse(), W = set.width, cols = Math.min(set.columns, list.length || 1);
    if (!list.length) throw new Error('There is no visible layer with a picture');
    const gap = W * set.gap / 400, pad = Math.max(gap, W * 0.025), w = (W - pad * 2 - gap * (cols - 1)) / cols, h = w / +set.shape, size = Math.max(12, w * 0.055), line = set.names || set.numbers ? size * 2.1 : 0;
    const rows = Math.ceil(list.length / cols), H = Math.min(8192, Math.round(pad * 2 + rows * (h + line) + gap * (rows - 1)));
    const c = newCanvas(W, H), g = c.getContext('2d');
    g.fillStyle = set.paper; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = 'high';
    for (let i = 0; i < list.length; i++) {
      await app.progress(i / list.length, list[i].name);
      const x = pad + (i % cols) * (w + gap), y = pad + Math.floor(i / cols) * (h + line + gap), p = await app.read(list[i], { look: true }), b = drawn(p);
      g.fillStyle = set.ink; g.globalAlpha = 0.06; g.fillRect(x, y, w, h); g.globalAlpha = 1;
      if (b) {
        const k = (set.fill ? Math.max : Math.min)(w / b.w, h / b.h);
        g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
        g.drawImage(p.canvas(), b.x, b.y, b.w, b.h, x + (w - b.w * k) / 2, y + (h - b.h * k) / 2, b.w * k, b.h * k); g.restore();
      }
      if (line) { g.fillStyle = set.ink; g.font = `500 ${size}px Inter, "Segoe UI", Arial, sans-serif`; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText([set.numbers ? i + 1 + '.' : '', set.names ? list[i].name : ''].join(' ').trim(), x, y + h + line * 0.55, w); }
    }
    await app.newPage(W, H, { name: 'Contact sheet', picture: c });
  }
});

// the part of a picture that isn't empty
function drawn(p) {
  let x0 = p.width, y0 = p.height, x1 = -1, y1 = -1;
  for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) if (p.data[(y * p.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
