/* Maze: a new maze every time, square or round, with the way out if you want it. */
plugin({
  name: 'Maze Maker',
  version: '1.0',
  author: 'Supreme',
  about: 'A new maze every time you change the number: square or round, easy or hard, with the solution on demand. Good for activity pages.',
  icon: 'route'
});

generator({
  name: 'Maze',
  size: { width: 1000, height: 1000 },
  controls: {
    form: { label: 'Form', options: [['square', 'Square'], ['round', 'Round']], start: 'square' },
    size: { label: 'Ways across', min: 5, max: 80, start: 22 },
    which: { label: 'Which maze', min: 1, max: 999, start: 1, tip: 'Every number is another maze' },
    twist: { label: 'Dead ends', options: [['long', 'Few and long'], ['short', 'Many and short']], start: 'long' },
    wall: { label: 'Thickness', min: 5, max: 60, start: 16 },
    ink: { label: 'Walls', color: '#1d2230' },
    paper: { label: 'Background', color: '#ffffff' },
    clear: { label: 'No background', on: false },
    solve: { label: 'Show the way out', on: false },
    path: { label: 'Color of the way', color: '#ff5a5f', when: { solve: 'true' } }
  },
  draw(g, set, info) {
    if (!set.clear) { g.fillStyle = set.paper; g.fillRect(0, 0, info.width, info.height); }
    g.strokeStyle = set.ink; g.lineCap = 'round'; g.lineJoin = 'round';
    (set.form === 'round' ? round : square)(g, set, info);
  }
});

/* Carving: start somewhere, walk to a neighbor nobody has been to, and take the wall away. In a dead end go back.
   “cells” is how many places there are, next(i) lists the neighbors of a place. The answer: which places are joined. */
function carve(cells, next, random, long) {
  const open = Array.from({ length: cells }, () => new Set()), seen = new Uint8Array(cells), way = [0];
  seen[0] = 1;
  while (way.length) {
    const k = long || random() < 0.55 ? way.length - 1 : Math.floor(random() * way.length), i = way[k];
    const free = next(i).filter((j) => !seen[j]);
    if (!free.length) { way.splice(k, 1); continue; }
    const j = free[Math.floor(random() * free.length)];
    open[i].add(j); open[j].add(i); seen[j] = 1; way.push(j);
  }
  return open;
}
// the way from one place to another
function route(open, from, to) {
  const back = new Map([[from, null]]), line = [from];
  while (line.length) {
    const i = line.shift();
    if (i === to) break;
    for (const j of open[i]) if (!back.has(j)) { back.set(j, i); line.push(j); }
  }
  const way = [];
  for (let i = to; i != null; i = back.get(i)) way.push(i);
  return way.reverse();
}

function square(g, set, info) {
  const random = randomFrom(set.which), n = set.size, side = Math.min(info.width, info.height) * 0.9;
  const cols = info.width >= info.height ? Math.round(n * info.width / info.height) : n, rows = info.width >= info.height ? n : Math.round(n * info.height / info.width);
  const c = Math.min(info.width * 0.92 / cols, info.height * 0.92 / rows), x0 = (info.width - c * cols) / 2, y0 = (info.height - c * rows) / 2;
  const next = (i) => { const x = i % cols, y = Math.floor(i / cols), l = []; if (x) l.push(i - 1); if (x < cols - 1) l.push(i + 1); if (y) l.push(i - cols); if (y < rows - 1) l.push(i + cols); return l; };
  const open = carve(cols * rows, next, random, set.twist === 'long');
  if (set.solve) {
    g.save(); g.strokeStyle = set.path; g.lineWidth = c * 0.36; g.beginPath();
    g.moveTo(x0 + c / 2, y0 - c * 0.3);
    for (const i of route(open, 0, cols * rows - 1)) g.lineTo(x0 + (i % cols + 0.5) * c, y0 + (Math.floor(i / cols) + 0.5) * c);
    g.lineTo(x0 + (cols - 0.5) * c, y0 + rows * c + c * 0.3); g.stroke(); g.restore();
  }
  g.lineWidth = c * set.wall / 100; g.beginPath();
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const i = y * cols + x, X = x0 + x * c, Y = y0 + y * c;
    // the way in is at the top left, the way out at the bottom right
    if (y === 0 && x > 0) { g.moveTo(X, Y); g.lineTo(X + c, Y); }
    if (x === 0) { g.moveTo(X, Y); g.lineTo(X, Y + c); }
    if (x === cols - 1 || !open[i].has(i + 1)) { g.moveTo(X + c, Y); g.lineTo(X + c, Y + c); }
    if (y === rows - 1 ? x < cols - 1 : !open[i].has(i + cols)) { g.moveTo(X, Y + c); g.lineTo(X + c, Y + c); }
  }
  g.stroke();
}

function round(g, set, info) {
  const random = randomFrom(set.which), rings = Math.max(3, Math.round(set.size / 2)), R = Math.min(info.width, info.height) * 0.46, c = R / (rings + 0.5), X = info.width / 2, Y = info.height / 2;
  // outer rings have room for more places: their number doubles when they get too wide
  const count = [1], first = [0];
  for (let r = 1; r <= rings; r++) { const last = count[r - 1], w = 2 * Math.PI * r / last; count.push(r === 1 ? 6 : last * (w > 1.9 ? 2 : 1)); first.push(first[r - 1] + last); }
  const ring = [], place = [];
  count.forEach((n, r) => { for (let k = 0; k < n; k++) { ring.push(r); place.push(k); } });
  const at = (r, k) => first[r] + ((k % count[r]) + count[r]) % count[r];
  const next = (i) => {
    const r = ring[i], k = place[i], l = [];
    if (r) { l.push(at(r, k - 1), at(r, k + 1)); l.push(r === 1 ? 0 : at(r - 1, Math.floor(k * count[r - 1] / count[r]))); }
    if (r < rings) { const f = count[r + 1] / count[r]; for (let q = 0; q < f; q++) l.push(at(r + 1, k * f + q)); }
    return l.filter((j) => j !== i);
  };
  const open = carve(ring.length, next, random, set.twist === 'long'), rad = (r) => (r + 0.5) * c, turn = (r, k) => k / count[r] * Math.PI * 2 - Math.PI / 2;
  const out = at(rings, 0);
  if (set.solve) {
    g.save(); g.strokeStyle = set.path; g.lineWidth = c * 0.34; g.beginPath(); g.moveTo(X, Y);
    const way = route(open, 0, out);
    way.forEach((i, n) => {
      if (!n) return;
      const r = ring[i], a = turn(r, place[i] + 0.5), p = way[n - 1], R1 = r * c, b = ring[p] ? turn(ring[p], place[p] + 0.5) : a;
      if (ring[p] === r) { let d = a - b; d = Math.atan2(Math.sin(d), Math.cos(d)); g.arc(X, Y, R1, b, b + d, d < 0); } else {
        // go around on the inner ring until the opening is reached, then outwards or inwards
        let d = a - b; d = Math.atan2(Math.sin(d), Math.cos(d));
        if (r > ring[p]) { if (ring[p]) g.arc(X, Y, ring[p] * c, b, b + d, d < 0); g.lineTo(X + Math.cos(a) * R1, Y + Math.sin(a) * R1); } else { g.lineTo(X + Math.cos(b) * R1, Y + Math.sin(b) * R1); if (R1) g.arc(X, Y, R1, b, b + d, d < 0); }
      }
    });
    const a = turn(rings, 0.5); g.lineTo(X + Math.cos(a) * (R + c * 0.4), Y + Math.sin(a) * (R + c * 0.4)); g.stroke(); g.restore();
  }
  g.lineWidth = c * set.wall / 100; g.beginPath();
  ring.forEach((r, i) => {
    const k = place[i], a = turn(r, k), b = turn(r, k + 1), arc = (q, s, e) => { g.moveTo(X + Math.cos(s) * q, Y + Math.sin(s) * q); g.arc(X, Y, q, s, e); };
    if (r) {
      if (count[r] > 1 && !open[i].has(at(r, k - 1))) { g.moveTo(X + Math.cos(a) * rad(r - 1), Y + Math.sin(a) * rad(r - 1)); g.lineTo(X + Math.cos(a) * rad(r), Y + Math.sin(a) * rad(r)); }
      const inner = r === 1 ? 0 : at(r - 1, Math.floor(k * count[r - 1] / count[r]));
      if (!open[i].has(inner)) arc(rad(r - 1), a, b);
    }
    if (r === rings && i !== out) arc(rad(r), a, b);
  });
  g.stroke();
}
