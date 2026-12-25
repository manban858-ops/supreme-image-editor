/* Pixel Sorter: rows of pixels are put in order. The look of glitch art.
   A good first example for a filter: it goes through the numbers of the picture itself. */
plugin({
  name: 'Pixel Sorter',
  version: '1.0',
  author: 'Supreme',
  about: 'The glitch art classic: pixels between two brightnesses are sorted, so parts of the picture melt into long streaks.',
  icon: 'align-justify'
});

filter({
  name: 'Pixel Sorter',
  controls: {
    by: { label: 'Sort by', options: [['light', 'Brightness'], ['hue', 'Color'], ['sat', 'Strength of the color'], ['red', 'Red'], ['blue', 'Blue']], start: 'light' },
    way: { label: 'Direction', options: [['right', 'Right'], ['left', 'Left'], ['down', 'Down'], ['up', 'Up']], start: 'down' },
    from: { label: 'From brightness', min: 0, max: 255, start: 60 },
    to: { label: 'To brightness', min: 0, max: 255, start: 215 },
    longest: { label: 'Longest streak', min: 5, max: 4000, start: 900, px: true },
    chance: { label: 'How much of it', min: 0, max: 100, start: 85 }
  },
  run(image, set, info) {
    const { width: w, height: h, data: d } = image, random = randomFrom(info.seed);
    const down = set.way === 'down' || set.way === 'up', back = set.way === 'left' || set.way === 'up';
    const lines = down ? w : h, length = down ? h : w;
    // where pixel number i of a line is in the list of numbers
    const at = (line, i) => ((down ? i * w + line : line * w + i) * 4);
    const light = (k) => d[k] * 0.299 + d[k + 1] * 0.587 + d[k + 2] * 0.114;
    const value = {
      light,
      hue: (k) => toHsl(d[k], d[k + 1], d[k + 2])[0],
      sat: (k) => Math.max(d[k], d[k + 1], d[k + 2]) - Math.min(d[k], d[k + 1], d[k + 2]),
      red: (k) => d[k] - (d[k + 1] + d[k + 2]) / 2,
      blue: (k) => d[k + 2] - (d[k] + d[k + 1]) / 2
    }[set.by];
    const lo = Math.min(set.from, set.to), hi = Math.max(set.from, set.to);

    for (let line = 0; line < lines; line++) {
      if (line % 64 === 0) info.progress(line / lines);
      let i = 0;
      while (i < length) {
        // look for the next piece that lies between the two brightnesses
        while (i < length && !inside(at(line, i))) i++;
        const start = i, most = Math.max(2, set.longest * (0.4 + random() * 0.6));
        while (i < length && i - start < most && inside(at(line, i))) i++;
        if (i - start > 1 && random() * 100 < set.chance) sort(line, start, i);
      }
    }
    return image;

    function inside(k) { const v = light(k); return v >= lo && v <= hi && d[k + 3] > 0; }
    function sort(line, start, end) {
      const list = [];
      for (let i = start; i < end; i++) { const k = at(line, i); list.push([value(k), d[k], d[k + 1], d[k + 2], d[k + 3]]); }
      list.sort((a, b) => (back ? b[0] - a[0] : a[0] - b[0]));
      list.forEach((p, i) => { const k = at(line, start + i); d[k] = p[1]; d[k + 1] = p[2]; d[k + 2] = p[3]; d[k + 3] = p[4]; });
    }
  }
});
