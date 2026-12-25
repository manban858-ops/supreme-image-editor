/* String Art: one thread, wound around nails, until it looks like the picture.
   The computer always takes the thread to the nail where the line covers the most of what is still too light. */
plugin({
  name: 'String Art',
  version: '1.0',
  author: 'Supreme',
  about: 'Rebuilds a picture from one long thread around nails, like the art on the wall. Works best with a face or a clear shape. You can save the list of nails and make it for real.',
  icon: 'orbit'
});

const CONTROLS = {
  nails: { label: 'Nails', min: 60, max: 400, start: 220 },
  lines: { label: 'Lines', min: 200, max: 6000, start: 2600, step: 50 },
  dark: { label: 'Thread strength', min: 5, max: 60, start: 22 },
  contrast: { label: 'Contrast', min: 0, max: 100, start: 45 },
  form: { label: 'Frame', options: [['round', 'Round'], ['square', 'Square']], start: 'round' },
  invert: { label: 'Light thread on dark', on: false }
};

filter({
  name: 'String Art',
  preview: 700,
  controls: Object.assign({}, CONTROLS, {
    thread: { label: 'Thread', color: '#111111' },
    board: { label: 'Board', color: '#f3efe6' }
  }),
  run(image, set, info) {
    // the board is the middle square of the picture
    const w = image.width, h = image.height, side = Math.min(w, h), x0 = (w - side) / 2, y0 = (h - side) / 2;
    const { points, way } = wind(image.crop(x0, y0, side, side), set, info.progress), at = (n) => [x0 + points[n][0] * side, y0 + points[n][1] * side];
    const c = newCanvas(w, h), g = c.getContext('2d'), k = side / 1000;
    g.fillStyle = set.board; g.fillRect(0, 0, w, h);
    g.strokeStyle = set.thread; g.globalAlpha = Math.min(1, set.dark / 100 * 1.15); g.lineWidth = Math.max(0.35, k * 0.9);
    for (let i = 1; i < way.length; i++) { g.beginPath(); g.moveTo(...at(way[i - 1])); g.lineTo(...at(way[i])); g.stroke(); }
    g.globalAlpha = 1; g.fillStyle = set.thread;
    points.forEach((p, i) => { g.beginPath(); g.arc(...at(i), Math.max(0.8, k * 2.4), 0, 7); g.fill(); });
    return c;
  }
});

command({
  name: 'Save the list of nails',
  about: 'Writes down the order in which the thread goes around the nails, so you can build it for real. Nail 1 is at the top, and they are counted clockwise.',
  controls: CONTROLS,
  async run(app, set) {
    const p = await app.picture(), side = Math.min(p.width, p.height);
    const { way } = wind(p.crop((p.width - side) / 2, (p.height - side) / 2, side, side), set, (f) => app.progress(f, 'Winding the thread'));
    const list = way.map((n) => n + 1), rows = [];
    for (let i = 0; i < list.length; i += 20) rows.push(String(i + 1).padStart(5) + ':  ' + list.slice(i, i + 20).join('  '));
    await app.save('string-art.txt', `Nails: ${set.nails}, ${set.form}\nLines: ${list.length - 1}\nNail 1 is at the top. Count clockwise.\n\n` + rows.join('\n'));
  }
});

function wind(image, set, progress) {
  const n = 300, small = image.resize(n, n), want = new Float32Array(n * n), f = 1 + set.contrast / 100 * 2;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const p = small.get(x, y), v = mix(255, p[0] * 0.299 + p[1] * 0.587 + p[2] * 0.114, p[3] / 255), q = clamp((v - 128) * f + 128, 0, 255);
    want[y * n + x] = set.invert ? q : 255 - q;           // how much thread this place still needs
  }
  // where the nails are, as shares of the width and height
  const points = [];
  for (let i = 0; i < set.nails; i++) {
    const t = i / set.nails;
    if (set.form === 'round') { points.push([0.5 + Math.sin(t * Math.PI * 2) * 0.49, 0.5 - Math.cos(t * Math.PI * 2) * 0.49]); continue; }
    // around the four sides, beginning in the middle of the top
    const s = (t * 4 + 0.5) % 4, a = 0.01 + (s % 1) * 0.98;
    points.push([[a, 0.01], [0.99, a], [1 - a, 0.99], [0.01, 1 - a]][Math.floor(s)]);
  }
  const cost = 255 * set.dark / 100 * 0.62, way = [0], used = new Map();
  let at = 0;
  for (let k = 0; k < set.lines; k++) {
    if (k % 40 === 0) progress(k / set.lines);
    let best = -1, most = 4;
    for (let j = 0; j < set.nails; j++) {
      const far = Math.min(Math.abs(j - at), set.nails - Math.abs(j - at));
      if (far < set.nails * 0.06 || way[way.length - 2] === j) continue;
      const s = need(at, j) - (used.get(at * 1000 + j) || 0) * 25;
      if (s > most) { most = s; best = j; }
    }
    if (best < 0) break;                                   // nothing is left that a line would make better
    lay(at, best); used.set(at * 1000 + best, (used.get(at * 1000 + best) || 0) + 1); used.set(best * 1000 + at, used.get(at * 1000 + best));
    way.push(best); at = best;
  }
  return { points, way };

  function walk(i, j, f) {
    const a = points[i], b = points[j], x0 = a[0] * n, y0 = a[1] * n, dx = b[0] * n - x0, dy = b[1] * n - y0, steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
    for (let s = 0; s <= steps; s++) { const x = x0 + dx * s / steps | 0, y = y0 + dy * s / steps | 0; f(y * n + x, steps); }
    return steps;
  }
  function need(i, j) { let s = 0; const l = walk(i, j, (k) => { s += want[k]; }); return s / (l + 1); }
  function lay(i, j) { walk(i, j, (k) => { want[k] = Math.max(-60, want[k] - cost); }); }
}
