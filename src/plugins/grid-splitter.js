/* Grid Splitter: cuts the picture into equal parts and saves them. The classic is three across for a profile page. */
plugin({
  name: 'Grid Splitter',
  version: '1.0',
  author: 'Supreme',
  about: 'Cuts the picture into equal parts for a profile grid, a swipe post or a poster on several sheets of paper, and saves them all in one ZIP file.',
  icon: 'grid-3x3'
});

command({
  name: 'Split into a grid',
  about: 'The parts are numbered from left to right and from top to bottom.',
  controls: {
    across: { label: 'Across', min: 1, max: 12, start: 3 },
    down: { label: 'Down', min: 1, max: 12, start: 3 },
    shape: { label: 'Every part is', options: [['any', 'As it comes'], ['1', 'Square'], ['0.8', 'Portrait 4:5'], ['0.75', 'Portrait 3:4']], start: 'any' },
    gap: { label: 'Leave out between them', min: 0, max: 200, start: 0, tip: 'In pixels. Hides what lies behind the gaps on the screen' },
    order: { label: 'Number them', options: [['first', 'First part first'], ['last', 'Last part first (for posting)']], start: 'first' },
    kind: { label: 'Save as', options: [['png', 'PNG'], ['jpg', 'JPEG'], ['webp', 'WebP']], start: 'png' }
  },
  async run(app, set) {
    const whole = (await app.picture()).canvas(), nx = set.across, ny = set.down;
    // the largest grid of this shape that fits into the picture
    let w = (whole.width - set.gap * (nx - 1)) / nx, h = (whole.height - set.gap * (ny - 1)) / ny;
    if (set.shape !== 'any') { const f = +set.shape; if (w / h > f) w = h * f; else h = w / f; }
    w = Math.floor(w); h = Math.floor(h);
    if (w < 1 || h < 1) throw new Error('The picture is too small for that many parts');
    const x0 = Math.round((whole.width - w * nx - set.gap * (nx - 1)) / 2), y0 = Math.round((whole.height - h * ny - set.gap * (ny - 1)) / 2), files = [];
    for (let i = 0; i < nx * ny; i++) {
      await app.progress(i / (nx * ny), `Part ${i + 1} of ${nx * ny}`);
      const c = newCanvas(w, h);
      c.getContext('2d').drawImage(whole, x0 + (i % nx) * (w + set.gap), y0 + Math.floor(i / nx) * (h + set.gap), w, h, 0, 0, w, h);
      const n = set.order === 'last' ? nx * ny - i : i + 1;
      files.push({ name: String(n).padStart(2, '0') + '.' + set.kind, data: await encode(c, set.kind) });
    }
    files.sort((a, b) => (a.name < b.name ? -1 : 1));
    await app.saveAll(files, `${app.page.name} grid`);
    app.say(`${files.length} parts of ${w} × ${h} pixels saved`);
  }
});

command({
  name: 'Show the grid as guides',
  about: 'Draws the lines on a layer of its own, so you see what ends up where.',
  controls: { across: { label: 'Across', min: 1, max: 12, start: 3 }, down: { label: 'Down', min: 1, max: 12, start: 3 }, color: { label: 'Color', color: '#ff3b7f' } },
  async run(app, set) {
    const { width: W, height: H } = app.page, c = newCanvas(W, H), g = c.getContext('2d');
    g.strokeStyle = set.color; g.lineWidth = Math.max(1, Math.min(W, H) / 400);
    g.beginPath();
    for (let i = 1; i < set.across; i++) { g.moveTo(W * i / set.across, 0); g.lineTo(W * i / set.across, H); }
    for (let i = 1; i < set.down; i++) { g.moveTo(0, H * i / set.down); g.lineTo(W, H * i / set.down); }
    g.stroke();
    await app.addLayer('Grid', c);
  }
});
