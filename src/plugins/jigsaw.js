/* Jigsaw Puzzle: cuts the picture into puzzle pieces, on one layer or as pieces you can move. */
plugin({
  name: 'Jigsaw Puzzle',
  version: '1.0',
  author: 'Supreme',
  about: 'Turns the picture into a jigsaw puzzle. As a filter it draws the cuts, as a command it gives you every piece as its own layer, so you can pull them apart.',
  icon: 'puzzle'
});

const PIECES = {
  across: { label: 'Pieces across', min: 2, max: 30, start: 8 },
  down: { label: 'Pieces down', min: 2, max: 30, start: 6 },
  knob: { label: 'Size of the knobs', min: 40, max: 130, start: 95 },
  which: { label: 'Another cut', min: 1, max: 200, start: 2 }
};

filter({
  name: 'Jigsaw Puzzle',
  controls: Object.assign({}, PIECES, {
    deep: { label: 'Depth of the cuts', min: 0, max: 100, start: 55 },
    width: { label: 'Width of the cuts', min: 5, max: 100, start: 25 },
    missing: { label: 'Missing pieces', min: 0, max: 20, start: 0 }
  }),
  run(image, set, info) {
    const w = image.width, h = image.height, cut = cuts(w, h, set), c = image.canvas(), g = c.getContext('2d'), u = Math.min(w / set.across, h / set.down), k = set.deep / 100;
    const lines = () => { g.beginPath(); cut.all(g); };
    g.save(); g.globalCompositeOperation = 'source-atop'; g.lineJoin = g.lineCap = 'round';
    // light from the top left: a light line on one side of the cut, a dark one on the other
    for (const [dx, color] of [[-1, `rgba(0, 0, 0, ${0.5 * k})`], [1, `rgba(255, 255, 255, ${0.55 * k})`]]) {
      g.save(); g.translate(dx * u * 0.012, dx * u * 0.012); g.strokeStyle = color; g.lineWidth = u * 0.05 * (0.4 + set.width / 60); g.filter = `blur(${Math.max(0.3, u * 0.008).toFixed(2)}px)`; lines(); g.stroke(); g.restore();
    }
    g.strokeStyle = `rgba(20, 18, 24, ${0.35 + 0.6 * k})`; g.lineWidth = Math.max(0.6, u * 0.02 * set.width / 25); lines(); g.stroke();
    g.restore();
    const random = randomFrom(set.which + 50);
    for (let i = 0; i < set.missing; i++) {
      g.globalCompositeOperation = 'destination-out'; g.beginPath(); cut.piece(g, Math.floor(random() * set.across), Math.floor(random() * set.down)); g.fill();
    }
    return c;
  }
});

command({
  name: 'Cut into pieces',
  about: 'Every piece becomes a layer of its own in a new folder. Up to 150 pieces.',
  controls: Object.assign({}, PIECES, {
    apart: { label: 'Pull them apart', min: 0, max: 100, start: 12 },
    mess: { label: 'Mix them up', min: 0, max: 100, start: 0 }
  }),
  async run(app, set) {
    if (set.across * set.down > 150) throw new Error(`That would be ${set.across * set.down} layers. 150 pieces are the most`);
    const before = app.layers.filter((l) => l.visible && !l.locked && !l.folder), image = await app.picture(), w = image.width, h = image.height, whole = image.canvas(), cut = cuts(w, h, set), random = randomFrom(set.which + 9), pw = w / set.across, ph = h / set.down, made = [], pad = Math.max(pw, ph) * 0.42;
    for (let y = 0; y < set.down; y++) for (let x = 0; x < set.across; x++) {
      await app.progress(made.length / (set.across * set.down), 'Cutting');
      const x0 = Math.floor(x * pw - pad), y0 = Math.floor(y * ph - pad), c = newCanvas(pw + pad * 2, ph + pad * 2), g = c.getContext('2d');
      g.translate(-x0, -y0); g.beginPath(); cut.piece(g, x, y); g.clip(); g.drawImage(whole, 0, 0);
      const far = set.apart / 100, dx = (x + 0.5 - set.across / 2) * pw * far + (random() - 0.5) * w * set.mess / 130, dy = (y + 0.5 - set.down / 2) * ph * far + (random() - 0.5) * h * set.mess / 130;
      made.push(await app.addLayer(`Piece ${y * set.across + x + 1}`, c, { x: x0 + dx, y: y0 + dy }));
    }
    await app.folder('Puzzle', made);
    // the picture below would show through the gaps
    for (const l of before) await app.change(l, { visible: false });
    app.say(`${made.length} pieces, each on its own layer`);
  }
});

/* The cuts between the pieces. Every edge between two pieces is worked out once and used by both, once forwards and once backwards. */
function cuts(w, h, set) {
  const random = randomFrom(set.which), nx = set.across, ny = set.down, pw = w / nx, ph = h / ny, s = set.knob / 100;
  const edge = () => ({ side: random() < 0.5 ? 1 : -1, at: 0.5 + (random() - 0.5) * 0.16, a: (random() - 0.5) * 0.06, b: (random() - 0.5) * 0.06, r: s * (0.9 + random() * 0.2) });
  const across = Array.from({ length: ny + 1 }, () => Array.from({ length: nx }, edge)), down = Array.from({ length: ny }, () => Array.from({ length: nx + 1 }, edge));
  // a knob as five curves, from (0, 0) to (1, 0)
  const curve = (e) => { const k = e.side * e.r, m = e.at, t = 0.1 * e.r; return [[0.2, e.a, m + t * 0.2, e.b - 0.02 * k, m - t * 0.62, 0.075 * k], [m - t * 1.05, 0.13 * k, m - t * 1.25, 0.245 * k, m, 0.245 * k], [m + t * 1.25, 0.245 * k, m + t * 1.05, 0.13 * k, m + t * 0.62, 0.075 * k], [m - t * 0.2, e.a - 0.02 * k, 0.8, e.b, 1, 0]]; };
  const draw = (g, e, map, back) => {
    const l = curve(e), pts = [[0, 0]].concat(...l.map((q) => [[q[0], q[1]], [q[2], q[3]], [q[4], q[5]]])), p = back ? pts.slice().reverse() : pts;
    for (let i = 1; i < p.length; i += 3) g.bezierCurveTo(...map(p[i]), ...map(p[i + 1]), ...map(p[i + 2]));
  };
  const u = Math.min(pw, ph);
  const H = (x, y) => ([a, b]) => [(x + a) * pw, y * ph + b * u], V = (x, y) => ([a, b]) => [x * pw - b * u, (y + a) * ph];
  return {
    all(g) {
      for (let y = 1; y < ny; y++) for (let x = 0; x < nx; x++) { g.moveTo(x * pw, y * ph); draw(g, across[y][x], H(x, y)); }
      for (let y = 0; y < ny; y++) for (let x = 1; x < nx; x++) { g.moveTo(x * pw, y * ph); draw(g, down[y][x], V(x, y)); }
    },
    piece(g, x, y) {
      g.moveTo(x * pw, y * ph);
      if (y) draw(g, across[y][x], H(x, y)); else g.lineTo((x + 1) * pw, 0);
      if (x < nx - 1) draw(g, down[y][x + 1], V(x + 1, y)); else g.lineTo(w, (y + 1) * ph);
      if (y < ny - 1) draw(g, across[y + 1][x], H(x, y + 1), true); else g.lineTo(x * pw, h);
      if (x) draw(g, down[y][x], V(x, y), true); else g.lineTo(0, y * ph);
      g.closePath();
    }
  };
}
