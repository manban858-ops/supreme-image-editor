/* Color Harmonies: colors that go well with the one you have chosen. */
plugin({
  name: 'Color Harmonies',
  version: '1.0',
  author: 'Supreme',
  about: 'A panel with a color wheel that finds colors to go with the foreground color: opposite, neighbors, triads and more. Click one to paint with it.',
  icon: 'palette'
});

const RULES = {
  opposite: ['Opposite', [0, 180]], split: ['Split opposite', [0, 150, 210]], neighbors: ['Neighbors', [0, -30, 30, -60, 60]], triad: ['Triad', [0, 120, 240]], square: ['Square', [0, 90, 180, 270]], double: ['Two pairs', [0, 60, 180, 240]], shades: ['Shades', [0]]
};

panel({
  name: 'Color Harmonies',
  height: 236,
  controls: {
    rule: { label: 'Rule', options: Object.entries(RULES).map(([k, v]) => [k, v[0]]), start: 'triad' },
    save: { label: 'As a layer', icon: 'layers', run: (app, set) => app.addLayer('Palette', chart(colors(app.colors.fore, set.rule).flat(), app.page), {}) }
  },
  draw(g, set, info) {
    const W = info.width, cx = W / 2, cy = 74, R = 64, [h, s] = toHsl(rgb(info.fore));
    // the wheel
    const wheel = g.createConicGradient(-Math.PI / 2, cx, cy);
    for (let i = 0; i <= 12; i++) wheel.addColorStop(i / 12, `hsl(${i * 30}, 85%, 56%)`);
    g.fillStyle = wheel; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.arc(cx, cy, R * 0.68, 7, 0, true); g.fill('evenodd');
    const p = RULES[set.rule][1].map((d) => { const a = (h + d - 90) * Math.PI / 180; return [cx + Math.cos(a) * R * 0.84, cy + Math.sin(a) * R * 0.84]; });
    g.strokeStyle = 'rgba(255, 255, 255, 0.55)'; g.lineWidth = 1.2; g.beginPath(); p.forEach((q) => g.lineTo(...q)); g.closePath(); g.stroke();
    p.forEach((q, i) => { g.beginPath(); g.arc(q[0], q[1], i ? 5 : 7, 0, 7); g.fillStyle = '#ffffff'; g.fill(); g.strokeStyle = '#17181c'; g.lineWidth = 2; g.stroke(); });
    g.beginPath(); g.arc(cx, cy, R * 0.42, 0, 7); g.fillStyle = info.fore; g.fill();
    // the colors
    fields(info.fore, set.rule, W).forEach((f) => { g.fillStyle = f.color; g.fillRect(f.x, f.y, f.w, f.h); });
  },
  async click(at, app, set) {
    const hit = fields(app.colors.fore, set.rule, at.width).find((f) => at.x >= f.x && at.x < f.x + f.w && at.y >= f.y && at.y < f.y + f.h);
    if (hit) return app.setColors(at.alt ? { back: hit.color } : { fore: hit.color });
    // a click on the wheel turns the color
    const dx = at.x - at.width / 2, dy = at.y - 74, far = Math.hypot(dx, dy);
    if (far > 66 || far < 40) return;
    const [, s, l] = toHsl(rgb(app.colors.fore));
    await app.setColors({ fore: hex(hsl(Math.atan2(dy, dx) * 180 / Math.PI + 90, Math.max(s, 45), clamp(l, 25, 75))) });
  }
});

// one column for every color of the rule, from light to dark
function colors(fore, rule) {
  const [h, s, l] = toHsl(rgb(fore));
  if (rule === 'shades') return [92, 78, 64, 50, 36, 22].map((q) => [hex(hsl(h, s, q)), hex(hsl(h, s * 0.6, q)), hex(hsl(h, s * 0.3, q))]);
  return RULES[rule][1].map((d) => [hex(hsl(h + d, s, Math.min(94, l + 22))), hex(hsl(h + d, s, l)), hex(hsl(h + d, s, Math.max(8, l - 22)))]);
}
function fields(fore, rule, W) {
  const c = colors(fore, rule), w = W / c.length, out = [];
  c.forEach((col, i) => col.forEach((color, j) => out.push({ color, x: Math.round(i * w), y: 152 + j * 28, w: Math.round((i + 1) * w) - Math.round(i * w), h: 28 })));
  return out;
}
function chart(list, page) {
  const c = newCanvas(page.width, page.height), g = c.getContext('2d'), w = page.width / list.length;
  list.forEach((color, i) => { g.fillStyle = color; g.fillRect(Math.round(i * w), page.height * 0.8, Math.ceil(w), page.height * 0.2); });
  return c;
}
