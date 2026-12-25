/* Chart Maker: columns, bars, lines, areas, pies and rings from a few typed numbers. */
plugin({
  name: 'Chart Maker',
  version: '1.0',
  author: 'Supreme',
  about: 'Type a list like “Apples 12” and get a clean chart: columns, bars, a line, an area, a pie or a ring. Change the numbers later and it draws itself again.',
  icon: 'chart-column'
});

const PALETTES = {
  bright: ['#4c7dff', '#ff7a59', '#2fbf8f', '#f7b731', '#9b6bff', '#ff5c93', '#27b5d9', '#8bc34a'],
  calm: ['#4e79a7', '#f28e2b', '#59a14f', '#e15759', '#76b7b2', '#edc948', '#b07aa1', '#9c755f'],
  sunset: ['#ff4e50', '#fc7d49', '#fbab42', '#f9d423', '#b5c74e', '#6fae6a', '#3b8f7e', '#2f6f7f'],
  ocean: ['#03396c', '#005b96', '#2b84c4', '#5ba4d6', '#8cc3e6', '#46b5a6', '#7fd1b9', '#b8e6cf']
};

generator({
  name: 'Chart',
  size: { width: 1200, height: 800 },
  controls: {
    kind: { label: 'Chart', options: [['columns', 'Columns'], ['bars', 'Bars'], ['line', 'Line'], ['area', 'Area'], ['pie', 'Pie'], ['ring', 'Ring']], start: 'columns' },
    data: { label: 'Name and number, one per line', text: 'Monday 12\nTuesday 19\nWednesday 9\nThursday 24\nFriday 31\nSaturday 27', lines: 8 },
    title: { label: 'Title', text: 'Visitors this week' },
    colors: { label: 'Colors', options: [['bright', 'Bright'], ['calm', 'Calm'], ['sunset', 'Sunset'], ['ocean', 'Ocean'], ['one', 'One color']], start: 'bright' },
    one: { label: 'Color', color: '#4c7dff', when: { colors: 'one' } },
    values: { label: 'Show the numbers', on: true },
    grid: { label: 'Lines behind it', on: true, when: { kind: ['columns', 'bars', 'line', 'area'] } },
    ink: { label: 'Text color', color: '#23262f' },
    paper: { label: 'Background', color: '#ffffff' },
    clear: { label: 'No background', on: false },
    text: { label: 'Text size', min: 50, max: 200, start: 100 }
  },
  draw(g, set, info) {
    const W = info.width, H = info.height, u = Math.min(W, H) / 100, fs = u * 3.3 * set.text / 100;
    const rows = read(set.data);
    if (!rows.length) throw new Error('Type a name and a number, for example: Apples 12');
    const color = (i) => (set.colors === 'one' ? set.one : PALETTES[set.colors][i % 8]);
    const font = (size, bold) => { g.font = `${bold ? '600 ' : ''}${size}px Inter, "Segoe UI", Arial, sans-serif`; };
    if (!set.clear) { g.fillStyle = set.paper; g.fillRect(0, 0, W, H); }

    let top = u * 6;
    if (set.title) {
      g.fillStyle = set.ink; font(fs * 1.7, true); g.textAlign = 'left'; g.textBaseline = 'top';
      g.fillText(set.title, u * 7, top, W - u * 14);
      top += fs * 2.7;
    }
    if (set.kind === 'pie' || set.kind === 'ring') return round(g, set, rows, color, font, { x: u * 7, y: top, w: W - u * 14, h: H - top - u * 7 }, fs);

    const most = Math.max(0, ...rows.map((r) => r.v)), least = Math.min(0, ...rows.map((r) => r.v)), step = niceStep((most - least) || 1, 5);
    const hi = Math.ceil(most / step) * step || step, lo = Math.floor(least / step) * step;
    const flat = set.kind === 'bars', ticks = [];
    for (let v = lo; v <= hi + step / 1e6; v += step) ticks.push(Math.abs(v) < step / 1e6 ? 0 : v);
    font(fs);
    const names = Math.max(...rows.map((r) => g.measureText(r.name).width)), numbers = Math.max(...ticks.map((v) => g.measureText(say(v, step)).width));
    // names that don't fit next to each other are written at an angle and need more room below
    const first = u * 7 + numbers + fs * 0.8, across = W - u * 7 - first, slant = !flat && names > across / rows.length * 0.94, long = Math.min(names, W * 0.2);
    const left = slant ? Math.max(first, u * 3 + long * 0.88 - across / rows.length / 2) : first;
    const box = flat ? { x: u * 7 + Math.min(names, W * 0.3) + fs * 0.8, y: top, r: W - u * 9, b: H - u * 7 - fs * 1.8 } : { x: left, y: top + (set.values ? fs : 0), r: W - u * 7, b: H - (slant ? u * 3 + fs * 1.6 + long * 0.48 : u * 7 + fs * 1.9) };
    const at = (v) => (flat ? box.x + (v - lo) / (hi - lo) * (box.r - box.x) : box.b - (v - lo) / (hi - lo) * (box.b - box.y));

    // the scale
    g.lineWidth = Math.max(1 / info.scale, u * 0.14);
    for (const v of ticks) {
      g.globalAlpha = v === 0 ? 0.55 : 0.14; g.strokeStyle = set.ink;
      if (set.grid || v === 0) { g.beginPath(); if (flat) { g.moveTo(at(v), box.y); g.lineTo(at(v), box.b); } else { g.moveTo(box.x, at(v)); g.lineTo(box.r, at(v)); } g.stroke(); }
      g.globalAlpha = 0.65; g.fillStyle = set.ink; g.textAlign = flat ? 'center' : 'right'; g.textBaseline = flat ? 'top' : 'middle';
      if (flat) g.fillText(say(v, step), at(v), box.b + fs * 0.6); else g.fillText(say(v, step), box.x - fs * 0.7, at(v));
    }
    g.globalAlpha = 1;

    const n = rows.length, cell = (flat ? box.b - box.y : box.r - box.x) / n;
    const mid = (i) => (flat ? box.y : box.x) + cell * (i + 0.5);
    if (set.kind === 'line' || set.kind === 'area') {
      const p = rows.map((r, i) => [mid(i), at(r.v)]), c = color(0);
      const path = () => { g.beginPath(); p.forEach(([x, y], i) => { if (!i) return g.moveTo(x, y); const [a, b] = p[i - 1], k = (x - a) / 2.6; g.bezierCurveTo(a + k, b, x - k, y, x, y); }); };
      if (set.kind === 'area') {
        const f = g.createLinearGradient(0, box.y, 0, box.b); f.addColorStop(0, c + 'aa'); f.addColorStop(1, c + '10');
        path(); g.lineTo(p[n - 1][0], at(0)); g.lineTo(p[0][0], at(0)); g.closePath(); g.fillStyle = f; g.fill();
      }
      path(); g.strokeStyle = c; g.lineWidth = u * 0.75; g.lineJoin = g.lineCap = 'round'; g.stroke();
      for (const [x, y] of p) { g.beginPath(); g.arc(x, y, u * 1.05, 0, 7); g.fillStyle = set.clear ? '#ffffff' : set.paper; g.fill(); g.lineWidth = u * 0.6; g.stroke(); }
    } else {
      rows.forEach((r, i) => {
        const w = Math.min(cell * 0.66, u * 16), a = at(0), b = at(r.v), m = mid(i);
        g.fillStyle = color(set.colors === 'one' ? 0 : i);
        if (flat) g.fillRect(Math.min(a, b), m - w / 2, Math.abs(b - a), w); else g.fillRect(m - w / 2, Math.min(a, b), w, Math.abs(b - a));
      });
    }
    // names and numbers
    g.fillStyle = set.ink; font(fs);
    rows.forEach((r, i) => {
      if (flat) {
        g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(r.name, box.x - fs * 0.8, mid(i), W * 0.3);
        if (set.values) { font(fs, true); g.textAlign = 'left'; g.fillText(say(r.v), at(Math.max(0, r.v)) + fs * 0.5, mid(i)); font(fs); }
      } else {
        g.save(); g.translate(mid(i), box.b + fs * 0.6); g.textBaseline = 'top';
        if (slant) { g.rotate(-0.5); g.textAlign = 'right'; g.fillText(r.name, fs * 0.5, 0, long); } else { g.textAlign = 'center'; g.fillText(r.name, 0, 0); }
        g.restore();
        if (set.values) { font(fs, true); g.textAlign = 'center'; g.textBaseline = 'bottom'; g.fillText(say(r.v), mid(i), at(Math.max(0, r.v)) - fs * (set.kind === 'line' || set.kind === 'area' ? 0.75 : 0.3)); font(fs); }
      }
    });
  }
});

// a pie or a ring with a list of names next to it
function round(g, set, rows, color, font, box, fs) {
  const parts = rows.filter((r) => r.v > 0), sum = parts.reduce((s, r) => s + r.v, 0);
  if (!sum) throw new Error('A pie needs at least one number above 0');
  const one = set.colors === 'one', tint = (i) => (one ? shade(set.one, i / Math.max(1, parts.length)) : color(i));
  const R = Math.min(box.h, box.w * 0.56) / 2, x = box.x + R, y = box.y + box.h / 2;
  let a = -Math.PI / 2;
  parts.forEach((r, i) => {
    const b = a + r.v / sum * Math.PI * 2;
    g.beginPath();
    if (set.kind === 'ring') { g.arc(x, y, R, a, b); g.arc(x, y, R * 0.6, b, a, true); } else { g.moveTo(x, y); g.arc(x, y, R, a, b); }
    g.closePath(); g.fillStyle = tint(i); g.fill();
    if (parts.length > 1) { g.strokeStyle = set.clear ? '#ffffff' : set.paper; g.lineWidth = R * 0.018; g.stroke(); }
    const share = r.v / sum, m = (a + b) / 2, far = set.kind === 'ring' ? 0.8 : 0.66;
    if (set.values && share > 0.05) {
      g.fillStyle = light(tint(i)) > 150 ? '#1b1d24' : '#ffffff'; font(fs, true); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(Math.round(share * 100) + ' %', x + Math.cos(m) * R * far, y + Math.sin(m) * R * far);
    }
    a = b;
  });
  const line = Math.min(fs * 1.9, box.h / parts.length), lx = x + R + fs * 2;
  parts.forEach((r, i) => {
    const ly = y + (i - (parts.length - 1) / 2) * line;
    g.fillStyle = tint(i); g.fillRect(lx, ly - fs * 0.42, fs * 0.84, fs * 0.84);
    g.fillStyle = set.ink; font(fs); g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(r.name + (set.values ? '  ' + say(r.v) : ''), lx + fs * 1.4, ly, box.x + box.w - lx - fs * 1.4);
  });
}

// “Apples 12”, “Apples: 12.5” or “Apples, 12”
function read(text) {
  return String(text).split('\n').map((l) => /^\s*(.*?)[\s:,;=]*(-?\d+(?:[.,]\d+)?)\s*%?\s*$/.exec(l)).filter(Boolean).slice(0, 60).map((m) => ({ name: m[1].trim(), v: parseFloat(m[2].replace(',', '.')) }));
}
function niceStep(span, count) {
  const rough = span / count, p = 10 ** Math.floor(Math.log10(rough)), f = rough / p;
  return (f > 5 ? 10 : f > 2.5 ? 5 : f > 2 ? 2.5 : f > 1 ? 2 : 1) * p;
}
function say(v, step) {
  // the scale shows as many digits as its steps need, a value as many as were typed (two at most)
  const digits = (x) => { const m = /\.(\d+)/.exec(String(+x.toFixed(6))); return m ? m[1].length : 0; };
  const n = step == null ? Math.min(2, digits(v)) : digits(step);
  return v.toLocaleString(undefined, { minimumFractionDigits: n, maximumFractionDigits: n });
}
function light(c) { const [r, g, b] = rgb(c); return r * 0.299 + g * 0.587 + b * 0.114; }
function shade(c, t) { const [h, s, l] = toHsl(rgb(c)); return hex(hsl(h, s, mix(l, 88, t))); }
