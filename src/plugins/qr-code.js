/* QR Code: turns a text or a web address into a code that phones can read.
   It is written after ISO/IEC 18004: all 40 sizes, four levels of error correction, byte mode (every letter and sign, as UTF-8). */
plugin({
  name: 'QR Code',
  version: '1.0',
  author: 'Supreme',
  about: 'Type a web address or any text and get a QR code that every phone can read. It sits on a layer of its own, and you can change the text later.',
  icon: 'qr-code'
});

generator({
  name: 'QR Code',
  size: { width: 640, height: 640 },
  controls: {
    text: { label: 'Text or web address', text: 'https://example.com', lines: 3 },
    level: { label: 'Stays readable when damaged', options: [['L', 'A little (7 %)'], ['M', 'Normal (15 %)'], ['Q', 'More (25 %)'], ['H', 'A lot (30 %)']], start: 'M' },
    look: { label: 'Look', heading: 'Look' },
    shape: { label: 'Squares', options: [['square', 'Square'], ['round', 'Joined, round'], ['dots', 'Dots']], start: 'square' },
    dark: { label: 'Dark color', color: '#111111' },
    light: { label: 'Light color', color: '#ffffff' },
    clear: { label: 'No background', on: false },
    margin: { label: 'Empty border', min: 0, max: 8, start: 4, tip: 'Phones need an empty border of about 4 squares' }
  },
  draw(g, set, info) {
    const code = makeCode(set.text || ' ', set.level);
    const n = code.length, all = n + set.margin * 2;
    const side = Math.min(info.width, info.height);
    // whole pixels for every square keep the edges sharp
    const unit = Math.max(1, Math.floor(side * info.scale / all)) / info.scale;
    const x0 = (info.width - unit * n) / 2, y0 = (info.height - unit * n) / 2;
    const isDark = (x, y) => x >= 0 && y >= 0 && x < n && y < n && code[y][x];

    if (!set.clear) {
      g.fillStyle = set.light;
      g.fillRect(0, 0, info.width, info.height);
    }
    g.fillStyle = set.dark;
    g.beginPath();
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        if (!code[y][x]) continue;
        const X = x0 + x * unit, Y = y0 + y * unit, r = unit / 2;
        // the three large corner marks stay whole, so that every reader finds them
        const mark = (x < 7 && y < 7) || (x > n - 8 && y < 7) || (x < 7 && y > n - 8);
        if (set.shape === 'square' || mark) {
          g.rect(X, Y, unit, unit);
        } else if (set.shape === 'dots') {
          g.moveTo(X + unit * 0.94, Y + r);
          g.arc(X + r, Y + r, unit * 0.44, 0, Math.PI * 2);
        } else {
          // a corner is only round where nothing dark touches it
          const up = isDark(x, y - 1), down = isDark(x, y + 1), left = isDark(x - 1, y), right = isDark(x + 1, y);
          g.roundRect(X, Y, unit, unit, [up || left ? 0 : r, up || right ? 0 : r, down || right ? 0 : r, down || left ? 0 : r]);
        }
      }
    }
    g.fill();
  }
});

/* ---------- how a QR code is made ---------- */

// for every size: how many correction bytes one block has, and how many blocks there are
const ECC = {
  L: [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  M: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  Q: [13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  H: [17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30]
};
const BLOCKS = {
  L: [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  M: [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  Q: [1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  H: [1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81]
};

// how many bits fit into a code of this size, correction included
function roomFor(version) {
  let bits = (16 * version + 128) * version + 64;
  if (version >= 2) {
    const marks = Math.floor(version / 7) + 2;
    bits -= (25 * marks - 10) * marks - 55;
    if (version >= 7) bits -= 36;
  }
  return bits;
}

function makeCode(text, level) {
  const bytes = new TextEncoder().encode(text);

  // the smallest size the text fits into
  let version = 1, room = 0;
  for (; ; version++) {
    if (version > 40) throw new Error('This text is too long for a QR code');
    room = Math.floor(roomFor(version) / 8) - ECC[level][version - 1] * BLOCKS[level][version - 1];
    if (4 + (version < 10 ? 8 : 16) + bytes.length * 8 <= room * 8) break;
  }

  // the message: what it is (bytes), how long it is, the bytes, and filling up to the end
  const bits = [];
  const put = (value, count) => { for (let i = count - 1; i >= 0; i--) bits.push(value >> i & 1); };
  put(4, 4);
  put(bytes.length, version < 10 ? 8 : 16);
  for (const b of bytes) put(b, 8);
  put(0, Math.min(4, room * 8 - bits.length));
  put(0, (8 - bits.length % 8) % 8);
  for (let pad = 0xec; bits.length < room * 8; pad ^= 0xec ^ 0x11) put(pad, 8);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));

  // split into blocks, each with its own correction bytes, then dealt out in turns like cards
  const total = Math.floor(roomFor(version) / 8), count = BLOCKS[level][version - 1], extra = ECC[level][version - 1];
  const short = count - total % count, shortLength = Math.floor(total / count), divisor = correctionDivisor(extra), blocks = [];
  for (let i = 0, k = 0; i < count; i++) {
    const part = data.slice(k, k + shortLength - extra + (i < short ? 0 : 1));
    k += part.length;
    blocks.push({ part, fix: correction(part, divisor) });
  }
  const stream = [];
  for (let i = 0; i <= shortLength - extra; i++) for (const b of blocks) if (i < b.part.length) stream.push(b.part[i]);
  for (let i = 0; i < extra; i++) for (const b of blocks) stream.push(b.fix[i]);

  return draw(version, level, stream);
}

// arithmetic with bytes as it is used for the correction (Reed and Solomon)
function times(a, b) {
  let r = 0;
  for (let i = 7; i >= 0; i--) {
    r = (r << 1) ^ ((r >>> 7) * 0x11d);
    r ^= ((b >>> i) & 1) * a;
  }
  return r;
}
function correctionDivisor(n) {
  const r = new Array(n - 1).fill(0).concat([1]);
  for (let i = 0, root = 1; i < n; i++, root = times(root, 2)) {
    for (let j = 0; j < n; j++) {
      r[j] = times(r[j], root);
      if (j + 1 < n) r[j] ^= r[j + 1];
    }
  }
  return r;
}
function correction(data, divisor) {
  const r = divisor.map(() => 0);
  for (const b of data) {
    const f = b ^ r.shift();
    r.push(0);
    divisor.forEach((d, i) => { r[i] ^= times(d, f); });
  }
  return r;
}

function draw(version, level, stream) {
  const n = version * 4 + 17;
  const grid = Array.from({ length: n }, () => new Array(n).fill(false)), fixed = Array.from({ length: n }, () => new Array(n).fill(false));
  const put = (x, y, dark) => { grid[y][x] = !!dark; fixed[y][x] = true; };

  // the dotted lines, the three corner marks and the small marks between them
  for (let i = 0; i < n; i++) { put(6, i, i % 2 === 0); put(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx, y = cy + dy, far = Math.max(Math.abs(dx), Math.abs(dy));
      if (x >= 0 && y >= 0 && x < n && y < n) put(x, y, far !== 2 && far !== 4);
    }
  }
  if (version > 1) {
    const marks = Math.floor(version / 7) + 2, step = Math.floor((version * 8 + marks * 3 + 5) / (marks * 4 - 4)) * 2, at = [6];
    for (let p = n - 7; at.length < marks; p -= step) at.splice(1, 0, p);
    at.forEach((x, i) => at.forEach((y, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === marks - 1) || (i === marks - 1 && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) put(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }));
  }

  // which level and which mask were used, and from size 7 on the size itself
  const notes = (mask) => {
    const v = { L: 1, M: 0, Q: 3, H: 2 }[level] << 3 | mask;
    let rem = v;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const bits = (v << 10 | rem) ^ 0x5412, bit = (i) => bits >>> i & 1;
    for (let i = 0; i <= 5; i++) put(8, i, bit(i));
    put(8, 7, bit(6)); put(8, 8, bit(7)); put(7, 8, bit(8));
    for (let i = 9; i < 15; i++) put(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) put(n - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) put(8, n - 15 + i, bit(i));
    put(8, n - 8, true);
  };
  notes(0);
  if (version >= 7) {
    let rem = version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const bits = version << 12 | rem;
    for (let i = 0; i < 18; i++) {
      const a = n - 11 + i % 3, b = Math.floor(i / 3);
      put(a, b, bits >>> i & 1); put(b, a, bits >>> i & 1);
    }
  }

  // the message goes up and down in columns that are two squares wide
  let k = 0;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let v = 0; v < n; v++) for (let j = 0; j < 2; j++) {
      const x = right - j, up = ((right + 1) & 2) === 0, y = up ? n - 1 - v : v;
      if (!fixed[y][x] && k < stream.length * 8) { grid[y][x] = !!(stream[k >>> 3] >>> (7 - (k & 7)) & 1); k++; }
    }
  }

  // eight masks are tried, the one with the calmest pattern wins
  const masks = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
  const turn = (m) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fixed[y][x] && masks[m](x, y) === 0) grid[y][x] = !grid[y][x]; };
  let best = 0, least = Infinity;
  for (let m = 0; m < 8; m++) {
    turn(m); notes(m);
    const s = unrest(grid, n);
    if (s < least) { least = s; best = m; }
    turn(m);
  }
  turn(best); notes(best);
  return grid;
}

// long rows of one color, blocks, false corner marks and too much of one color are hard to read
function unrest(grid, n) {
  let sum = 0, dark = 0;
  const line = (at) => {
    let run = 0, last = null, bits = '';
    for (let i = 0; i < n; i++) {
      const v = at(i);
      bits += v ? '1' : '0';
      if (v === last) { run++; if (run === 5) sum += 3; else if (run > 5) sum++; } else { last = v; run = 1; }
    }
    for (const p of ['10111010000', '00001011101']) for (let i = bits.indexOf(p); i >= 0; i = bits.indexOf(p, i + 1)) sum += 40;
  };
  for (let i = 0; i < n; i++) { line((x) => grid[i][x]); line((y) => grid[y][i]); }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (grid[y][x]) dark++;
    if (x + 1 < n && y + 1 < n && grid[y][x] === grid[y][x + 1] && grid[y][x] === grid[y + 1][x] && grid[y][x] === grid[y + 1][x + 1]) sum += 3;
  }
  return sum + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
}
