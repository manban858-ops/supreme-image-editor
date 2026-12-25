/* App Icons: one picture, all the sizes that websites and app stores ask for. */
plugin({
  name: 'App Icons',
  version: '1.0',
  author: 'Supreme',
  about: 'Saves your picture in every size a website or an app needs: favicon.ico, Apple, Android and store icons, with the lines of HTML to paste. All in one ZIP file.',
  icon: 'smartphone'
});

command({
  name: 'Save app icons',
  about: 'The middle square of the picture is used. A picture of 1024 × 1024 pixels or more works best.',
  controls: {
    web: { label: 'Website (favicon and home screen)', on: true },
    ios: { label: 'iPhone and iPad', on: true },
    android: { label: 'Android', on: true },
    windows: { label: 'Windows (.ico with all sizes)', on: false },
    round: { label: 'Round the corners', min: 0, max: 50, start: 0, tip: 'In percent. iPhones round the corners by themselves' },
    pad: { label: 'Space around it', min: 0, max: 30, start: 0 },
    fill: { label: 'Fill see-through places', on: false },
    color: { label: 'With this color', color: '#ffffff', when: { fill: 'true' } }
  },
  async run(app, set) {
    const all = await app.picture(), whole = all.canvas(), s = Math.min(all.width, all.height), x = (all.width - s) / 2, y = (all.height - s) / 2;
    const icon = (n, plain) => {
      // halving again and again keeps small sizes sharp
      let c = newCanvas(s, s); c.getContext('2d').drawImage(whole, x, y, s, s, 0, 0, s, s);
      const inner = Math.max(1, Math.round(n * (1 - set.pad / 50)));
      while (c.width > inner * 2) { const q = newCanvas(Math.ceil(c.width / 2), Math.ceil(c.width / 2)), g = q.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, q.width, q.height); c = q; }
      const o = newCanvas(n, n), g = o.getContext('2d'); g.imageSmoothingQuality = 'high';
      if (set.round && !plain) { g.beginPath(); g.roundRect(0, 0, n, n, n * set.round / 100); g.clip(); }
      if (set.fill || plain) { g.fillStyle = set.fill ? set.color : '#ffffff'; g.fillRect(0, 0, n, n); }
      g.drawImage(c, (n - inner) / 2, (n - inner) / 2, inner, inner); return o;
    };
    const jobs = [];
    if (set.web) jobs.push(['web/favicon-16.png', 16], ['web/favicon-32.png', 32], ['web/favicon-48.png', 48], ['web/apple-touch-icon.png', 180, true], ['web/icon-192.png', 192], ['web/icon-512.png', 512]);
    if (set.ios) for (const n of [20, 29, 40, 58, 60, 76, 80, 87, 120, 152, 167, 180, 1024]) jobs.push([`ios/icon-${n}.png`, n, true]);
    if (set.android) for (const [d, n] of [['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]]) jobs.push([`android/ic_launcher-${d}.png`, n]);
    if (set.android) jobs.push(['android/play-store-512.png', 512]);
    if (!jobs.length && !set.windows) throw new Error('Choose at least one kind of icon');
    const files = [];
    for (const [name, n, plain] of jobs) { await app.progress(files.length / (jobs.length + 2), name); files.push({ name: name.replace('/', ' '), data: await encode(icon(n, plain), 'png') }); }
    if (set.web) {
      files.push({ name: 'web favicon.ico', data: await ico([16, 32, 48].map((n) => icon(n))) });
      files.push({ name: 'web html to paste.txt', data: '<link rel="icon" href="/favicon.ico" sizes="any">\n<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n' });
    }
    if (set.windows) files.push({ name: 'windows app.ico', data: await ico([16, 24, 32, 48, 64, 128, 256].map((n) => icon(n))) });
    await app.saveAll(files, 'icons');
    app.say(`${files.length} files saved`);
  }
});

// an .ico file is a small list of PNG pictures
async function ico(list) {
  const pngs = await Promise.all(list.map((c) => encode(c, 'png'))), head = 6 + 16 * list.length, out = new Uint8Array(head + pngs.reduce((s, p) => s + p.length, 0)), v = new DataView(out.buffer);
  v.setUint16(2, 1, true); v.setUint16(4, list.length, true);
  let at = head;
  pngs.forEach((p, i) => {
    const o = 6 + i * 16, n = list[i].width;
    out[o] = out[o + 1] = n >= 256 ? 0 : n; v.setUint16(o + 4, 1, true); v.setUint16(o + 6, 32, true); v.setUint32(o + 8, p.length, true); v.setUint32(o + 12, at, true);
    out.set(p, at); at += p.length;
  });
  return out;
}
