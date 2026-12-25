/* Web Pen: a pen that spins a web between the places where the line comes close to itself.
   The idea is as old as “Harmony” by Ricardo Cabello (Mr.doob), 2010. This is written from scratch. */
plugin({
  name: 'Web Pen',
  version: '1.0',
  author: 'Supreme',
  about: 'Three pens that join your line with what you drew nearby: a fine web, long fur and shading. Scribble loosely and it looks like a sketch by a master.',
  icon: 'waypoints'
});

tool({
  name: 'Web Pen',
  icon: 'waypoints',
  about: 'Draw loosely and go over the same places again: lines that come close to each other are joined.',
  reach: 260,
  controls: {
    kind: { label: 'Kind', options: [['web', 'Web'], ['fur', 'Fur'], ['shade', 'Shading']], start: 'web' },
    near: { label: 'Reach', min: 10, max: 250, start: 70 },
    dense: { label: 'Density', min: 5, max: 100, start: 45 },
    strong: { label: 'Strength', min: 2, max: 100, start: 22 }
  },
  start(g, stroke) { stroke.memory = []; },
  draw(g, from, to, stroke, set) {
    const near = set.near * (0.5 + stroke.size / 40), p = stroke.memory;
    g.lineWidth = Math.max(0.5, stroke.size / 22);
    if (set.kind !== 'shade') { g.globalAlpha = Math.min(1, set.strong / 100 * 2.4); g.beginPath(); g.moveTo(from.x, from.y); g.lineTo(to.x, to.y); g.stroke(); }
    g.globalAlpha = set.strong / 100 * to.pressure;
    g.beginPath();
    for (const q of p) {
      const dx = q.x - to.x, dy = q.y - to.y, d = Math.hypot(dx, dy);
      if (d > near || stroke.random() > set.dense / 100 * (1 - d / near)) continue;
      if (set.kind === 'fur') { g.moveTo(to.x + dx * 0.5, to.y + dy * 0.5); g.lineTo(to.x - dx * 0.5, to.y - dy * 0.5); }
      else { const k = set.kind === 'web' ? 0.3 : 0; g.moveTo(to.x + dx * k, to.y + dy * k); g.lineTo(q.x - dx * k, q.y - dy * k); }
    }
    g.stroke();
    p.push({ x: to.x, y: to.y });
    if (p.length > 2500) p.splice(0, 500);
  }
});
