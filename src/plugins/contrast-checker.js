/* Contrast Checker: can everybody read this? A panel that stays open while you choose colors. */
plugin({
  name: 'Contrast Checker',
  version: '1.0',
  author: 'Supreme',
  about: 'Shows whether text in the foreground color can be read on the background color, by the rules for accessible websites (WCAG), and finds the nearest color that works.',
  icon: 'contrast'
});

panel({
  name: 'Contrast Checker',
  height: 176,
  controls: {
    goal: { label: 'It should be good for', options: [['4.5', 'Normal text'], ['3', 'Large text and icons'], ['7', 'The strictest rule']], start: '4.5' },
    fix: {
      label: 'Find a color that works', icon: 'wand-sparkles', tip: 'Makes the foreground color lighter or darker until it is easy to read',
      async run(app, set) {
        const c = nearest(app.colors.fore, app.colors.back, +set.goal);
        if (!c) return app.say('No lighter or darker version of this color is easy to read here');
        await app.setColors({ fore: c });
      }
    },
    swap: { label: 'Swap the two', icon: 'arrow-left-right', run: (app) => app.setColors({ fore: app.colors.back, back: app.colors.fore }) }
  },
  draw(g, set, info) {
    const W = info.width, r = ratio(info.fore, info.back);
    g.fillStyle = info.back; g.fillRect(0, 0, W, 96);
    g.fillStyle = info.fore; g.textBaseline = 'middle';
    g.font = '600 34px Inter, "Segoe UI", Arial, sans-serif'; g.fillText('Aa', 14, 34);
    g.font = '13px Inter, "Segoe UI", Arial, sans-serif'; g.fillText('This is how normal text looks', 14, 72);
    g.textAlign = 'right'; g.font = '600 26px Inter, "Segoe UI", Arial, sans-serif'; g.fillText(r.toFixed(r < 10 ? 2 : 1) + ' : 1', W - 14, 34);

    g.textAlign = 'left'; g.fillStyle = '#17181c'; g.fillRect(0, 96, W, 80);
    [['Normal text', 4.5], ['Large text and icons', 3], ['The strictest rule', 7]].forEach(([name, need], i) => {
      const y = 112 + i * 24, good = r >= need;
      g.font = '12px Inter, "Segoe UI", Arial, sans-serif'; g.fillStyle = '#c9cbd3'; g.fillText(name, 14, y);
      g.fillStyle = good ? '#3fc77a' : '#ff6470'; g.textAlign = 'right'; g.font = '600 12px Inter, "Segoe UI", Arial, sans-serif'; g.fillText(good ? 'Good' : 'Too weak', W - 14, y); g.textAlign = 'left';
    });
  }
});

// how bright a color looks, and how far two colors are apart (WCAG 2.2)
function bright(c) { const [r, g, b] = rgb(c).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return r * 0.2126 + g * 0.7152 + b * 0.0722; }
function ratio(a, b) { const x = bright(a), y = bright(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
function nearest(fore, back, goal) {
  const [h, s, l] = toHsl(rgb(fore));
  for (let d = 0; d <= 100; d++) for (const q of [l - d, l + d]) { if (q < 0 || q > 100) continue; const c = hex(hsl(h, s, q)); if (ratio(c, back) >= goal) return c; }
  return null;
}
