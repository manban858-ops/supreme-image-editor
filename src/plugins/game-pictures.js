/* Game Picture Formats: opens and saves TGA, QOI and the simple PPM family. */
plugin({
  name: 'Game Picture Formats',
  version: '1.0',
  author: 'Supreme',
  about: 'Teaches the editor three more file formats: TGA (used by many game engines), QOI (small and very fast) and PPM, PGM and PBM (the simplest there is).',
  icon: 'gamepad-2'
});

/* ---------- TGA ---------- */
format({
  name: 'TGA',
  ending: 'tga',
  controls: { see: { label: 'Keep see-through places', on: true }, pack: { label: 'Make it smaller (RLE)', on: true } },
  read(b) {
    const v = view(b), idLength = b[0], colorMap = b[1], kind = b[2] & 7, packed = (b[2] & 8) > 0, w = v.getUint16(12, true), h = v.getUint16(14, true), depth = b[16], top = (b[17] & 0x20) > 0, right = (b[17] & 0x10) > 0;
    if (!w || !h || ![1, 2, 3].includes(kind) || ![8, 15, 16, 24, 32].includes(depth)) throw new Error('This isn’t a TGA picture that can be read');
    let at = 18 + idLength;
    const map = [], first = v.getUint16(3, true), count = v.getUint16(5, true), mapDepth = b[7];
    const color = (o, d) => {
      if (d === 8) return [b[o], b[o], b[o], 255];
      if (d < 24) { const q = b[o] | b[o + 1] << 8; return [(q >> 10 & 31) * 255 / 31, (q >> 5 & 31) * 255 / 31, (q & 31) * 255 / 31, 255]; }
      return [b[o + 2], b[o + 1], b[o], d === 32 ? b[o + 3] : 255];
    };
    if (colorMap) { const n = Math.ceil(mapDepth / 8); for (let i = 0; i < count; i++) map[first + i] = color(at + i * n, mapDepth); at += count * n; }
    const size = Math.ceil(depth / 8), p = new Picture(w, h), total = w * h;
    const put = (i, c) => { let x = i % w, y = Math.floor(i / w); if (right) x = w - 1 - x; if (!top) y = h - 1 - y; p.set(x, y, c); };
    const next = () => { const c = kind === 1 ? map[b[at]] || [0, 0, 0, 255] : color(at, depth); at += size; return c; };
    for (let i = 0; i < total && at < b.length;) {
      if (!packed) { put(i++, next()); continue; }
      const q = b[at++], n = (q & 127) + 1;
      if (q & 128) { const c = next(); for (let k = 0; k < n && i < total; k++) put(i++, c); } else for (let k = 0; k < n && i < total; k++) put(i++, next());
    }
    // some programs write 32 bits but leave the last one empty
    if (depth === 32) { let any = false; for (let i = 3; i < p.data.length; i += 4) if (p.data[i]) { any = true; break; } if (!any) for (let i = 3; i < p.data.length; i += 4) p.data[i] = 255; }
    return p;
  },
  write(image, set) {
    const { width: w, height: h, data: d } = image, n = set.see ? 4 : 3, out = [0, 0, set.pack ? 10 : 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, w & 255, w >> 8, h & 255, h >> 8, n * 8, 0x20 | (set.see ? 8 : 0)];
    const px = (i) => { const o = i * 4, a = set.see ? 1 : d[o + 3] / 255; const q = [d[o + 2], d[o + 1], d[o]].map((c) => Math.round(set.see ? c : mix(255, c, a))); if (set.see) q.push(d[o + 3]); return q; };
    const same = (i, j) => { for (let k = 0; k < 4; k++) if (d[i * 4 + k] !== d[j * 4 + k]) return false; return true; };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w;) {
        const i = y * w + x; let run = 1;
        if (!set.pack) { out.push(...px(i)); x++; continue; }
        while (x + run < w && run < 128 && same(i, i + run)) run++;
        if (run > 1) { out.push(127 + run, ...px(i)); x += run; continue; }
        while (x + run < w && run < 128 && !(x + run + 1 < w && same(i + run, i + run + 1))) run++;
        out.push(run - 1); for (let k = 0; k < run; k++) out.push(...px(i + k)); x += run;
      }
    }
    return Uint8Array.from(out);
  }
});

/* ---------- QOI, after the one-page description at qoiformat.org ---------- */
format({
  name: 'QOI',
  ending: 'qoi',
  read(b) {
    const v = view(b); if (v.getUint32(0) !== 0x716f6966) throw new Error('This isn’t a QOI picture');
    const w = v.getUint32(4), h = v.getUint32(8), p = new Picture(w, h), d = p.data, seen = new Uint8Array(256);
    let at = 14, run = 0, r = 0, g = 0, bl = 0, a = 255;
    for (let o = 0; o < d.length; o += 4) {
      if (run) run--;
      else if (at < b.length) {
        const q = b[at++];
        if (q === 254) { r = b[at++]; g = b[at++]; bl = b[at++]; }
        else if (q === 255) { r = b[at++]; g = b[at++]; bl = b[at++]; a = b[at++]; }
        else if (q >> 6 === 0) { const k = q * 4; r = seen[k]; g = seen[k + 1]; bl = seen[k + 2]; a = seen[k + 3]; }
        else if (q >> 6 === 1) { r = r + (q >> 4 & 3) - 2 & 255; g = g + (q >> 2 & 3) - 2 & 255; bl = bl + (q & 3) - 2 & 255; }
        else if (q >> 6 === 2) { const e = b[at++], dg = (q & 63) - 32; r = r + dg - 8 + (e >> 4) & 255; g = g + dg & 255; bl = bl + dg - 8 + (e & 15) & 255; }
        else run = q & 63;
        const k = (r * 3 + g * 5 + bl * 7 + a * 11) % 64 * 4; seen[k] = r; seen[k + 1] = g; seen[k + 2] = bl; seen[k + 3] = a;
      }
      d[o] = r; d[o + 1] = g; d[o + 2] = bl; d[o + 3] = a;
    }
    return p;
  },
  write(image) {
    const { width: w, height: h, data: d } = image, out = new Uint8Array(14 + w * h * 5 + 8), v = view(out), seen = new Uint8Array(256);
    v.setUint32(0, 0x716f6966); v.setUint32(4, w); v.setUint32(8, h); out[12] = 4;
    let at = 14, run = 0, r = 0, g = 0, bl = 0, a = 255;
    for (let o = 0; o < d.length; o += 4) {
      const R = d[o], G = d[o + 1], B = d[o + 2], A = d[o + 3];
      if (R === r && G === g && B === bl && A === a) { run++; if (run === 62 || o + 4 >= d.length) { out[at++] = 192 | run - 1; run = 0; } continue; }
      if (run) { out[at++] = 192 | run - 1; run = 0; }
      const k = (R * 3 + G * 5 + B * 7 + A * 11) % 64, q = k * 4;
      if (seen[q] === R && seen[q + 1] === G && seen[q + 2] === B && seen[q + 3] === A) out[at++] = k;
      else {
        seen[q] = R; seen[q + 1] = G; seen[q + 2] = B; seen[q + 3] = A;
        const s = (n) => (n << 24) >> 24, dr = s(R - r), dg = s(G - g), db = s(B - bl), rg = dr - dg, bg = db - dg;
        if (A !== a) { out[at++] = 255; out[at++] = R; out[at++] = G; out[at++] = B; out[at++] = A; }
        else if (dr > -3 && dr < 2 && dg > -3 && dg < 2 && db > -3 && db < 2) out[at++] = 64 | dr + 2 << 4 | dg + 2 << 2 | db + 2;
        else if (dg > -33 && dg < 32 && rg > -9 && rg < 8 && bg > -9 && bg < 8) { out[at++] = 128 | dg + 32; out[at++] = rg + 8 << 4 | bg + 8; }
        else { out[at++] = 254; out[at++] = R; out[at++] = G; out[at++] = B; }
      }
      r = R; g = G; bl = B; a = A;
    }
    out[at + 7] = 1;
    return out.slice(0, at + 8);
  }
});

/* ---------- PPM, PGM, PBM ---------- */
for (const ending of ['ppm', 'pgm', 'pbm']) {
  format({
    name: ending.toUpperCase(),
    ending,
    read(b) {
      // the head is written in plain text: P6, width, height, the largest number. Lines that begin with # are notes
      let at = 0;
      const word = () => { for (;;) { while (b[at] <= 32) at++; if (b[at] !== 35) break; while (at < b.length && b[at] !== 10) at++; } let s = ''; while (at < b.length && b[at] > 32) s += String.fromCharCode(b[at++]); return s; };
      const kind = +(/^P([1-6])$/.exec(word()) || [])[1]; if (!kind) throw new Error('This isn’t a PPM, PGM or PBM picture');
      const w = +word(), h = +word(), bits = kind === 1 || kind === 4, max = bits ? 1 : +word(), p = new Picture(w, h), color = kind === 3 || kind === 6;
      if (kind > 3) at++;
      const next = kind < 4 ? (bits ? () => { while (b[at] <= 32) at++; return b[at++] - 48; } : () => +word()) : max > 255 ? () => (b[at++] << 8 | b[at++]) : () => b[at++];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (bits) { const v = kind === 4 ? b[at + (x >> 3)] >> (7 - (x & 7)) & 1 : next(); p.set(x, y, v ? 0 : 255, v ? 0 : 255, v ? 0 : 255); if (kind === 4 && x === w - 1) at += Math.ceil(w / 8); continue; }
        const r = next() * 255 / max, g = color ? next() * 255 / max : r, bl = color ? next() * 255 / max : r; p.set(x, y, r, g, bl);
      }
      return p;
    },
    write(image) {
      const { width: w, height: h } = image, kind = { ppm: 6, pgm: 5, pbm: 4 }[ending], head = new TextEncoder().encode(`P${kind}\n${w} ${h}\n${kind === 4 ? '' : '255\n'}`), row = kind === 4 ? Math.ceil(w / 8) : w * (kind === 6 ? 3 : 1), out = new Uint8Array(head.length + row * h);
      out.set(head);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const o = head.length + y * row, q = image.get(x, y), a = q[3] / 255, [r, g, b] = [0, 1, 2].map((i) => mix(255, q[i], a)), l = r * 0.299 + g * 0.587 + b * 0.114;
        if (kind === 6) { out[o + x * 3] = r + 0.5; out[o + x * 3 + 1] = g + 0.5; out[o + x * 3 + 2] = b + 0.5; } else if (kind === 5) out[o + x] = l + 0.5; else if (l < 128) out[o + (x >> 3)] |= 128 >> (x & 7);
      }
      return out;
    }
  });
}

function view(b) { return new DataView(b.buffer, b.byteOffset, b.byteLength); }
